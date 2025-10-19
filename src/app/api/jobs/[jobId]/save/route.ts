import { requireJob } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { prisma } from "@/server/db/prisma";

type Params = { jobId: string };

export const PUT = authedRoute<Params>("WRITE", async (_req, user, { jobId }) => {
  await requireJob(jobId, user);
  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId: user.id, jobId } },
    create: { userId: user.id, jobId },
    update: {},
  });
  return { saved: true };
});

export const DELETE = authedRoute<Params>("WRITE", async (_req, user, { jobId }) => {
  await prisma.savedJob.deleteMany({ where: { userId: user.id, jobId } });
  return { saved: false };
});
