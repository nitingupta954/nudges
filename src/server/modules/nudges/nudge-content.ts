import type { NudgeTemplate, NudgeType } from '@/generated/prisma/client';
import type { MatchScoreResult } from '@/server/modules/matching/matching.service';
import type { NudgeContent } from './nudge-log.service';

/** The running headline experiment. Change the id to start a new one. */
export const HEADLINE_EXPERIMENT = 'nudge-headline-v1';

/** Give each member a stable A/B variant, so they always see the same one. */
export function assignVariant(memberId: string, experimentId: string = HEADLINE_EXPERIMENT): 'A' | 'B' {
  let hash = 0;
  for (const char of `${experimentId}:${memberId}`) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 2 === 0 ? 'A' : 'B';
}

/** Pick the nudge type from the strongest reason the member matches the job. */
export function selectNudgeType(match: Pick<MatchScoreResult, 'tier' | 'reasons'>): NudgeType {
  const has = (type: string) => match.reasons.some((reason) => reason.type === type);
  const signals = ['company_overlap', 'skill_match', 'industry_match'].filter(has);
  if (match.tier === 'HIGH' && signals.length >= 2) return 'PERSONALIZED';
  if (has('company_overlap')) return 'COMPANY_BASED';
  if (has('skill_match')) return 'SKILL_BASED';
  if (has('industry_match')) return 'INDUSTRY_BASED';
  return 'GENERIC';
}

interface NudgeJob {
  title: string;
  company: string;
  domain: string;
  skills: string[];
  /** Companies this team likes to hire from */
  targetCompanies?: string[];
}
interface NudgeMember {
  skills: string[];
  pastCompanies: string[];
  domains: string[];
  industries: string[];
}

const HEADLINES: Record<NudgeType, Record<'A' | 'B', string>> = {
  PERSONALIZED: { A: 'You may know the perfect candidate', B: 'Who comes to mind for {{jobTitle}}?' },
  COMPANY_BASED: { A: 'Your former colleagues could be a great fit', B: 'Who from {{pastCompany}} comes to mind?' },
  SKILL_BASED: { A: 'Your {{skill}} network could help', B: 'Know a great {{skill}} person?' },
  INDUSTRY_BASED: { A: 'Your {{domain}} contacts could be a match', B: 'Who do you know in {{domain}}?' },
  GENERIC: { A: 'Know someone for this role?', B: 'Help {{company}} find a {{jobTitle}}' },
};

const overlap = (a: string[], b: string[]) => {
  const lookup = new Set(b.map((value) => value.toLowerCase()));
  return a.filter((value) => lookup.has(value.toLowerCase()));
};

const TEMPLATE_FIELD: Partial<Record<NudgeType, string>> = {
  COMPANY_BASED: 'pastCompanies',
  SKILL_BASED: 'skills',
  INDUSTRY_BASED: 'domains',
};

/** Build the text of a nudge. A stored template for the matching field replaces the default body. */
export function buildNudgeContent(
  type: NudgeType,
  variant: 'A' | 'B',
  job: NudgeJob,
  member: NudgeMember,
  match: Pick<MatchScoreResult, 'reasons' | 'topInferences'>,
  templates: Pick<NudgeTemplate, 'name' | 'matchField' | 'template' | 'minMatchCount'>[] = []
): { content: NudgeContent; templateUsed?: string } {
  const skills = overlap(member.skills, job.skills);
  const domains = overlap([...member.industries, ...member.domains], [job.domain]);
  const wanted = overlap(member.pastCompanies, job.targetCompanies ?? []);
  const pastCompanies = wanted.length > 0 ? wanted : member.pastCompanies;
  const matches: Record<string, string[]> = { skills, domains, pastCompanies };
  const values: Record<string, string> = {
    jobTitle: job.title,
    company: job.company,
    skill: skills[0] ?? member.skills[0] ?? '',
    skills: skills.slice(0, 3).join(', '),
    domain: domains[0] ?? job.domain,
    domains: domains.slice(0, 3).join(', '),
    pastCompany: pastCompanies[0] ?? '',
    pastCompanies: pastCompanies.slice(0, 2).join(' or '),
  };
  const fill = (text: string) => text.replace(/{{\s*(\w+)\s*}}/g, (_, key) => values[key] ?? '').trim();

  const template = templates.find(
    (t) => t.matchField === TEMPLATE_FIELD[type] && (matches[t.matchField]?.length ?? 0) >= t.minMatchCount
  );
  const body = template
    ? fill(template.template)
    : match.reasons.length > 0
      ? `${match.reasons.slice(0, 2).map((r) => r.explanation).join('. ')}.`
      : `${job.company} is hiring a ${job.title}. Think of people you've worked or studied with.`;

  return {
    content: { headline: fill(HEADLINES[type][variant]), body, cta: 'Refer someone', inferences: match.topInferences },
    templateUsed: template?.name,
  };
}
