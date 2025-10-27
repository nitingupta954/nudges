import { AsyncLocalStorage } from "async_hooks";

/**
 * Carries the id of the user an AI call is made for, so usage can be recorded
 * and limited per user without passing the id through every function.
 */
const storage = new AsyncLocalStorage<string>();

export function runWithAIUser<T>(userId: string, fn: () => T): T {
  return storage.run(userId, fn);
}

export function getAIUser(): string | null {
  return storage.getStore() ?? null;
}
