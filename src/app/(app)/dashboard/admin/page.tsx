"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { FunnelChart } from "@/components/ui/funnel-chart";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useAiBudget, useEmailStatus, useOverview } from "@/features/admin/use-admin";
import { FunnelReport } from "@/features/analytics/components/funnel-report";
import { timeAgo, titleCase } from "@/lib/format";
import { PIPELINE, STATUS_META } from "@/lib/labels";
import type { ReferralStatus } from "@/types";

const panel = "glass rounded-[1.5rem] p-6 shadow-card";
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const EVENTS: Record<string, string> = {
  LOGIN: "signed in", SIGNUP: "joined", JOB_VIEWED: "viewed", JOB_CREATED: "posted", JOB_SEARCHED: "searched for jobs",
  NUDGE_SHOWN: "was nudged about", NUDGE_CLICKED: "followed a nudge for", REFERRAL_STARTED: "started a referral for",
  REFERRAL_SUBMITTED: "referred someone for", MESSAGE_GENERATED: "wrote a message for", MESSAGE_COPIED: "copied a message for", SHARE_CLICKED: "shared",
};

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section role="status" className="glass rounded-[1.5rem] p-5 shadow-card">
      <h2 className="font-sans text-base font-semibold wrap-break-word">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{children}</p>
    </section>
  );
}

export default function AdminOverview() {
  const { data, error, refetch } = useOverview();
  const { data: ai } = useAiBudget();
  const { data: email } = useEmailStatus();
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-96 rounded-[2rem]" />;

  const count = (status: ReferralStatus) => data.referralsByStatus.find((r) => r.status === status)?.count ?? 0;
  const spent = ai ? Math.min(100, (ai.budget.dailySpend / ai.limits.dailyBudget) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" text="How Nudges is being used." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="People" value={data.usersByRole.reduce((sum, r) => sum + r.count, 0)} description={data.usersByRole.map((r) => `${r.count} ${r.role.toLowerCase()}${r.count === 1 ? "" : "s"}`).join(", ")} />
        <StatCard title="Active this week" value={data.activeUsers} description="Signed in within 7 days" />
        <StatCard title="Open jobs" value={data.activeJobs} />
        <StatCard title="Referrals" value={data.referralsByStatus.reduce((sum, r) => sum + r.count, 0)} />
      </div>
      {data.waitingUsers > 0 && (
        <Link href="/dashboard/admin/users?status=pending" className="glass flex items-center justify-between gap-4 rounded-[1.5rem] p-5 font-semibold shadow-card hover:bg-accent">
          {data.waitingUsers} {data.waitingUsers === 1 ? "person is" : "people are"} waiting to join a company<span className="text-sm text-brand">Review</span>
        </Link>
      )}
      {email && email.state !== "ready" && (
        <Notice title={email.state === "off" ? "Email isn't set up" : `Email isn't working. ${email.reason}`}>
          {email.state === "off" ? "Add BREVO_API_KEY and MAIL_FROM to the .env file, then restart Nudges. " : ""}Until then, new people can&apos;t confirm their address, so approve them yourself, and recruiters have to use their own mail app.
        </Notice>
      )}
      {ai?.status && ai.status.state !== "ready" && (
        <Notice title={ai.status.state === "off" ? "AI is turned off" : `AI isn't working. ${ai.status.reason}`}>
          Resumes, job posts and messages use basic rules for now. Check NVIDIA_API_KEY or OPENAI_API_KEY, and AI_MODEL if the model isn&apos;t offered, in the .env file, then restart Nudges.
        </Notice>
      )}
      {ai?.status?.personalDataOff && (
        <Notice title="AI reads job posts only">NVIDIA&apos;s free keys may not be used with personal data, so resumes and messages use basic rules.</Notice>
      )}
      <FunnelReport />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <section className={panel}><h2 className="mb-5 text-xl">Referrals by status</h2><FunnelChart data={[...PIPELINE, "REJECTED" as const, "WITHDRAWN" as const].map((status) => ({ id: status, label: STATUS_META[status].label, value: count(status) }))} /></section>
          <section className={panel}><h2 className="mb-5 text-xl">Open jobs by industry</h2><FunnelChart data={data.topDomains.map((d) => ({ id: d.domain ?? "none", label: d.domain ? titleCase(d.domain) : "Not set", value: d.count }))} /></section>
          {ai && (
            <section className={panel}>
              <h2 className="text-xl">AI spending today</h2>
              <p className="mt-3 text-3xl font-semibold tabular-nums">{money.format(ai.budget.dailySpend)}</p>
              <p className="text-sm text-muted-foreground">of a {money.format(ai.limits.dailyBudget)} daily limit</p>
              <div className="mt-3 h-2.5 rounded-full bg-border"><div className="h-full rounded-full bg-primary" style={{ width: `${spent}%` }} /></div>
              {ai.platform && <p className="mt-3 text-sm text-muted-foreground">{ai.platform.usage.daily.reduce((sum, d) => sum + d.calls, 0)} AI requests in the last 7 days</p>}
            </section>
          )}
        </div>
        <section className={panel}>
          <div className="flex items-center justify-between"><h2 className="text-xl">Latest activity</h2><Link href="/dashboard/admin/users" className="text-sm font-semibold text-brand hover:underline">Manage users</Link></div>
          <ul className="mt-3 divide-y">
            {data.recentEvents.map((event) => (
              <li key={event.id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <span><strong className="font-semibold">{event.user?.name ?? "Someone"}</strong> {EVENTS[event.type] ?? event.type.toLowerCase().replace(/_/g, " ")}{event.job && ` ${event.job.title}`}</span>
                <time dateTime={event.createdAt} className="shrink-0 text-xs text-muted-foreground">{timeAgo(event.createdAt)}</time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
