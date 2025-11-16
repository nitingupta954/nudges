"use client";

import { useState } from "react";
import { CheckCircle, FileText, UploadSimple } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, TextField } from "@/components/ui/form-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ProgressWizard } from "@/components/ui/progress-wizard";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useReferralActions } from "@/features/referrals/hooks/use-referrals";
import { errorMessage } from "@/lib/api";
import { RELATION_LABELS } from "@/lib/labels";
import type { Job, RelationType } from "@/types";

const STEPS = [
  { id: "person", label: "Person" },
  { id: "relation", label: "Relationship" },
  { id: "resume", label: "Resume" },
  { id: "review", label: "Review" },
];
const MAX_BYTES = 5 * 1024 * 1024;

const EMPTY = {
  candidateName: "", candidateEmail: "", candidatePhone: "", candidateLinkedIn: "",
  relationType: "EX_COLLEAGUE" as RelationType, howLongKnown: "", workedTogether: false, workedTogetherAt: "",
  whyGoodFit: "", referralNote: "",
};
type Form = typeof EMPTY;

function checkPerson(form: Form): Partial<Record<keyof Form, string>> {
  const errors: Partial<Record<keyof Form, string>> = {};
  if (!form.candidateName.trim()) errors.candidateName = "Enter their name";
  if (!/^\S+@\S+\.\S+$/.test(form.candidateEmail.trim())) errors.candidateEmail = "Enter a valid email address";
  if (form.candidateLinkedIn && !/^https?:\/\/\S+\.\S+/.test(form.candidateLinkedIn)) errors.candidateLinkedIn = "Start the link with https://";
  return errors;
}

