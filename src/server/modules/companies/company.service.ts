import type { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { ConflictError, NotFoundError, ValidationError } from "@/server/http/errors";
import type { CompanySchema, UpdateCompanySchema } from "@/server/http/validation";
import { approveUsers, isPersonalDomain } from "./membership.service";

export async function listCompanies() {
  const companies = await prisma.company.findMany({
    orderBy: { name: "asc" },
    include: {
      domains: { select: { domain: true }, orderBy: { domain: "asc" } },
      _count: { select: { jobs: { where: { isActive: true } }, users: { where: { approvedAt: { not: null } } } } },
    },
  });
  return companies.map(({ domains, _count, ...company }) => ({
    ...company, domains: domains.map((d) => d.domain), people: _count.users, openJobs: _count.jobs,
  }));
}

async function checkDomains(domains: string[], companyId?: string) {
  const personal = domains.find(isPersonalDomain);
  if (personal) throw new ValidationError(`${personal} is a personal email service, so it can't belong to a company`);
  const taken = await prisma.companyDomain.findFirst({
    where: { domain: { in: domains }, ...(companyId && { companyId: { not: companyId } }) },
    include: { company: true },
  });
  if (taken) throw new ConflictError(`${taken.domain} already belongs to ${taken.company.name}`);
}

async function checkName(name: string, companyId?: string) {
  const existing = await prisma.company.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(companyId && { id: { not: companyId } }) } });
  if (existing) throw new ConflictError(`${existing.name} already exists`);
}

/** People who signed up before their company or its domain was added. */
async function claimWaitingPeople(companyId: string, domains: string[]) {
  if (domains.length === 0) return;
  await prisma.user.updateMany({
    where: { companyId: null, role: { not: "ADMIN" }, OR: domains.map((domain) => ({ email: { endsWith: `@${domain}`, mode: "insensitive" as const } })) },
    data: { companyId },
  });
  await approveUsers({
    companyId, role: "MEMBER", emailVerifiedAt: { not: null },
    OR: domains.map((domain) => ({ email: { endsWith: `@${domain}`, mode: "insensitive" as const } })),
  });
}

export async function createCompany({ domains, ...data }: z.output<typeof CompanySchema>) {
  await checkName(data.name);
  await checkDomains(domains);
  const company = await prisma.company.create({ data: { ...data, domains: { create: domains.map((domain) => ({ domain })) } } });
  await claimWaitingPeople(company.id, domains);
  return company;
}

export async function updateCompany(id: string, { domains, ...data }: z.output<typeof UpdateCompanySchema>) {
  if (!(await prisma.company.findUnique({ where: { id } }))) throw new NotFoundError("Company", id);
  if (data.name) await checkName(data.name, id);
  if (domains) await checkDomains(domains, id);

  const company = await prisma.$transaction(async (tx) => {
    if (domains) {
      await tx.companyDomain.deleteMany({ where: { companyId: id, domain: { notIn: domains } } });
      await tx.companyDomain.createMany({ data: domains.map((domain) => ({ domain, companyId: id })), skipDuplicates: true });
    }
    if (data.name) {
      await tx.job.updateMany({ where: { companyId: id }, data: { company: data.name } });
      await tx.memberProfile.updateMany({ where: { user: { companyId: id, approvedAt: { not: null } } }, data: { currentCompany: data.name } });
    }
    return tx.company.update({ where: { id }, data });
  });
  if (domains) await claimWaitingPeople(id, domains);
  return company;
}
