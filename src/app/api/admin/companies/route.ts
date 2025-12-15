import { parseBody, authedRoute } from "@/server/http/route";
import { CompanySchema } from "@/server/http/validation";
import { createCompany, listCompanies } from "@/server/modules/companies/company.service";

export const GET = authedRoute("READ", async () => ({ companies: await listCompanies() }), { roles: ["ADMIN"] });
export const POST = authedRoute(
  "WRITE",
  async (req) => ({ company: await createCompany(await parseBody(req, CompanySchema)) }),
  { roles: ["ADMIN"] }
);
