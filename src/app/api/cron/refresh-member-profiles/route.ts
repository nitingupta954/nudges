import { refreshMemberProfiles } from "@/server/cron/refresh-member-profiles";
import { cronRoute } from "@/server/cron/run-cron-job";

export const maxDuration = 60;

export const GET = cronRoute("refresh-member-profiles", refreshMemberProfiles);
