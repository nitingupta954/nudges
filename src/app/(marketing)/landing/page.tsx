import type { Metadata } from "next";

// The same page as /, so search engines should list only that one
export const metadata: Metadata = { alternates: { canonical: "/" } };

export { default } from "@/features/marketing/components/landing-page";
