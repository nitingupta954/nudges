"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { PendingApproval } from "@/features/auth/components/pending-approval";
import { useAuth } from "@/features/auth/auth-context";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileTabBar, SiteHeader } from "./site-header";
import { SkipLink } from "./skip-link";

/** Frame for signed-in pages. The proxy has already checked the session and the role. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, error, refreshUser, logout } = useAuth();
  const pathname = usePathname();
  // People who aren't let in yet can still fill in their profile and change settings
  const waiting = user?.approved === false && !/^\/(settings|notifications|dashboard\/\w+\/profile)/.test(pathname);
  const sessionEnded = !isLoading && !user && !error;

  useEffect(() => {
    // The cookie is still valid but the account isn't (deactivated or removed), so clear the cookie too
    if (sessionEnded) void logout().then(() => window.location.assign("/login"));
  }, [sessionEnded, logout]);

  return (
    <div className="min-h-screen pb-24 lg:pb-10">
      <SkipLink />
      <SiteHeader />
      <main id="main-content" className="mx-auto w-full max-w-6xl px-3 py-6 md:px-6 md:py-8">
        {user ? (
          waiting ? <PendingApproval user={user} /> : children
        ) : error ? (
          <div role="alert" className="rounded-[1.5rem] border glass p-8 text-center shadow-card">
            <p>{error}</p>
            <button type="button" onClick={() => void refreshUser()} className="mt-3 font-semibold text-brand hover:underline">
              Try again
            </button>
          </div>
        ) : (
          <div className="space-y-5" aria-label="Loading">
            <Skeleton className="h-40 rounded-[2rem]" />
            <Skeleton className="h-64 rounded-[1.5rem]" />
          </div>
        )}
      </main>
      <MobileTabBar />
    </div>
  );
}
