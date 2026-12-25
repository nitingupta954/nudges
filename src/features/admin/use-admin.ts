"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Company, ReferralStatus, Role } from "@/types";

export interface Overview {
  usersByRole: { role: Role; count: number }[];
  activeUsers: number;
  activeJobs: number;
  waitingUsers: number;
  referralsByStatus: { status: ReferralStatus; count: number }[];
  topDomains: { domain: string | null; count: number }[];
  recentEvents: { id: string; type: string; createdAt: string; user: { name: string } | null; job: { title: string } | null }[];
}
export interface AdminUser {
  id: string; name: string; email: string; role: Role; isActive: boolean; lastLoginAt: string | null; createdAt: string;
  emailVerifiedAt: string | null; approvedAt: string | null; company: { id: string; name: string } | null;
  _count: { referrals: number; createdJobs: number };
}
export interface AdminCompany extends Company { domains: string[]; people: number; openJobs: number }
export type CompanyInput = Pick<AdminCompany, "name" | "domains" | "referralBonus" | "bonusCurrency" | "bonusWaitDays">;
interface Day { date: string; calls: number; tokens: number; cost: number }
export interface AiBudget { status?: { state: "off" | "ready" | "failing"; reason?: string; personalDataOff?: boolean }; budget: { dailySpend: number; withinBudget: boolean }; limits: { dailyBudget: number }; platform?: { usage: { daily: Day[] } } }

export const useOverview = () =>
  useQuery({ queryKey: ["admin", "overview"], queryFn: () => api<Overview>("/api/admin/overview"), refetchInterval: 30_000 });

export const useAiBudget = () =>
  useQuery({ queryKey: ["admin", "ai"], queryFn: () => api<{ data: AiBudget }>("/api/ai/budget").then((result) => result.data) });

export interface EmailStatus { state: "off" | "ready" | "failing"; provider?: string; from?: string; reason?: string }
export const useEmailStatus = () =>
  useQuery({ queryKey: ["admin", "email"], queryFn: () => api<EmailStatus>("/api/admin/email"), refetchInterval: 60_000 });

export const useUsers = (params: { search?: string; role?: string; status?: string; companyId?: string; offset: number; limit: number }) =>
  useQuery({
    queryKey: ["admin", "users", params],
    queryFn: () => api<{ users: AdminUser[]; total: number }>("/api/admin/users", { params }),
    placeholderData: keepPreviousData,
  });

export function useUpdateUsers() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { ids: string[]; role?: Role; isActive?: boolean; companyId?: string | null; approve?: true }) => api<{ updated: number }>("/api/admin/users", { method: "PATCH", body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export const useCompanies = (enabled = true) =>
  useQuery({
    queryKey: ["admin", "companies"],
    queryFn: () => api<{ companies: AdminCompany[] }>("/api/admin/companies").then((data) => data.companies),
    enabled,
  });

export function useSaveCompany() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: CompanyInput & { id?: string }) =>
      api(id ? `/api/admin/companies/${id}` : "/api/admin/companies", { method: id ? "PATCH" : "POST", body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
}
