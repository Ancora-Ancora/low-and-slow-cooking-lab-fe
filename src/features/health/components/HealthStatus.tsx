import type { HealthResult } from "../api";
import { useHealth } from "../hooks/useHealth";

function describeHealth(result: HealthResult): string {
  switch (result.kind) {
    case "up":
      return "Backend is up";
    case "error":
      return `Backend error: ${result.detail}`;
    case "unreachable":
      return "Backend is unreachable";
  }
}

export function HealthStatus() {
  const { data, isPending } = useHealth();
  return (
    <p role="status">
      {isPending ? "Checking backend…" : describeHealth(data!)}
    </p>
  );
}
