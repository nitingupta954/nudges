"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Referral, ReferralStatus, RelationType } from "@/types";

export function useReferrals(params: { jobId?: string; myJobs?: boolean; limit?: number } = {}) {
  return useQuery({
    queryKey: ["referrals", params],
    queryFn: () => api<{ referrals: Referral[] }>("/api/referrals", { params: { limit: 200, ...params } }).then((data) => data.referrals),
  });
}

export interface ReferralInput {
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  candidateLinkedIn?: string;
  relationType: RelationType;
  howLongKnown?: string;
  workedTogether: boolean;
  workedTogetherAt?: string;
  whyGoodFit?: string;
  referralNote?: string;
  nudgeUsed?: string;
  status: "DRAFT" | "SUBMITTED";
}

export function useReferralActions() {
  const client = useQueryClient();
  const onSuccess = () => {
    for (const key of ["referrals", "jobs", "candidates", "resume", "achievements", "notifications"]) {
      void client.invalidateQueries({ queryKey: [key] });
    }
  };
  return {
    create: useMutation({
      mutationFn: (input: ReferralInput) =>
        api<{ referral: Referral }>("/api/referrals", { method: "POST", body: input }).then((data) => data.referral),
      onSuccess,
    }),
    setStatus: useMutation({
      mutationFn: ({ id, ...body }: { id: string; status?: ReferralStatus; reviewNotes?: string; rejectionReason?: string; bonus?: "PAID" | "CANCELLED" }) =>
        api(`/api/referrals/${id}/status`, { method: "PATCH", body }),
      // Also after a failure, so a card dragged on the board goes back to its real column
      onSettled: onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => api(`/api/referrals/${id}`, { method: "DELETE" }), onSuccess }),
    uploadResume: useMutation({
      mutationFn: ({ id, file }: { id: string; file: File }) => {
        const body = new FormData();
        body.set("resume", file);
        return api<{ matchScore: { overall: number } }>(`/api/referrals/${id}/resume`, { method: "POST", body });
      },
      onSuccess,
    }),
  };
}
