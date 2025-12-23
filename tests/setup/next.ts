import { vi } from "vitest";

// after() only works inside a Next.js request, and tests call the handlers directly
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: () => {},
}));
