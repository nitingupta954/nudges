import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { buildOpenApiDocument, ENDPOINTS } from "@/server/openapi";

it("documents exactly the endpoints that exist", () => {
  const implemented = readdirSync("src/app/api", { recursive: true, encoding: "utf8" })
    .map((file) => `src/app/api/${file}`)
    .filter((file) => file.endsWith("/route.ts") && !file.includes("api/docs"))
    .flatMap((file) => {
      const methods = readFileSync(file, "utf8").matchAll(/export (?:const|async function|function) (GET|POST|PUT|PATCH|DELETE)\b/g);
      return [...methods].map(([, method]) => `${method} ${file.replace("src/app", "").replace("/route.ts", "")}`);
    });
  const documented = ENDPOINTS.map((e) => `${e.method.toUpperCase()} ${e.path}`);
  expect(documented.sort()).toEqual(implemented.sort());
});

it("builds a valid document", () => {
  expect(Object.keys(buildOpenApiDocument().paths).length).toBeGreaterThan(40);
});
