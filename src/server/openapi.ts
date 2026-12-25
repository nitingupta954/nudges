import { z } from 'zod';
import * as schemas from '@/server/http/validation';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Access = 'public' | 'user' | 'member' | 'recruiter' | 'admin' | 'cron';

export interface Endpoint {
  method: Method;
  /** Written as in the App Router, e.g. /api/jobs/[jobId] */
  path: string;
  summary: string;
  access: Access;
  body?: z.ZodType;
  query?: z.ZodType;
}

const e = (method: Method, path: string, summary: string, access: Access, io: Pick<Endpoint, 'body' | 'query'> = {}): Endpoint =>
  ({ method, path: `/api${path}`, summary, access, ...io });

const LoginSchema = z.object({ email: z.email(), password: z.string() });
const jobQuery = z.object({ jobId: z.string() });

/** Every API endpoint. A test fails when a route is missing here or listed but not implemented. */
export const ENDPOINTS: Endpoint[] = [
  e('post', '/auth/login', 'Log in and receive a session cookie', 'public', { body: LoginSchema }),
  e('post', '/auth/signup', 'Create an account', 'public', { body: LoginSchema.extend({ name: z.string(), role: z.enum(['MEMBER', 'RECRUITER']).optional() }) }),
  e('get', '/auth/verify-email', 'Opened from the confirmation email; redirects to the sign-in page', 'public', { query: z.object({ token: z.string() }) }),
  e('post', '/auth/logout', 'Log out', 'public'),

  e('get', '/jobs', 'List your company\'s jobs with filters', 'user', { query: schemas.JobFiltersSchema }),
  e('post', '/jobs', 'Create a job; skills and tags are parsed from the description', 'recruiter', { body: schemas.CreateJobSchema }),
  e('get', '/jobs/[jobId]', 'Get a job', 'user'),
  e('put', '/jobs/[jobId]', 'Update a job (creator or admin)', 'recruiter', { body: schemas.UpdateJobSchema }),
  e('patch', '/jobs/[jobId]', 'Same as PUT', 'recruiter', { body: schemas.UpdateJobSchema }),
  e('delete', '/jobs/[jobId]', 'Delete a job that has no referrals', 'recruiter'),
  e('get', '/jobs/[jobId]/summary', 'AI summary of a job', 'user'),
  e('get', '/jobs/[jobId]/similar', 'Open jobs similar to this one', 'user'),
  e('get', '/jobs/[jobId]/candidates', 'Referred candidates ranked by resume fit', 'recruiter'),
  e('get', '/jobs/[jobId]/referral-nudges', 'Kinds of people the member could refer', 'member'),
  e('put', '/jobs/[jobId]/save', 'Save a job', 'user'),
  e('delete', '/jobs/[jobId]/save', 'Remove a saved job', 'user'),
  e('get', '/jobs/stats', 'Open, closing-soon, good-fit and saved job counts', 'user'),
  e('post', '/jobs/contact-insights', 'Same as /api/ai/contact-insights', 'user', { body: schemas.ContactInsightsSchema }),

  e('get', '/referrals', 'Your referrals; recruiters get the submitted ones at their company', 'user', { query: schemas.ReferralFiltersSchema }),
  e('post', '/referrals', 'Refer someone to a job at your company, or save a draft', 'member', { body: schemas.CreateReferralSchema }),
  e('delete', '/referrals', 'Delete a referral by ?referralId=', 'user', { query: z.object({ referralId: z.string() }) }),
  e('get', '/referrals/[id]', 'Get a referral', 'user'),
  e('delete', '/referrals/[id]', 'Delete a referral (referrer or admin)', 'user'),
  e('put', '/referrals/[id]/status', 'Change status or review notes, or settle the bonus', 'user', { body: schemas.UpdateReferralSchema }),
  e('patch', '/referrals/[id]/status', 'Same as PUT', 'user', { body: schemas.UpdateReferralSchema }),
  e('post', '/referrals/[id]/resume', 'Parse a resume (multipart "resume", or JSON resumeText) and score it', 'user', { body: z.object({ resumeText: z.string() }) }),
  e('get', '/referrals/[id]/resume', 'Parsed resume and match score', 'user'),

  e('post', '/ai/parse-job', 'Extract skills, level and domain from a job description', 'recruiter', { body: schemas.AIJobTextSchema }),
  e('post', '/ai/contact-insights', 'Describe who to look for in your network', 'user', { body: schemas.ContactInsightsSchema }),
  e('post', '/ai/generate-message', 'Write a referral message from free text', 'user', { body: schemas.AIGenerateMessageSchema }),
  e('post', '/ai/summarize', 'Summarize a job description', 'user', { body: schemas.AIJobTextSchema }),
  e('get', '/ai/budget', 'Your AI budget and usage; admins also see platform totals', 'user'),

  e('get', '/matching/score', 'Match score between a member and a job', 'user', { query: schemas.MatchScoreQuerySchema }),
  e('post', '/matching/batch-score', 'Score several members for a job', 'recruiter', { body: schemas.BatchScoreSchema }),
  e('get', '/matching/top-members/[jobId]', 'Best-matching members for a job', 'recruiter', { query: schemas.TopMembersQuerySchema }),

  e('get', '/nudges/personalized', 'The nudge to show a member for a job', 'member', { query: jobQuery }),
  e('post', '/nudges/interactions', 'Record what a member did with a nudge', 'user', { body: schemas.NudgeInteractionSchema }),
  e('get', '/nudges/stats', 'Nudge performance and A/B results', 'user', { query: z.object({ jobId: z.string().optional(), memberId: z.string().optional() }) }),

  e('post', '/messages/generate', 'Write a message about a stored job', 'user', { body: schemas.GenerateMessageSchema }),
  e('get', '/messages/templates', 'Message templates', 'user'),

  e('get', '/users/me', 'Current user', 'user'),
  e('patch', '/users/me', 'Change your name', 'user', { body: schemas.UpdateUserSchema }),
  e('post', '/users/me/verify-email', 'Send the confirmation email again', 'user'),
  e('get', '/users/me/profile', 'Your member profile', 'user'),
  e('put', '/users/me/profile', 'Update your profile; fields you leave out are kept', 'user', { body: schemas.UpdateProfileSchema }),
  e('get', '/users/me/achievements', 'Points, level, streak and badges', 'user'),
  e('put', '/users/password', 'Change password', 'user', { body: schemas.ChangePasswordSchema }),
  e('post', '/users/password', 'Same as PUT', 'user', { body: schemas.ChangePasswordSchema }),
  e('get', '/users/preferences', 'Your preferences', 'user'),
  e('put', '/users/preferences', 'Update preferences', 'user', { body: schemas.UpdateProfileSchema }),
  e('patch', '/users/preferences', 'Same as PUT', 'user', { body: schemas.UpdateProfileSchema }),

  e('get', '/notifications', 'Your notifications', 'user'),
  e('patch', '/notifications', 'Mark notifications as read', 'user', { body: schemas.MarkNotificationsReadSchema }),
  e('delete', '/notifications', 'Clear your notifications', 'user'),
  e('get', '/leaderboard', 'Top referrers for a period', 'user', { query: z.object({ period: z.enum(['week', 'month', 'all']).optional() }) }),

  e('get', '/events', 'Your activity events; admins see everyone', 'user'),
  e('post', '/events', 'Track a browser event', 'user', { body: schemas.CreateEventSchema }),
  e('delete', '/events', 'Delete old events', 'admin', { query: z.object({ olderThanDays: z.number().min(30) }) }),
  e('get', '/analytics/funnel', 'Conversion funnel, previous period and daily series', 'recruiter', { query: schemas.PeriodSchema }),

  e('get', '/email/template', 'Email for a referral status', 'recruiter', { query: schemas.EmailTemplateSchema }),
  e('post', '/email/template', 'Same as GET, for long custom text', 'recruiter', { body: schemas.EmailTemplateSchema }),
  e('post', '/email/send', 'Email a referred candidate', 'recruiter', { body: schemas.SendEmailSchema }),

  e('get', '/admin/overview', 'Platform totals and recent activity', 'admin'),
  e('get', '/admin/email', 'Whether email can be sent, and why not', 'admin'),
  e('get', '/admin/users', 'Search users', 'admin', { query: schemas.AdminUserFiltersSchema }),
  e('patch', '/admin/users', 'Change role, active state or company, or approve people', 'admin', { body: schemas.AdminUpdateUsersSchema }),
  e('get', '/admin/companies', 'Companies with their domains and bonus', 'admin'),
  e('post', '/admin/companies', 'Add a company', 'admin', { body: schemas.CompanySchema }),
  e('patch', '/admin/companies/[id]', 'Change a company', 'admin', { body: schemas.UpdateCompanySchema }),

  e('get', '/cron/job-closing-reminders', 'Daily: remind members, close expired jobs', 'cron'),
  e('get', '/cron/refresh-member-profiles', 'Daily: refresh embeddings and scores', 'cron'),
];

