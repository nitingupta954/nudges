"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PaperPlaneTilt, Sparkle } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/ui/company-logo";
import { LoadError } from "@/components/ui/load-error";
import { MatchScoreRing } from "@/components/ui/match-score-ring";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { JobCard, JobFacts } from "@/features/jobs/components/job-card";
import { SaveJobButton } from "@/features/jobs/components/save-job-button";
import { useJob, useJobSummary, useSimilarJobs } from "@/features/jobs/hooks/use-jobs";
import { MessageComposer } from "@/features/messages/message-composer";
import { NudgeBanner, useNudge } from "@/features/nudges/components/nudge-banner";
import { ReferralWizard } from "@/features/referrals/components/referral-wizard";
import { api, trackEvent } from "@/lib/api";
import { formatMoney, titleCase } from "@/lib/format";
import { useAuth } from "@/features/auth/auth-context";
import { EXPERIENCE_LABELS, MATCH_LABELS } from "@/lib/labels";
import type { Job } from "@/types";

const panel = "glass rounded-[1.5rem] p-6 shadow-card sm:p-8";

const REASON_LABELS: Record<string, string> = {
  skill_match: "Skills", company_overlap: "Past companies", industry_match: "Industry",
  seniority_match: "Seniority", location_match: "Location",
};

