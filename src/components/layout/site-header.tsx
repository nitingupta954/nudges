"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CaretDown, List } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import { useAuth } from "@/features/auth/auth-context";
import { SignOutDialog } from "@/features/auth/components/sign-out-dialog";
import { useNotificationActions, useNotifications } from "@/features/notifications/use-notifications";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CtaPill } from "@/components/ui/cta-button";
import { timeAgo, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isActive, ROLE_NAV } from "./nav-config";
import { Logo } from "./logo";

const FEATURES = [
  { href: "/#matching", title: "Match scores", text: "Why a job fits, point by point", image: "workshop" },
  { href: "/#nudges", title: "Nudges", text: "Hints about who to ask", image: "conversation" },
  { href: "/#messages", title: "Message drafts", text: "For WhatsApp, LinkedIn or email", image: "team" },
  { href: "/#resumes", title: "Resume reading", text: "What matches and what doesn't", image: "resume" },
  { href: "/#pipeline", title: "Referral board", text: "Every step until the hire", image: "office" },
  { href: "/#analytics", title: "Reports", text: "From first view to hire", image: "analytics" },
];

const PUBLIC_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#matching", label: "Matching" },
  { href: "/#features", label: "Features" },
  { href: "/#pipeline", label: "Tracking" },
  { href: "/#roles", label: "Who it's for" },
  { href: "/#faqs", label: "FAQs" },
];

const linkBase =
  "relative inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[0.9375rem] font-medium transition-colors focus-visible:outline-gold";

/** White pill that slides to the link being pointed at, and back to the current one. */
function NavPill() {
  return <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-white shadow-soft" transition={{ type: "spring", stiffness: 420, damping: 36 }} />;
}

/** Id of the landing-page section on screen, or "" elsewhere. */
function useCurrentSection(pathname: string): string {
  const [section, setSection] = useState({ pathname: "", id: "" });
  useEffect(() => {
    if (pathname !== "/" && pathname !== "/landing") return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        const id = entry.target.id;
        setSection((current) => (entry.isIntersecting ? { pathname, id } : current.id === id ? { pathname, id: "" } : current));
      }),
      { rootMargin: "-45% 0px -54% 0px" }
    );
    for (const id of ["how-it-works", "matching", "features", "pipeline", "roles", "faqs"]) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [pathname]);
  return section.pathname === pathname ? section.id : "";
}

const roundButton =
  "relative grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink shadow-soft transition-colors hover:bg-gold focus-visible:outline-gold";
const mobileLink =
  "flex min-h-12 items-center gap-3 rounded-xl border-s-4 border-transparent px-3.5 text-sm font-medium hover:bg-accent";

