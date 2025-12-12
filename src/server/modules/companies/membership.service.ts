import type { Prisma } from "@/generated/prisma/client";
import { signEmailToken, verifyEmailToken } from "@/server/auth/jwt";
import { prisma } from "@/server/db/prisma";
import { ValidationError } from "@/server/http/errors";
import { isEmailConfigured, sendEmail } from "@/server/modules/email/email.service";
import { notify } from "@/server/modules/notifications/notification.service";

/** Anyone can have one of these, so they never say where someone works. */
const PERSONAL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "yahoo.co.in",
  "yahoo.co.uk", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "pm.me",
  "gmx.com", "gmx.net", "mail.com", "zoho.com", "yandex.com", "rediffmail.com", "qq.com", "163.com",
]);

export const emailDomain = (email: string) => email.trim().toLowerCase().split("@").at(-1) ?? "";
export const isPersonalDomain = (domain: string) => PERSONAL_DOMAINS.has(domain);

export async function findCompanyForEmail(email: string) {
  const match = await prisma.companyDomain.findUnique({ where: { domain: emailDomain(email) }, include: { company: true } });
  return match?.company ?? null;
}

/**
 * Let people into the company they are assigned to. Their profile shows the company's
 * name, and scores for a former company's jobs are dropped.
 */
export async function approveUsers(where: Prisma.UserWhereInput): Promise<number> {
  const people = await prisma.user.findMany({
    where: { AND: [where, { approvedAt: null, companyId: { not: null }, role: { not: "ADMIN" } }] },
    select: { id: true, role: true, company: { select: { name: true } } },
  });
  for (const person of people) {
    await prisma.$transaction([
      prisma.user.update({ where: { id: person.id }, data: { approvedAt: new Date() } }),
      prisma.memberProfile.updateMany({ where: { userId: person.id }, data: { currentCompany: person.company!.name } }),
      prisma.matchScore.deleteMany({ where: { member: { userId: person.id } } }),
    ]);
    await notify({
      userId: person.id,
      type: "ACCESS_APPROVED",
      title: `Welcome to ${person.company!.name}`,
      message: person.role === "RECRUITER" ? "You can post jobs and review referrals now." : "You can see your company's open jobs and refer people now.",
      link: "/dashboard",
    });
  }
  return people.length;
}

/** Email a link that proves the address is theirs. */
export async function sendVerificationEmail(user: { id: string; name: string; email: string }) {
  const link = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/auth/verify-email?token=${await signEmailToken(user.id)}`;
  return sendEmail(
    user.email,
    "Confirm your work email",
    `Hi ${user.name},\n\nOpen this link to confirm your work email for Nudges:\n${link}\n\nIt works for 24 hours. If you didn't sign up, ignore this email.`
  );
}

/** After signup: confirm the address by email where possible, and tell the administrators. */
export async function requestAccess(
  user: { id: string; name: string; email: string; role: string },
  company: { name: string } | null
): Promise<void> {
  if (isEmailConfigured()) await sendVerificationEmail(user);
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
  for (const { id } of admins) {
    await notify({
      userId: id,
      type: "ACCESS_REQUEST",
      title: `${user.name} wants to join`,
      message: `${user.email}, as ${user.role === "RECRUITER" ? "a recruiter" : "an employee"} at ${company?.name ?? "a company we don't know yet"}`,
      link: "/dashboard/admin/users?status=pending",
    });
  }
}

/**
 * Confirm an address from an emailed link. A confirmed work address is enough for an
 * employee; recruiters see candidates' details, so an administrator lets them in.
 */
export async function confirmEmail(token: string): Promise<boolean> {
  const userId = await verifyEmailToken(token);
  if (!userId) return false;
  const { count } = await prisma.user.updateMany({ where: { id: userId, isActive: true }, data: { emailVerifiedAt: new Date() } });
  if (count === 0) return false;

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const company = await findCompanyForEmail(user.email);
  if (company && company.id === user.companyId) await approveUsers({ id: userId, role: "MEMBER" });
  return true;
}

/** Move people to a company (or out of any) and let them in, as decided by an administrator. */
export async function assignCompany(userIds: string[], companyId: string | null): Promise<void> {
  if (companyId && !(await prisma.company.findUnique({ where: { id: companyId } }))) throw new ValidationError("That company doesn't exist");
  await prisma.$transaction([
    prisma.user.updateMany({ where: { id: { in: userIds } }, data: { companyId, approvedAt: null } }),
    prisma.matchScore.deleteMany({ where: { member: { userId: { in: userIds } } } }),
    prisma.memberProfile.updateMany({ where: { userId: { in: userIds } }, data: { currentCompany: null } }),
  ]);
  if (companyId) await approveUsers({ id: { in: userIds } });
}
