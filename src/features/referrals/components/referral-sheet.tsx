"use client";

import { useState } from "react";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/form-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { EmailComposerDialog } from "@/features/email/components/email-composer-dialog";
import { ResumePanel } from "@/features/resumes/components/resume-panel";
import { useReferralActions } from "@/features/referrals/hooks/use-referrals";
import { errorMessage } from "@/lib/api";
import { formatMoney, shortDate } from "@/lib/format";
import { RELATION_LABELS, REVIEW_STATUSES, STATUS_META } from "@/lib/labels";
import type { Referral, ReferralStatus } from "@/types";
import { StatusBadge } from "./referral-status";
import { ReferralTimeline } from "./referral-timeline";

function Bonus({ referral, bonus }: { referral: Referral; bonus: NonNullable<Referral["bonus"]> }) {
  const { setStatus } = useReferralActions();
  const due = !bonus.dueAt || new Date(bonus.dueAt) <= new Date();
  const settle = (decision: "PAID" | "CANCELLED", done: string) =>
    setStatus.mutate({ id: referral.id, bonus: decision }, { onSuccess: () => void toast.success(done), onError: (error) => void toast.error(errorMessage(error)) });
  return (
    <div className="space-y-3 rounded-2xl bg-muted p-4 text-sm">
      <p><strong className="font-semibold">{formatMoney(bonus.amount, bonus.currency)} bonus for {referral.referrerName}</strong><br />{bonus.paidAt ? `Paid on ${shortDate(bonus.paidAt)}` : bonus.dueAt && `${due ? "Due since" : "Due on"} ${shortDate(bonus.dueAt)}`}</p>
      {!bonus.paidAt && (
        <div className="flex flex-wrap gap-2">
          {due && <ConfirmButton title="Mark this bonus as paid?" text={`Do this after payroll has paid ${referral.referrerName}. Nudges doesn't send money.`} action="Mark as paid" onConfirm={() => settle("PAID", "Bonus marked as paid")}>Mark as paid</ConfirmButton>}
          <ConfirmButton title="Cancel this bonus?" text={`For example, because ${referral.candidateName} left before it was due.`} action="Cancel bonus" onConfirm={() => settle("CANCELLED", "Bonus cancelled")}>Cancel bonus</ConfirmButton>
        </div>
      )}
    </div>
  );
}

function Details({ referral }: { referral: Referral }) {
  const { setStatus } = useReferralActions();
  const [status, setNext] = useState<ReferralStatus>(referral.status);
  const [notes, setNotes] = useState(referral.reviewNotes ?? "");
  const [reason, setReason] = useState(referral.rejectionReason ?? "");
  const [emailing, setEmailing] = useState(false);
  const withdrawn = referral.status === "WITHDRAWN";

  function save() {
    setStatus.mutate(
      { id: referral.id, status, reviewNotes: notes, rejectionReason: status === "REJECTED" ? reason : undefined },
      { onSuccess: () => void toast.success("Referral updated"), onError: (error) => void toast.error(errorMessage(error)) }
    );
  }

  return (
    <div className="space-y-6 px-4 pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={referral.status} />
      </div>
      <dl className="space-y-3 text-sm [&_dt]:text-muted-foreground">
        <div><dt>Email</dt><dd className="break-all">{referral.candidateEmail}</dd></div>
        {referral.candidatePhone && <div><dt>Phone</dt><dd>{referral.candidatePhone}</dd></div>}
        {referral.candidateLinkedIn && <div><dt>LinkedIn</dt><dd><a href={referral.candidateLinkedIn} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">{referral.candidateLinkedIn}</a></dd></div>}
        <div><dt>Referred by</dt><dd>{referral.referrerName}: {RELATION_LABELS[referral.relationType].toLowerCase()}{referral.howLongKnown && `, ${referral.howLongKnown}`}{referral.workedTogether && ", worked together"}</dd></div>
        {referral.whyGoodFit && <div><dt>Why they fit</dt><dd className="whitespace-pre-wrap">{referral.whyGoodFit}</dd></div>}
        {referral.note && <div><dt>Note</dt><dd className="whitespace-pre-wrap">{referral.note}</dd></div>}
      </dl>

      <ResumePanel referral={referral} />

      {referral.bonus && <Bonus referral={referral} bonus={referral.bonus} />}

      {!withdrawn && (
        <div className="space-y-4 rounded-2xl bg-muted p-4">
          <Field label="Status">
            {(props) => (
              <NativeSelect {...props} value={status} onChange={(e) => setNext(e.target.value as ReferralStatus)}>
                {!REVIEW_STATUSES.includes(referral.status) && <NativeSelectOption value={referral.status}>{STATUS_META[referral.status].label}</NativeSelectOption>}
                {REVIEW_STATUSES.map((value) => <NativeSelectOption key={value} value={value}>{STATUS_META[value].label}</NativeSelectOption>)}
              </NativeSelect>
            )}
          </Field>
          {status === "REJECTED" && <Field label="Reason (optional)" hint="Only recruiters and administrators can see this.">{(props) => <Textarea {...props} rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>}
          <Field label="Review notes" hint="Only recruiters and administrators can see these.">{(props) => <Textarea {...props} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={setStatus.isPending}>{setStatus.isPending ? "Saving…" : "Save"}</Button>
            <Button variant="outline" onClick={() => setEmailing(true)}><EnvelopeSimple weight="duotone" aria-hidden />Email candidate</Button>
          </div>
        </div>
      )}
      <div><h3 className="mb-4 font-semibold">Activity</h3><ReferralTimeline referral={referral} /></div>
      {emailing && (
        <EmailComposerDialog open onOpenChange={setEmailing} referralId={referral.id} candidateName={referral.candidateName} candidateEmail={referral.candidateEmail} jobTitle={referral.jobTitle} companyName={referral.companyName} currentStatus={status === "PENDING" ? "SUBMITTED" : status} />
      )}
    </div>
  );
}

export function ReferralSheet({ referral, onClose }: { referral?: Referral; onClose: () => void }) {
  return (
    <Sheet open={Boolean(referral)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {referral && (
          <>
            <SheetHeader><SheetTitle className="text-2xl">{referral.candidateName}</SheetTitle><SheetDescription>{referral.jobTitle} at {referral.companyName}</SheetDescription></SheetHeader>
            <Details key={`${referral.id}-${referral.status}`} referral={referral} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
