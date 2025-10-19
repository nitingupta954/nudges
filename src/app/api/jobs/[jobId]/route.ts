import { authedRoute } from "@/server/http/route";
import { deleteJobController, getJobController, updateJobController } from "@/server/modules/jobs/job.controller";

type Params = { jobId: string };

export const GET = authedRoute<Params>("READ", (_req, user, { jobId }) => getJobController(jobId, user));
export const PUT = authedRoute<Params>("WRITE", (req, user, { jobId }) => updateJobController(req, jobId, user));
export const PATCH = PUT;
export const DELETE = authedRoute<Params>("WRITE", (_req, user, { jobId }) => deleteJobController(jobId, user));
