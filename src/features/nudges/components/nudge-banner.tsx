"use client";

import { useQuery } from "@tanstack/react-query";
import { BellRinging, X } from "@phosphor-icons/react";
import { useState } from "react";
import { CtaButton } from "@/components/ui/cta-button";
import { api } from "@/lib/api";

export interface Nudge { id: string; headline: string; body: string; cta: string; inferences: string[] }

export function useNudge(jobId: string) {
  return useQuery({
    queryKey: ["nudge", jobId],
    queryFn: () => api<{ nudge: Nudge | null }>("/api/nudges/personalized", { params: { jobId } }).then((data) => data.nudge),
    // Each request counts as the nudge being shown
    staleTime: Infinity,
  });
}

export function NudgeBanner({ jobId, nudge, onAccept }: { jobId: string; nudge: Nudge; onAccept: () => void }) {
  const [hidden, setHidden] = useState(false);
  const { data } = useQuery({
    queryKey: ["nudge-hints", jobId],
    queryFn: () => api<{ nudges: string[] }>(`/api/jobs/${jobId}/referral-nudges`),
    staleTime: Infinity,
  });
  if (hidden) return null;

  const report = (action: "CLICKED" | "DISMISSED") =>
    void api("/api/nudges/interactions", { method: "POST", body: { jobId, nudgeId: nudge.id, action } }).catch(() => undefined);

  return (
    <section aria-label="Suggestion" className="brand-gradient relative overflow-hidden rounded-[1.75rem] p-6 text-white shadow-card sm:p-8">
      <button type="button" aria-label="Dismiss suggestion" onClick={() => { report("DISMISSED"); setHidden(true); }} className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-white/80 hover:bg-white/15">
        <X size={18} weight="bold" aria-hidden />
      </button>
      <div className="flex gap-4 pe-8">
        <BellRinging size={36} weight="duotone" className="shrink-0 text-gold" aria-hidden />
        <div><h2 className="text-2xl">{nudge.headline}</h2><p className="mt-1 text-white/90">{nudge.body}</p></div>
      </div>
      {data && data.nudges.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {data.nudges.map((hint) => <li key={hint} className="glass-dark rounded-full px-4 py-2 text-sm">{hint}</li>)}
        </ul>
      )}
      <CtaButton className="mt-6" onClick={() => { report("CLICKED"); onAccept(); }}>{nudge.cta}</CtaButton>
    </section>
  );
}