function FeaturesMenu({ lit, children }: { lit: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(linkBase, lit ? "text-ink" : "text-white/85")}>
        {children}
        Features
        <CaretDown size={13} weight="bold" className={cn("transition-transform", open && "rotate-180")} aria-hidden />
      </PopoverTrigger>
      <PopoverContent sideOffset={18} className="w-[44rem] rounded-[1.75rem] border-white/70 bg-card/90 p-3 shadow-overlay backdrop-blur-2xl">
        <ul className="grid grid-cols-3 gap-2">
          {FEATURES.map(({ href, title, text, image }) => (
            <li key={title}>
              <Link href={href} onClick={() => setOpen(false)} className="group block rounded-[1.25rem] p-2 hover:bg-accent">
                <span className="relative block h-24 overflow-hidden rounded-2xl"><Image src={`/images/${image}.jpg`} alt="" fill sizes="220px" className="object-cover transition-transform duration-500 group-hover:scale-105" /></span>
                <span className="block px-1.5 pb-1 pt-2.5"><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data } = useNotifications();
  const { markRead } = useNotificationActions();
  const unread = data?.unreadCount ?? 0;
  const items = data?.notifications.slice(0, 5) ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="relative grid size-10 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-gold"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Bell size={22} weight={unread ? "fill" : "regular"} aria-hidden />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid min-w-4.5 place-items-center rounded-full bg-gold px-1 text-[11px] font-bold leading-[18px] text-ink">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={14} className="w-[min(22rem,calc(100vw-2rem))] rounded-3xl p-2 shadow-overlay">
        <div className="flex h-10 items-center justify-between px-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => markRead.mutate(undefined)}>
              Mark all read
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">You have no notifications.</p>
        ) : (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full gap-3 rounded-2xl p-3 text-left hover:bg-accent"
                  onClick={() => {
                    if (!item.readAt) markRead.mutate([item.id]);
                    setOpen(false);
                    router.push(item.link ?? "/notifications");
                  }}
                >
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.readAt ? "bg-border" : "bg-gold")} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{item.title}</span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{item.message}</span>
                    <span className="text-xs text-muted-foreground">{timeAgo(item.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="mt-1 block rounded-2xl bg-muted py-2.5 text-center text-xs font-semibold text-brand hover:bg-accent"
        >
          See all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}

export function SiteHeader() {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const accountButton = useRef<HTMLButtonElement>(null);
  const nav = user ? ROLE_NAV[user.role] : null;
  const [pointed, setPointed] = useState<string | null>(null);
  const section = useCurrentSection(pathname);
  const links = nav?.main ?? PUBLIC_LINKS;
  const currentHref = nav ? nav.main.find((item) => isActive(pathname, item))?.href : section && `/#${section}`;
  const closeMenu = () => setMenuOpen(false);

  return (
    <motion.header layoutRoot className="sticky top-0 z-40 mx-auto w-full max-w-6xl px-3 pt-3 md:px-6">
      <div className="nav-glass nav-hairline relative flex items-center justify-between gap-3 rounded-full p-2 text-white">
        <Logo href={nav?.home ?? "/"} />

        <nav aria-label="Main" className="hidden lg:block" onMouseLeave={() => setPointed(null)}>
          <ul className="flex items-center rounded-full bg-black/20 p-1 ring-1 ring-inset ring-white/12">
            {links.map(({ href, label }) => {
              const current = href === currentHref;
              const lit = href === (pointed ?? currentHref);
              return (
                <li key={href} className="isolate" onMouseEnter={() => setPointed(href)}>
                  {href === "/#features" ? (
                    <FeaturesMenu lit={lit}>{lit && <NavPill />}</FeaturesMenu>
                  ) : (
                    <Link href={href} aria-current={current ? (nav ? "page" : "location") : undefined} className={cn(linkBase, lit ? "text-ink" : "text-white/85")}>
                      {lit && <NavPill />}
                      {label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          {user && nav ? (
            <>
              <NotificationBell />
              <DropdownMenu>
                <DropdownMenuTrigger ref={accountButton} className={cn(roundButton, "text-xs font-bold")} aria-label="Account menu">
                  {initials(user.name) || "?"}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={14} className="w-60 rounded-3xl p-2 shadow-overlay">
                  <DropdownMenuLabel className="px-3 py-2">
                    <span className="block truncate">{user.name}</span>
                    <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {nav.account.map((item) => (
                    <DropdownMenuItem key={item.href} asChild className="min-h-10 rounded-xl px-3">
                      <Link href={item.href}>
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="min-h-10 rounded-xl px-3" onSelect={() => setSigningOut(true)}>
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <SignOutDialog open={signingOut} onOpenChange={setSigningOut} returnFocus={accountButton} />
              <CtaPill href={nav.cta.href} className="hidden h-11 md:inline-flex">{nav.cta.label}</CtaPill>
            </>
          ) : isLoading ? (
            <span className="h-10 w-24 animate-pulse rounded-full bg-white/10" />
          ) : (
            <>
              <Link href="/login" className="inline-flex h-11 items-center rounded-full px-4 text-[0.9375rem] font-medium text-white/90 hover:text-gold focus-visible:outline-gold">Sign in</Link>
              <CtaPill href="/signup" className="hidden h-11 sm:inline-flex">Get started</CtaPill>
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger
                  className="grid size-10 place-items-center rounded-full bg-white/10 ring-1 ring-inset ring-white/20 hover:bg-white/20 focus-visible:outline-gold lg:hidden"
                  aria-label="Open menu"
                >
                  <List size={20} weight="bold" aria-hidden />
                </SheetTrigger>
                <SheetContent className="w-[min(22rem,90vw)] overflow-y-auto" aria-describedby={undefined}>
                  <SheetHeader><SheetTitle className="font-sans font-semibold">Menu</SheetTitle></SheetHeader>
                  <nav aria-label="Mobile" className="space-y-1 px-3">
                    {PUBLIC_LINKS.map((link) => (
                      <Link key={link.href} href={link.href} onClick={closeMenu} className={mobileLink}>{link.label}</Link>
                    ))}
                    <p className="px-4 pb-1 pt-4 text-xs font-semibold text-muted-foreground">Features</p>
                    {FEATURES.map((item) => (
                      <Link key={item.title} href={item.href} onClick={closeMenu} className={mobileLink}>
                        {item.title}
                      </Link>
                    ))}
                  </nav>
                  <div className="mt-auto space-y-2.5 border-t p-4">
                    <Button asChild variant="gold" className="w-full">
                      <Link href="/signup" onClick={closeMenu}>Get started</Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full">
                      <Link href="/login" onClick={closeMenu}>Sign in</Link>
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            </>
          )}
        </div>
      </div>
    </motion.header>
  );
}

/** Bottom bar for signed-in people on phones and small tablets. */
export function MobileTabBar() {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user) return null;

  return (
    <nav aria-label="Quick navigation" className="nav-glass fixed inset-x-3 bottom-3 z-40 rounded-full p-1.5 text-white lg:hidden">
      <ul className="flex gap-1">
        {ROLE_NAV[user.role].main.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium",
                  active ? "bg-white font-semibold text-ink" : "text-white/80"
                )}
              >
                <item.icon size={20} weight={active ? "fill" : "regular"} aria-hidden />
                <span className="max-w-full truncate tracking-tight">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
