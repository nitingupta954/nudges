"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle, FileText, MinusCircle } from "@phosphor-icons/react";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { MatchScoreRing } from "@/components/ui/match-score-ring";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/features/referrals/components/referral-status";
import { api } from "@/lib/api";
import { titleCase } from "@/lib/format";
import type { ReferralStatus } from "@/types";

interface Candidate {
  referralId: string;
  candidateName: string;
  referrerName: string;
  /** null until a resume has been analysed */
  score: number | null;
  rank: number;
  status: ReferralStatus;
  matchDetails?: { matchedSkills: string[]; missingSkills: string[]; strengths: string[]; concerns: string[] };
}

function SkillList({ label, skills, matched }: { label: string; skills: string[]; matched: boolean }) {
  if (skills.length === 0) return null;
  const SkillIcon = matched ? CheckCircle : MinusCircle;
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>
      <ul className="flex flex-wrap gap-1.5">
        {skills.map((skill) => <li key={skill} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs"><SkillIcon size={14} weight="fill" className={matched ? "text-success" : "text-muted-foreground"} aria-hidden />{titleCase(skill)}</li>)}
      </ul>
    </div>
  );
}

export function CandidateRanking({ jobId, onOpen }: { jobId: string; onOpen: (referralId: string) => void }) {
  const { data, error, refetch } = useQuery({
    queryKey: ["candidates", jobId],
    queryFn: () => api<{ candidates: Candidate[]; stats: { averageScore: number | null; withResume: number } }>(`/api/jobs/${jobId}/candidates`),
  });
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-52 rounded-[1.5rem]" />;
  if (data.candidates.length === 0) return <EmptyState icon={FileText} title="No candidates yet" description="People referred for this job are ranked here by how well their resume fits." />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {data.stats.averageScore !== null ? `Average resume fit is ${Math.round(data.stats.averageScore)} out of 100, from ${data.stats.withResume} ${data.stats.withResume === 1 ? "resume" : "resumes"}.` : "No resumes yet, so candidates can't be ranked by fit."}
      </p>
      <ol className="space-y-4">
        {data.candidates.map((candidate) => (
          <li key={candidate.referralId} className="glass rounded-[1.5rem] p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-4">
              {candidate.score === null ? <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground"><FileText size={26} weight="duotone" aria-hidden /></span> : <MatchScoreRing score={candidate.score} size={56} strokeWidth={5} />}
              <div className="min-w-40 flex-1">
                <button type="button" onClick={() => onOpen(candidate.referralId)} className="text-left font-semibold hover:text-brand hover:underline">{candidate.candidateName}</button>
                <p className="text-sm text-muted-foreground">Referred by {candidate.referrerName}{candidate.score === null && " · no resume"}</p>
              </div>
              <StatusBadge status={candidate.status} />
            </div>
            {candidate.matchDetails && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <SkillList label="Skills they have" skills={candidate.matchDetails.matchedSkills} matched />
                <SkillList label="Skills not found" skills={candidate.matchDetails.missingSkills} matched={false} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
