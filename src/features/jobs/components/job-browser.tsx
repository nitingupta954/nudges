"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookmarkSimple, Clock, FloppyDisk, HouseLine, MagnifyingGlass, Target, X, type Icon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterPanel } from "@/components/ui/filter-panel";
import { Field, TextField } from "@/components/ui/form-field";
import { LoadError } from "@/components/ui/load-error";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SearchBar } from "@/components/ui/search-bar";
import { useJobs } from "@/features/jobs/hooks/use-jobs";
import { useDebounced } from "@/hooks/use-debounced";
import { trackEvent } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { DOMAIN_SUGGESTIONS, EXPERIENCE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { JobFilters } from "@/types";
import { JobCard, JobGridSkeleton } from "./job-card";

const PAGE_SIZE = 12;
const SAVED_KEY = "nudges:searches";

const TOGGLES: { key: "goodFit" | "closingSoon" | "saved" | "isRemote"; label: string; icon: Icon }[] = [
  { key: "goodFit", label: "Good fit", icon: Target },
  { key: "closingSoon", label: "Closing soon", icon: Clock },
  { key: "isRemote", label: "Remote", icon: HouseLine },
  { key: "saved", label: "Saved", icon: BookmarkSimple },
];

const SORTS: Record<string, { label: string; filters: JobFilters }> = {
  match: { label: "Best match", filters: { orderBy: "matchScore", orderDir: "desc" } },
  newest: { label: "Newest", filters: { orderBy: "createdAt", orderDir: "desc" } },
  closing: { label: "Closing first", filters: { orderBy: "closingDate", orderDir: "asc" } },
  salary: { label: "Highest salary", filters: { orderBy: "salaryMax", orderDir: "desc" } },
};

interface SavedSearch { name: string; filters: JobFilters }

function readSavedSearches(): SavedSearch[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function describe(filters: JobFilters): string {
  const parts = [
    filters.search && `“${filters.search}”`,
    filters.domain && titleCase(filters.domain),
    filters.experienceLevel && EXPERIENCE_LABELS[filters.experienceLevel as keyof typeof EXPERIENCE_LABELS],
    filters.location,
    ...TOGGLES.filter((t) => filters[t.key]).map((t) => t.label),
  ];
  return parts.filter(Boolean).join(", ");
}

export function JobBrowser() {
  const params = useSearchParams();
  const [filters, setFilters] = useState<JobFilters>(() => ({
    search: params.get("search") ?? "",
    goodFit: params.has("goodFit"),
    closingSoon: params.has("closingSoon"),
    saved: params.has("saved"),
  }));
  const [sort, setSort] = useState("match");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [searches, setSearches] = useState(readSavedSearches);

  const settled = useDebounced(filters);
  // "false" would filter for the opposite, so unset switches are left out
  const active = Object.fromEntries(Object.entries(settled).filter(([, value]) => value)) as JobFilters;
  const { data, isPending, isPlaceholderData, error, refetch } = useJobs({ ...active, ...SORTS[sort].filters, limit });

  const search = active.search;
  useEffect(() => {
    if (search) trackEvent("JOB_SEARCHED", undefined, { search });
  }, [search]);

  const change = (next: JobFilters) => {
    setFilters({ ...filters, ...next });
    setLimit(PAGE_SIZE);
  };
  const clear = () => {
    setFilters({});
    setLimit(PAGE_SIZE);
  };
  const store = (next: SavedSearch[]) => {
    setSearches(next);
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  };
  const name = describe(active);
  const panelCount = [filters.domain, filters.experienceLevel, filters.location].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBar value={filters.search ?? ""} onSearch={(value) => change({ search: value })} placeholder="Search title, company or skill" className="max-w-none flex-[1_1_18rem]" />
        <FilterPanel activeCount={panelCount} onClearAll={() => change({ domain: "", experienceLevel: "", location: "" })}>
          <Field label="Industry">
            {(props) => (
              <NativeSelect {...props} value={filters.domain ?? ""} onChange={(e) => change({ domain: e.target.value })}>
                <NativeSelectOption value="">Any industry</NativeSelectOption>
                {DOMAIN_SUGGESTIONS.map((d) => <NativeSelectOption key={d} value={d}>{titleCase(d)}</NativeSelectOption>)}
              </NativeSelect>
            )}
          </Field>
          <Field label="Experience">
            {(props) => (
              <NativeSelect {...props} value={filters.experienceLevel ?? ""} onChange={(e) => change({ experienceLevel: e.target.value })}>
                <NativeSelectOption value="">Any level</NativeSelectOption>
                {Object.entries(EXPERIENCE_LABELS).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
              </NativeSelect>
            )}
          </Field>
          <TextField label="Location" value={filters.location ?? ""} onChange={(e) => change({ location: e.target.value })} />
        </FilterPanel>
        <NativeSelect aria-label="Sort jobs" value={sort} onChange={(e) => setSort(e.target.value)}>
          {Object.entries(SORTS).map(([key, { label }]) => <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>)}
        </NativeSelect>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TOGGLES.map(({ key, label, icon: ToggleIcon }) => (
          <button
            key={key} type="button" aria-pressed={Boolean(filters[key])} onClick={() => change({ [key]: !filters[key] })}
            className={cn("inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium", filters[key] ? "border-ink bg-ink text-white" : "bg-card hover:bg-accent")}
          >
            <ToggleIcon size={18} weight={filters[key] ? "fill" : "duotone"} aria-hidden />{label}
          </button>
        ))}
        {name && (
          <>
            <Button variant="ghost" size="sm" onClick={clear}><X weight="bold" aria-hidden />Clear</Button>
            {!searches.some((s) => s.name === name) && (
              <Button variant="ghost" size="sm" onClick={() => { store([{ name, filters: active }, ...searches].slice(0, 8)); toast.success("Search saved on this device"); }}>
                <FloppyDisk weight="duotone" aria-hidden />Save this search
              </Button>
            )}
          </>
        )}
      </div>

      {searches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Saved searches</span>
          {searches.map((saved) => (
            <span key={saved.name} className="inline-flex items-center rounded-full bg-secondary text-secondary-foreground">
              <button type="button" className="h-9 ps-4 pe-1 font-medium hover:underline" onClick={() => { setFilters(saved.filters); setLimit(PAGE_SIZE); }}>{saved.name}</button>
              <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-card" aria-label={`Delete saved search ${saved.name}`} onClick={() => store(searches.filter((s) => s !== saved))}><X size={12} weight="bold" aria-hidden /></button>
            </span>
          ))}
        </div>
      )}

      {error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <JobGridSkeleton />
      ) : data.jobs.length === 0 ? (
        <EmptyState
          icon={MagnifyingGlass}
          title={name ? "No jobs match these filters" : "No open jobs right now"}
          description={name ? "Try removing a filter or searching for something broader." : "New jobs appear here as soon as a recruiter posts them."}
          action={name ? { label: "Clear filters", onClick: clear } : undefined}
        />
      ) : (
        <div className={cn("space-y-5 transition-opacity", isPlaceholderData && "opacity-60")}>
          <p className="text-sm text-muted-foreground" role="status">{data.total} {data.total === 1 ? "job" : "jobs"}</p>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{data.jobs.map((job) => <JobCard key={job.id} job={job} />)}</div>
          {data.jobs.length < data.total && limit < 100 && (
            <div className="text-center"><Button variant="outline" onClick={() => setLimit(Math.min(100, limit + PAGE_SIZE))}>Show more jobs</Button></div>
          )}
        </div>
      )}
    </div>
  );
}
