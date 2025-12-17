import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/prisma';
import { ValidationError } from '@/server/http/errors';
import { approveUsers, assignCompany } from '@/server/modules/companies/membership.service';
import type { AdminUpdateUsersSchema, AdminUserFiltersSchema } from '@/server/http/validation';

const userSelect = {
  id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true,
  emailVerifiedAt: true, approvedAt: true, company: { select: { id: true, name: true } },
  _count: { select: { referrals: true, createdJobs: true } },
} satisfies Prisma.UserSelect;

/** People an administrator still has to let in. */
const waiting = { approvedAt: null, isActive: true, role: { not: 'ADMIN' } } satisfies Prisma.UserWhereInput;

export async function listUsers(filters: z.output<typeof AdminUserFiltersSchema>) {
  const where: Prisma.UserWhereInput = {
    companyId: filters.companyId,
    ...(filters.status === 'pending' ? waiting : filters.status && { isActive: filters.status === 'active' }),
    ...(filters.search && {
      OR: [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ],
    }),
  };
  if (filters.role) where.AND = { role: filters.role };
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where, select: userSelect, orderBy: { createdAt: 'desc' }, take: filters.limit, skip: filters.offset,
    }),
    prisma.user.count({ where }),
  ]);
  return { users, total };
}

/** Change role, active state or company, or let people in. Admins can't change themselves, so one always remains. */
export async function updateUsers(adminId: string, { ids, role, isActive, companyId, approve }: z.output<typeof AdminUpdateUsersSchema>) {
  if (ids.includes(adminId)) throw new ValidationError("You can't change your own role or deactivate yourself");
  if (approve && companyId === undefined) {
    const without = await prisma.user.findFirst({ where: { id: { in: ids }, companyId: null, role: { not: 'ADMIN' } }, select: { name: true } });
    if (without) throw new ValidationError(`Choose a company for ${without.name} first`);
  }
  const { count } = await prisma.user.updateMany({ where: { id: { in: ids } }, data: { role, isActive } });
  if (companyId !== undefined) await assignCompany(ids, companyId);
  else if (approve) await approveUsers({ id: { in: ids } });
  return { updated: count };
}

/** Platform totals and breakdowns for the admin dashboard. */
export async function getOverview() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [usersByRole, activeUsers, activeJobs, waitingUsers, referralsByStatus, topDomains, recentEvents] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: true }),
    prisma.user.count({ where: { lastLoginAt: { gte: weekAgo } } }),
    prisma.job.count({ where: { isActive: true } }),
    prisma.user.count({ where: waiting }),
    prisma.referral.groupBy({ by: ['status'], where: { status: { not: 'DRAFT' } }, _count: true }),
    prisma.job.groupBy({ by: ['domain'], where: { isActive: true }, _count: true, orderBy: { _count: { domain: 'desc' } }, take: 8 }),
    prisma.event.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, type: true, createdAt: true, user: { select: { name: true } }, job: { select: { title: true } } },
    }),
  ]);
  return {
    usersByRole: usersByRole.map((r) => ({ role: r.role, count: r._count })),
    activeUsers,
    activeJobs,
    waitingUsers,
    referralsByStatus: referralsByStatus.map((r) => ({ status: r.status, count: r._count })),
    topDomains: topDomains.map((d) => ({ domain: d.domain, count: d._count })),
    recentEvents,
  };
}
