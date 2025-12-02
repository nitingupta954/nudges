"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface Badge { id: string; name: string; description: string; progress: number; target: number; earned: boolean }
export interface Achievements {
  points: number;
  level: { name: string; next: string | null; pointsToNext: number };
  streak: number;
  badges: Badge[];
}
export interface Leader { userId: string; name: string; points: number; referrals: number; hires: number; rank: number; isYou: boolean }
export type Period = "week" | "month" | "all";

export function useAchievements() {
  return useQuery({ queryKey: ["achievements"], queryFn: () => api<Achievements>("/api/users/me/achievements") });
}

export function useLeaderboard(period: Period) {
  return useQuery({
    queryKey: ["achievements", "leaderboard", period],
    queryFn: () => api<{ leaders: Leader[]; you: Leader | null }>("/api/leaderboard", { params: { period } }),
  });
}
