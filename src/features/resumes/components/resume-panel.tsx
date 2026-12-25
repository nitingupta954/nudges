"use client";

import { useRef } from "react";
import { UploadSimple } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MatchScoreRing } from "@/components/ui/match-score-ring";
import { Skeleton } from "@/components/ui/skeleton";
import { useReferralActions } from "@/features/referrals/hooks/use-referrals";
import { api, errorMessage } from "@/lib/api";
import { titleCase } from "@/lib/format";
import type { Referral } from "@/types";
import { SkillList } from "./skill-list";

interface ResumeAnalysis {
  parsedResume: {
    summary?: string | null;
    skills: string[];
    experience: { title?: string; company?: string; startDate?: string; endDate?: string; isCurrent?: boolean; description?: string }[];
    education: { degree?: string; field?: string; institution?: string; graduationYear?: string }[];
    certifications: string[];
    totalYearsOfExperience: number;
    currentTitle?: string | null;
    currentCompany?: string | null;
    source: "ai" | "static";
  };
  matchScore: {
    overall: number;
    matchedSkills: string[];
    missingSkills: string[];
    strengths: string[];
    concerns: string[];
    recommendation: string;
  };
}

const FIT: Record<string, string> = { STRONG_FIT: "Strong fit", GOOD_FIT: "Good fit", POTENTIAL_FIT: "Possible fit", NOT_RECOMMENDED: "Weak fit" };
const join = (parts: (string | null | undefined)[], separator = ", ") => parts.filter(Boolean).join(separator);

/** What was read from a candidate's resume, for the person reviewing them. */
export function ResumePanel({ referral }: { referral: Referral }) {
  const analysed = referral.fitScore !== null;
  const { data, error } = useQuery({
    queryKey: ["resume", referral.id],
    queryFn: () => api<ResumeAnalysis>(`/api/referrals/${referral.id}/resume`),
    enabled: analysed,
  });

  return (
    <section aria-label="Resume" className="space-y-5 rounded-2xl bg-muted p-4">
      {!analysed ? <div><h3 className="font-semibold">Resume</h3><p className="mt-1 text-sm text-muted-foreground">{referral.referrerName} didn&apos;t add one. Upload it to compare {referral.candidateName} with the job.</p></div>
        : error ? <p className="text-sm text-destructive">The resume details couldn&apos;t be loaded.</p>
        : !data ? <Skeleton className="h-40 rounded-xl" />
        : <Analysis {...data} />}
      <UploadButton referralId={referral.id} label={analysed ? "Upload a newer resume" : "Upload a resume"} />
    </section>
  );
}

function Analysis({ parsedResume: resume, matchScore: match }: ResumeAnalysis) {
  const others = resume.skills.filter((skill) => !match.matchedSkills.some((matched) => matched.toLowerCase() === skill.toLowerCase()));
  const role = join([resume.currentTitle, resume.currentCompany], " at ");
  return (
    <>
      <div className="flex items-center gap-4">
        <MatchScoreRing score={match.overall} size={60} strokeWidth={5} />
        <div>
          <h3 className="font-semibold">{FIT[match.recommendation] ?? "Resume fit"}</h3>
          <p className="text-sm text-muted-foreground">{join([role, resume.totalYearsOfExperience > 0 && `${resume.totalYearsOfExperience} ${resume.totalYearsOfExperience === 1 ? "year" : "years"} of experience`].map((part) => part || null))}</p>
        </div>
      </div>
      {resume.source === "static" && <p className="text-xs text-muted-foreground">Read with basic rules because AI wasn&apos;t available, so details may be missing.</p>}
      {resume.summary && <p className="text-sm leading-relaxed">{resume.summary}</p>}
      <SkillList label="Skills the job asks for" skills={match.matchedSkills} matched />
      <SkillList label="Not found in the resume" skills={match.missingSkills} matched={false} />
      <Points title="Strengths" points={match.strengths} />
      <Points title="Ask about" points={match.concerns} />
      {resume.experience.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">Experience</h4>
          <ol className="space-y-3 text-sm">
            {resume.experience.map((job, i) => (
              <li key={i}>
                <p className="font-medium">{join([job.title, job.company], " at ")}</p>
                <p className="text-xs text-muted-foreground">{join([job.startDate, job.isCurrent ? "Present" : job.endDate], " to ")}</p>
                {job.description && <p className="mt-1 text-muted-foreground">{job.description}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
      {resume.education.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">Education</h4>
          <ul className="space-y-2 text-sm">
            {resume.education.map((item, i) => <li key={i}><p className="font-medium">{join([item.degree, item.field])}</p><p className="text-xs text-muted-foreground">{join([item.institution, item.graduationYear])}</p></li>)}
          </ul>
        </div>
      )}
      <Points title="Certifications" points={resume.certifications} />
      {others.length > 0 && <div><h4 className="mb-1 text-sm font-semibold">Other skills</h4><p className="text-sm text-muted-foreground">{others.map(titleCase).join(", ")}</p></div>}
    </>
  );
}

function Points({ title, points }: { title: string; points: string[] }) {
  if (points.length === 0) return null;
  return <div><h4 className="mb-1 text-sm font-semibold">{title}</h4><ul className="list-disc space-y-1 ps-4 text-sm text-muted-foreground">{points.map((point) => <li key={point}>{point}</li>)}</ul></div>;
}

function UploadButton({ referralId, label }: { referralId: string; label: string }) {
  const { uploadResume } = useReferralActions();
  const input = useRef<HTMLInputElement>(null);
  function upload(file?: File) {
    if (!file) return;
    uploadResume.mutate({ id: referralId, file }, {
      onSuccess: () => void toast.success("Resume read"),
      onError: (error) => void toast.error(errorMessage(error)),
      onSettled: () => { if (input.current) input.current.value = ""; },
    });
  }
  return (
    <div>
      <input ref={input} type="file" accept=".pdf,.docx,.txt" aria-label={label} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      <Button variant="outline" size="sm" disabled={uploadResume.isPending} onClick={() => input.current?.click()}><UploadSimple weight="bold" aria-hidden />{uploadResume.isPending ? "Reading the resume…" : label}</Button>
    </div>
  );
}
