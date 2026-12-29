import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Not, Repository } from 'typeorm';
import { AttendanceRecord } from './entities/attendance-record.entity';
import { User } from '../users/entities/user.entity';
import { MasterFileType } from '../master/entities/master-file-type.entity';
import {
  AttendanceFormatError,
  ParsedRow,
  normalizeEmpCode,
  parseAttendanceWorkbook,
} from './attendance.parser';
import { createMatcher } from './attendance.matcher';

export interface UploadedSpreadsheet {
  originalname: string;
  size: number;
  buffer: Buffer;
}

const FILE_CONTEXT = 'attendance_import';

@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(AttendanceRecord)
    private readonly recordRepo: Repository<AttendanceRecord>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(MasterFileType)
    private readonly fileTypeRepo: Repository<MasterFileType>,
  ) {}

  async importFile(file: UploadedSpreadsheet | undefined, adminUserId: string) {
    if (!file) throw new BadRequestException('Choose a file to upload.');
    await this.assertAllowedFile(file);

    const parsed = await parseAttendanceWorkbook(file.buffer).catch((err) => {
      if (err instanceof AttendanceFormatError) {
        throw new BadRequestException(err.message);
      }
      throw err;
    });

    const employees = await this.userRepo.find({
      select: { id: true, name: true, emp_number: true },
      where: { emp_number: Not(IsNull()), deleted_at: IsNull() },
    });
    const match = createMatcher(employees);

    const errors = [...parsed.errors];
    const skipped = new Map<string, { emp_code: string; name: string }>();
    const matched = new Map<string, ParsedRow & { userId: string }>();
    // Matches that were not the exact code, listed so the admin can check them.
    const matchedByName = new Map<
      string,
      { emp_code: string; name: string; employee: string; employee_code: string }
    >();
    let duplicateRows = 0;

    for (const row of parsed.rows) {
      const code = normalizeEmpCode(row.empCode);
      const result = match(row.empCode, row.name);
      if (result.status === 'ambiguous') {
        errors.push({
          row: row.rowNumber,
          message: `${row.empCode} ${row.name}: matches more than one employee`,
        });
        continue;
      }
      if (result.status === 'none') {
        skipped.set(code, { emp_code: row.empCode, name: row.name });
        continue;
      }
      const userId = result.employee.id;
      if (result.by === 'number_and_name') {
        matchedByName.set(code, {
          emp_code: row.empCode,
          name: row.name,
          employee: result.employee.name,
          employee_code: result.employee.emp_number!,
        });
      }
      // The same employee and date twice in one file: the last row wins.
      const key = `${userId}|${row.date}`;
      if (matched.has(key)) duplicateRows++;
      matched.set(key, { ...row, userId });
    }

    let inserted = 0;
    let updated = 0;
    await this.recordRepo.manager.transaction(async (manager) => {
      for (const row of matched.values()) {
        const [result] = await manager.query(
          `INSERT INTO attendance_records
             (user_id, emp_code, attendance_date, work_minutes,
              break_minutes, break_count, punches, source_file, imported_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
           ON CONFLICT (user_id, attendance_date) DO UPDATE SET
             emp_code = EXCLUDED.emp_code,
             work_minutes = EXCLUDED.work_minutes,
             break_minutes = EXCLUDED.break_minutes,
             break_count = EXCLUDED.break_count,
             punches = EXCLUDED.punches,
             source_file = EXCLUDED.source_file,
             imported_by = EXCLUDED.imported_by,
             updated_at = now()
           RETURNING (xmax = 0) AS inserted`,
          [
            row.userId,
            row.empCode,
            row.date,
            row.workMinutes,
            row.breakMinutes,
            row.breakCount,
            JSON.stringify(row.punches),
            file.originalname,
            adminUserId,
          ],
        );
        if (result.inserted) inserted++;
        else updated++;
      }
    });

    return {
      file_name: file.originalname,
      total_rows: parsed.rows.length + parsed.errors.length,
      inserted,
      updated,
      duplicate_rows: duplicateRows,
      dates: [...new Set([...matched.values()].map((r) => r.date))].sort(),
      matched_by_name: [...matchedByName.values()],
      skipped: [...skipped.values()],
      errors,
    };
  }

  async getEmployeeReport(userId: string, from: string, to: string) {
    if (from > to) {
      throw new BadRequestException('"From" date must not be after "To" date.');
    }
    const user = await this.userRepo.findOne({
      select: { id: true, name: true, emp_number: true },
      where: { id: userId, deleted_at: IsNull() },
    });
    if (!user) throw new NotFoundException('Employee not found');

    const records = await this.recordRepo.find({
      where: { user_id: userId, attendance_date: Between(from, to) },
      order: { attendance_date: 'ASC' },
    });

    return {
      employee: {
        id: user.id,
        name: user.name,
        emp_number: user.emp_number,
      },
      from,
      to,
      summary: summarize(records),
      records: records.map((r) => ({
        attendance_date: r.attendance_date,
        emp_code: r.emp_code,
        punches: r.punches,
        work_minutes: r.work_minutes,
        break_minutes: r.break_minutes,
        break_count: r.break_count,
        missing_punch: r.punches.length % 2 === 1,
      })),
    };
  }

  private async assertAllowedFile(file: UploadedSpreadsheet) {
    const allowed = await this.fileTypeRepo.find({
      where: { context: FILE_CONTEXT, is_active: true },
    });
    if (!allowed.length) {
      throw new BadRequestException(
        'Attendance upload is disabled: no active file type is configured.',
      );
    }
    const name = file.originalname.toLowerCase();
    const rule = allowed.find((t) =>
      name.endsWith(`.${t.extension.replace(/^\./, '').toLowerCase()}`),
    );
    if (!rule) {
      const list = allowed.map((t) => t.extension).join(', ');
      throw new BadRequestException(`Only these file types are allowed: ${list}.`);
    }
    if (file.size > rule.max_size_mb * 1024 * 1024) {
      throw new BadRequestException(
        `The file is larger than ${rule.max_size_mb} MB.`,
      );
    }
  }
}

/** A working day is a date with at least one punch or some worked time. */
export function summarize(
  records: Pick<
    AttendanceRecord,
    'punches' | 'work_minutes' | 'break_minutes' | 'break_count'
  >[],
) {
  const worked = records.filter((r) => r.punches.length || r.work_minutes > 0);
  const sum = (pick: (r: (typeof worked)[number]) => number) =>
    worked.reduce((total, r) => total + pick(r), 0);
  const work = sum((r) => r.work_minutes);
  const breaks = sum((r) => r.break_minutes);
  const days = worked.length;
  return {
    working_days: days,
    total_work_minutes: work,
    total_break_minutes: breaks,
    total_breaks: sum((r) => r.break_count),
    avg_work_minutes: days ? Math.round(work / days) : 0,
    avg_break_minutes: days ? Math.round(breaks / days) : 0,
    missing_punch_days: worked.filter((r) => r.punches.length % 2 === 1).length,
  };
}
