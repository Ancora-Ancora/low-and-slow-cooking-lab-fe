import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { getMe, type Me } from "../api";

export const ME_QUERY_KEY = ["me"] as const;

export function useMe(): UseQueryResult<Me | null> {
  return useQuery({ queryKey: ME_QUERY_KEY, queryFn: getMe });
}
