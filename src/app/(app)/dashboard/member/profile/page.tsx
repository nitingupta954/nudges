"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Field, TextField } from "@/components/ui/form-field";
import { MatchScoreRing } from "@/components/ui/match-score-ring";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/ui/tag-input";
import { useAuth } from "@/features/auth/auth-context";
import { errorMessage } from "@/lib/api";
import { DOMAIN_SUGGESTIONS, EXPERIENCE_LABELS, SKILL_SUGGESTIONS } from "@/lib/labels";
import type { ExperienceLevel, MemberProfile } from "@/types";

const panel = "glass space-y-5 rounded-[1.5rem] p-6 shadow-card";
const NETWORK = [
  ["relativesInTech", "Relatives who work in tech"],
  ["collegeJuniors", "People from my college"],
  ["bootcampGrads", "People from a bootcamp"],
] as const;

function ProfileForm({ profile }: { profile: MemberProfile }) {
  const router = useRouter();
  const welcome = useSearchParams().has("welcome");
  const { user, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    currentTitle: profile.currentTitle ?? "", location: profile.location ?? "",
    linkedinUrl: profile.linkedinUrl ?? "", yearsOfExperience: profile.yearsOfExperience, experienceLevel: profile.experienceLevel,
    skills: profile.skills, pastCompanies: profile.pastCompanies, domains: profile.domains, industries: profile.industries,
    preferredRoles: profile.preferredRoles, preferredDomains: profile.preferredDomains,
    isOpenToRefer: profile.isOpenToRefer, networkPrefs: profile.networkPrefs ?? {},
  });
  const set = (next: Partial<typeof form>) => setForm({ ...form, ...next });
  const tags = (key: "skills" | "pastCompanies" | "domains" | "industries" | "preferredRoles" | "preferredDomains", label: string, hint?: string, suggestions?: string[]) => (
    <Field label={label} hint={hint}>{({ id }) => <TagInput id={id} tags={form[key]} onChange={(value) => set({ [key]: value })} suggestions={suggestions} />}</Field>
  );

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form);
      toast.success("Profile saved. Your matches are up to date.");
      if (welcome) router.push("/dashboard/member");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
      <PageHeader
        title={welcome ? "Welcome. What have you worked on?" : "Your profile"}
        text={welcome ? "Add a few skills and past companies so we can match you with jobs. You can change them any time." : "Matching works from what you add here."}
        actions={<Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-5">
          <section className={panel}>
            <h2 className="text-2xl">What you know</h2>
            {tags("skills", "Skills", "Press Enter after each one. Skills count for 40% of a match.", SKILL_SUGGESTIONS)}
            {tags("pastCompanies", "Past companies", "We use these to suggest former colleagues who could join you.")}
            <div className="grid gap-5 sm:grid-cols-2">{tags("industries", "Industries", undefined, DOMAIN_SUGGESTIONS)}{tags("domains", "Areas of expertise", undefined, DOMAIN_SUGGESTIONS)}</div>
          </section>
          <section className={panel}>
            <h2 className="text-2xl">Current role</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Job title" maxLength={200} value={form.currentTitle} onChange={(e) => set({ currentTitle: e.target.value })} />
              <TextField label="Company" value={user?.company?.name ?? "Not confirmed yet"} readOnly hint="Set from your work email. Ask an administrator to change it." />
              <Field label="Level">
                {(props) => (
                  <NativeSelect {...props} value={form.experienceLevel} onChange={(e) => set({ experienceLevel: e.target.value as ExperienceLevel })}>
                    {Object.entries(EXPERIENCE_LABELS).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
                  </NativeSelect>
                )}
              </Field>
              <TextField label="Years of experience" type="number" min={0} max={70} value={form.yearsOfExperience} onChange={(e) => set({ yearsOfExperience: Number(e.target.value) })} />
              <TextField label="Location" maxLength={200} value={form.location} onChange={(e) => set({ location: e.target.value })} />
              <TextField label="LinkedIn" type="url" placeholder="https://" value={form.linkedinUrl} onChange={(e) => set({ linkedinUrl: e.target.value })} />
            </div>
          </section>
          <section className={panel}>
            <h2 className="text-2xl">Jobs you want to hear about</h2>
            {tags("preferredRoles", "Roles")}
            {tags("preferredDomains", "Industries", undefined, DOMAIN_SUGGESTIONS)}
          </section>
        </div>
        <div className="space-y-5 lg:sticky lg:top-28">
          <section className={`${panel} text-center`}>
            <div className="mx-auto w-fit"><MatchScoreRing score={profile.profileCompleteness} size={120} strokeWidth={11} /></div>
            <p className="font-semibold">{profile.profileCompleteness === 100 ? "Your profile is complete" : `${profile.profileCompleteness}% complete`}</p>
          </section>
          <section className={panel}>
            <h2 className="text-xl">Your network</h2>
            <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">Open to referring people<Switch checked={form.isOpenToRefer} onCheckedChange={(isOpenToRefer) => set({ isOpenToRefer })} /></label>
            {NETWORK.map(([key, label]) => (
              <label key={key} className="flex min-h-11 items-center justify-between gap-4 text-sm">{label}<Switch checked={Boolean(form.networkPrefs[key])} onCheckedChange={(value) => set({ networkPrefs: { ...form.networkPrefs, [key]: value } })} /></label>
            ))}
          </section>
        </div>
      </div>
    </form>
  );
}

export default function MemberProfilePage() {
  const { profile } = useAuth();
  // A new account has no profile until it is first saved
  const start = profile ?? ({
    skills: [], pastCompanies: [], domains: [], industries: [], preferredRoles: [], preferredDomains: [],
    experienceLevel: "MID", yearsOfExperience: 0, isOpenToRefer: true, profileCompleteness: 0,
  } as unknown as MemberProfile);
  return <Suspense><ProfileForm profile={start} /></Suspense>;
}
