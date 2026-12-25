/**
 * Email Service
 * Handles email templates and sending for referral status updates
 */

import { prisma } from '@/server/db/prisma';
import { deliver, isEmailConfigured, type OutgoingEmail } from './email.client';

export { isEmailConfigured };

// ============================================
// Types
// ============================================

export interface EmailTemplate {
  subject: string;
  body: string;
  htmlBody?: string;
}

export interface EmailContext {
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  companyName: string;
  referrerName?: string;
  recruiterName?: string;
  customMessage?: string;
  interviewDate?: string;
  interviewTime?: string;
  interviewLocation?: string;
  offerDetails?: string;
  rejectionReason?: string;
}

export type ReferralStatusEmailType = 
  | 'SUBMITTED'
  | 'VIEWED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'INTERVIEWING'
  | 'OFFERED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';

// ============================================
// Email Templates
// ============================================

const EMAIL_TEMPLATES: Record<ReferralStatusEmailType, (ctx: EmailContext) => EmailTemplate> = {
  SUBMITTED: (ctx) => ({
    subject: `Your referral for ${ctx.jobTitle} at ${ctx.companyName} has been received`,
    body: `Dear ${ctx.candidateName},

Thank you for your interest in the ${ctx.jobTitle} position at ${ctx.companyName}. ${ctx.referrerName ? `You were referred by ${ctx.referrerName}.` : ''}

We have received your application and our team will review it shortly. We will be in touch regarding the next steps.

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  VIEWED: (ctx) => ({
    subject: `Update on your ${ctx.jobTitle} application at ${ctx.companyName}`,
    body: `Dear ${ctx.candidateName},

Good news! Your application for the ${ctx.jobTitle} position at ${ctx.companyName} has been viewed by our hiring team.

We will review your profile and get back to you soon with next steps.

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  UNDER_REVIEW: (ctx) => ({
    subject: `Your application for ${ctx.jobTitle} is under review`,
    body: `Dear ${ctx.candidateName},

Your application for the ${ctx.jobTitle} position at ${ctx.companyName} is currently under detailed review by our hiring team.

We appreciate your patience and will contact you soon with an update.

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  SHORTLISTED: (ctx) => ({
    subject: `Congratulations! You've been shortlisted for ${ctx.jobTitle} at ${ctx.companyName}`,
    body: `Dear ${ctx.candidateName},

Great news! We are pleased to inform you that you have been shortlisted for the ${ctx.jobTitle} position at ${ctx.companyName}.

Our team was impressed with your profile and we would like to move forward with the interview process. We will reach out shortly to schedule an interview at your convenience.

${ctx.customMessage ? `\n${ctx.customMessage}\n` : ''}
Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  INTERVIEWING: (ctx) => ({
    subject: `Interview Scheduled: ${ctx.jobTitle} at ${ctx.companyName}`,
    body: `Dear ${ctx.candidateName},

We are excited to invite you for an interview for the ${ctx.jobTitle} position at ${ctx.companyName}.

${ctx.interviewDate ? `Date: ${ctx.interviewDate}` : ''}
${ctx.interviewTime ? `Time: ${ctx.interviewTime}` : ''}
${ctx.interviewLocation ? `Location/Link: ${ctx.interviewLocation}` : ''}

${ctx.customMessage ? `\nAdditional Information:\n${ctx.customMessage}\n` : ''}
Please confirm your availability by replying to this email. If you need to reschedule, please let us know at least 24 hours in advance.

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  OFFERED: (ctx) => ({
    subject: `Job Offer: ${ctx.jobTitle} at ${ctx.companyName}`,
    body: `Dear ${ctx.candidateName},

Congratulations! We are delighted to extend an offer for the ${ctx.jobTitle} position at ${ctx.companyName}.

${ctx.offerDetails ? `Offer Details:\n${ctx.offerDetails}\n` : ''}
${ctx.customMessage ? `\n${ctx.customMessage}\n` : ''}
Please review the offer and let us know your decision within the next 5 business days. We're excited about the possibility of having you join our team!

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  HIRED: (ctx) => ({
    subject: `Welcome to ${ctx.companyName}!`,
    body: `Dear ${ctx.candidateName},

We are thrilled to welcome you to ${ctx.companyName} as our new ${ctx.jobTitle}!

We're excited to have you join the team. Our HR department will be in touch shortly with onboarding details including your start date, documentation requirements, and first-day logistics.

${ctx.customMessage ? `\n${ctx.customMessage}\n` : ''}
If you have any questions in the meantime, please don't hesitate to reach out.

Welcome aboard!

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  REJECTED: (ctx) => ({
    subject: `Update on your ${ctx.jobTitle} application at ${ctx.companyName}`,
    body: `Dear ${ctx.candidateName},

Thank you for your interest in the ${ctx.jobTitle} position at ${ctx.companyName} and for taking the time to go through our interview process.

After careful consideration, we have decided to move forward with other candidates whose experience more closely matches our current needs.

${ctx.rejectionReason ? `Feedback:\n${ctx.rejectionReason}\n` : ''}
${ctx.customMessage ? `\n${ctx.customMessage}\n` : ''}
We encourage you to apply for other positions at ${ctx.companyName} that match your skills in the future. We wish you the best in your job search.

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),

  WITHDRAWN: (ctx) => ({
    subject: `Application Withdrawal Confirmed: ${ctx.jobTitle} at ${ctx.companyName}`,
    body: `Dear ${ctx.candidateName},

This email confirms that your application for the ${ctx.jobTitle} position at ${ctx.companyName} has been withdrawn as requested.

Thank you for your interest in our company. We hope you'll consider us for future opportunities.

Best regards,
${ctx.recruiterName || 'The Recruitment Team'}
${ctx.companyName}`,
  }),
};

// ============================================
// Service Functions
// ============================================

/**
 * Generate email content for a specific status with context
 */
export function generateStatusEmail(
  status: ReferralStatusEmailType,
  context: EmailContext
): EmailTemplate {
  const templateFn = EMAIL_TEMPLATES[status];
  if (!templateFn) {
    throw new Error(`No email template found for status: ${status}`);
  }
  return templateFn(context);
}

/**
 * The email for a status: an active EmailTemplate row replaces the built-in text.
 */
export async function getStatusEmail(status: ReferralStatusEmailType, context: EmailContext): Promise<EmailTemplate> {
  const override = await prisma.emailTemplate.findFirst({
    where: { scenario: status, isActive: true },
    orderBy: { updatedAt: 'desc' },
  });
  if (!override) return generateStatusEmail(status, context);
  const values = context as unknown as Record<string, string | undefined>;
  const fill = (text: string) => text.replace(/{{\s*(\w+)\s*}}/g, (_, key) => values[key] ?? '');
  return { subject: fill(override.subject), body: fill(override.body) };
}

/**
 * Build mailto link with subject and body
 */
export function buildMailtoLink(
  to: string,
  subject: string,
  body: string,
  cc?: string,
  bcc?: string
): string {
  // URLSearchParams would encode spaces as "+", which mail apps show literally
  const params = Object.entries({ subject, body, cc, bcc })
    .flatMap(([key, value]) => (value ? [`${key}=${encodeURIComponent(value)}`] : []));
  return `mailto:${to}?${params.join('&')}`;
}

/** Plain text as HTML, with anything that looks like markup shown as text. */
export function textToHtml(text: string): string {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return escaped.replace(/\n/g, '<br>');
}

/** Send an email. Failures are returned, because a missed email must not undo what caused it. */
export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  options: Partial<Pick<OutgoingEmail, 'cc' | 'bcc' | 'replyTo' | 'fromName' | 'html'>> = {}
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const messageId = await deliver({ to, subject, text: body, ...options, html: options.html || textToHtml(body) });
    return { success: true, messageId };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to send email:', reason);
    return { success: false, error: reason };
  }
}
