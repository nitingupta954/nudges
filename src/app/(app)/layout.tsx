import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";

/** Signed-in pages are private, so they stay out of search results. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
