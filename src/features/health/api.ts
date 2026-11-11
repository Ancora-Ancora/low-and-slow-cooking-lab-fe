export type HealthResult =
  { kind: "up" } | { kind: "error"; detail: string } | { kind: "unreachable" };

const UNREACHABLE_STATUSES = [502, 503, 504];

export async function checkHealth(): Promise<HealthResult> {
  let response: Response;
  try {
    response = await fetch("/api/health", {
      headers: { Accept: "application/json" },
    });
  } catch {
    return { kind: "unreachable" };
  }

  if (UNREACHABLE_STATUSES.includes(response.status)) {
    return { kind: "unreachable" };
  }
  if (!response.ok) {
    return { kind: "error", detail: `HTTP ${response.status}` };
  }

  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      (body as { status?: unknown }).status === "ok"
    ) {
      return { kind: "up" };
    }
  } catch {
    // fall through: a body that is not valid JSON is an unexpected response
  }
  return { kind: "error", detail: "Unexpected response" };
}
