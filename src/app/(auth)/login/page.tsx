import type { Metadata } from "next";
import { AuthCard } from "@/features/auth/components/auth-card";
import { LoginFormLoader } from "@/features/auth/components/login-form-loader";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Nudges to see your company's open jobs and follow your referrals.",
  alternates: { canonical: "/login" },
};

// DEMO_LOGIN is read when the page is opened, not when the app is built
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const showDemo = process.env.DEMO_LOGIN === "true" || process.env.NODE_ENV === "development";
  return (
    <AuthCard page="login" title="Welcome back" text="Sign in to see your jobs and referrals." headline="Good people know good people.">
      <LoginFormLoader showDemo={showDemo} />
    </AuthCard>
  );
}
