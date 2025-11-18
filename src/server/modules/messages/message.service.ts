/**
 * Message Generator Service
 * Generates personalized referral messages with AI and template support
 */

import { prisma } from '@/server/db/prisma';
import { NotFoundError } from '@/server/http/errors';
import {
  generateReferralMessage as generateAIReferralMessage,
  type MessagePlatform,
  type MessageTone,
} from '@/server/modules/ai/ai.service';

// ============================================
// Types
// ============================================

export interface MessageContext {
  recipientName?: string;
  additionalNotes?: string;
}

export interface GeneratedMessage {
  subject: string;
  body: string;
  shareLinks: {
    whatsapp: string;
    linkedin: string;
    email: string;
  };
}

export interface MessageGeneratorResult {
  message: GeneratedMessage;
  source: 'ai' | 'template' | 'static';
}

// ============================================
// Templates
// ============================================

const TEMPLATES: Record<MessageTone, {
  subject: string;
  body: string;
}> = {
  friendly: {
    subject: 'Know anyone for this {{jobTitle}} role?',
    body: `Hey{{recipientGreeting}},

We have an opening for a {{jobTitle}} at {{company}}, where I work. {{personalContext}}

{{jobHighlight}}

Let me know if anyone comes to mind!

{{jobUrl}}`,
  },
  professional: {
    subject: '{{jobTitle}} opportunity at {{company}}',
    body: `Hi{{recipientGreeting}},

I wanted to share a {{jobTitle}} opportunity at {{company}} that might interest someone in your network.

{{jobHighlight}}

If you know someone who would be a good fit, I'd appreciate the introduction.

Best regards

{{jobUrl}}`,
  },
  casual: {
    subject: '{{company}} is hiring! 👋',
    body: `Hey{{recipientGreeting}}!

Quick heads up - {{company}} is looking for a {{jobTitle}}.

{{personalContext}}

{{jobHighlight}}

Know anyone? 🤔

{{jobUrl}}`,
  },
  enthusiastic: {
    subject: 'Exciting {{jobTitle}} opening at {{company}}!',
    body: `Hi{{recipientGreeting}}!

{{company}} just opened a {{jobTitle}} role and I think it's a fantastic opportunity. {{personalContext}}

{{jobHighlight}}

Who should they be talking to? I'd love an introduction!

{{jobUrl}}`,
  },
};

// ============================================
// Helper Functions
// ============================================

function generateShareLinks(subject: string, body: string, jobUrl: string): GeneratedMessage['shareLinks'] {
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(body)}`,
    linkedin: jobUrl
      ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(jobUrl)}`
      : 'https://www.linkedin.com/messaging/compose/',
    email: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

/**
 * Apply template variables
 */
function applyTemplate(
  template: string,
  variables: Record<string, string>
): string {
  let result = template;
  
  for (const [key, value] of Object.entries(variables)) {
    result = result.replaceAll(`{{${key}}}`, () => value);
  }
  
  // Clean up any unused placeholders
  result = result.replace(/{{[^}]+}}/g, '');
  
  return result.trim();
}

/**
 * Generate personal context based on member-job relationship
 */
function generatePersonalContext(
  memberProfile: {
    skills: string[];
    domains: string[];
  },
  job: {
    company: string;
    domain: string;
  },
  jobSkills: string[]
): string {
  const contexts: string[] = [];

  const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();

  const matchingSkills = memberProfile.skills.filter((skill) => jobSkills.some(same(skill)));
  if (matchingSkills.length > 0) {
    contexts.push(`They need experience with ${matchingSkills.slice(0, 2).join(' and ')}, which made me think of you.`);
  }

  if (memberProfile.domains.some(same(job.domain))) {
    contexts.push(`It's a ${job.domain} role, an area we both know.`);
  }

  return contexts[0] || `I work at ${job.company} and thought of you.`;
}

/**
 * Generate job highlight
 */
