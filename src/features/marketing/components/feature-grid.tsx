import Image from "next/image";
import { cn } from "@/lib/utils";

const chip = "rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-white";
const FUNNEL = [["Views", 100], ["Nudged", 62], ["Referred", 34], ["Hired", 12]] as const;

/** Each feature shows a piece of the product over its photo. */
const FEATURES = [
  {
    id: "parsing", image: "desk", title: "Job posts, understood", wide: true,
    text: "Paste a job description. Skills, seniority and industry come back as tags you can match on.",
    sample: (
      <>
        <p className="text-sm leading-relaxed">“…looking for a <mark className="rounded bg-gold/45 px-1">senior</mark> engineer who knows <mark className="rounded bg-gold/45 px-1">React</mark> and <mark className="rounded bg-gold/45 px-1">TypeScript</mark>, ideally from <mark className="rounded bg-gold/45 px-1">fintech</mark>…”</p>
        <p className="mt-3 flex flex-wrap gap-1.5">{["Senior", "React", "TypeScript", "Fintech"].map((tag) => <span key={tag} className={chip}>{tag}</span>)}</p>
      </>
    ),
  },
  {
    id: "nudges", image: "conversation", title: "A hint about who to ask",
    text: "Each prompt says why you see it: a shared employer, a skill, an industry.",
    sample: <><p className="text-xs text-foreground/70">You used to work at Shopify</p><p className="mt-1 font-semibold leading-snug">Who did you enjoy working with there?</p></>,
  },
  {
    id: "messages", image: "team", title: "The first message, drafted",
    text: "Pick a tone, change what you like, and send it by WhatsApp, LinkedIn or email.",
    sample: <p className="rounded-2xl rounded-bl-md bg-[#dcf5d3] p-3 text-sm leading-relaxed text-[#17301a]">Hi Sam, we have a design role open and I thought of you. Want me to put your name forward?</p>,
  },
  {
    id: "resumes", image: "resume", title: "Resumes, read for you",
    text: "Upload a PDF, Word or text file to see what matches the job and what doesn't.",
    sample: (
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3"><dt>Python, SQL, Airflow</dt><dd className="font-semibold text-success">Found</dd></div>
        <div className="flex justify-between gap-3 border-t border-ink/10 pt-2"><dt>Kubernetes</dt><dd className="font-semibold text-destructive">Not found</dd></div>
      </dl>
    ),
  },
  {
    id: "analytics", image: "analytics", title: "From view to hire", wide: true,
    text: "See where people drop off, for one job or all of them, next to the period before.",
    sample: (
      <dl className="space-y-2">
        {FUNNEL.map(([label, width]) => (
          <div key={label} className="flex items-center gap-3 text-xs"><dt className="w-14">{label}</dt><dd className="flex-1"><span className="block h-3 rounded-full bg-gold" style={{ width: `${width}%` }} /></dd></div>
        ))}
      </dl>
    ),
  },
];

export function FeatureGrid() {
  return (
    <section id="features" className="space-y-8 pt-4">
      <h2 className="max-w-2xl text-balance text-4xl leading-[1.08] md:text-5xl">Everything between a job post and a new colleague</h2>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-6">
        {FEATURES.map(({ id, image, title, text, sample, wide }, index) => (
          <article key={id} id={id} className={cn("glass group flex flex-col rounded-[2rem] p-3 shadow-card", index < 2 ? "lg:col-span-3" : "lg:col-span-2", wide && index > 1 && "md:col-span-2 lg:col-span-2")}>
            <div className="relative isolate flex min-h-72 flex-1 items-end overflow-hidden rounded-[1.5rem] p-3 sm:p-4">
              <Image src={`/images/${image}.jpg`} alt="" fill sizes="(min-width: 1024px) 550px, 95vw" className="-z-10 object-cover transition-transform duration-700 group-hover:scale-105" />
              <div aria-hidden="true" className="w-full max-w-md rounded-[1.25rem] border border-white/70 bg-card/85 p-4 shadow-overlay backdrop-blur-xl backdrop-saturate-150">{sample}</div>
            </div>
            <div className="px-3 pb-4 pt-5 sm:px-4">
              <h3 className="font-display text-2xl font-medium">{title}</h3>
              <p className="mt-1.5 leading-relaxed text-muted-foreground">{text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
