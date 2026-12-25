import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Home", template: "%s | Nudges" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
