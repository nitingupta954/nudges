import Image from "next/image";
import Link from "next/link";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { CtaPill } from "@/components/ui/cta-button";
import { cn } from "@/lib/utils";
import { FeatureGrid } from "./feature-grid";
import { MatchBreakdown } from "./match-breakdown";
import { ReferralJourney } from "./referral-journey";

const PILLARS = [
  { title: "Matched to you", text: "Every open role scored against your experience" },
  { title: "Quick to refer", text: "Four short steps, and you can save a draft" },
  { title: "Always visible", text: "Follow each referral until a decision is made" },
  { title: "Recognised", text: "Points, badges and a team leaderboard" },
];

const STEPS = [
  { title: "Join with your work email", text: "It connects you to your company. Then add your skills and past companies, which matching works from." },
  { title: "See the roles that fit your network", text: "Your company's open jobs are ranked, with the reasons shown next to each score." },
  { title: "Get a nudge about who to ask", text: "Specific hints, such as former colleagues from a company the team likes to hire from." },
  { title: "Refer them and follow along", text: "Send a drafted message, submit the referral and watch it move forward." },
];

const ROLES = [
  {
    image: "team", title: "For employees", cta: "Join as an employee", href: "/signup",
    points: ["Jobs ranked by how well they fit your network", "Saved jobs and draft referrals", "Status updates on everyone you refer", "Points, badges and a leaderboard"],
  },
  {
    image: "meeting", title: "For recruiters", cta: "Join as a recruiter", href: "/signup?role=recruiter",
    points: ["Skills and seniority read from the job description", "A drag-and-drop referral board", "Candidates ranked by resume fit", "A funnel from job view to hire"],
  },
];

export const FAQS = [
  { q: "Which jobs can I refer people to?", a: "Open jobs at the company you work for. Your work email decides which company that is, and you can't see other companies' jobs. The people you refer can work anywhere else." },
  { q: "What if a colleague refers the same person?", a: "The first submitted referral for a job counts. A draft doesn't hold a place." },
  {
    q: "How is the match score worked out?",
    a: "Five factors add up to a score out of 100: skills (40%), past companies (20%), industry (15%), seniority (15%) and location (10%). If the recruiter hasn't named companies they like to hire from, the other four share that 20%. 70 and above is a strong match, 40 to 69 is a possible one.",
  },
  { q: "Can I start a referral and finish it later?", a: "Yes. Save it as a draft. Recruiters can't see it until you submit it." },
  { q: "What does the recruiter see?", a: "The candidate's details, how you know them, your note and the resume analysis if you add a resume. Only recruiters at your company and administrators can open a referral." },
  { q: "Do you keep the resume file?", a: "No. The text is read and the extracted details are kept with the referral. The file itself isn't stored." },
  { q: "Can I withdraw a referral?", a: "Yes, at any time until it reaches a final decision." },
];

/** Photo filling its box, darkened so white text on top stays readable. */
function PhotoBackground({ image, sizes, overlay }: { image: string; sizes: string; overlay: string }) {
  return (
    <>
      <Image src={`/images/${image}.jpg`} alt="" fill sizes={sizes} className="-z-20 object-cover transition-transform duration-500 group-hover:scale-105" />
      <div className={cn("absolute inset-0 -z-10", overlay)} />
    </>
  );
}

const EXAMPLE_REASONS = [
  { label: "Skills", text: "React, TypeScript, GraphQL" },
  { label: "Company", text: "You worked at Shopify, where they hire from" },
  { label: "Level", text: "Senior, like the role" },
];

