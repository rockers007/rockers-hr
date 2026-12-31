import { IsDateString, Matches } from 'class-validator';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class AttendanceRangeDto {
  @Matches(ISO_DATE, { message: 'from must be a yyyy-MM-dd date' })
  @IsDateString({ strict: true })
  from: string;

  @Matches(ISO_DATE, { message: 'to must be a yyyy-MM-dd date' })
  @IsDateString({ strict: true })
  to: string;
}
