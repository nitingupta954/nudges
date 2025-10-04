"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/form-field";
import { errorMessage } from "@/lib/api";

/** Created by `npm run db:seed` */
const DEMO_PASSWORD = "Password123!";
const DEMO_ACCOUNTS = [
  { label: "Employee", email: "member@nudges.dev" },
  { label: "Recruiter", email: "recruiter@nudges.dev" },
  { label: "Admin", email: "admin@nudges.dev" },
];

const REMEMBER_KEY = "nudges:email";

/** Only paths on this site; anything else would let a link send people elsewhere after signing in. */
function safeRedirect(target: string | null): string {
  if (!target?.startsWith("/")) return "/dashboard";
  const url = new URL(target, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/dashboard";
}

const savedEmail = () => (typeof window === "undefined" ? "" : (localStorage.getItem(REMEMBER_KEY) ?? ""));

export function LoginForm({ showDemo }: { showDemo: boolean }) {
  const params = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = useState(savedEmail);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email.trim(), password);
      if (remember) localStorage.setItem(REMEMBER_KEY, email.trim());
      else localStorage.removeItem(REMEMBER_KEY);
      window.location.assign(safeRedirect(params.get("redirect")));
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  // Set by the link in the confirmation email
  const emailLink = params.get("email");

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
      <TextField label="Email" type="email" autoComplete="email" placeholder="you@company.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <PasswordField label="Password" autoComplete="current-password" placeholder="Your password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4.5 accent-primary" />
        Remember my email on this device
      </label>
      {!error && emailLink && (
        <p role="status" className={emailLink === "confirmed" ? "rounded-xl bg-success/10 px-4 py-2 text-sm" : "rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive"}>
          {emailLink === "confirmed" ? "Your email is confirmed. Sign in to continue." : "That link has expired. Sign in to get a new one."}
        </p>
      )}
      {error && <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</Button>
      {showDemo && (
        <fieldset className="mt-auto border-t border-ink/15 pt-4">
          <legend className="pe-3 text-sm text-foreground/75">Or fill in a demo account</legend>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                aria-pressed={email === account.email}
                onClick={() => { setEmail(account.email); setPassword(DEMO_PASSWORD); setRemember(false); setError(""); }}
                className="h-11 rounded-xl border border-input bg-white/70 text-sm font-semibold hover:bg-white aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
              >
                {account.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </form>
  );
}
