import { api } from "../../shared/api/client";

export type HealthResult =
  { kind: "up" } | { kind: "error"; detail: string } | { kind: "unreachable" };

const UNREACHABLE_STATUSES = [502, 503, 504];

export const HEALTH_TIMEOUT_MS = 5000;

const getHealth = (signal: AbortSignal) =>
  api.GET("/api/health", { headers: { Accept: "application/json" }, signal });

export async function checkHealth(): Promise<HealthResult> {
  let result: Awaited<ReturnType<typeof getHealth>>;
  const controller = new AbortController();
  const timer = setTimeout(
    () =>
      controller.abort(
        new DOMException("Health check timed out", "TimeoutError"),
      ),
    HEALTH_TIMEOUT_MS,
  );
  try {
    result = await getHealth(controller.signal);
  } catch (error) {
    // openapi-fetch rejects with SyntaxError when a 200 body is not valid JSON
    if (error instanceof SyntaxError) {
      return { kind: "error", detail: "Unexpected response" };
    }
    // A network failure and the timeout abort (TimeoutError) both end up here
    return { kind: "unreachable" };
  } finally {
    clearTimeout(timer);
  }

  const { data, response } = result;
  if (UNREACHABLE_STATUSES.includes(response.status)) {
    return { kind: "unreachable" };
  }
  if (!response.ok) {
    return { kind: "error", detail: `HTTP ${response.status}` };
  }
  if (data?.status === "ok") {
    return { kind: "up" };
  }
  return { kind: "error", detail: "Unexpected response" };
}
