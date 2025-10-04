import { Suspense } from "react";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignupForm } from "@/features/auth/components/signup-form";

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
