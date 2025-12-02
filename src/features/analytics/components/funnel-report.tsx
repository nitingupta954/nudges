"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FunnelChart } from "@/components/ui/funnel-chart";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { change, useFunnel } from "@/features/analytics/use-funnel";
import { cn } from "@/lib/utils";

const PERIODS = [7, 30, 90];
const TILES = [
  { title: "Job views", key: "jobViews" },
  { title: "Nudge clicks", key: "nudgesClicked" },
  { title: "Referrals", key: "referralsSubmitted" },
  { title: "Hires", key: "hiresMade" },
] as const;
const SERIES = [{ key: "views", name: "Views", color: "var(--chart-1)" }, { key: "referrals", name: "Referrals", color: "var(--chart-2)" }];
const day = (value: unknown) => format(parseISO(String(value)), "MMM d");

/** Headline numbers, the funnel and activity over time. */
export function FunnelReport({ jobId }: { jobId?: string }) {
  const [days, setDays] = useState(30);
  const { data, error, refetch } = useFunnel(days, jobId);
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-96 rounded-[1.5rem]" />;
  const { metrics: now, previous } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Performance</h2>
        <div className="glass flex gap-1 rounded-full p-1" role="group" aria-label="Period">
          {PERIODS.map((value) => <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)} className={cn("h-10 rounded-full px-4 text-sm font-semibold", days === value && "bg-ink text-white")}>{value} days</button>)}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {TILES.map(({ key, ...tile }) => {
          const trend = change(now[key], previous[key]);
          return <StatCard key={key} {...tile} value={now[key]} trend={trend} description={trend === undefined ? "No earlier data" : `on the ${days} days before`} />;
        })}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="glass rounded-[1.5rem] p-6 shadow-card">
          <h3 className="mb-5 font-semibold">From view to hire</h3>
          <FunnelChart data={[
            { id: "views", label: "Job views", value: now.jobViews }, { id: "nudges", label: "Nudges shown", value: now.nudgesShown },
            { id: "started", label: "Started", value: now.referralsStarted }, { id: "submitted", label: "Submitted", value: now.referralsSubmitted },
            { id: "hired", label: "Hired", value: now.hiresMade },
          ]} />
        </section>
        <section className="glass rounded-[1.5rem] p-6 shadow-card">
          <h3 className="mb-1 font-semibold">Activity by day</h3>
          <p className="mb-4 flex gap-4 text-xs text-muted-foreground">
            {SERIES.map((item) => <span key={item.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: item.color }} />{item.name}</span>)}
          </p>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={data.series} margin={{ left: -24, right: 4, top: 4 }} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="date" tickFormatter={day} tickLine={false} axisLine={false} minTickGap={32} fontSize={12} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
              <Tooltip labelFormatter={day} contentStyle={{ borderRadius: 14, border: "1px solid var(--border)" }} />
              {SERIES.map((item) => <Area key={item.key} dataKey={item.key} name={item.name} stroke={item.color} fill={item.color} fillOpacity={0.2} strokeWidth={2} />)}
            </AreaChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  );
}