function WhoToAsk({ job }: { job: Job }) {
  const { data, isPending, error } = useQuery({
    queryKey: ["contact-insights", job.id],
    queryFn: () =>
      api<{ insights: { roles: string[]; departments: string[]; description: string } }>("/api/jobs/contact-insights", {
        method: "POST",
        body: { jobTitle: job.title, jobDescription: job.description, company: job.company },
      }).then((result) => result.insights),
    staleTime: Infinity,
  });
  if (error) return <LoadError error={error} />;
  if (isPending) return <Skeleton className="h-40 rounded-2xl" />;
  return (
    <div className="space-y-5">
      <p>{data.description}</p>
      {[["Roles to think of", data.roles], ["Teams to think of", data.departments]].map(([label, items]) => (
        <div key={label as string}>
          <h3 className="mb-2 text-sm font-semibold">{label}</h3>
          <ul className="flex flex-wrap gap-2">{(items as string[]).map((item) => <li key={item} className="rounded-full bg-secondary px-4 py-2 text-sm">{item}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}

function JobDetail() {
  const { jobId } = useParams<{ jobId: string }>();
  const params = useSearchParams();
  const company = useAuth().user?.company;
  const { data: job, error, refetch } = useJob(jobId);
  const { data: summary } = useJobSummary(jobId);
  const { data: similar } = useSimilarJobs(jobId);
  const { data: nudge } = useNudge(jobId);
  const [referring, setReferring] = useState(params.has("refer"));

  useEffect(() => trackEvent("JOB_VIEWED", jobId), [jobId]);
  useEffect(() => {
    if (referring) trackEvent("REFERRAL_STARTED", jobId);
  }, [referring, jobId]);

  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!job) return <div className="space-y-5"><Skeleton className="h-52 rounded-[2rem]" /><Skeleton className="h-80 rounded-[1.5rem]" /></div>;

  const skills = job.jobTag?.skills ?? [];
  const closed = !job.isActive || Boolean(job.closingDate && new Date(job.closingDate) < new Date());
  const referButton = (
    <Button size="lg" onClick={() => setReferring(true)} disabled={closed}>
      <PaperPlaneTilt weight="duotone" aria-hidden />{closed ? "Closed to referrals" : "Refer someone"}
    </Button>
  );

  return (
    <div className="space-y-6">
      <Link href="/dashboard/member/jobs" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft weight="bold" aria-hidden />All jobs</Link>

      <header className={panel}>
        <div className="flex flex-wrap items-start gap-5">
          <CompanyLogo name={job.company} size="xl" />
          <div className="min-w-60 flex-1">
            <h1 className="text-3xl md:text-4xl">{job.title}</h1>
            <p className="mt-1 text-lg text-muted-foreground">{job.company}{job.experienceLevel && ` · ${EXPERIENCE_LABELS[job.experienceLevel]}`}</p>
            <JobFacts job={job} className="mt-4" />
          </div>
          {job.match && <div className="text-center"><MatchScoreRing score={job.match.score} size={88} strokeWidth={8} /><p className="mt-2 text-xs font-semibold">{MATCH_LABELS[job.match.tier]}</p></div>}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">{referButton}<SaveJobButton job={job} withLabel /></div>
        {company?.referralBonus && !closed && (
          <p className="mt-4 text-sm"><strong className="font-semibold">{formatMoney(company.referralBonus, company.bonusCurrency)} referral bonus</strong> if {company.name} hires the person you refer{company.bonusWaitDays > 0 && `, due ${company.bonusWaitDays} days after the hire`}.</p>
        )}
      </header>

      {nudge && !closed && <NudgeBanner jobId={jobId} nudge={nudge} onAccept={() => setReferring(true)} />}

      <Tabs defaultValue="about">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="about">About the job</TabsTrigger>
          <TabsTrigger value="match">Your match</TabsTrigger>
          <TabsTrigger value="who">Who to ask</TabsTrigger>
          <TabsTrigger value="message">Message</TabsTrigger>
        </TabsList>
        <div className={`${panel} mt-3`}>
          <TabsContent value="about" className="space-y-6">
            {summary && summary.bullets.length > 0 && (
              <div className="rounded-2xl bg-secondary p-5">
                <h2 className="mb-2 flex items-center gap-2 font-sans text-base font-semibold"><Sparkle size={20} weight="duotone" className="text-brand" aria-hidden />In short</h2>
                <ul className="list-disc space-y-1 ps-5">{summary.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
              </div>
            )}
            <p className="max-w-3xl whitespace-pre-wrap leading-relaxed">{job.description}</p>
            {skills.length > 0 && <ul className="flex flex-wrap gap-2">{skills.map((skill) => <li key={skill}><Badge variant="secondary" className="px-3 py-1 text-sm">{titleCase(skill)}</Badge></li>)}</ul>}
          </TabsContent>
          <TabsContent value="match">
            {job.match && job.match.reasons.length > 0 ? (
              <ul className="space-y-5">
                {job.match.reasons.map((reason) => (
                  <li key={reason.type}>
                    <div className="flex justify-between gap-4 text-sm"><span className="font-semibold">{REASON_LABELS[reason.type] ?? titleCase(reason.type.replace(/_/g, " "))}</span><span className="text-muted-foreground">{Math.round(reason.weight * 100)}% of the score</span></div>
                    <div className="my-1.5 h-2.5 rounded-full bg-border"><div className="h-full rounded-full bg-gold" style={{ width: `${reason.score}%` }} /></div>
                    <p className="text-sm text-muted-foreground">{reason.explanation}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Nothing in your profile overlaps with this job yet. <Link href="/dashboard/member/profile" className="font-semibold text-brand hover:underline">Add skills and past companies</Link> to improve your matches.</p>
            )}
          </TabsContent>
          <TabsContent value="who"><WhoToAsk job={job} /></TabsContent>
          <TabsContent value="message"><MessageComposer jobId={jobId} /></TabsContent>
        </div>
      </Tabs>

      {similar && similar.length > 0 && (
        <section className="space-y-4"><h2 className="text-2xl">Similar jobs</h2><div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{similar.slice(0, 3).map((other) => <JobCard key={other.id} job={other} />)}</div></section>
      )}
      <ReferralWizard job={job} open={referring && !closed} onOpenChange={setReferring} nudgeId={nudge?.id} />
    </div>
  );
}

export default function JobDetailPage() {
  return <Suspense><JobDetail /></Suspense>;
}
