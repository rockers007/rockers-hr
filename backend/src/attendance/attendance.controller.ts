import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { AuditLog } from '../audit/audit.decorator';
import { AdminPermissions } from '../auth/decorators/admin-permissions.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AdminJwtGuard } from '../auth/guards/admin-jwt.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { AttendanceService } from './attendance.service';
import { AttendanceRangeDto } from './dto/attendance-range.dto';
import type { UploadedSpreadsheet } from './attendance.service';

// Hard ceiling to protect memory; the configurable limit is in master_file_types.
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

@Controller('admin')
@UseGuards(AdminJwtGuard, PermissionsGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('attendance/import')
  @AdminPermissions('employees.edit_profile')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @AuditLog({
    action: 'import_attendance',
    entityType: 'attendance',
    method: 'POST',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  async import(
    @UploadedFile() file: UploadedSpreadsheet | undefined,
    @CurrentUser('sub') adminUserId: string,
  ) {
    const data = await this.attendanceService.importFile(file, adminUserId);
    return { data };
  }

  @Get('users/:userId/attendance')
  @AdminPermissions('employees.view')
  async report(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() range: AttendanceRangeDto,
  ) {
    const data = await this.attendanceService.getEmployeeReport(
      userId,
      range.from,
      range.to,
    );
    return { data };
  }
}
