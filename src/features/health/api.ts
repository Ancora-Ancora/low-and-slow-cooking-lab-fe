import { api } from "../../shared/api/client";

export type HealthResult =
  { kind: "up" } | { kind: "error"; detail: string } | { kind: "unreachable" };

const UNREACHABLE_STATUSES = [502, 503, 504];

const getHealth = () =>
  api.GET("/api/health", { headers: { Accept: "application/json" } });

export async function checkHealth(): Promise<HealthResult> {
  let result: Awaited<ReturnType<typeof getHealth>>;
  try {
    result = await getHealth();
  } catch (error) {
    // openapi-fetch rejects with SyntaxError when a 200 body is not valid JSON
    if (error instanceof SyntaxError) {
      return { kind: "error", detail: "Unexpected response" };
    }
    return { kind: "unreachable" };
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
