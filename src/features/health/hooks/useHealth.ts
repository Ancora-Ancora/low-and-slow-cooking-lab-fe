import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { checkHealth, type HealthResult } from "../api";

export function useHealth(): UseQueryResult<HealthResult> {
  return useQuery({ queryKey: ["health"], queryFn: checkHealth });
}