interface JsonSchema {
  properties?: Record<string, unknown>;
  required?: string[];
  [key: string]: unknown;
}

function toJsonSchema(schema: z.ZodType): JsonSchema {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
  return rest as JsonSchema;
}

const ACCESS_TEXT: Record<Access, string> = {
  public: 'No sign-in needed.',
  user: 'Any signed-in user.',
  member: 'Members only.',
  recruiter: 'Recruiters and admins.',
  admin: 'Admins only.',
  cron: 'Requires "Authorization: Bearer $CRON_SECRET".',
};

export function buildOpenApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const { method, path, summary, access, body, query } of ENDPOINTS) {
    const pathParams = [...path.matchAll(/\[(\w+)\]/g)].map(([, name]) => ({
      name, in: 'path', required: true, schema: { type: 'string' },
    }));
    const querySchema = query && toJsonSchema(query);
    const queryParams = Object.entries(querySchema?.properties ?? {}).map(([name, schema]) => ({
      name, in: 'query', required: querySchema?.required?.includes(name) ?? false, schema,
    }));
    const responses: Record<string, { description: string }> = { 200: { description: 'Success' } };
    if (method === 'post') responses[201] = { description: 'Created' };
    if (body || query) responses[400] = { description: 'Validation failed' };
    if (access !== 'public') responses[401] = { description: 'Not signed in' };
    if (['member', 'recruiter', 'admin'].includes(access)) responses[403] = { description: 'Wrong role' };
    responses[429] = { description: 'Rate limit exceeded' };

    (paths[path.replace(/\[(\w+)\]/g, '{$1}')] ??= {})[method] = {
      tags: [path.split('/')[2]],
      summary,
      description: ACCESS_TEXT[access],
      parameters: [...pathParams, ...queryParams],
      ...(body && { requestBody: { required: true, content: { 'application/json': { schema: toJsonSchema(body) } } } }),
      security: access === 'public' ? [] : access === 'cron' ? [{ bearerAuth: [] }] : [{ cookieAuth: [] }, { bearerAuth: [] }],
      responses,
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Nudges API', version: '1.0.0' },
    servers: [{ url: '/' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'auth_token' },
      },
    },
    paths,
  };
}
