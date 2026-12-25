import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignupForm } from "@/features/auth/components/signup-form";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Join your company on Nudges with your work email and start referring people you know.",
  alternates: { canonical: "/signup" },
};

export default function SignupPage() {
  return (
    <AuthCard
      page="signup"
      title="Create your account"
      text="Your work email tells us which company you're at."
      headline="Think of someone great. We'll find the job."
      steps={["Join your company with your work email", "See its open jobs that fit your network", "Refer someone and follow along"]}
    >
      <Suspense>
        <SignupForm />
      </Suspense>
    </AuthCard>
  );
}
