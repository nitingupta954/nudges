"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { CtaPill } from "@/components/ui/cta-button";
import { FunnelReport } from "@/features/analytics/components/funnel-report";
import { useAuth } from "@/features/auth/auth-context";
import { ReferralSheet } from "@/features/referrals/components/referral-sheet";
import { StatusBadge } from "@/features/referrals/components/referral-status";
import { useReferrals } from "@/features/referrals/hooks/use-referrals";
import { timeAgo } from "@/lib/format";

export default function RecruiterDashboard() {
  const { user } = useAuth();
  const { data: referrals, error } = useReferrals({ myJobs: true });
  const [openId, setOpenId] = useState<string>();
  const waiting = referrals?.filter((r) => ["PENDING", "SUBMITTED", "VIEWED"].includes(r.status)) ?? [];

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-[2rem] p-4 text-white sm:p-6">
        <Image src="/images/meeting.jpg" alt="" fill priority sizes="1150px" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-ink-deep/85 to-ink-deep/20" />
        <div className="glass-dark max-w-xl rounded-[1.5rem] p-6 sm:p-8">
          <h1 className="text-3xl md:text-4xl">Hello, {user?.name.split(" ")[0]}</h1>
          <p className="mt-2 text-white/90">{waiting.length > 0 ? `${waiting.length} ${waiting.length === 1 ? "referral is" : "referrals are"} waiting for your review.` : "No referrals are waiting for your review."}</p>
          <CtaPill href="/dashboard/recruiter/jobs?new=1" className="mt-6 h-12 ps-6">Post a job</CtaPill>
        </div>
      </section>

      <section className="glass rounded-[1.5rem] p-6 shadow-card">
        <div className="flex items-center justify-between gap-4"><h2 className="text-2xl">Waiting for you</h2><Link href="/dashboard/recruiter/referrals" className="text-sm font-semibold text-brand hover:underline">Open the board</Link></div>
        {error ? <p className="mt-4 text-sm text-destructive">Referrals couldn&apos;t be loaded.</p>
          : waiting.length === 0 ? <p className="mt-4 flex items-center gap-3 text-muted-foreground"><PaperPlaneTilt size={24} weight="duotone" aria-hidden />New referrals for your jobs show up here.</p>
          : (
            <ul className="mt-2 divide-y">
              {waiting.slice(0, 5).map((referral) => (
                <li key={referral.id}>
                  <button type="button" onClick={() => setOpenId(referral.id)} className="flex min-h-16 w-full flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-3 text-left hover:bg-accent">
                    <span><span className="block font-semibold">{referral.candidateName}</span><span className="text-sm text-muted-foreground">{referral.jobTitle} · from {referral.referrerName}, {timeAgo(referral.createdAt)}</span></span>
                    <StatusBadge status={referral.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
      </section>
      <FunnelReport />
      <ReferralSheet referral={referrals?.find((r) => r.id === openId)} onClose={() => setOpenId(undefined)} />
    </div>
  );
}
