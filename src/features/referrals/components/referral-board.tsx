"use client";

import { useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { initials, timeAgo } from "@/lib/format";
import { RELATION_LABELS, STATUS_META } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Referral, ReferralStatus } from "@/types";

/** Two stages share a column, so the whole board fits on one screen. */
const LANES: { title: string; stages: ReferralStatus[] }[] = [
  { title: "New", stages: ["SUBMITTED", "VIEWED"] },
  { title: "In review", stages: ["UNDER_REVIEW", "SHORTLISTED"] },
  { title: "Interviews", stages: ["INTERVIEWING", "OFFERED"] },
  { title: "Decision", stages: ["HIRED", "REJECTED"] },
];

/** The usual next step. Hiring starts a bonus, so that is only done by dragging or from the details. */
const NEXT_STEP: Partial<Record<ReferralStatus, { status: ReferralStatus; label: string }>> = {
  PENDING: { status: "UNDER_REVIEW", label: "Start review" },
  SUBMITTED: { status: "UNDER_REVIEW", label: "Start review" },
  VIEWED: { status: "UNDER_REVIEW", label: "Start review" },
  UNDER_REVIEW: { status: "SHORTLISTED", label: "Shortlist" },
  SHORTLISTED: { status: "INTERVIEWING", label: "Move to interviews" },
  INTERVIEWING: { status: "OFFERED", label: "Mark as offered" },
};

interface ReferralBoardProps {
  referrals: Referral[];
  onOpen: (id: string) => void;
  onMove: (id: string, status: ReferralStatus) => void;
}

export function ReferralBoard({ referrals, onOpen, onMove }: ReferralBoardProps) {
  const [dragged, setDragged] = useState<string>();
  const [over, setOver] = useState<ReferralStatus>();

  const inStage = (status: ReferralStatus) =>
    referrals.filter((r) => r.status === status || (status === "SUBMITTED" && r.status === "PENDING"));

  return (
    <div role="region" aria-label="Referral board" className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-4">
      {LANES.map(({ title, stages }) => (
        <section key={title} aria-label={title} className="glass rounded-[1.75rem] p-3 shadow-card xl:min-h-[30rem]">
          <h2 className="flex items-baseline justify-between px-2 pb-3 pt-1 text-xl">
            {title}
            <span className="font-sans text-sm font-semibold tabular-nums text-muted-foreground">{stages.reduce((sum, status) => sum + inStage(status).length, 0)}</span>
          </h2>
          <div className="space-y-3">
            {stages.map((status) => {
              const cards = inStage(status);
              const { label, color } = STATUS_META[status];
              return (
                <div
                  key={status}
                  onDragOver={(e) => { e.preventDefault(); setOver(status); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(undefined); }}
                  onDrop={(e) => { e.preventDefault(); setOver(undefined); setDragged(undefined); onMove(e.dataTransfer.getData("text/plain"), status); }}
                  className={cn(
                    "rounded-[1.25rem] bg-secondary/45 p-2 transition-colors",
                    dragged && "outline-2 -outline-offset-2 outline-dashed outline-input/60",
                    over === status && "bg-gold/25 outline-solid outline-brand"
                  )}
                >
                  <h3 className="flex min-h-8 items-center gap-2 px-2 text-sm font-medium">
                    <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
                    {label}
                    <span className="ms-auto text-xs tabular-nums text-muted-foreground">{cards.length > 0 ? cards.length : "None"}</span>
                  </h3>
                  {cards.length > 0 && (
                    <ul className="mt-1 space-y-2">
                      {cards.map((referral) => (
                        <ReferralCard
                          key={referral.id} referral={referral} dragging={dragged === referral.id}
                          onOpen={() => onOpen(referral.id)} onMove={(next) => onMove(referral.id, next)}
                          onDragStart={() => setDragged(referral.id)} onDragEnd={() => { setDragged(undefined); setOver(undefined); }}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

interface ReferralCardProps {
  referral: Referral;
  dragging: boolean;
  onOpen: () => void;
  onMove: (status: ReferralStatus) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

function ReferralCard({ referral, dragging, onOpen, onMove, onDragStart, onDragEnd }: ReferralCardProps) {
  const next = NEXT_STEP[referral.status];
  const { fitScore } = referral;
  return (
    <li
      draggable
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", referral.id); e.dataTransfer.effectAllowed = "move"; onDragStart(); }}
      onDragEnd={onDragEnd}
      className={cn("group relative cursor-grab rounded-2xl bg-card p-3.5 shadow-soft transition-shadow hover:shadow-card active:cursor-grabbing", dragging && "opacity-50")}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{initials(referral.candidateName)}</span>
        <div className="min-w-0">
          {/* The button's ::after covers the card, so all of it opens the details */}
          <button type="button" onClick={onOpen} className="block max-w-full truncate rounded-sm text-left font-semibold after:absolute after:inset-0 after:rounded-2xl">{referral.candidateName}</button>
          <p className="text-sm leading-snug text-muted-foreground">{referral.jobTitle}</p>
        </div>
      </div>

      {fitScore !== null && (
        <div className="mt-3 flex items-center gap-2.5 text-xs">
          <span className="text-muted-foreground">Resume fit</span>
          <span aria-hidden className="h-1.5 grow overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${fitScore}%`, background: fitScore >= 70 ? "var(--match-high)" : fitScore >= 40 ? "var(--match-medium)" : "var(--match-low)" }} /></span>
          <span className="font-semibold tabular-nums">{fitScore}</span>
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        From <span className="font-medium text-foreground">{referral.referrerName}</span>
        <span className="block">{RELATION_LABELS[referral.relationType]}, {timeAgo(referral.createdAt)}</span>
      </p>

      {next && (
        <button type="button" onClick={() => onMove(next.status)} aria-label={`${next.label}: ${referral.candidateName}`} className="relative mt-3 flex min-h-10 w-full items-center justify-between rounded-xl bg-secondary px-3.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-gold hover:text-ink">
          {next.label}<ArrowRight size={16} weight="bold" aria-hidden />
        </button>
      )}
    </li>
  );
}
