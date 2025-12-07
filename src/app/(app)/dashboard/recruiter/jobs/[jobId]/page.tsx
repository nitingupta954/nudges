"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, PencilSimple } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/ui/company-logo";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FunnelReport } from "@/features/analytics/components/funnel-report";
import { useAuth } from "@/features/auth/auth-context";
import { JobFacts } from "@/features/jobs/components/job-card";
import { JobFormDialog } from "@/features/jobs/components/job-form-dialog";
import { useJob, useJobActions } from "@/features/jobs/hooks/use-jobs";
import { ReferralSheet } from "@/features/referrals/components/referral-sheet";
import { useReferrals } from "@/features/referrals/hooks/use-referrals";
import { CandidateRanking } from "@/features/resumes/components/candidate-ranking";
import { errorMessage } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { EXPERIENCE_LABELS } from "@/lib/labels";

export default function RecruiterJobDetail() {
  const { jobId } = useParams<{ jobId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: job, error, refetch } = useJob(jobId);
  const { data: referrals } = useReferrals({ jobId });
  const { update, remove } = useJobActions();
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<string>();

  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!job) return <Skeleton className="h-96 rounded-[2rem]" />;
  const canEdit = user?.role === "ADMIN" || user?.id === job.createdById;
  const onError = (err: unknown) => void toast.error(errorMessage(err));

  return (
    <div className="space-y-6">
      <Link href="/dashboard/recruiter/jobs" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft weight="bold" aria-hidden />All jobs</Link>
      <header className="glass rounded-[2rem] p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start gap-5">
          <CompanyLogo name={job.company} size="xl" />
          <div className="min-w-60 flex-1">
            <h1 className="text-3xl md:text-4xl">{job.title}</h1>
            <p className="mt-1 text-lg text-muted-foreground">{job.company}{job.experienceLevel && ` · ${EXPERIENCE_LABELS[job.experienceLevel]}`}{!job.isActive && " · Closed"}</p>
            <JobFacts job={job} className="mt-4" />
          </div>
        </div>
        {canEdit && (
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => setEditing(true)}><PencilSimple weight="bold" aria-hidden />Edit</Button>
            <Button variant="outline" disabled={update.isPending} onClick={() => update.mutate({ id: job.id, isActive: !job.isActive }, { onError, onSuccess: () => void toast.success(job.isActive ? "Job closed" : "Job opened") })}>{job.isActive ? "Close job" : "Open job"}</Button>
            <ConfirmButton size="default" variant="ghost" className="text-destructive" title="Delete this job?" text="It will be removed for everyone. Jobs that already have referrals can't be deleted; close them instead." action="Delete job" onConfirm={() => remove.mutate(job.id, { onError, onSuccess: () => router.push("/dashboard/recruiter/jobs") })}>Delete</ConfirmButton>
          </div>
        )}
      </header>
      <Tabs defaultValue="candidates">
        <TabsList><TabsTrigger value="candidates">Candidates</TabsTrigger><TabsTrigger value="performance">Performance</TabsTrigger><TabsTrigger value="details">Description</TabsTrigger></TabsList>
        <TabsContent value="candidates" className="mt-4"><CandidateRanking jobId={jobId} onOpen={setOpenId} /></TabsContent>
        <TabsContent value="performance" className="mt-4"><FunnelReport jobId={jobId} /></TabsContent>
        <TabsContent value="details" className="glass mt-4 space-y-5 rounded-[1.5rem] p-6 shadow-card">
          <p className="max-w-3xl whitespace-pre-wrap leading-relaxed">{job.description}</p>
          <ul className="flex flex-wrap gap-2">{job.jobTag?.skills.map((skill) => <li key={skill}><Badge variant="secondary" className="px-3 py-1 text-sm">{titleCase(skill)}</Badge></li>)}</ul>
        </TabsContent>
      </Tabs>
      <JobFormDialog key={job.id} job={job} open={editing} onOpenChange={setEditing} />
      <ReferralSheet referral={referrals?.find((r) => r.id === openId)} onClose={() => setOpenId(undefined)} />
    </div>
  );
}
