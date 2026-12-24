"use client";

import { useState } from "react";
import Image from "next/image";
import { DownloadSimple, MagnifyingGlass, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SearchBar } from "@/components/ui/search-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { ReferralBoard } from "@/features/referrals/components/referral-board";
import { ReferralSheet } from "@/features/referrals/components/referral-sheet";
import { useReferralActions, useReferrals } from "@/features/referrals/hooks/use-referrals";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { STATUS_META } from "@/lib/labels";
import type { ReferralStatus } from "@/types";

export default function RecruiterReferrals() {
  const { user } = useAuth();
  const { data, error, refetch } = useReferrals(user?.role === "ADMIN" ? {} : { myJobs: true });
  const { setStatus } = useReferralActions();
  const [search, setSearch] = useState("");
  const [jobId, setJobId] = useState("");
  const [openId, setOpenId] = useState<string>();

  const jobs = [...new Map((data ?? []).map((r) => [r.jobId, r.jobTitle]))];
  const waiting = (data ?? []).filter((r) => ["PENDING", "SUBMITTED", "VIEWED"].includes(r.status)).length;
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
      <section className="relative isolate mb-5 overflow-hidden rounded-[2rem] p-4 text-white sm:p-6">
        <Image src="/images/conversation.jpg" alt="" fill priority sizes="1150px" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-ink-deep/85 to-ink-deep/20" />
        <div className="glass-dark max-w-xl rounded-[1.5rem] p-6 sm:p-7">
          <h1 className="text-3xl md:text-4xl">Referrals</h1>
          <p className="mt-2 text-white/90">{waiting > 0 ? `${waiting} ${waiting === 1 ? "person is" : "people are"} waiting for a first review.` : "Open a card to add notes or email the candidate."}</p>
        </div>
      </section>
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
            {shown.length === 0
              ? <EmptyState icon={MagnifyingGlass} title="Nobody matches" description="Try another name, or show all jobs." action={{ label: "Clear filters", onClick: () => { setSearch(""); setJobId(""); } }} />
              : <ReferralBoard referrals={shown} onOpen={setOpenId} onMove={move} />}
          </>
        )}
      <ReferralSheet referral={data?.find((r) => r.id === openId)} onClose={() => setOpenId(undefined)} />
    </>
  );
}
