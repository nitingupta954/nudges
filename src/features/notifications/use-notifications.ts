"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AppNotification } from "@/types";

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ notifications: AppNotification[]; unreadCount: number }>("/api/notifications"),
    refetchInterval: 60_000,
    enabled,
  });
}

export function useNotificationActions() {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: ["notifications"] });
  return {
    /** No ids marks everything as read */
    markRead: useMutation({
      mutationFn: (ids?: string[]) => api("/api/notifications", { method: "PATCH", body: { ids } }),
      onSuccess,
    }),
    clear: useMutation({ mutationFn: () => api("/api/notifications", { method: "DELETE" }), onSuccess }),
  };
}
