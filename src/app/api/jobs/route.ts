import { authedRoute } from "@/server/http/route";
import { createJobController, listJobsController } from "@/server/modules/jobs/job.controller";

export const GET = authedRoute("READ", listJobsController);
export const POST = authedRoute("WRITE", createJobController, { roles: ["RECRUITER", "ADMIN"] });
