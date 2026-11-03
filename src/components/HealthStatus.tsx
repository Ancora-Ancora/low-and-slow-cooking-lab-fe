import { useEffect, useState } from "react";
import { checkHealth, type HealthResult } from "../api/health";

type State = { kind: "checking" } | HealthResult;

function describe(state: State): string {
  switch (state.kind) {
    case "checking":
      return "Checking backend…";
    case "up":
      return "Backend is up";
    case "error":
      return `Backend error: ${state.detail}`;
    case "unreachable":
      return "Backend is unreachable";
  }
}

export function HealthStatus() {
  const [state, setState] = useState<State>({ kind: "checking" });

  useEffect(() => {
    let active = true;
    void checkHealth().then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return <p role="status">{describe(state)}</p>;
}
