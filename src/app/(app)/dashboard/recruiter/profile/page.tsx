"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Field, TextField } from "@/components/ui/form-field";
import { StatCard } from "@/components/ui/stat-card";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { useJobs } from "@/features/jobs/hooks/use-jobs";
import { api, errorMessage } from "@/lib/api";

/** Phone and bio have no column of their own, so they live with the profile's preferences. */
interface Contact { phone?: string; bio?: string }

export default function RecruiterProfile() {
  const { user, profile, updateProfile, refreshUser } = useAuth();
  const { data } = useJobs({ isActive: "all", createdBy: user?.id, limit: 100 });
  const contact = (profile?.preferences?.recruiter ?? {}) as Contact;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.name ?? "", currentTitle: profile?.currentTitle ?? "",
    location: profile?.location ?? "", linkedinUrl: profile?.linkedinUrl ?? "", phone: contact.phone ?? "", bio: contact.bio ?? "",
  });
  const text = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const { name, phone, bio, ...details } = form;
      if (name !== user?.name) await api("/api/users/me", { method: "PATCH", body: { name } });
      await updateProfile({ ...details, preferences: { ...profile?.preferences, recruiter: { phone, bio } } });
      await refreshUser();
      toast.success("Profile saved");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const jobs = data?.jobs ?? [];
  return (
    <form onSubmit={save}>
      <PageHeader title="Your profile" text="Who candidates and colleagues are dealing with." actions={<Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard title="Open jobs" value={jobs.filter((job) => job.isActive).length} />
        <StatCard title="Referrals received" value={jobs.reduce((sum, job) => sum + job.referralCount, 0)} />
        <StatCard title="Job views" value={jobs.reduce((sum, job) => sum + job.viewCount, 0)} />
      </div>
      <section className="glass grid gap-5 rounded-[1.5rem] p-6 shadow-card sm:grid-cols-2">
        <TextField label="Full name" required maxLength={100} {...text("name")} />
        <TextField label="Job title" maxLength={200} {...text("currentTitle")} />
        <TextField label="Company" value={user?.company?.name ?? "Not confirmed yet"} readOnly />
        <TextField label="Location" maxLength={200} {...text("location")} />
        <TextField label="Phone" type="tel" maxLength={50} {...text("phone")} />
        <TextField label="LinkedIn" type="url" placeholder="https://" {...text("linkedinUrl")} />
        <Field label="About you" className="sm:col-span-2">{(props) => <Textarea {...props} rows={4} maxLength={1000} {...text("bio")} />}</Field>
      </section>
    </form>
  );
}
