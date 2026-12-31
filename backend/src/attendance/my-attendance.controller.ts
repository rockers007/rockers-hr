import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AttendanceRangeDto } from './dto/attendance-range.dto';
import { AttendanceService } from './attendance.service';

/**
 * The signed-in employee's own attendance, read only. The employee is taken
 * from the login token; there is deliberately no user id to pass in.
 */
@Controller('attendance')
@UseGuards(JwtAuthGuard)
export class MyAttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('me')
  async mine(
    @CurrentUser('sub') userId: string,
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