function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/3 h-3 w-1.5 rounded-sm"
          style={{ background: `var(--chart-${(i % 5) + 1})` }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={{ x: Math.cos(i * 2.4) * (90 + (i % 5) * 32), y: Math.sin(i * 2.4) * 90 + 190, rotate: i * 47, opacity: 0 }}
          transition={{ duration: 1.6, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

interface WizardProps {
  job: Pick<Job, "id" | "title" | "company">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nudgeId?: string;
}

export function ReferralWizard({ job, open, onOpenChange, nudgeId }: WizardProps) {
  const { create, uploadResume } = useReferralActions();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [checked, setChecked] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [done, setDone] = useState<{ score?: number } | null>(null);

  const errors = checked ? checkPerson(form) : {};
  const busy = create.isPending || uploadResume.isPending;
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));
  const text = (key: { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form]) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value),
  });

  function reset() {
    setStep(0);
    setForm(EMPTY);
    setChecked(false);
    setFile(null);
    setDone(null);
  }

  function personIsValid() {
    setChecked(true);
    const valid = Object.keys(checkPerson(form)).length === 0;
    if (!valid) setStep(0);
    return valid;
  }

  function pickFile(picked: File | undefined) {
    if (!picked) return;
    const problem = !/\.(pdf|docx|txt)$/i.test(picked.name) ? "Choose a PDF, Word (.docx) or text file" : picked.size > MAX_BYTES ? "The file is larger than 5 MB" : "";
    setFileError(problem);
    setFile(problem ? null : picked);
  }

  async function save(status: "DRAFT" | "SUBMITTED") {
    if (!personIsValid()) return;
    try {
      const filled = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== "")) as Form;
      const referral = await create.mutateAsync({ ...filled, jobId: job.id, status, nudgeUsed: nudgeId });
      let score: number | undefined;
      if (file) {
        try {
          score = (await uploadResume.mutateAsync({ id: referral.id, file })).matchScore.overall;
        } catch (error) {
          toast.error(`The referral was saved, but the resume wasn't read. ${errorMessage(error)}`);
        }
      }
      if (status === "DRAFT") {
        toast.success("Draft saved. You can submit it from Referrals.");
        reset();
        onOpenChange(false);
      } else setDone({ score });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next && done) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[1.75rem] sm:max-w-xl">
        {done ? (
          <div className="relative py-8 text-center">
            <Confetti />
            <CheckCircle size={64} weight="duotone" className="mx-auto text-success" aria-hidden />
            <DialogHeader className="mt-4 items-center">
              <DialogTitle className="text-2xl">Referral sent</DialogTitle>
              <DialogDescription className="max-w-sm text-center text-base">
                {form.candidateName} is now with the recruiter for {job.title}. We&apos;ll notify you when the status changes.
              </DialogDescription>
            </DialogHeader>
            {done.score !== undefined && <p className="mt-4 text-sm">Their resume scored <strong>{done.score} out of 100</strong> for this job.</p>}
            <Button className="mt-6" onClick={() => { reset(); onOpenChange(false); }}>Done</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">Refer someone</DialogTitle>
              <DialogDescription>{job.title} at {job.company}</DialogDescription>
            </DialogHeader>
            <ProgressWizard steps={STEPS} currentStep={step} onStepClick={setStep} className="isolate my-2" />

            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (step === 0 && !personIsValid()) return;
                if (step < 3) setStep(step + 1);
                else void save("SUBMITTED");
              }}
            >
              {step === 0 && (
                <>
                  <TextField label="Full name" error={errors.candidateName} {...text("candidateName")} />
                  <TextField label="Email" type="email" error={errors.candidateEmail} {...text("candidateEmail")} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Phone (optional)" type="tel" {...text("candidatePhone")} />
                    <TextField label="LinkedIn (optional)" type="url" placeholder="https://" error={errors.candidateLinkedIn} {...text("candidateLinkedIn")} />
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="How do you know them?">
                      {(props) => (
                        <NativeSelect {...props} value={form.relationType} onChange={(e) => set("relationType", e.target.value as RelationType)}>
                          {Object.entries(RELATION_LABELS).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
                        </NativeSelect>
                      )}
                    </Field>
                    <TextField label="For how long? (optional)" placeholder="3 years" maxLength={100} {...text("howLongKnown")} />
                  </div>
                  <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
                    We have worked together
                    <Switch checked={form.workedTogether} onCheckedChange={(value) => set("workedTogether", value)} />
                  </label>
                  {form.workedTogether && <TextField label="Where? (optional)" maxLength={200} {...text("workedTogetherAt")} />}
                  <Field label="Why are they a good fit?" hint="One or two concrete examples help the recruiter most.">
                    {(props) => <Textarea {...props} rows={4} maxLength={2000} {...text("whyGoodFit")} />}
                  </Field>
                </>
              )}
              {step === 2 && (
                <>
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files[0]); }}
                    className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-input bg-muted/60 p-8 text-center hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-ring"
                  >
                    <input type="file" accept=".pdf,.docx,.txt" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
                    {file ? <FileText size={40} weight="duotone" className="text-brand" aria-hidden /> : <UploadSimple size={40} weight="duotone" className="text-brand" aria-hidden />}
                    <span className="font-semibold">{file ? file.name : "Choose a resume, or drop it here"}</span>
                    <span className="text-xs text-muted-foreground">PDF, Word or text, up to 5 MB. Optional.</span>
                  </label>
                  {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}
                  <p className="text-xs text-muted-foreground">We read the text to compare it with the job. The file itself isn&apos;t kept.</p>
                  <Field label="Note for the recruiter (optional)">
                    {(props) => <Textarea {...props} rows={3} maxLength={2000} {...text("referralNote")} />}
                  </Field>
                </>
              )}
              {step === 3 && (
                <dl className="divide-y rounded-2xl border px-4 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-6 [&>div]:py-3 [&_dd]:text-right [&_dd]:font-medium [&_dt]:text-muted-foreground">
                  <div><dt>Name</dt><dd>{form.candidateName}</dd></div>
                  <div><dt>Email</dt><dd className="break-all">{form.candidateEmail}</dd></div>
                  <div><dt>Relationship</dt><dd>{RELATION_LABELS[form.relationType]}{form.howLongKnown && `, ${form.howLongKnown}`}</dd></div>
                  {form.whyGoodFit && <div><dt className="shrink-0">Why they fit</dt><dd className="whitespace-pre-wrap">{form.whyGoodFit}</dd></div>}
                  <div><dt>Resume</dt><dd className="break-all">{file?.name ?? "Not added"}</dd></div>
                </dl>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {step > 0 ? <Button type="button" variant="ghost" onClick={() => setStep(step - 1)} disabled={busy}>Back</Button> : <span />}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => void save("DRAFT")} disabled={busy}>Save draft</Button>
                  <Button type="submit" disabled={busy}>{busy ? "Sending…" : step < 3 ? "Continue" : "Send referral"}</Button>
                </div>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
