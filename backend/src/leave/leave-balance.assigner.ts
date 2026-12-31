import { EntityManager, Repository } from 'typeorm';
import { LeaveBalance } from './entities/leave-balance.entity';
import { MasterLeaveType } from '../master/entities/master-leave-type.entity';
import { MasterSlaConfig } from '../master/entities/master-sla-config.entity';
import { User } from '../users/entities/user.entity';
import { istDate } from '../common/timezone';

export interface AssignerRepos {
  users: Repository<User>;
  balances: Repository<LeaveBalance>;
  leaveTypes: Repository<MasterLeaveType>;
  config: Repository<MasterSlaConfig>;
}

export const assignerRepos = (manager: EntityManager): AssignerRepos => ({
  users: manager.getRepository(User),
  balances: manager.getRepository(LeaveBalance),
  leaveTypes: manager.getRepository(MasterLeaveType),
  config: manager.getRepository(MasterSlaConfig),
});

type Dates = Pick<User, 'join_date' | 'confirmation_date'>;

/**
 * The day probation is over: the confirmation date if the admin set one,
 * otherwise join date + the configured months. Null without a join date.
 */
export function probationEnd(user: Dates, months: number): string | null {
  if (!user.join_date) return null;
  if (user.confirmation_date) return user.confirmation_date;
  const end = new Date(user.join_date);
  end.setUTCMonth(end.getUTCMonth() + months);
  return end.toISOString().split('T')[0];
}

export function isInProbation(user: Dates, months: number, today = new Date()): boolean {
  const end = probationEnd(user, months);
  return end !== null && istDate(today) < end;
}

export async function probationMonths(
  config: Repository<MasterSlaConfig>,
): Promise<number> {
  const row = await config.findOne({
    where: { config_key: 'probation.duration_months' },
  });
  return row ? parseInt(row.config_value, 10) : 3;
}

/**
 * Days per month after confirmation, floored to the nearest 0.5.
 * Confirmed before the 15th: that month counts. Otherwise the next one.
 */
function monthlyAccrual(confirmed: Date, rate: number, year: number): number {
  if (confirmed.getFullYear() > year) return 0;
  let firstMonth = 0;
  if (confirmed.getFullYear() === year) {
    firstMonth = confirmed.getMonth() + (confirmed.getDate() < 15 ? 0 : 1);
  }
  return Math.floor(Math.max(0, 12 - firstMonth) * rate * 2) / 2;
}

/** Full yearly count, unless master data sets monthly accrual or a tenure. */
export function entitledDays(
  leaveType: MasterLeaveType,
  user: Dates,
  year: number,
  months: number,
  today = new Date(),
): number {
  if (leaveType.accrual_type === 'monthly' && leaveType.accrual_rate_per_month) {
    const confirmed = probationEnd(user, months);
    return confirmed
      ? monthlyAccrual(new Date(confirmed), Number(leaveType.accrual_rate_per_month), year)
      : 0;
  }

  if (leaveType.min_tenure_months > 0) {
    if (!user.join_date) return 0;
    const joined = new Date(user.join_date);
    const asOf = year === today.getFullYear() ? today : new Date(year, 0, 1);
    const worked =
      (asOf.getFullYear() - joined.getFullYear()) * 12 +
      (asOf.getMonth() - joined.getMonth());
    return worked >= leaveType.min_tenure_months ? leaveType.annual_days : 0;
  }

  return leaveType.annual_days;
}

/**
 * Gives an active employee a balance for each active leave type they are
 * entitled to and don't have yet for `year`. During probation only types
 * with "probation allowed" are given; the rest follow once it is over.
 * Existing rows are never changed, so counts edited by an admin are kept.
 * Returns the number of rows added.
 */
export async function assignLeaveBalances(
  repos: AssignerRepos,
  userId: string,
  year: number,
): Promise<number> {
  const user = await repos.users.findOne({ where: { id: userId } });
  if (!user || !user.is_active || user.deleted_at) return 0;

  const [types, existing, months] = await Promise.all([
    repos.leaveTypes.find({ where: { is_active: true } }),
    repos.balances.find({ where: { user_id: userId, year } }),
    probationMonths(repos.config),
  ]);
  const assigned = new Set(existing.map((b) => b.leave_type_id));
  const onProbation = isInProbation(user, months);
  const missing = types.filter(
    (t) => !assigned.has(t.id) && (!onProbation || t.probation_allowed),
  );
  if (missing.length === 0) return 0;

  // orIgnore: two requests may assign the same employee at the same time.
  await repos.balances
    .createQueryBuilder()
    .insert()
    .values(
      missing.map((t) => ({
        user_id: userId,
        leave_type_id: t.id,
        year,
        total_days: entitledDays(t, user, year, months),
        used_days: 0,
        pending_days: 0,
      })),
    )
    .orIgnore()
    .execute();

  return missing.length;
}

/** Runs the assignment for every active employee. One failure doesn't stop the rest. */
export async function assignAllLeaveBalances(
  repos: AssignerRepos,
  year: number,
  onError: (userId: string, error: unknown) => void,
): Promise<{ employees: number; created: number }> {
  const users = await repos.users.find({ where: { is_active: true } });
  let created = 0;
  for (const user of users) {
    try {
      created += await assignLeaveBalances(repos, user.id, year);
    } catch (error) {
      onError(user.id, error);
    }
  }
  return { employees: users.length, created };
}
