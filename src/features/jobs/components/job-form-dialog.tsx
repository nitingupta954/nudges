"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, TextField } from "@/components/ui/form-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/ui/tag-input";
import { Textarea } from "@/components/ui/textarea";
import { useCompanies } from "@/features/admin/use-admin";
import { useAuth } from "@/features/auth/auth-context";
import { useJobActions, type JobInput } from "@/features/jobs/hooks/use-jobs";
import { errorMessage } from "@/lib/api";
import { DOMAIN_SUGGESTIONS, EXPERIENCE_LABELS } from "@/lib/labels";
import type { ExperienceLevel, Job } from "@/types";

const pad = (n: number) => String(n).padStart(2, "0");
/** Date in the viewer's own timezone, the way a date input wants it */
const dateInput = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

function JobForm({ job, onDone }: { job?: Job; onDone: () => void }) {
  const { create, update } = useJobActions();
  const { user } = useAuth();
  // Recruiters post for their own company; administrators choose one
  const choosesCompany = user?.role === "ADMIN" && !job;
  const { data: companies } = useCompanies(choosesCompany);
  const [targetCompanies, setTargetCompanies] = useState(job?.jobTag?.targetCompanies ?? []);
  const [form, setForm] = useState({
    title: job?.title ?? "", companyId: "", sourceUrl: job?.sourceUrl ?? "", description: job?.description ?? "", location: job?.location ?? "",
    domain: job?.domain ?? "", experienceLevel: (job?.experienceLevel ?? "MID") as ExperienceLevel, isRemote: job?.isRemote ?? false,
    salaryMin: job?.salaryMin?.toString() ?? "", salaryMax: job?.salaryMax?.toString() ?? "", salaryCurrency: job?.salaryCurrency ?? "USD",
    closingDate: job?.closingDate ? dateInput(new Date(job.closingDate)) : "",
  });
  const text = (key: "title" | "companyId" | "sourceUrl" | "description" | "location" | "domain" | "salaryMin" | "salaryMax" | "salaryCurrency" | "closingDate") => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value }),
  });
  const salaryError = form.salaryMin && form.salaryMax && Number(form.salaryMin) > Number(form.salaryMax) ? "Must be at least the minimum" : undefined;
  const saving = create.isPending || update.isPending;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (salaryError) return;
    const input: JobInput = {
      title: form.title.trim(), ...(choosesCompany && { companyId: form.companyId }), targetCompanies, sourceUrl: form.sourceUrl.trim(), description: form.description.trim(),
      location: form.location.trim(), domain: form.domain.trim(), experienceLevel: form.experienceLevel, isRemote: form.isRemote,
      salaryMin: form.salaryMin ? Number(form.salaryMin) : undefined, salaryMax: form.salaryMax ? Number(form.salaryMax) : undefined,
      salaryCurrency: form.salaryCurrency,
      closingDate: form.closingDate ? new Date(`${form.closingDate}T23:59:59`).toISOString() : job ? null : undefined,
    };
    try {
      await (job ? update.mutateAsync({ id: job.id, ...input }) : create.mutateAsync(input));
      toast.success(job ? "Job updated" : "Job posted. Employees can refer people now.");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className={choosesCompany ? "grid gap-4 sm:grid-cols-2" : undefined}>
        <TextField label="Job title" required maxLength={200} {...text("title")} />
        {choosesCompany && (
          <Field label="Company">
            {(props) => (
              <NativeSelect {...props} required {...text("companyId")}>
                <NativeSelectOption value="">Choose a company</NativeSelectOption>
                {companies?.map(({ id, name }) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}
              </NativeSelect>
            )}
          </Field>
        )}
      </div>
      <Field label="Description" hint="At least 50 characters. Mention skills, tools and experience: matching reads them from here.">
        {(props) => <Textarea {...props} required minLength={50} maxLength={50000} rows={8} {...text("description")} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Location" maxLength={200} {...text("location")} />
        <TextField label="Industry" maxLength={100} list="job-industries" {...text("domain")} />
        <datalist id="job-industries">{DOMAIN_SUGGESTIONS.map((d) => <option key={d} value={d} />)}</datalist>
        <Field label="Level">
          {(props) => (
            <NativeSelect {...props} value={form.experienceLevel} onChange={(e) => setForm({ ...form, experienceLevel: e.target.value as ExperienceLevel })}>
              {Object.entries(EXPERIENCE_LABELS).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          )}
        </Field>
        <TextField label="Closing date (optional)" type="date" min={job ? undefined : dateInput(new Date())} {...text("closingDate")} />
      </div>
      <Field label="Companies you like to hire from (optional)" hint="Colleagues who used to work there are matched first.">
        {({ id }) => <TagInput id={id} tags={targetCompanies} onChange={setTargetCompanies} />}
      </Field>
      <TextField label="Public job page (optional)" type="url" placeholder="https://" hint="Added to the messages employees send to candidates." {...text("sourceUrl")} />
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_7rem]">
        <TextField label="Minimum salary" type="number" min={0} {...text("salaryMin")} />
        <TextField label="Maximum salary" type="number" min={0} error={salaryError} {...text("salaryMax")} />
        <Field label="Currency">{(props) => <NativeSelect {...props} {...text("salaryCurrency")}>{["USD", "EUR", "GBP", "INR"].map((c) => <NativeSelectOption key={c} value={c}>{c}</NativeSelectOption>)}</NativeSelect>}</Field>
      </div>
      <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">This job can be done remotely<Switch checked={form.isRemote} onCheckedChange={(isRemote) => setForm({ ...form, isRemote })} /></label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : job ? "Save changes" : "Post job"}</Button>
      </div>
    </form>
  );
}

export function JobFormDialog({ job, open, onOpenChange }: { job?: Job; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[1.75rem] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">{job ? "Edit job" : "Post a job"}</DialogTitle>
          <DialogDescription>{job ? "Skills are read again if you change the description." : "We read the skills and seniority from the description."}</DialogDescription>
        </DialogHeader>
        <JobForm job={job} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
