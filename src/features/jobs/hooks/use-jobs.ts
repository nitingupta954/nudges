"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Job, JobFilters, JobSummary } from "@/types";

export function useJobs(filters: JobFilters = {}, enabled = true) {
  return useQuery({
    queryKey: ["jobs", "list", filters],
    queryFn: () => api<{ jobs: Job[]; total: number }>("/api/jobs", { params: { ...filters } }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useJob(jobId: string) {
  return useQuery({
    queryKey: ["jobs", "detail", jobId],
    queryFn: () => api<{ job: Job }>(`/api/jobs/${jobId}`).then((data) => data.job),
  });
}

export function useJobStats() {
  return useQuery({
    queryKey: ["jobs", "stats"],
    queryFn: () => api<{ totalJobs: number; closingSoon: number; goodFit: number; saved: number }>("/api/jobs/stats"),
  });
}

export function useJobSummary(jobId: string) {
  return useQuery({ queryKey: ["jobs", "summary", jobId], queryFn: () => api<JobSummary>(`/api/jobs/${jobId}/summary`) });
}

export function useSimilarJobs(jobId: string) {
  return useQuery({
    queryKey: ["jobs", "similar", jobId],
    queryFn: () => api<{ jobs: Job[] }>(`/api/jobs/${jobId}/similar`).then((data) => data.jobs),
  });
}

export type JobInput = Partial<
  Pick<Job, "title" | "description" | "location" | "isRemote" | "salaryMin" | "salaryMax" | "salaryCurrency" | "experienceLevel" | "domain" | "closingDate" | "isActive">
> & { companyId?: string; targetCompanies?: string[]; sourceUrl?: string };

export function useJobActions() {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: ["jobs"] });
  return {
    setSaved: useMutation({
      mutationFn: ({ id, saved }: { id: string; saved: boolean }) =>
        api(`/api/jobs/${id}/save`, { method: saved ? "PUT" : "DELETE" }),
      onSuccess,
    }),
    create: useMutation({
      mutationFn: (input: JobInput) => api<{ job: Job }>("/api/jobs", { method: "POST", body: input }),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, ...input }: JobInput & { id: string }) => api(`/api/jobs/${id}`, { method: "PATCH", body: input }),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api(`/api/jobs/${id}`, { method: "DELETE" }),
      // Everything but the deleted job itself, which its page may still be showing
      onSuccess: (_result, id) => client.invalidateQueries({ queryKey: ["jobs"], predicate: ({ queryKey }) => !queryKey.includes(id) }),
    }),
  };
}
