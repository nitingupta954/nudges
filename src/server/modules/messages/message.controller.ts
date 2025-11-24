import { requireJob } from '@/server/auth/company-scope';
import type { AuthUser } from '@/server/auth/session';
import { parseBody } from '@/server/http/route';
import { GenerateMessageSchema } from '@/server/http/validation';
import { generateMessage, getMessageTemplates } from './message.service';

export async function generateMessageController(req: Request, user: AuthUser) {
  const { jobId, template, tone, platform, customContext } = await parseBody(req, GenerateMessageSchema);
  await requireJob(jobId, user);
  return generateMessage(user, jobId, { template, tone: tone ?? template ?? 'friendly', platform, context: customContext });
}

export async function getTemplatesController(req: Request) {
  return { templates: await getMessageTemplates(new URL(req.url).searchParams.get('type') ?? undefined) };
}
