import { execFileSync } from "node:child_process";
import { Client } from "pg";

/** Override to use another server. The database is wiped, so its name must end in "_test". */
const TEST_URL = process.env.TEST_DATABASE_URL ?? "postgresql://nudges:nudges@127.0.0.1:5433/nudges_test";

/** Create an empty test database with the real migrations applied. */
export default async function setup() {
  const url = new URL(TEST_URL);
  const name = url.pathname.slice(1);
  if (!/^\w+_test$/.test(name)) throw new Error(`Refusing to wipe "${name}": the test database name must end in "_test"`);

  const server = new URL(TEST_URL);
  server.pathname = "/postgres";
  const client = new Client({ connectionString: server.toString() });
  await client.connect().catch(() => {
    throw new Error("Tests need PostgreSQL. Start it with: docker compose up -d db");
  });
  await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE "${name}"`);
  await client.end();

  Object.assign(process.env, {
    DATABASE_URL: TEST_URL,
    AUTH_SECRET: "test-secret-test-secret-test-secret",
    CRON_SECRET: "test-cron-secret",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    // Never call paid or outside services from tests
    OPENAI_API_KEY: "",
    NVIDIA_API_KEY: "",
    SMTP_HOST: "",
    BREVO_API_KEY: "",
  });
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "pipe" });
}
