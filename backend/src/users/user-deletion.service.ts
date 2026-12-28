import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { AdminUser } from './entities/admin-user.entity';

@Injectable()
export class UserDeletionService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(AdminUser)
    private readonly adminUserRepo: Repository<AdminUser>,
  ) {}

  /**
   * Soft-deletes an employee after the acting admin re-enters their own
   * password. Sign-in is removed and open requests are cancelled; history
   * (leave, payroll, attendance) is kept.
   */
  async deleteEmployee(userId: string, adminUserId: string, password: string) {
    const admin = await this.adminUserRepo.findOne({
      where: { user_id: adminUserId, is_active: true },
    });
    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      // 403, not 401: the admin's session is still valid.
      throw new ForbiddenException({
        code: 'WRONG_PASSWORD',
        message: 'Your password is incorrect.',
      });
    }

    if (userId === adminUserId) {
      throw new ConflictException('You cannot delete your own account.');
    }
    const user = await this.userRepo.findOne({
      where: { id: userId, deleted_at: IsNull() },
    });
    if (!user) throw new NotFoundException('Employee not found');

    if (
      await this.adminUserRepo.findOne({
        where: { user_id: userId, is_active: true },
      })
    ) {
      throw new ConflictException(
        'This person has an admin account. Remove their admin access first.',
      );
    }
    const reports = await this.userRepo.count({
      where: { manager_id: userId, deleted_at: IsNull() },
    });
    if (reports) {
      throw new ConflictException(
        `${reports} employee(s) report to ${user.name}. Assign them another manager first.`,
      );
    }

    await this.userRepo.manager.transaction(async (manager) => {
      const now = new Date();
      await manager.update(User, userId, {
        deleted_at: now,
        is_active: false,
        is_manager: false,
        first_login_required: false,
        password_hash: null,
        invite_token: null,
        invite_token_expires_at: null,
        google_access_token: null,
        google_refresh_token: null,
        fcm_token: null,
        tokens_valid_from: now,
      });
      await manager.query(
        `UPDATE leave_requests SET status = 'CANCELLED'
          WHERE user_id = $1
            AND status IN ('PENDING_L1', 'PENDING_L2', 'ESCALATED')`,
        [userId],
      );
    });

    return { id: userId, deleted: true };
  }
}