/** A picture of the product: what a match looks like. */
function ExampleMatch() {
  return (
    <figure className="glass rounded-[1.75rem] p-6 text-foreground shadow-overlay">
      <div className="flex items-start justify-between gap-4 border-b border-ink/10 pb-4">
        <div>
          <p className="font-semibold">Senior Frontend Engineer</p>
          <p className="text-sm text-muted-foreground">San Francisco, closes in 5 days</p>
        </div>
        <p className="text-right leading-none"><span className="font-display text-4xl font-medium">92</span><span className="mt-1 block text-xs text-muted-foreground">out of 100</span></p>
      </div>
      <ul className="divide-y divide-ink/10 text-sm">
        {EXAMPLE_REASONS.map(({ label, text }) => (
          <li key={label} className="flex gap-4 py-3"><span className="w-20 shrink-0 text-muted-foreground">{label}</span><span className="font-medium">{text}</span></li>
        ))}
      </ul>
      <p className="mt-2 rounded-2xl bg-ink px-4 py-3.5 text-sm font-medium text-white">Who was the best engineer on your last team?</p>
      <figcaption className="mt-3 text-xs text-muted-foreground">Example match</figcaption>
    </figure>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] p-5 text-white sm:p-10 lg:p-14">
      <Image src="/images/high-five.jpg" alt="Two colleagues celebrating with a high five across a desk" fill priority sizes="1150px" className="-z-20 object-cover object-[50%_30%]" />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-ink-deep/90 via-ink-deep/55 to-ink-deep/5" />
      <div className="grid items-center gap-10 lg:min-h-[34rem] lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-7 pt-3">
          <h1 className="text-[2.75rem] leading-[1.04] sm:text-6xl lg:text-7xl">
            The right hire is someone you already know.
          </h1>
          <p className="max-w-lg text-lg leading-relaxed text-white/90">
            Nudges matches your company&apos;s open jobs with the people its employees know, suggests who might fit, and tracks every referral through to the hire.
          </p>
          <div className="flex flex-wrap gap-3">
            <CtaPill href="/signup" className="h-13 ps-6 text-base">Start referring</CtaPill>
            <Button asChild size="lg" className="h-13 bg-white text-ink hover:bg-white/90"><Link href="/signup?role=recruiter">Post a job</Link></Button>
          </div>
        </div>
        <ExampleMatch />
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="space-y-6 md:space-y-10">
      <Hero />

      <section aria-label="Why Nudges" className="glass grid divide-ink/10 max-sm:divide-y lg:divide-x rounded-[2rem] p-2 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map(({ title, text }) => (
          <div key={title} className="p-5 lg:px-6">
            <h3 className="font-display text-xl font-medium">{title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>

      <section id="how-it-works" className="grid gap-10 rounded-[2rem] glass p-6 shadow-card sm:p-10 lg:grid-cols-[1fr_1.3fr] lg:p-14">
        <div className="relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-[1.5rem] p-3 text-white">
          <PhotoBackground image="conversation" sizes="(min-width: 1024px) 460px, 90vw" overlay="bg-linear-to-t from-ink-deep/60 to-transparent" />
          <div className="glass-dark rounded-[1.25rem] p-6">
          <h2 className="text-3xl leading-tight md:text-4xl">From open job to a good introduction</h2>
          <p className="mt-3 leading-relaxed text-white/90">Most people would refer someone if they knew which job, which person and what to say. Nudges fills in those three blanks.</p>
          </div>
        </div>
        <ol className="self-center divide-y divide-ink/12">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="flex items-baseline gap-6 py-6 first:pt-0 last:pb-0">
              <span className="w-8 shrink-0 font-display text-4xl font-medium text-brand">{index + 1}</span>
              <div><h3 className="text-lg font-semibold">{title}</h3><p className="mt-1 leading-relaxed text-muted-foreground">{text}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <MatchBreakdown />

      <FeatureGrid />

      <ReferralJourney />

      <section id="roles" className="grid gap-5 lg:grid-cols-2">
        {ROLES.map(({ image, title, points, cta, href }) => (
          <article key={title} className="flex flex-col overflow-hidden rounded-[2rem] glass p-3 shadow-card">
            <div className="relative isolate flex min-h-60 items-end overflow-hidden rounded-[1.5rem] p-3 text-white">
              <PhotoBackground image={image} sizes="(min-width: 1024px) 540px, 90vw" overlay="bg-linear-to-t from-ink-deep/50 to-transparent" />
              <div className="glass-dark flex items-center gap-3 rounded-[1.25rem] px-5 py-3.5">
                <h2 className="text-2xl">{title}</h2>
              </div>
            </div>
            <ul className="mb-8 mt-7 space-y-3 px-4 sm:px-6">
              {points.map((point) => (
                <li key={point} className="border-b border-ink/10 pb-3 last:border-0">{point}</li>
              ))}
            </ul>
            <Button asChild size="lg" className="mx-4 mb-5 mt-auto self-start sm:mx-6"><Link href={href}>{cta}</Link></Button>
          </article>
        ))}
      </section>

      <section id="faqs" className="relative isolate grid overflow-hidden rounded-[2rem] p-3 sm:p-6 lg:grid-cols-[1fr_1.35fr] lg:gap-10">
        <Image src="/images/desk.jpg" alt="" fill sizes="1150px" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-linear-to-br from-ink-deep/90 via-ink-deep/60 to-ink-deep/20" />
        <div className="flex flex-col justify-between gap-8 p-4 pb-8 text-white lg:p-8">
          <div>
            <h2 className="text-balance text-4xl leading-[1.08] md:text-5xl">Before you refer someone</h2>
            <p className="mt-4 max-w-sm text-lg leading-relaxed text-white/90">What happens to their details, who sees them, and how the score works.</p>
          </div>
          <CtaPill href="/signup" className="h-12 self-start ps-6">Create an account</CtaPill>
        </div>
        <div className="divide-y divide-ink/12 rounded-[1.75rem] border border-white/70 bg-card/85 px-5 shadow-overlay backdrop-blur-2xl backdrop-saturate-150 sm:px-8">
          {FAQS.map(({ q, a }, index) => (
            <details key={q} name="faq" open={index === 0} className="group">
              <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium group-open:pb-3">
                {q}
                <CaretDown size={20} className="shrink-0 text-brand transition-transform duration-300 group-open:rotate-180" aria-hidden />
              </summary>
              <p className="max-w-[60ch] pb-6 leading-relaxed text-foreground/80">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
