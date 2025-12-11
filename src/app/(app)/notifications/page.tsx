"use client";

import Link from "next/link";
import { Bell } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationActions, useNotifications } from "@/features/notifications/use-notifications";
import { errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const { data, error, refetch } = useNotifications();
  const { markRead, clear } = useNotificationActions();
  const onError = (err: unknown) => void toast.error(errorMessage(err));
  const items = data?.notifications ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        actions={items.length > 0 && (
          <>
            {(data?.unreadCount ?? 0) > 0 && <Button variant="outline" size="sm" onClick={() => markRead.mutate(undefined, { onError })}>Mark all read</Button>}
            <ConfirmButton title="Clear all notifications?" text="They will be deleted. Your referrals and jobs stay as they are." action="Clear all" onConfirm={() => clear.mutate(undefined, { onError })}>Clear all</ConfirmButton>
          </>
        )}
      />
      {error ? <LoadError error={error} onRetry={() => void refetch()} />
        : !data ? <Skeleton className="h-64 rounded-[1.5rem]" />
        : items.length === 0 ? <EmptyState icon={Bell} title="Nothing new" description="We'll tell you here when a referral changes or a saved job is about to close." />
        : (
          <ul className="glass divide-y overflow-hidden rounded-[1.5rem] shadow-card">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={item.link ?? "/notifications"} onClick={() => { if (!item.readAt) markRead.mutate([item.id]); }} className="flex gap-4 p-5 hover:bg-accent">
                  <span className={cn("mt-2 size-2.5 shrink-0 rounded-full", item.readAt ? "bg-border" : "bg-gold")} />
                  <span className="min-w-0 flex-1"><span className={cn("block", !item.readAt && "font-semibold")}>{item.title}{!item.readAt && <span className="sr-only"> (unread)</span>}</span><span className="text-sm text-muted-foreground">{item.message}</span></span>
                  <time dateTime={item.createdAt} className="shrink-0 text-xs text-muted-foreground">{timeAgo(item.createdAt)}</time>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
