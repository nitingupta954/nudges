import { prisma } from "@/server/db/prisma";

export type NotificationType = "REFERRAL_RECEIVED" | "REFERRAL_STATUS_UPDATED" | "JOB_CLOSING_SOON" | "ACCESS_REQUEST" | "ACCESS_APPROVED" | "BONUS_PAID";

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

/** Notifications are a side effect: a failure is logged and never breaks the caller. */
export async function notify(input: NotificationInput): Promise<void> {
  try {
    await prisma.notification.create({ data: input });
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
}

export async function listNotifications(userId: string, options: { limit?: number; unreadOnly?: boolean } = {}) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId, ...(options.unreadOnly && { readAt: null }) },
      orderBy: { createdAt: "desc" },
      take: options.limit ?? 50,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { notifications, unreadCount };
}

/** Mark the given notifications as read, or all of them when no ids are given. */
export async function markRead(userId: string, ids?: string[]): Promise<number> {
  const { count } = await prisma.notification.updateMany({
    where: { userId, readAt: null, ...(ids && { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  return count;
}

export async function clearNotifications(userId: string): Promise<number> {
  const { count } = await prisma.notification.deleteMany({ where: { userId } });
  return count;
}
