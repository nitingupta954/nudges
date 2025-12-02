import { runJobClosingReminders } from "@/server/cron/job-closing-reminders";
import { cronRoute } from "@/server/cron/run-cron-job";

export const maxDuration = 60;

export const GET = cronRoute("job-closing-reminders", runJobClosingReminders);
