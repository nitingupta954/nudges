import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="glass max-w-md rounded-[2rem] p-10 text-center shadow-card">
        <h1 className="text-4xl">Page not found</h1>
        <p className="mb-7 mt-3 text-muted-foreground">The link may be old, or the page may have moved.</p>
        <Button asChild><Link href="/">Go to the start page</Link></Button>
      </div>
    </main>
  );
}
