/** Browser client for the app's own API. Failures throw; nothing falls back to sample data. */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Params = Record<string, string | number | boolean | null | undefined>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** A plain object is sent as JSON, FormData as it is. */
  body?: unknown;
  /** Empty values are left out of the query string. */
  params?: Params;
}

export async function api<T = unknown>(path: string, { method = "GET", body, params }: RequestOptions = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const isForm = body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(query.size ? `${path}?${query}` : path, {
      method,
      credentials: "same-origin",
      headers: body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("We couldn't reach the server. Check your connection and try again.", 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // Validation errors arrive as "field: message"; people only need the message.
    const detail = Array.isArray(data?.details) ? String(data.details[0] ?? "").replace(/^[\w.]*:\s*/, "") : "";
    throw new ApiError(detail || data?.error || "Something went wrong. Please try again.", response.status, data?.code);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

/** What the browser may report; the server records everything else itself. */
type ClientEvent = "JOB_VIEWED" | "JOB_SEARCHED" | "MESSAGE_COPIED" | "REFERRAL_STARTED" | "SHARE_CLICKED";

/** Analytics must never get in the user's way, so failures are ignored. */
export function trackEvent(type: ClientEvent, jobId?: string, metadata?: Record<string, unknown>): void {
  void api("/api/events", { method: "POST", body: { type, jobId, metadata } }).catch(() => undefined);
}
