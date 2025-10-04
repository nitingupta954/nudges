import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface AuthCardProps {
  page: "login" | "signup";
  title: string;
  text: string;
  /** Large line over the photo */
  headline: string;
  /** What happens next, shown under the headline */
  steps?: string[];
  children: React.ReactNode;
}

const TABS = [
  { page: "login", href: "/login", label: "Sign in" },
  { page: "signup", href: "/signup", label: "Create account" },
];

/** A photo with the form on frosted glass over it. */
export function AuthCard({ page, title, text, headline, steps, children }: AuthCardProps) {
  return (
    <div className="relative isolate grid overflow-hidden rounded-[2rem] p-3 sm:p-6 lg:min-h-[46rem] lg:grid-cols-[1fr_minmax(0,29rem)] lg:gap-10">
      <Image src="/images/team.jpg" alt="" fill priority sizes="1150px" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink-deep/90 via-ink-deep/25 to-ink-deep/5" />
      <aside className="hidden flex-col justify-end p-6 text-white lg:flex">
        <p className="max-w-lg text-balance font-display text-5xl font-medium leading-[1.08]">{headline}</p>
        {steps && (
          <ol className="mt-8 grid max-w-xl grid-cols-3 gap-6">
            {steps.map((step, index) => (
              <li key={step} className="border-t border-white/50 pt-3 text-sm leading-snug"><span className="mb-1 block font-semibold tabular-nums">{index + 1}</span>{step}</li>
            ))}
          </ol>
        )}
      </aside>
      <section className="flex min-h-[45rem] flex-col self-center rounded-[1.75rem] border border-white/70 bg-card/85 p-6 shadow-overlay backdrop-blur-2xl backdrop-saturate-150 sm:p-8">
        <nav aria-label="Account" className="mb-7 grid grid-cols-2 rounded-full bg-ink/8 p-1 text-center text-sm font-semibold">
          {TABS.map((tab) => (
            <Link key={tab.page} href={tab.href} aria-current={tab.page === page ? "page" : undefined} className={cn("rounded-full py-2.5", tab.page === page ? "bg-white shadow-soft" : "text-foreground/75 hover:text-foreground")}>{tab.label}</Link>
          ))}
        </nav>
        <h1 className="text-3xl">{title}</h1>
        <p className="mb-6 mt-1.5 text-foreground/75">{text}</p>
        {/* Same height on both pages, so switching between them moves nothing */}
        <div className="flex flex-1 flex-col">{children}</div>
      </section>
    </div>
  );
}
