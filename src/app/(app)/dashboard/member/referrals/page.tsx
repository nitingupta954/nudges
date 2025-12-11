"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CaretDown, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/features/referrals/components/referral-status";
import { ReferralProgress, ReferralTimeline } from "@/features/referrals/components/referral-timeline";
import { useReferralActions, useReferrals } from "@/features/referrals/hooks/use-referrals";
import { errorMessage } from "@/lib/api";
import { formatMoney, shortDate } from "@/lib/format";
import { FINAL_STATUSES, RELATION_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Referral } from "@/types";

const VIEWS = {
  all: { label: "All", test: () => true },
  active: { label: "In progress", test: (r: Referral) => r.status !== "DRAFT" && !FINAL_STATUSES.includes(r.status) },
  drafts: { label: "Drafts", test: (r: Referral) => r.status === "DRAFT" },
  closed: { label: "Finished", test: (r: Referral) => FINAL_STATUSES.includes(r.status) },
};
type View = keyof typeof VIEWS;

function ReferralRow({ referral }: { referral: Referral }) {
  const { setStatus, remove } = useReferralActions();
  const isDraft = referral.status === "DRAFT";
  const onError = (error: unknown) => void toast.error(errorMessage(error));

  return (
    <li className="glass rounded-[1.5rem] p-5 shadow-card sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-sans text-lg font-semibold">{referral.candidateName}</h2><p className="text-sm text-muted-foreground">{referral.jobTitle} at {referral.companyName}</p></div>
        <StatusBadge status={referral.status} />
      </div>
      {!isDraft && <ReferralProgress referral={referral} />}
      {referral.bonus && (
        <p className="mt-4 text-sm">
          <strong className="font-semibold">{formatMoney(referral.bonus.amount, referral.bonus.currency)} bonus</strong>{" "}
          {referral.bonus.paidAt ? `paid on ${shortDate(referral.bonus.paidAt)}` : referral.bonus.dueAt && `due on ${shortDate(referral.bonus.dueAt)}, if they are still at ${referral.companyName}`}
        </p>
      )}
      <details className="group mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand">Details<CaretDown size={14} weight="bold" className="transition-transform group-open:rotate-180" aria-hidden /></summary>
        <div className="grid gap-6 pt-3 sm:grid-cols-2">
          <dl className="space-y-2 text-sm [&_dt]:text-muted-foreground">
            <div><dt>Email</dt><dd className="break-all">{referral.candidateEmail}</dd></div>
            <div><dt>Relationship</dt><dd>{RELATION_LABELS[referral.relationType]}</dd></div>
            <div><dt>Added</dt><dd>{shortDate(referral.createdAt)}</dd></div>
            {referral.fitScore !== null && <div><dt>Resume fit</dt><dd>{referral.fitScore} out of 100</dd></div>}
            {(referral.whyGoodFit || referral.note) && <div><dt>Your note</dt><dd className="whitespace-pre-wrap">{referral.whyGoodFit || referral.note}</dd></div>}
          </dl>
          <ReferralTimeline referral={referral} />
        </div>
      </details>
      {!FINAL_STATUSES.includes(referral.status) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {isDraft ? (
            <>
              <Button size="sm" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: referral.id, status: "SUBMITTED" }, { onError, onSuccess: () => void toast.success("Referral sent to the recruiter") })}>Submit referral</Button>
              <ConfirmButton title="Delete this draft?" text={`Your draft for ${referral.candidateName} will be removed.`} action="Delete draft" onConfirm={() => remove.mutate(referral.id, { onError })}>Delete draft</ConfirmButton>
            </>
          ) : (
            <ConfirmButton title="Withdraw this referral?" text={`The recruiter will no longer consider ${referral.candidateName} through your referral. You can't undo this.`} action="Withdraw referral" onConfirm={() => setStatus.mutate({ id: referral.id, status: "WITHDRAWN" }, { onError, onSuccess: () => void toast.success("Referral withdrawn") })}>Withdraw</ConfirmButton>
          )}
        </div>
      )}
    </li>
  );
}

export default function MemberReferrals() {
  const router = useRouter();
  const { data, error, refetch } = useReferrals();
  const [view, setView] = useState<View>("all");
  const shown = data?.filter(VIEWS[view].test) ?? [];
  const browse = { label: "Browse jobs", onClick: () => router.push("/dashboard/member/jobs") };

  return (
    <>
      <PageHeader title="Your referrals" text="Everyone you have put forward, and where they are now." />
      {error ? <LoadError error={error} onRetry={() => void refetch()} />
        : !data ? <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-[1.5rem]" />)}</div>
        : data.length === 0 ? <EmptyState icon={PaperPlaneTilt} title="No referrals yet" description="Find a job that suits someone you know, then put them forward." action={browse} />
        : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter referrals">
              {(Object.keys(VIEWS) as View[]).map((key) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={cn("h-11 rounded-full px-4 text-sm font-medium", view === key ? "bg-ink text-white" : "glass hover:bg-accent")}>
                  {VIEWS[key].label} <span className="tabular-nums opacity-75">{data.filter(VIEWS[key].test).length}</span>
                </button>
              ))}
            </div>
            {shown.length === 0 ? <p className="glass rounded-[1.5rem] p-8 text-center text-muted-foreground">Nothing here.</p> : <ul className="space-y-4">{shown.map((referral) => <ReferralRow key={referral.id} referral={referral} />)}</ul>}
          </div>
        )}
    </>
  );
}
