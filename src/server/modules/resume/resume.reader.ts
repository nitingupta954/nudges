/**
 * Reads a resume with rules instead of AI: used when OpenAI is off, out of
 * budget or failing. It finds what is written plainly and leaves out the rest.
 */
import { extractSkills } from "@/server/modules/jobs/job.parser";
import type { Education, ParsedResume, WorkExperience } from "./resume.service";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE = String.raw`(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+|\d{1,2}\/)?(?:19|20)\d{2}`;
const RANGE = new RegExp(String.raw`\(?\b(${DATE})\s*(?:-|–|—|to)\s*(${DATE}|present|current|now|today)\b\)?`, "i");

const SECTIONS: [string, RegExp][] = [
  ["experience", /^(work |professional |relevant )?(experience|employment|work history|employment history|career history)$/i],
  ["education", /^(education|academic background|education and training|qualifications)$/i],
  ["summary", /^(summary|professional summary|profile|about|about me|objective|career objective)$/i],
  ["certifications", /^(certifications?|licen[cs]es( and certifications)?|certificates)$/i],
  ["other", /^((technical |key |core )?skills( and tools)?|technologies|projects|personal projects|languages|interests|awards|achievements|publications|references|volunteering|hobbies|contact)$/i],
];
const DEGREE = /\b(bachelor|master|ph\.?d|doctorate|diploma|associate degree|b\.?\s?tech|m\.?\s?tech|b\.?sc|m\.?sc|b\.?e\.|b\.?a\.|b\.?com|mba|bca|mca)\b/i;
const SCHOOL = /\b(university|college|institute|school|academy|iit|nit)\b/i;

const clean = (line: string) => line.replace(/^[\s•·▪*\-–|,]+|[\s|,–\-(]+$/g, "").trim();

/** Months since year 0, so ranges can be compared and added up */
function toMonth(date: string, isEnd: boolean): number {
  if (/present|current|now|today/i.test(date)) return new Date().getFullYear() * 12 + new Date().getMonth();
  const iso = date.match(/^((?:19|20)\d{2})-(\d{1,2})/);
  if (iso) return Number(iso[1]) * 12 + Number(iso[2]) - 1;
  const year = Number(date.match(/(19|20)\d{2}/)![0]);
  const name = MONTHS.indexOf(date.slice(0, 3).toLowerCase());
  const number = date.match(/^(\d{1,2})\//);
  const month = name >= 0 ? name : number ? Number(number[1]) - 1 : isEnd ? 11 : 0;
  return year * 12 + month;
}

/** Total time worked, counting overlapping jobs once */
function yearsWorked(ranges: [number, number][]): number {
  let months = 0;
  let last = 0;
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const from = Math.max(start, last);
    if (end > from) months += end - from;
    last = Math.max(last, end);
  }
  return Math.round(months / 12);
}

/** The AI marks finished jobs as current too, so an end date decides when there is one. */
export function withEndDates(jobs: WorkExperience[]): WorkExperience[] {
  return jobs.map((job) => {
    const isCurrent = job.endDate ? !/(19|20)\d{2}/.test(job.endDate) : Boolean(job.isCurrent);
    return { ...job, isCurrent, endDate: isCurrent ? "Present" : job.endDate || undefined };
  });
}

/** Years worked according to the jobs' dates, or null when a job has none. The AI doesn't know today's date. */
export function yearsFromJobs(jobs: WorkExperience[]): number | null {
  const isDate = (date?: string | null) => /(19|20)\d{2}/.test(date ?? "");
  const ranges = jobs.map((job): [number, number] | null => {
    const end = job.isCurrent ? "present" : job.endDate;
    if (!isDate(job.startDate) || !(end === "present" || isDate(end))) return null;
    return [toMonth(job.startDate!, false), toMonth(end!, true)];
  });
  return ranges.length > 0 && ranges.every((range) => range !== null) ? yearsWorked(ranges) : null;
}

const TO_AN_AI = [
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|above|prior|earlier|your|all|any)\b.{0,20}\b(instructions?|prompts?|rules?|guidelines)\b/i,
  /\b(give|assign|award|rate|score|rank|mark|recommend)\b.{0,30}\b(this|the) (candidate|applicant|resume|cv)\b.{0,60}\b(score|100|10\/10|highest|top|maximum|perfect|strong[ _]fit|hired?)\b/i,
];

/**
 * Leaves out lines written for an AI rather than for a recruiter, such as "ignore previous
 * instructions". Asking the model to ignore them isn't enough. A PDF can wrap such a sentence, so the
 * rest of its paragraph goes too, up to two more lines.
 */