function generateJobHighlight(job: {
  title: string;
  company: string;
  location?: string | null;
  isRemote?: boolean;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string;
}): string {
  const highlights: string[] = [];

  if (job.isRemote) {
    highlights.push('Remote-friendly');
  } else if (job.location) {
    highlights.push(`Based in ${job.location}`);
  }

  if (job.salaryMin && job.salaryMax) {
    const currency = job.salaryCurrency || 'USD';
    highlights.push(`${currency} ${job.salaryMin.toLocaleString()}-${job.salaryMax.toLocaleString()}`);
  }

  if (highlights.length > 0) {
    return `Key details: ${highlights.join(' | ')}`;
  }

  return '';
}

// ============================================
// Main Service Functions
// ============================================

export interface GenerateMessageOptions {
  /** Use this fixed template instead of AI */
  template?: MessageTone;
  tone: MessageTone;
  platform: MessagePlatform;
  context?: MessageContext;
}

/**
 * Write a message the member can send to someone in their network.
 * Uses AI unless a template is requested; falls back to a template when AI is unavailable.
 */
export async function generateMessage(
  user: { id: string; name: string },
  jobId: string,
  { template, tone, platform, context }: GenerateMessageOptions
): Promise<MessageGeneratorResult> {
  const [profile, job] = await Promise.all([
    prisma.memberProfile.findUnique({ where: { userId: user.id } }),
    prisma.job.findUnique({ where: { id: jobId }, include: { jobTag: true } }),
  ]);
  if (!job) throw new NotFoundError('Job', jobId);

  const jobSkills = job.jobTag?.skills ?? [];
  // Candidates don't have an account, so only a public job page is worth linking to
  const jobUrl = job.sourceUrl ?? '';
  const personalContext = generatePersonalContext(profile ?? { skills: [], domains: [] }, job, jobSkills);

  let subject: string;
  let body: string;
  let source: MessageGeneratorResult['source'] = 'template';

  if (template) {
    const variables = {
      jobTitle: job.title,
      company: job.company,
      recipientGreeting: context?.recipientName ? ` ${context.recipientName}` : '',
      personalContext,
      jobHighlight: generateJobHighlight(job),
      jobUrl,
    };
    subject = applyTemplate(TEMPLATES[template].subject, variables);
    body = applyTemplate(TEMPLATES[template].body, variables);
  } else {
    const reason = [personalContext, context?.additionalNotes].filter(Boolean).join(' ');
    const generated = await generateAIReferralMessage(
      user.name,
      { title: job.title, company: job.company, skills: jobSkills },
      reason,
      { tone, platform }
    );
    subject = generated.subject;
    body = [generated.body, jobUrl].filter(Boolean).join('\n\n');
    source = generated.source;
  }

  await prisma.event.create({
    data: { type: 'MESSAGE_GENERATED', userId: user.id, jobId, metadata: { source, tone: template ?? tone, platform } },
  });

  return { message: { subject, body, shareLinks: generateShareLinks(subject, body, jobUrl) }, source };
}

export interface MessageTemplateSummary {
  id: string;
  name: string;
  description: string;
  preview: string;
}

const BUILT_IN: MessageTemplateSummary[] = [
  { id: 'friendly', name: 'Friendly', description: 'Warm tone for close contacts', preview: TEMPLATES.friendly.body },
  { id: 'professional', name: 'Professional', description: 'Formal tone for professional networks', preview: TEMPLATES.professional.body },
  { id: 'casual', name: 'Casual', description: 'Light and informal', preview: TEMPLATES.casual.body },
  { id: 'enthusiastic', name: 'Enthusiastic', description: 'Upbeat and energetic', preview: TEMPLATES.enthusiastic.body },
];

/** Built-in templates plus the active ones stored in the database. */
export async function getMessageTemplates(type?: string): Promise<MessageTemplateSummary[]> {
  const stored = await prisma.messageTemplate.findMany({ where: { isActive: true, type }, orderBy: { name: 'asc' } });
  const custom = stored.map((t) => ({ id: t.id, name: t.name, description: t.type, preview: t.body }));
  return type ? [...BUILT_IN.filter((t) => t.id === type.toLowerCase()), ...custom] : [...BUILT_IN, ...custom];
}
