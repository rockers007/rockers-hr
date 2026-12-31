import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { LeaveBalance } from '../leave/entities/leave-balance.entity';
import {
  assignerRepos,
  assignLeaveBalances,
} from '../leave/leave-balance.assigner';
import { UpdateLeaveBalancesDto } from './dto/update-leave-balances.dto';

/** Admin view and edit of one employee's leave counts. */
@Injectable()
export class LeaveBalancesService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  async list(userId: string, year = new Date().getFullYear()) {
    await this.assertEmployee(userId);
    if (year === new Date().getFullYear()) {
      await assignLeaveBalances(assignerRepos(this.userRepo.manager), userId, year);
    }

    const rows = await this.userRepo.manager.getRepository(LeaveBalance).find({
      where: { user_id: userId, year, leaveType: { is_active: true } },
      relations: ['leaveType'],
      order: { leaveType: { sort_order: 'ASC' } },
    });

    return rows.map((b) => ({
      leave_type: {
        id: b.leaveType.id,
        label: b.leaveType.label,
        color: b.leaveType.color,
      },
      default_days: b.leaveType.annual_days,
      year: b.year,
      total_days: Number(b.total_days),
      used_days: Number(b.used_days),
      pending_days: Number(b.pending_days),
      available_days:
        Number(b.total_days) - Number(b.used_days) - Number(b.pending_days),
    }));
  }

  async update(userId: string, dto: UpdateLeaveBalancesDto) {
    await this.assertEmployee(userId);

    await this.userRepo.manager.transaction(async (manager) => {
      for (const item of dto.balances) {
        // Locked so a leave submitted right now can't slip past the check.
        const balance = await manager.findOne(LeaveBalance, {
          where: { user_id: userId, leave_type_id: item.leave_type_id, year: dto.year },
          lock: { mode: 'pessimistic_write' },
        });
        if (!balance) {
          throw new BadRequestException('Leave balance not found for this employee.');
        }
        const taken = Number(balance.used_days) + Number(balance.pending_days);
        if (item.total_days < taken) {
          throw new UnprocessableEntityException({
            code: 'BELOW_TAKEN_LEAVE',
            message: `Leave count cannot be lower than the ${taken} day(s) already used or pending.`,
          });
        }
        balance.total_days = item.total_days;
        await manager.save(balance);
      }
    });

    return this.list(userId, dto.year);
  }

  private async assertEmployee(userId: string): Promise<void> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user || user.deleted_at) {
      throw new NotFoundException('Employee not found.');
    }
  }
}
