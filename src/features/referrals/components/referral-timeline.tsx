import { timeAgo } from "@/lib/format";
import { FINAL_STATUSES, PIPELINE, STATUS_META } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Referral } from "@/types";

/** How far the referral got, as a row of filled steps. */
export function ReferralProgress({ referral }: { referral: Referral }) {
  const { status } = referral;
  const stopped = status === "REJECTED" || status === "WITHDRAWN";
  const reached = stopped
    ? Math.max(0, ...referral.statusHistory.map((entry) => PIPELINE.indexOf(entry.status)))
    : PIPELINE.indexOf(status);
  return (
    <div role="img" aria-label={`${STATUS_META[status].label}, step ${Math.max(0, reached + 1)} of ${PIPELINE.length}`} className="flex gap-1">
      {PIPELINE.map((step, index) => (
        <span key={step} className={cn("h-2 flex-1 rounded-full", index > reached ? "bg-border" : stopped ? "bg-muted-foreground" : FINAL_STATUSES.includes(status) ? "bg-success" : "bg-gold")} />
      ))}
    </div>
  );
}

export function ReferralTimeline({ referral }: { referral: Referral }) {
  const entries = [...referral.activity].reverse();
  return (
    <ol className="space-y-4 border-s-2 border-border ps-5">
      {entries.map((entry, index) => (
        <li key={`${entry.timestamp}-${index}`} className="relative">
          <span className={cn("absolute -left-[27px] top-1.5 size-3 rounded-full ring-4 ring-card", index === 0 ? "bg-gold" : "bg-border")} />
          <p className="text-sm font-medium">{entry.action}</p>
          {entry.details && <p className="text-sm text-muted-foreground">{entry.details}</p>}
          <time dateTime={entry.timestamp} className="text-xs text-muted-foreground">{timeAgo(entry.timestamp)}</time>
        </li>
      ))}
    </ol>
  );
}
