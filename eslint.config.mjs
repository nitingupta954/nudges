import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Browser code must never import server code (database, secrets, SMTP)
    files: ["src/features/**", "src/components/**", "src/hooks/**", "src/lib/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["@/server/*", "@/generated/*"] }],
    },
  },
  globalIgnores([
    ".archive/**",
    ".next*/**",
    "out/**",
    "build/**",
    "coverage/**",
    "src/generated/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
