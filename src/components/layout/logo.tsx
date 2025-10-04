import Link from "next/link";
import { cn } from "@/lib/utils";

/** The mark: an N drawn as a small network, with the referred person in gold. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-11 shrink-0", className)} aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill="#fff" />
      <circle cx="32" cy="32" r="27.5" fill="none" stroke="#2b1d10" strokeWidth="2" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#f0a41c" strokeWidth="1" />
      <path d="M22 43V21l20 22V23" fill="none" stroke="#2b1d10" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="43" r="4.2" fill="#2b1d10" />
      <circle cx="22" cy="21" r="4.2" fill="#2b1d10" />
      <circle cx="42" cy="43" r="4.2" fill="#2b1d10" />
      <circle cx="42" cy="21" r="5.6" fill="#f0a41c" stroke="#fff" strokeWidth="1.8" />
    </svg>
  );
}

export function Logo({ href = "/", className, onClick }: { href?: string; className?: string; onClick?: () => void }) {
  return (
    <Link href={href} onClick={onClick} className={cn("flex shrink-0 items-center gap-2.5 rounded-full pe-2", className)}>
      <LogoMark />
      <span className="font-display text-xl font-medium tracking-tight">Nudges</span>
    </Link>
  );
}
