"use client";

import { useState } from "react";
import { Buildings, Plus } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, TextField } from "@/components/ui/form-field";
import { LoadError } from "@/components/ui/load-error";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { TagInput } from "@/components/ui/tag-input";
import { useCompanies, useSaveCompany, type AdminCompany } from "@/features/admin/use-admin";
import { errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";

function CompanyForm({ company, onDone }: { company?: AdminCompany; onDone: () => void }) {
  const save = useSaveCompany();
  const [domains, setDomains] = useState(company?.domains ?? []);
  const [form, setForm] = useState({
    name: company?.name ?? "", bonus: company?.referralBonus?.toString() ?? "",
    currency: company?.bonusCurrency ?? "USD", wait: String(company?.bonusWaitDays ?? 90),
  });
  const text = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    save.mutate(
      { id: company?.id, name: form.name.trim(), domains, referralBonus: form.bonus ? Number(form.bonus) : null, bonusCurrency: form.currency, bonusWaitDays: Number(form.wait) },
      { onSuccess: () => { toast.success(company ? "Company saved" : "Company added"); onDone(); }, onError: (error) => void toast.error(errorMessage(error)) }
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField label="Name" required maxLength={200} {...text("name")} />
      <Field label="Work email domains" hint="People who sign up with these addresses are matched to this company. Example: acme.com">
        {({ id }) => <TagInput id={id} tags={domains} onChange={(next) => setDomains(next.map((d) => d.toLowerCase().replace(/^@/, "")))} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem_1fr]">
        <TextField label="Referral bonus (optional)" type="number" min={1} {...text("bonus")} />
        <Field label="Currency">{(props) => <NativeSelect {...props} {...text("currency")}>{["USD", "EUR", "GBP", "INR"].map((c) => <NativeSelectOption key={c} value={c}>{c}</NativeSelectOption>)}</NativeSelect>}</Field>
        <TextField label="Due, days after hire" type="number" min={0} max={365} required {...text("wait")} />
      </div>
      <p className="text-xs text-muted-foreground">A changed bonus applies to future hires only.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : company ? "Save changes" : "Add company"}</Button>
      </div>
    </form>
  );
}

export default function AdminCompanies() {
  const { data, error, refetch } = useCompanies();
  const [editing, setEditing] = useState<AdminCompany | "new" | null>(null);
  const company = editing === "new" ? undefined : editing ?? undefined;

  return (
    <>
      <PageHeader title="Companies" text="Employees see and refer to their own company's jobs only." actions={<Button onClick={() => setEditing("new")}><Plus weight="bold" aria-hidden />Add company</Button>} />
      {error ? <LoadError error={error} onRetry={() => void refetch()} />
        : !data ? <Skeleton className="h-64 rounded-[1.5rem]" />
        : data.length === 0 ? <EmptyState icon={Buildings} title="No companies yet" description="Add one with its email domain, so its people can join." action={{ label: "Add company", onClick: () => setEditing("new") }} />
        : (
          <ul className="grid gap-5 md:grid-cols-2">
            {data.map((item) => (
              <li key={item.id} className="glass flex flex-col rounded-[1.5rem] p-6 shadow-card">
                <div className="flex items-start justify-between gap-4"><h2 className="text-2xl">{item.name}</h2><Button size="sm" variant="outline" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>Edit</Button></div>
                <dl className="mt-4 space-y-2 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-6 [&_dd]:text-right [&_dd]:font-medium [&_dt]:text-muted-foreground">
                  <div><dt>Email domains</dt><dd className="break-all">{item.domains.join(", ") || "None, so people are added by hand"}</dd></div>
                  <div><dt>People</dt><dd className="tabular-nums">{item.people}</dd></div>
                  <div><dt>Open jobs</dt><dd className="tabular-nums">{item.openJobs}</dd></div>
                  <div><dt>Referral bonus</dt><dd>{item.referralBonus ? `${formatMoney(item.referralBonus, item.bonusCurrency)}, ${item.bonusWaitDays} days after the hire` : "None"}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[1.75rem] sm:max-w-xl">
          <DialogHeader><DialogTitle className="text-2xl">{company ? `Edit ${company.name}` : "Add a company"}</DialogTitle><DialogDescription>Its people, jobs and referrals stay separate from other companies.</DialogDescription></DialogHeader>
          {editing && <CompanyForm key={company?.id ?? "new"} company={company} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
