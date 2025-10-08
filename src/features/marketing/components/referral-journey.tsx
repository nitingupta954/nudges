"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const STAGES = ["Submitted", "Shortlisted", "Interviewing", "Hired"];
const UPDATES = [
  "Your referral for Priya is with the recruiter",
  "Priya made the shortlist",
  "Priya has a first interview on Tuesday",
  "Priya got the job. Thank you for the introduction",
];
/** People who stay where they are while Priya moves */
const OTHERS = [
  [{ name: "Tom Baker", job: "Backend Engineer" }, { name: "Aisha Khan", job: "Data Analyst" }],
  [{ name: "Nora Klein", job: "Product Designer" }],
  [{ name: "Leo Martins", job: "Backend Engineer" }],
  [{ name: "Ana Silva", job: "QA Engineer" }],
];
const STEP_MS = 1400;

function Person({ name, job, lead = false }: { name: string; job: string; lead?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-3.5", lead ? "bg-gold text-ink shadow-overlay" : "bg-white/75 text-foreground")}>
      <p className="text-sm font-semibold">{name}</p>
      <p className={cn("text-xs", lead ? "text-ink/80" : "text-foreground/70")}>{job}</p>
      {lead && <p className="mt-2.5 border-t border-ink/20 pt-2 text-xs font-medium">Referred by you</p>}
    </div>
  );
}

/** A small referral board. One card travels across it once, when the section comes into view. */
export function ReferralJourney() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const still = useReducedMotion();
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!seen || still || !playing || stage === STAGES.length - 1) return;
    const timer = setTimeout(() => setStage(stage + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [seen, still, playing, stage]);

  const goTo = (next: number) => {
    setPlaying(false);
    setStage(next);
  };

  return (
    <section ref={ref} id="pipeline" className="relative isolate overflow-hidden rounded-[2rem] p-4 shadow-card sm:p-8 lg:p-12">
      <Image src="/images/office.jpg" alt="" fill sizes="1150px" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-ink-deep/90 via-ink-deep/65 to-ink-deep/35" />

      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 p-2 text-white">
        <div className="max-w-xl">
          <h2 className="text-balance text-4xl leading-[1.08] md:text-5xl">Follow them all the way to day one</h2>
          <p className="mt-4 text-lg leading-relaxed text-white/90">Recruiters move your candidate across the board. You get a note each time, so you never have to ask.</p>
        </div>
        <div className="h-19 w-full max-w-sm" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={stage} initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="rounded-2xl border border-white/60 bg-card/90 px-5 py-3.5 text-foreground shadow-overlay backdrop-blur-xl">
              <p className="text-xs text-foreground/70">Nudges, just now</p>
              <p className="text-sm font-semibold">{UPDATES[stage]}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {STAGES.map((label, index) => (
          <div key={label} className={cn("min-h-56 rounded-[1.5rem] border p-3 backdrop-blur-xl transition-colors duration-500 lg:min-h-80", index === stage ? "border-gold/80 bg-white/40" : "border-white/30 bg-white/20")}>
            <button type="button" aria-pressed={index === stage} onClick={() => goTo(index)} className="mb-2 flex min-h-11 w-full items-center justify-between rounded-xl px-2 text-left text-sm font-semibold text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.7)] focus-visible:outline-gold">
              {label}<span className="tabular-nums">{OTHERS[index].length + (index === stage ? 1 : 0)}</span>
            </button>
            <div className="space-y-2.5">
              {index === stage && (
                <motion.div layoutId="priya" className="relative z-10" transition={{ type: "spring", stiffness: 170, damping: 24 }}>
                  <Person name="Priya Patel" job="Frontend Engineer" lead />
                </motion.div>
              )}
              {OTHERS[index].map((person) => <motion.div key={person.name} layout={still ? false : "position"}><Person {...person} /></motion.div>)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between gap-4 px-2 text-sm text-white">
        <p>Example board. The full one also shows viewed, under review and offered.</p>
        <button type="button" onClick={() => { setStage(0); setPlaying(true); }} className="min-h-11 shrink-0 font-semibold underline underline-offset-4 focus-visible:outline-gold">Play again</button>
      </div>
    </section>
  );
}
