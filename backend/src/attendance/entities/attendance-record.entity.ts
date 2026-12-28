import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';

@Entity('attendance_records')
@Unique('uq_attendance_user_date', ['user_id', 'attendance_date'])
export class AttendanceRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'varchar', length: 30 })
  emp_code: string;

  @Column({ type: 'date' })
  attendance_date: string;

  @Column({ type: 'int' })
  work_minutes: number;

  @Column({ type: 'int' })
  break_minutes: number;

  @Column({ type: 'int' })
  break_count: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  punches: string[];

  @Column({ type: 'text', nullable: true })
  source_file: string | null;

  @Column({ type: 'uuid', nullable: true })
  imported_by: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
