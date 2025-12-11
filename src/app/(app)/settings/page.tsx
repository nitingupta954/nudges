"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Field, PasswordField, TextField } from "@/components/ui/form-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/features/auth/auth-context";
import { PasswordStrength } from "@/features/auth/components/signup-form";
import { api, errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/format";

const panel = "glass space-y-5 rounded-[1.5rem] p-6 shadow-card sm:p-8";
const TIMEZONES = [
  "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London", "Europe/Paris",
  "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney",
];

/** Runs a save, reports how it went, and says whether it is still running. */
function useSave() {
  const [saving, setSaving] = useState(false);
  const run = async (message: string, action: () => Promise<unknown>) => {
    setSaving(true);
    try {
      await action();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { saving, run };
}

function AccountSection() {
  const { user, profile, refreshUser, updateProfile } = useAuth();
  const { saving, run } = useSave();
  const [name, setName] = useState(user?.name ?? "");
  const [timezone, setTimezone] = useState(profile?.timezone ?? "UTC");
  const zones = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];

  return (
    <form
      className={panel}
      onSubmit={(event) => {
        event.preventDefault();
        void run("Account saved", async () => {
          await api("/api/users/me", { method: "PATCH", body: { name } });
          await (timezone === (profile?.timezone ?? "UTC") ? refreshUser() : updateProfile({ timezone }));
        });
      }}
    >
      <h2 className="text-2xl">Account</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Full name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Email" value={user?.email ?? ""} readOnly hint="Your email is how you sign in and can't be changed here." />
        <Field label="Time zone">{(props) => <NativeSelect {...props} value={timezone} onChange={(e) => setTimezone(e.target.value)}>{zones.map((zone) => <NativeSelectOption key={zone} value={zone}>{zone.replace(/_/g, " ")}</NativeSelectOption>)}</NativeSelect>}</Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save account"}</Button>
        {user?.createdAt && <p className="text-sm text-muted-foreground">Joined {shortDate(user.createdAt)} as {user.role.toLowerCase()}</p>}
      </div>
    </form>
  );
}

function PasswordSection() {
  const { saving, run } = useSave();
  const empty = { currentPassword: "", newPassword: "", repeat: "" };
  const [form, setForm] = useState(empty);
  const mismatch = form.repeat !== "" && form.repeat !== form.newPassword;
  const text = (key: keyof typeof empty) => ({ value: form[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <form
      className={panel}
      onSubmit={async (event) => {
        event.preventDefault();
        if (form.newPassword !== form.repeat) return;
        const { currentPassword, newPassword } = form;
        if (await run("Password changed", () => api("/api/users/password", { method: "POST", body: { currentPassword, newPassword } }))) setForm(empty);
      }}
    >
      <h2 className="text-2xl">Password</h2>
      <PasswordField label="Current password" autoComplete="current-password" required className="sm:max-w-sm" {...text("currentPassword")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2"><PasswordField label="New password" hint="At least 8 characters" autoComplete="new-password" required minLength={8} {...text("newPassword")} /><PasswordStrength password={form.newPassword} /></div>
        <PasswordField label="Repeat new password" autoComplete="new-password" required error={mismatch ? "The passwords don't match" : undefined} {...text("repeat")} />
      </div>
      <Button type="submit" disabled={saving || mismatch}>{saving ? "Saving…" : "Change password"}</Button>
    </form>
  );
}

function ReferringSection() {
  const { profile, updateProfile } = useAuth();
  const { saving, run } = useSave();
  return (
    <section className={panel}>
      <h2 className="text-2xl">Referring</h2>
      <label className="flex min-h-11 items-center justify-between gap-6">
        <span><span className="block font-medium">Open to referring people</span><span className="text-sm text-muted-foreground">Recruiters can see you as a possible referrer for their jobs.</span></span>
        <Switch checked={profile?.isOpenToRefer ?? true} disabled={saving} onCheckedChange={(isOpenToRefer) => void run(isOpenToRefer ? "You're open to referring" : "You won't be suggested as a referrer", () => updateProfile({ isOpenToRefer }))} />
      </label>
      <p className="text-sm text-muted-foreground">Skills, companies and industries are on <Link href="/dashboard/member/profile" className="font-semibold text-brand hover:underline">your profile</Link>.</p>
    </section>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" className="mb-0" />
      <AccountSection />
      {user?.role === "MEMBER" && <ReferringSection />}
      <PasswordSection />
    </div>
  );
}
