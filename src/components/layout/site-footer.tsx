import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { LogoMark } from "./logo";

const COLUMNS = [
  {
    title: "Menu",
    links: [
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#features", label: "Features" },
      { href: "/#pipeline", label: "Tracking" },
      { href: "/#roles", label: "Who it's for" },
    ],
  },
  {
    title: "Utilities",
    links: [
      { href: "/#faqs", label: "FAQs" },
      { href: "/login", label: "Sign in" },
      { href: "/signup", label: "Create an account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative isolate mt-6 overflow-hidden rounded-t-[2.5rem] bg-ink-deep text-white">
      <Image src="/images/office.jpg" alt="" fill sizes="100vw" className="-z-20 object-cover object-top opacity-20" />
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-ink-deep/60 via-ink-deep/95 to-ink-deep" />

      <div className="mx-auto max-w-5xl px-5 pb-8 pt-16 md:pt-24">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-4">
            <LogoMark className="size-20 md:size-24" />
            <span className="font-display text-5xl font-medium tracking-tight md:text-7xl">Nudges</span>
          </div>
          <p className="mt-8 text-3xl font-semibold tracking-tight text-balance md:text-5xl">
            Who would <span className="font-display font-normal italic text-gold">you bring in?</span>
          </p>
        </div>

        <div className="relative mt-14 overflow-hidden rounded-3xl glass-dark md:mt-20">
          <div className="bg-grid flex flex-col gap-8 p-7 sm:p-10 md:flex-row md:items-center md:justify-between md:p-14">
            <div>
              <h2 className="font-sans text-2xl font-semibold">Make your first referral</h2>
              <p className="mt-3 max-w-md leading-relaxed text-white/80">Add your background, see which open jobs fit the people you know, and put someone forward.</p>
            </div>
            <Link
              href="/signup"
              className="group inline-flex h-16 shrink-0 items-center gap-6 self-start rounded-full bg-white/12 p-2 ps-7 font-semibold ring-1 ring-white/15 transition-colors hover:bg-gold hover:text-ink focus-visible:outline-gold md:self-auto"
            >
              Get started
              <span className="grid aspect-square h-full place-items-center rounded-full bg-ink-deep text-gold transition-transform group-hover:translate-x-0.5">
                <ArrowRight size={20} weight="bold" aria-hidden />
              </span>
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-10 sm:grid-cols-2 md:mt-24 md:grid-cols-[2fr_1fr_1fr]">
          <div className="sm:col-span-2 md:col-span-1">
            <div className="flex items-center gap-3"><LogoMark /><span className="font-display text-2xl font-medium">Nudges</span></div>
            <p className="mt-5 max-w-xs leading-relaxed text-white/70">Nudges helps teams hire through the people they already know and trust.</p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="text-lg font-medium text-white/60">{column.title}</p>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-flex min-h-11 items-center text-white/90 hover:text-gold focus-visible:outline-gold">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-12 border-t border-white/10 pt-6 text-sm text-white/65">© {new Date().getFullYear()} Nudges</p>
      </div>
    </footer>
  );
}
