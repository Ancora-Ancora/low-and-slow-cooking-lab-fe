import {
  keepPreviousData,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  getChart,
  getCut,
  listAnimals,
  searchCatalog,
  type SearchResult,
  type Animal,
  type Chart,
  type CutDetail,
} from "../api";
import { ApiError } from "../../../shared/api/errors";

/**
 * Every error but a 401 reaches `RouteError`. A 401 means the session is
 * gone: the query cache clears `["me"]` and `RequireUser` shows the welcome
 * page instead.
 */
function throwUnlessSignedOut(error: Error): boolean {
  return !(error instanceof ApiError && error.status === 401);
}

/** Prefix of every catalog query; adds, renames and deletes invalidate it. */
export const CATALOG_QUERY_KEY = ["catalog"] as const;

export function useAnimals(): UseQueryResult<Animal[]> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "animals"],
    queryFn: listAnimals,
    throwOnError: throwUnlessSignedOut,
  });
}

/** The chart `id`; `enabled: false` keeps it from being fetched. */
export function useChart(
  id: string,
  { enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<Chart> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "chart", id],
    queryFn: () => getChart(id),
    enabled,
    throwOnError: throwUnlessSignedOut,
  });
}

export function useCut(id: string): UseQueryResult<CutDetail> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "cut", id],
    queryFn: () => getCut(id),
    throwOnError: throwUnlessSignedOut,
  });
}

/** Longest text the search sends; the be rejects more. */
export const SEARCH_MAX = 60;

/** Search results for `q`; runs only for a trimmed text of 1..60 characters. */
export function useCatalogSearch(q: string): UseQueryResult<SearchResult> {
  return useQuery({
    queryKey: [...CATALOG_QUERY_KEY, "search", q],
    queryFn: () => searchCatalog(q),
    enabled: q.length >= 1 && q.length <= SEARCH_MAX,
    placeholderData: keepPreviousData,
  });
}
