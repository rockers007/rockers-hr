import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttendanceController } from './attendance.controller';
import { MyAttendanceController } from './my-attendance.controller';
import { AttendanceService } from './attendance.service';
import { AttendanceRecord } from './entities/attendance-record.entity';
import { User } from '../users/entities/user.entity';
import { MasterFileType } from '../master/entities/master-file-type.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AttendanceRecord, User, MasterFileType]),
  ],
  controllers: [AttendanceController, MyAttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
