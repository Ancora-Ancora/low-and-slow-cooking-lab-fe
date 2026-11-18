import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  getChart,
  getCut,
  listAnimals,
  type Animal,
  type Chart,
  type CutDetail,
} from "../api";

/** Prefix of every catalog query; adds, renames and deletes invalidate it. */
export const CATALOG_QUERY_KEY = ["catalog"] as const;

export function useAnimals(): UseQueryResult<Animal[]> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "animals"],
    queryFn: listAnimals,
    throwOnError: true,
  });
}

export function useChart(id: string): UseQueryResult<Chart> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "chart", id],
    queryFn: () => getChart(id),
    throwOnError: true,
  });
}

export function useCut(id: string): UseQueryResult<CutDetail> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "cut", id],
    queryFn: () => getCut(id),
    throwOnError: true,
  });
}
