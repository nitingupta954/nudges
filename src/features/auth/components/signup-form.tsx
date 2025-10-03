"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Briefcase, UsersThree } from "@phosphor-icons/react";
import { useAuth } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/form-field";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

const ROLES = [
  { value: "MEMBER", label: "I refer people", text: "Employee", icon: UsersThree },
  { value: "RECRUITER", label: "I hire people", text: "Recruiter", icon: Briefcase },
] as const;

const STRENGTH = ["Too short", "Weak", "Fair", "Good", "Strong"];

export function passwordStrength(password: string): number {
  if (password.length < 8) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((kind) => kind.test(password)).length;
  return Math.min(4, Math.max(1, kinds - 1) + (password.length >= 12 ? 1 : 0));
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const strength = passwordStrength(password);
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={cn("h-1.5 flex-1 rounded-full", step <= strength ? (strength > 2 ? "bg-success" : "bg-gold") : "bg-border")} />
        ))}
      </div>
      {STRENGTH[strength]}
    </div>
  );
}

export function SignupForm() {
  const params = useSearchParams();
  const { signup } = useAuth();
  const [role, setRole] = useState<"MEMBER" | "RECRUITER">(params.get("role") === "recruiter" ? "RECRUITER" : "MEMBER");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signup({ ...form, name: form.name.trim(), email: form.email.trim(), role });
      window.location.assign(role === "MEMBER" ? "/dashboard/member/profile?welcome=1" : "/dashboard/recruiter");
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">How will you use Nudges?</legend>
        <div className="grid grid-cols-2 gap-3">
          {ROLES.map(({ value, label, text, icon: Icon }) => (
            <label
              key={value}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-input bg-white/60 px-3.5 py-2.5 has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="sr-only" />
              <Icon size={22} className="shrink-0" aria-hidden />
              <span className="text-sm leading-tight"><span className="block font-semibold">{label}</span><span className="text-xs opacity-80">{text}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField label="Full name" autoComplete="name" placeholder="Alex Morgan" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <TextField label="Work email" type="email" autoComplete="email" placeholder="alex@company.com" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <div className="space-y-2">
        <PasswordField label="Password" hint="At least 8 characters" autoComplete="new-password" placeholder="Choose a password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {/* The error takes its place, so the card keeps its height */}
        {!error && <PasswordStrength password={form.password} />}
      </div>
      {error && <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Creating your account…" : "Create account"}</Button>
    </form>
  );
}
