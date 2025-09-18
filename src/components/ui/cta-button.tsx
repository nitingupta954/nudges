import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

const pill =
  "group inline-flex h-10 items-center gap-3 whitespace-nowrap rounded-full bg-gold py-1 pe-1 ps-4 text-sm font-semibold text-ink shadow-soft transition-colors hover:bg-gold-hover focus-visible:outline-white";

function Arrow() {
  return (
    <span className="grid aspect-square h-full place-items-center rounded-full bg-ink text-gold transition-transform group-hover:rotate-45">
      <ArrowUpRight size={16} weight="bold" aria-hidden />
    </span>
  );
}

/** Amber pill with a round dark arrow that turns on hover. */
export function CtaPill({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={cn(pill, className)}>{children}<Arrow /></Link>;
}

export function CtaButton({ onClick, children, className }: { onClick: () => void; children: React.ReactNode; className?: string }) {
  return <button type="button" onClick={onClick} className={cn(pill, "h-12 ps-6", className)}>{children}<Arrow /></button>;
}
