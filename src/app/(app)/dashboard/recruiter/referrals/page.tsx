"use client";

import { useState } from "react";
import { DownloadSimple, FileText, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SearchBar } from "@/components/ui/search-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { ReferralSheet } from "@/features/referrals/components/referral-sheet";
import { useReferralActions, useReferrals } from "@/features/referrals/hooks/use-referrals";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { timeAgo } from "@/lib/format";
import { REVIEW_STATUSES, STATUS_META } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { ReferralStatus } from "@/types";

const BOARD: ReferralStatus[] = ["SUBMITTED", ...REVIEW_STATUSES];

export default function RecruiterReferrals() {
  const { user } = useAuth();
  const { data, error, refetch } = useReferrals(user?.role === "ADMIN" ? {} : { myJobs: true });
  const { setStatus } = useReferralActions();
  const [search, setSearch] = useState("");
  const [jobId, setJobId] = useState("");
  const [openId, setOpenId] = useState<string>();
  const [over, setOver] = useState<ReferralStatus | null>(null);

  const jobs = [...new Map((data ?? []).map((r) => [r.jobId, r.jobTitle]))];
  const query = search.toLowerCase();
  const moving = setStatus.isPending ? setStatus.variables : undefined;
  const shown = (data ?? [])
    .filter((r) => (!jobId || r.jobId === jobId) && `${r.candidateName} ${r.referrerName} ${r.jobTitle}`.toLowerCase().includes(query))
    // Show a dropped card in its new column while the change is saved
    .map((r) => (moving?.id === r.id && moving.status ? { ...r, status: moving.status } : r));

  function move(id: string, status: ReferralStatus) {
    const referral = data?.find((r) => r.id === id);
    if (!referral || referral.status === status) return;
    if (status === "SUBMITTED") {
      toast.error("A referral can't go back to submitted");
      return;
    }
    setStatus.mutate({ id, status }, {
      onSuccess: () => void toast.success(`${referral.candidateName} moved to ${STATUS_META[status].label.toLowerCase()}`),
      onError: (err) => void toast.error(errorMessage(err)),
    });
  }

  return (
    <>
      <PageHeader title="Referrals" text="Drag a card to change its status, or open it to add notes and email the candidate." />
      {error ? <LoadError error={error} onRetry={() => void refetch()} />
        : !data ? <Skeleton className="h-96 rounded-[1.5rem]" />
        : data.length === 0 ? <EmptyState icon={PaperPlaneTilt} title="No referrals yet" description="When someone refers a candidate for one of your jobs, it appears here." />
        : (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <SearchBar value={search} onSearch={setSearch} placeholder="Search people or jobs" />
              <NativeSelect aria-label="Job" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                <NativeSelectOption value="">All jobs</NativeSelectOption>{jobs.map(([id, title]) => <NativeSelectOption key={id} value={id}>{title}</NativeSelectOption>)}
              </NativeSelect>
              <Button variant="outline" className="ms-auto" disabled={shown.length === 0} onClick={() => downloadCsv("referrals.csv", [["Candidate", "Email", "Job", "Referred by", "Status", "Resume fit", "Date"], ...shown.map((r) => [r.candidateName, r.candidateEmail, r.jobTitle, r.referrerName, STATUS_META[r.status].label, r.fitScore, r.createdAt.slice(0, 10)])])}><DownloadSimple weight="bold" aria-hidden />Export</Button>
            </div>
            <div className="-mx-3 flex gap-4 overflow-x-auto px-3 pb-4 md:-mx-6 md:px-6" tabIndex={0} role="region" aria-label="Referral board">
              {BOARD.map((status) => {
                const cards = shown.filter((r) => r.status === status || (status === "SUBMITTED" && r.status === "PENDING"));
                return (
                  <section
                    key={status} aria-label={STATUS_META[status].label}
                    onDragOver={(e) => { e.preventDefault(); setOver(status); }}
                    onDragLeave={() => setOver(null)}
                    onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData("text/plain"), status); }}
                    className={cn("glass min-h-80 w-72 shrink-0 rounded-[1.5rem] p-3", over === status && "ring-2 ring-gold")}
                  >
                    <h2 className="flex items-center gap-2 px-2 pb-3 pt-1 font-sans text-sm font-semibold"><span className="size-2.5 rounded-full" style={{ background: STATUS_META[status].color }} />{STATUS_META[status].label}<span className="ms-auto text-muted-foreground">{cards.length}</span></h2>
                    <ul className="space-y-3">
                      {cards.map((referral) => (
                        <li key={referral.id}>
                          <button type="button" draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", referral.id); e.dataTransfer.effectAllowed = "move"; }} onClick={() => setOpenId(referral.id)} className="w-full cursor-grab rounded-2xl bg-card p-4 text-left shadow-soft ring-1 ring-border transition-shadow hover:shadow-card active:cursor-grabbing">
                            <span className="block font-semibold">{referral.candidateName}</span>
                            <span className="block text-sm text-muted-foreground">{referral.jobTitle}</span>
                            <span className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span className="truncate">From {referral.referrerName}, {timeAgo(referral.createdAt)}</span>{referral.fitScore !== null && <span className="flex shrink-0 items-center gap-1 font-semibold text-foreground"><FileText size={14} weight="fill" aria-hidden /><span className="sr-only">Resume fit </span>{referral.fitScore}</span>}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </>
        )}
      <ReferralSheet referral={data?.find((r) => r.id === openId)} onClose={() => setOpenId(undefined)} />
    </>
  );
}
