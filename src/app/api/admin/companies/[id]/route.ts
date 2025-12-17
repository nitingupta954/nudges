import { parseBody, authedRoute } from "@/server/http/route";
import { UpdateCompanySchema } from "@/server/http/validation";
import { updateCompany } from "@/server/modules/companies/company.service";

export const PATCH = authedRoute<{ id: string }>(
  "WRITE",
  async (req, _user, { id }) => ({ company: await updateCompany(id, await parseBody(req, UpdateCompanySchema)) }),
  { roles: ["ADMIN"] }
);
