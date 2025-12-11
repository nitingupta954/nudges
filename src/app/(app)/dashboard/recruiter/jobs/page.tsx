"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Briefcase, CaretDown, CaretUp, DownloadSimple, Plus } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { SearchBar } from "@/components/ui/search-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-context";
import { JobFormDialog } from "@/features/jobs/components/job-form-dialog";
import { useJobActions, useJobs } from "@/features/jobs/hooks/use-jobs";
import { downloadCsv } from "@/lib/csv";
import { closingLabel, jobLocation, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Job } from "@/types";

const COLUMNS = [
  { key: "title", label: "Job" }, { key: "viewCount", label: "Views" }, { key: "referralCount", label: "Referrals" },
  { key: "closingDate", label: "Closes" }, { key: "createdAt", label: "Posted" },
] as const;
type SortKey = (typeof COLUMNS)[number]["key"];
const STATES = { all: "All", open: "Open", closed: "Closed" } as const;

function compare(a: Job, b: Job, key: SortKey): number {
  const [x, y] = [a[key], b[key]];
  if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
  return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
}

function RecruiterJobs() {
  const { user } = useAuth();
  const router = useRouter();
  const wantsNew = useSearchParams().has("new");
  const { data, error, refetch } = useJobs({ isActive: "all", limit: 100, createdBy: user?.role === "ADMIN" ? undefined : user?.id });
  const { update } = useJobActions();
  const [search, setSearch] = useState("");
  const [state, setState] = useState<keyof typeof STATES>("all");
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: "createdAt", descending: true });
  const [selected, setSelected] = useState<string[]>([]);

  const rows = (data?.jobs ?? [])
    .filter((job) => (state === "all" || job.isActive === (state === "open")) && `${job.title} ${job.company}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => compare(a, b, sort.key) * (sort.descending ? -1 : 1));
  const chosen = rows.filter((job) => selected.includes(job.id));

  async function setActive(isActive: boolean) {
    const results = await Promise.allSettled(chosen.map((job) => update.mutateAsync({ id: job.id, isActive })));
    const failed = results.filter((result) => result.status === "rejected").length;
    if (failed) toast.error(`${failed} of ${results.length} jobs couldn't be changed`);
    else toast.success(`${results.length} ${results.length === 1 ? "job" : "jobs"} ${isActive ? "opened" : "closed"}`);
    setSelected([]);
  }

  const exportRows = () =>
    downloadCsv("jobs.csv", [
      ["Title", "Company", "Location", "Status", "Views", "Referrals", "Closes", "Posted"],
      ...(chosen.length ? chosen : rows).map((job) => [job.title, job.company, jobLocation(job), job.isActive ? "Open" : "Closed", job.viewCount, job.referralCount, job.closingDate?.slice(0, 10), job.createdAt.slice(0, 10)]),
    ]);

  return (
    <>
      <PageHeader title="Jobs" text={user?.role === "ADMIN" ? "Every job on Nudges." : "The jobs you have posted."} actions={<Button onClick={() => router.replace("?new=1")}><Plus weight="bold" aria-hidden />Post a job</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBar value={search} onSearch={setSearch} placeholder="Search jobs" />
        <div className="glass flex gap-1 rounded-full p-1" role="group" aria-label="Status">
          {(Object.keys(STATES) as (keyof typeof STATES)[]).map((key) => <button key={key} type="button" aria-pressed={state === key} onClick={() => setState(key)} className={cn("h-10 rounded-full px-4 text-sm font-semibold", state === key && "bg-ink text-white")}>{STATES[key]}</button>)}
        </div>
        <Button variant="outline" className="ms-auto" onClick={exportRows} disabled={rows.length === 0}><DownloadSimple weight="bold" aria-hidden />Export</Button>
      </div>
      {chosen.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-ink p-2 ps-5 text-sm text-white" role="status">
          <span className="me-auto">{chosen.length} selected</span>
          <Button size="sm" onClick={() => void setActive(true)} disabled={update.isPending}>Open</Button>
          <Button size="sm" className="bg-white/15 text-white hover:bg-white/25" onClick={() => void setActive(false)} disabled={update.isPending}>Close</Button>
        </div>
      )}
      {error ? <LoadError error={error} onRetry={() => void refetch()} />
        : !data ? <Skeleton className="h-80 rounded-[1.5rem]" />
        : rows.length === 0 ? <EmptyState icon={Briefcase} title={data.jobs.length ? "No jobs match" : "No jobs yet"} description={data.jobs.length ? "Try another search or status." : "Post your first job to start receiving referrals."} action={data.jobs.length ? undefined : { label: "Post a job", onClick: () => router.replace("?new=1") }} />
        : (
          <div className="glass overflow-hidden rounded-[1.5rem] shadow-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 ps-5"><input type="checkbox" className="size-4.5 accent-primary" aria-label="Select all jobs" checked={chosen.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((job) => job.id) : [])} /></TableHead>
                  {COLUMNS.map(({ key, label }) => (
                    <TableHead key={key} aria-sort={sort.key === key ? (sort.descending ? "descending" : "ascending") : undefined}>
                      <button type="button" className="inline-flex h-11 items-center gap-1 font-semibold" onClick={() => setSort({ key, descending: sort.key === key ? !sort.descending : key !== "title" })}>
                        {label}{sort.key === key && (sort.descending ? <CaretDown size={12} weight="bold" aria-hidden /> : <CaretUp size={12} weight="bold" aria-hidden />)}
                      </button>
                    </TableHead>
                  ))}
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((job) => {
                  const closing = closingLabel(job.closingDate);
                  return (
                    <TableRow key={job.id}>
                      <TableCell className="ps-5"><input type="checkbox" className="size-4.5 accent-primary" aria-label={`Select ${job.title}`} checked={selected.includes(job.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, job.id] : selected.filter((id) => id !== job.id))} /></TableCell>
                      <TableCell className="py-4"><Link href={`/dashboard/recruiter/jobs/${job.id}`} className="font-semibold hover:text-brand hover:underline">{job.title}</Link><p className="text-xs text-muted-foreground">{job.company} · {jobLocation(job)}</p></TableCell>
                      <TableCell className="tabular-nums">{job.viewCount}</TableCell>
                      <TableCell className="tabular-nums">{job.referralCount}</TableCell>
                      <TableCell className={cn(closing?.urgent && "font-semibold text-warning")}>{closing?.text.replace(/^Closes /, "") ?? "No date"}</TableCell>
                      <TableCell>{shortDate(job.createdAt)}</TableCell>
                      <TableCell><span className={cn("rounded-full px-3 py-1 text-xs font-semibold", job.isActive ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")}>{job.isActive ? "Open" : "Closed"}</span></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      <JobFormDialog open={wantsNew} onOpenChange={(open) => { if (!open) router.replace("/dashboard/recruiter/jobs"); }} />
    </>
  );
}

export default function RecruiterJobsPage() {
  return <Suspense><RecruiterJobs /></Suspense>;
}
