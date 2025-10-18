import Link from "next/link";
import { Clock, CurrencyDollar, MapPin, Sparkle, UsersThree } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/ui/company-logo";
import { MatchScoreRing } from "@/components/ui/match-score-ring";
import { closingLabel, formatSalary, jobLocation, titleCase } from "@/lib/format";
import { MATCH_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Job } from "@/types";
import { SaveJobButton } from "./save-job-button";

export function JobFacts({ job, className }: { job: Job; className?: string }) {
  const salary = formatSalary(job);
  const closing = closingLabel(job.closingDate);
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground [&>li]:inline-flex [&>li]:items-center [&>li]:gap-1.5", className)}>
      <li><MapPin size={17} weight="duotone" aria-hidden />{jobLocation(job)}</li>
      {salary && <li><CurrencyDollar size={17} weight="duotone" aria-hidden />{salary}</li>}
      {closing && <li className={cn(closing.urgent && "font-semibold text-warning")}><Clock size={17} weight="duotone" aria-hidden />{closing.text}</li>}
      {job.referralCount > 0 && <li><UsersThree size={17} weight="duotone" aria-hidden />{job.referralCount} {job.referralCount === 1 ? "referral" : "referrals"}</li>}
    </ul>
  );
}

export function JobCard({ job }: { job: Job }) {
  const href = `/dashboard/member/jobs/${job.id}`;
  const skills = job.jobTag?.skills ?? [];
  const reason = job.match?.score ? [...job.match.reasons].sort((a, b) => b.score * b.weight - a.score * a.weight)[0] : undefined;

  return (
    <article className="flex h-full flex-col rounded-[1.5rem] border border-border/70 glass p-5 shadow-card transition-shadow hover:shadow-overlay">
      <div className="flex items-start gap-3">
        <CompanyLogo name={job.company} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug"><Link href={href} className="hover:text-brand hover:underline">{job.title}</Link></h3>
          <p className="text-sm text-muted-foreground">{job.company}</p>
        </div>
        <SaveJobButton job={job} />
      </div>
      <JobFacts job={job} className="mt-4" />
      {skills.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {skills.slice(0, 4).map((skill) => <li key={skill}><Badge variant="secondary">{titleCase(skill)}</Badge></li>)}
          {skills.length > 4 && <li><Badge variant="outline">+{skills.length - 4}</Badge></li>}
        </ul>
      )}
      <div className="mt-auto flex items-center gap-3 pt-5">
        {job.match && (
          <>
            <MatchScoreRing score={job.match.score} size={52} strokeWidth={5} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">{MATCH_LABELS[job.match.tier]}</p>
              {reason && <p className="flex items-start gap-1 text-xs text-muted-foreground"><Sparkle size={13} weight="fill" className="mt-0.5 shrink-0 text-gold" aria-hidden /><span className="line-clamp-2">{reason.explanation}</span></p>}
            </div>
          </>
        )}
        <Button asChild size="sm" className="ms-auto"><Link href={`${href}?refer=1`} aria-label={`Refer someone for ${job.title}`}>Refer</Link></Button>
      </div>
    </article>
  );
}

export function JobGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading jobs">
      {Array.from({ length: count }, (_, i) => <div key={i} className="h-64 animate-pulse rounded-[1.5rem] bg-card" />)}
    </div>
  );
}