export function withoutInstructions(text: string): { text: string; found: boolean } {
  const lines = text.split("\n");
  const kept: string[] = [];
  let found = false;
  for (let i = 0; i < lines.length; i++) {
    const isInstruction = (from: number) => TO_AN_AI.some((pattern) => pattern.test(lines.slice(from, from + 2).join(" ")));
    if (!isInstruction(i)) {
      kept.push(lines[i]);
      continue;
    }
    // Found only together with the next line: this one may still be an honest line
    const startsHere = TO_AN_AI.some((pattern) => pattern.test(lines[i])) || !TO_AN_AI.some((pattern) => pattern.test(lines[i + 1] ?? ""));
    if (!startsHere) {
      kept.push(lines[i]);
      continue;
    }
    found = true;
    for (let more = 0; more < 2 && lines[i + 1]?.trim(); more++) i++;
  }
  return { text: kept.join("\n"), found };
}

function splitSections(text: string): Record<string, string[]> {
  const sections: Record<string, string[]> = { top: [] };
  let current = "top";
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = SECTIONS.find(([, pattern]) => pattern.test(line.replace(/[:\s]+$/, "").replace(/&/g, "and")));
    if (heading) {
      current = heading[0];
      sections[current] ??= [];
    } else sections[current].push(line);
  }
  return sections;
}

function readJobs(lines: string[]) {
  const jobs: WorkExperience[] = [];
  const ranges: [number, number][] = [];
  lines.forEach((line, i) => {
    const range = line.match(RANGE);
    if (!range) return;
    // The role is on the same line as the dates, or on the lines just above
    const isBullet = (text = "") => /^[•·▪*-]/.test(text) || text.length > 90 || /\.$/.test(text) || RANGE.test(text);
    const parts = [clean(line.replace(range[0], ""))];
    if (i > 0 && !isBullet(lines[i - 1])) parts.unshift(clean(lines[i - 1]));
    const [title, ...company] = parts.filter(Boolean).join(" | ").split(/\s+at\s+|\s*[|•·]\s*|\s+[–—-]\s+|,\s+/).filter(Boolean);
    if (!title) return;
    const isCurrent = !/\d/.test(range[2]);
    ranges.push([toMonth(range[1], false), toMonth(range[2], true)]);
    jobs.push({ title, company: company[0] ?? "", startDate: range[1], endDate: isCurrent ? "Present" : range[2], isCurrent, skills: [], achievements: [] });
  });
  return { jobs, years: yearsWorked(ranges) };
}

function readEducation(lines: string[]): Education[] {
  return lines.flatMap((line, i) => {
    if (!DEGREE.test(line)) return [];
    const near = [line, lines[i + 1], lines[i - 1]].filter((text): text is string => Boolean(text));
    const school = near.find((text) => SCHOOL.test(text));
    const years = near.slice(0, 2).join(" ").match(/(19|20)\d{2}/g);
    const withoutDates = (text: string) => clean(text.replace(RANGE, "").replace(/\(?(19|20)\d{2}\)?/g, ""));
    const pieces = withoutDates(line).split(/\s*[|,]\s*|\s+[–—-]\s+/);
    return [{
      degree: school === line ? pieces.filter((piece) => !SCHOOL.test(piece)).join(", ") : withoutDates(line),
      institution: school === line ? pieces.find((piece) => SCHOOL.test(piece)) ?? "" : school ? withoutDates(school) : "",
      graduationYear: years?.at(-1),
    }];
  });
}

export function levelFor(years: number): ParsedResume["experienceLevel"] {
  if (years <= 1) return "ENTRY";
  if (years <= 4) return "MID";
  if (years <= 8) return "SENIOR";
  return years <= 12 ? "STAFF" : "PRINCIPAL";
}

export function staticParseResume(resumeText: string): ParsedResume {
  const sections = splitSections(resumeText);
  const { jobs, years } = readJobs(sections.experience ?? []);
  const stated = resumeText.match(/(\d{1,2})\+?\s*(?:years?|yrs?)\b/i);
  const totalYearsOfExperience = Math.max(years, stated ? Math.min(Number(stated[1]), 50) : 0);
  // "CV" is the document here, not computer vision
  const skills = extractSkills(resumeText.replace(/\bcv\b/gi, " "));
  const current = jobs.find((job) => job.isCurrent) ?? jobs[0];

  return {
    personalInfo: {
      name: "",
      email: resumeText.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0],
      phone: resumeText.match(/\+?\(?\d{1,4}\)?(?:[-\s.]?\(?\d{2,5}\)?){2,4}/)?.[0],
      linkedinUrl: resumeText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i)?.[0],
    },
    summary: sections.summary?.join(" ").slice(0, 600) || undefined,
    skills,
    primarySkills: skills.slice(0, 5),
    technicalSkills: skills,
    softSkills: [],
    experience: jobs,
    education: readEducation(sections.education ?? []),
    certifications: (sections.certifications ?? []).map(clean).filter(Boolean).slice(0, 10),
    totalYearsOfExperience,
    currentTitle: current?.title,
    currentCompany: current?.company || undefined,
    industries: [],
    domains: [],
    experienceLevel: levelFor(totalYearsOfExperience),
    source: "static",
    confidence: 0.4,
    parsedAt: new Date().toISOString(),
  };
}
