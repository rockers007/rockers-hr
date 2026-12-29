import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersAdminController } from './users-admin.controller';
import {
  MyProfileExtrasController,
  AdminProfileExtrasController,
} from './profile-extras.controller';
import { UsersService } from './users.service';
import { UserDeletionService } from './user-deletion.service';
import { LeaveBalancesService } from './leave-balances.service';
import { AdminUser } from './entities/admin-user.entity';
import { ProfileExtrasService } from './profile-extras.service';
import { User } from './entities/user.entity';
import { UserFamilyMember } from './entities/user-family-member.entity';
import { UserDocument } from './entities/user-document.entity';
import { LeaveBalance } from '../leave/entities/leave-balance.entity';
import { MasterLeaveType } from '../master/entities/master-leave-type.entity';
import { MasterSlaConfig } from '../master/entities/master-sla-config.entity';
import { MasterDocumentType } from '../master/entities/master-document-type.entity';
import { PayrollRun } from '../payroll/entities/payroll-run.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      AdminUser,
      UserFamilyMember,
      UserDocument,
      LeaveBalance,
      MasterLeaveType,
      MasterSlaConfig,
      MasterDocumentType,
      PayrollRun,
    ]),
    // For InviteAuthService used by POST /admin/users/invite + resend-invite
    forwardRef(() => AuthModule),
  ],
  controllers: [
    UsersController,
    UsersAdminController,
    MyProfileExtrasController,
    AdminProfileExtrasController,
  ],
  providers: [UsersService, ProfileExtrasService, UserDeletionService, LeaveBalancesService],
  exports: [UsersService, ProfileExtrasService],
})
export class UsersModule {}
