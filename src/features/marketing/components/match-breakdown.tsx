import { cn } from "@/lib/utils";

/** The match from the hero, worked out. Weights are the ones the server uses; points add up to 92. */
const FACTORS = [
  { label: "Skills", weight: 40, points: 32, reason: "Four of the five skills match. Testing is missing.", bar: "bg-ink" },
  { label: "Past companies", weight: 20, points: 20, reason: "You worked at Shopify, where this team likes to hire from.", bar: "bg-[#8a4b0f]" },
  { label: "Industry", weight: 15, points: 15, reason: "You know fintech, and so does this job.", bar: "bg-[#c26a0a]" },
  { label: "Seniority", weight: 15, points: 15, reason: "You are senior, like the role.", bar: "bg-gold" },
  { label: "Location", weight: 10, points: 10, reason: "You live in San Francisco, where the job is.", bar: "bg-[#fbd38a]" },
];

export function MatchBreakdown() {
  return (
    <section id="matching" className="glass rounded-[2rem] p-6 shadow-card sm:p-10 lg:p-14">
      <div className="flex flex-wrap items-end justify-between gap-8">
        <div className="max-w-lg">
          <h2 className="text-balance text-4xl leading-[1.08] md:text-5xl">See why it says 92</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">A match is never just a number. Five things are weighed the same way for everyone, and each one tells you what it found.</p>
        </div>
        <p className="font-display text-[6.5rem] font-medium leading-[0.8] tracking-tight sm:text-[9rem]">92<span className="ms-2 font-sans text-base font-normal tracking-normal text-muted-foreground">of 100</span></p>
      </div>

      <div className="mt-10 flex h-14 gap-1 overflow-hidden rounded-2xl" role="img" aria-label="Skills 32 of 40, past companies 20 of 20, industry 15 of 15, seniority 15 of 15, location 10 of 10">
        {FACTORS.map(({ label, weight, points, bar }) => (
          <div key={label} className="h-full bg-[repeating-linear-gradient(135deg,transparent_0_5px,rgb(60_34_6/0.16)_5px_7px)]" style={{ flexGrow: weight, flexBasis: 0 }}>
            <div className={cn("h-full", bar)} style={{ width: `${(points / weight) * 100}%` }} />
          </div>
        ))}
      </div>

      <dl className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
        {FACTORS.map(({ label, weight, points, reason, bar }) => (
          <div key={label}>
            <dt className="flex items-center gap-2 text-sm font-semibold"><span className={cn("size-3 rounded-[4px]", bar)} />{label}</dt>
            <dd className="mt-2"><span className="font-display text-3xl font-medium">{points}</span><span className="text-sm text-muted-foreground"> of {weight}</span></dd>
            <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{reason}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
