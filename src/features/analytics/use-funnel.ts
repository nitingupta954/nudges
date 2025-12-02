"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { FunnelReport } from "@/types";

export function useFunnel(days: number, jobId?: string) {
  return useQuery({
    queryKey: ["funnel", days, jobId],
    queryFn: () => api<FunnelReport>("/api/analytics/funnel", { params: { days, jobId } }),
    placeholderData: keepPreviousData,
  });
}

/** Change against the previous period in percent; undefined when there is nothing to compare with. */
export function change(current: number, previous: number): number | undefined {
  return previous > 0 ? Math.round(((current - previous) / previous) * 100) : undefined;
}
