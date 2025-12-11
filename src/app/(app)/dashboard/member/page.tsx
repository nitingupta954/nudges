"use client";

import Image from "next/image";
import Link from "next/link";
import { Briefcase, PaperPlaneTilt } from "@phosphor-icons/react";
import { useAuth } from "@/features/auth/auth-context";
import { useAchievements } from "@/features/gamification/use-achievements";
import { JobCard, JobGridSkeleton } from "@/features/jobs/components/job-card";
import { useJobs, useJobStats } from "@/features/jobs/hooks/use-jobs";
import { ReferralProgress } from "@/features/referrals/components/referral-timeline";
import { StatusBadge } from "@/features/referrals/components/referral-status";
import { useReferrals } from "@/features/referrals/hooks/use-referrals";
import { Button } from "@/components/ui/button";
import { CtaPill } from "@/components/ui/cta-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { StatCard } from "@/components/ui/stat-card";
import { timeAgo } from "@/lib/format";
import { FINAL_STATUSES } from "@/lib/labels";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function MemberHome() {
  const { user, profile } = useAuth();
  const stats = useJobStats();
  const jobs = useJobs({ orderBy: "matchScore", orderDir: "desc", limit: 3 });
  const referrals = useReferrals();
  const { data: achievements } = useAchievements();

  const inProgress = referrals.data?.filter((r) => r.status !== "DRAFT" && !FINAL_STATUSES.includes(r.status)).length;
  const completeness = profile?.profileCompleteness ?? 0;
  const tiles = [
    { title: "Open jobs", value: stats.data?.totalJobs, href: "/dashboard/member/jobs" },
    { title: "Good fits", value: stats.data?.goodFit, href: "/dashboard/member/jobs?goodFit" },
    { title: "Closing this week", value: stats.data?.closingSoon, href: "/dashboard/member/jobs?closingSoon" },
    { title: "Saved jobs", value: stats.data?.saved, href: "/dashboard/member/jobs?saved" },
  ];

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-[2rem] p-4 text-white sm:p-6">
        <Image src="/images/team.jpg" alt="" fill priority sizes="1150px" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-ink-deep/85 to-ink-deep/20" />
        <div className="glass-dark max-w-xl rounded-[1.5rem] p-6 sm:p-8">
          <h1 className="text-3xl md:text-4xl">{greeting()}, {user?.name.split(" ")[0]}</h1>
          <p className="mt-2 text-white/90">
            {inProgress ? `You have ${inProgress} ${inProgress === 1 ? "referral" : "referrals"} in progress.` : `See which open jobs at ${user?.company?.name ?? "your company"} fit the people you know.`}
          </p>
          <CtaPill href="/dashboard/member/jobs" className="mt-6 h-12 ps-6">Find a job to refer for</CtaPill>
        </div>
      </section>

      <section aria-label="Overview" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map(({ href, value, ...tile }) => (
          <Link key={href} href={href} className="rounded-[1.5rem] transition-transform hover:-translate-y-0.5">
            <StatCard {...tile} value={value ?? "–"} className="h-full" />
          </Link>
        ))}
      </section>

      {completeness < 100 && (
        <section className="glass flex flex-wrap items-center gap-5 rounded-[1.5rem] p-6 shadow-card">
          <div className="min-w-56 flex-1">
            <h2 className="font-sans text-lg font-semibold">Your profile is {completeness}% complete</h2>
            <p className="text-sm text-muted-foreground">Matching works from your skills, companies and industries.</p>
            <div className="mt-3 h-2.5 rounded-full bg-border"><div className="h-full rounded-full bg-gold" style={{ width: `${completeness}%` }} /></div>
          </div>
          <Button asChild variant="outline"><Link href="/dashboard/member/profile">Complete profile</Link></Button>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl">Best matches for you</h2>
          <Link href="/dashboard/member/jobs" className="text-sm font-semibold text-brand hover:underline">See all jobs</Link>
        </div>
        {jobs.error ? <LoadError error={jobs.error} onRetry={() => void jobs.refetch()} />
          : !jobs.data ? <JobGridSkeleton count={3} />
          : jobs.data.jobs.length === 0 ? <EmptyState icon={Briefcase} title="No open jobs right now" description="New jobs appear here as soon as a recruiter posts them." />
          : <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{jobs.data.jobs.map((job) => <JobCard key={job.id} job={job} />)}</div>}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="glass rounded-[1.5rem] p-6 shadow-card">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl">Your referrals</h2>
            <Link href="/dashboard/member/referrals" className="text-sm font-semibold text-brand hover:underline">See all</Link>
          </div>
          {referrals.error ? <p className="mt-4 text-sm text-destructive">Your referrals couldn&apos;t be loaded.</p>
            : referrals.data?.length === 0 ? (
              <p className="mt-4 flex items-center gap-3 text-muted-foreground"><PaperPlaneTilt size={24} weight="duotone" aria-hidden />People you refer will show up here.</p>
            ) : (
              <ul className="mt-3 divide-y">
                {referrals.data?.slice(0, 4).map((referral) => (
                  <li key={referral.id} className="py-4 last:pb-0">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div><p className="font-semibold">{referral.candidateName}</p><p className="text-sm text-muted-foreground">{referral.jobTitle} at {referral.companyName} · {timeAgo(referral.createdAt)}</p></div>
                      <StatusBadge status={referral.status} />
                    </div>
                    <ReferralProgress referral={referral} />
                  </li>
                ))}
              </ul>
            )}
        </section>
        {achievements && (
          <section className="brand-gradient rounded-[1.5rem] p-6 text-white shadow-card">
            <h2 className="text-2xl">{achievements.level.name} level</h2>
            <p className="mt-4 text-5xl font-semibold tabular-nums text-gold">{achievements.points}</p>
            <p className="text-sm text-white/85">points</p>
            {achievements.level.next && <p className="mt-4 text-sm text-white/90">{achievements.level.pointsToNext} more to reach {achievements.level.next}</p>}
            <Button asChild className="mt-5 bg-white text-ink hover:bg-white/90"><Link href="/dashboard/member/achievements">View achievements</Link></Button>
          </section>
        )}
      </div>
    </div>
  );
}
