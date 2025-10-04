"use client";

import Image from "next/image";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { api, errorMessage } from "@/lib/api";
import type { User } from "@/types";

/** Shown instead of a page until someone has been let into their company. */
export function PendingApproval({ user }: { user: User }) {
  const { refreshUser } = useAuth();
  const resend = useMutation({
    mutationFn: () => api("/api/users/me/verify-email", { method: "POST" }),
    onSuccess: () => void toast.success("Email sent. The link works for 24 hours."),
    onError: (error) => void toast.error(errorMessage(error)),
  });
  const confirmFirst = user.canVerifyEmail && !user.emailVerified;
  // A confirmed work email is enough for employees; recruiters are let in by an administrator
  const next = !user.company
    ? `We don't know which company ${user.email} belongs to yet. An administrator will add you to it.`
    : confirmFirst && user.role === "MEMBER"
      ? `Open the link we sent to ${user.email} to confirm you work at ${user.company.name}.`
      : `An administrator will confirm that you work at ${user.company.name}.`;

  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] p-3 sm:p-6">
      <Image src="/images/team.jpg" alt="" fill priority sizes="1150px" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-ink-deep/35" />
      <div className="max-w-xl rounded-[1.75rem] border border-white/70 bg-card/90 p-6 shadow-overlay backdrop-blur-2xl sm:p-10">
        <h1 className="text-balance text-3xl md:text-4xl">{user.company ? `Almost in, ${user.name.split(" ")[0]}` : "Which company are you at?"}</h1>
        <p className="mt-3 text-lg leading-relaxed">{next}</p>
        <p className="mt-3 text-foreground/75">
          {user.role === "RECRUITER"
            ? "Recruiters see candidates' details, so we check everyone who joins as one."
            : "People can only refer to the company they work for, so we check that first."}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          {confirmFirst && <Button onClick={() => resend.mutate()} disabled={resend.isPending}>{resend.isPending ? "Sending…" : "Send the email again"}</Button>}
          <Button asChild variant={confirmFirst ? "outline" : "default"}><Link href={`/dashboard/${user.role === "RECRUITER" ? "recruiter" : "member"}/profile`}>Fill in your profile</Link></Button>
          <Button variant="outline" onClick={() => void refreshUser()}>Check again</Button>
        </div>
      </div>
    </section>
  );
}
