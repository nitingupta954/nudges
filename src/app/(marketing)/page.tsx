import type { Metadata } from "next";
import LandingPage from "@/features/marketing/components/landing-page";
import { StructuredData } from "@/features/marketing/components/structured-data";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Signed-in visitors are redirected to their dashboard by src/proxy.ts
export default function Home() {
  return (
    <>
      <StructuredData />
      <LandingPage />
    </>
  );
}
