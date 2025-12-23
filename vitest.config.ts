import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    globalSetup: "tests/setup/database.ts",
    setupFiles: "tests/setup/next.ts",
    // Test files share one database
    fileParallelism: false,
    coverage: { include: ["src/server/**", "src/features/**/*.ts"], exclude: ["src/generated/**"] },
  },
});
