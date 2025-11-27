import { authedRoute } from "@/server/http/route";
import { z } from "zod";
import { getLeaderboard } from "@/server/modules/gamification/gamification.service";

const PeriodSchema = z.enum(["week", "month", "all"]).catch("month");

export const GET = authedRoute("READ", (req, user) =>
  getLeaderboard(PeriodSchema.parse(new URL(req.url).searchParams.get("period")), user)
);
