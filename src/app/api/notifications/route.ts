import { authedRoute, parseBody } from "@/server/http/route";
import { MarkNotificationsReadSchema } from "@/server/http/validation";
import { clearNotifications, listNotifications, markRead } from "@/server/modules/notifications/notification.service";

export const GET = authedRoute("TRACK", (req, user) =>
  listNotifications(user.id, { unreadOnly: new URL(req.url).searchParams.get("unread") === "true" }), { allowPending: true });

/** Mark the given ids as read, or everything when no ids are sent. */
export const PATCH = authedRoute("TRACK", async (req, user) => {
  const { ids } = await parseBody(req, MarkNotificationsReadSchema);
  return { updated: await markRead(user.id, ids) };
}, { allowPending: true });

export const DELETE = authedRoute("WRITE", async (_req, user) => ({ deleted: await clearNotifications(user.id) }), { allowPending: true });
