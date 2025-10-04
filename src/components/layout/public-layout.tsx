import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { SkipLink } from "./skip-link";

/** Frame for pages anyone can open. */
export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col gap-5 md:gap-6">
      <SkipLink />
      <SiteHeader />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-3 md:px-6">{children}</main>
      <SiteFooter />
    </div>
  );
}
