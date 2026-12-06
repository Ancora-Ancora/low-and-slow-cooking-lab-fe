import { useEffect, useRef } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  deleteCook,
  deleteSession,
  getCook,
  getCookFacets,
  getCutForCook,
  listCooks,
  recordCooking,
  setCookOrder,
  updateCook,
  updateSession,
  type Cook,
  type CookDetail,
  type CookFacets,
  type CookListParams,
  type CookingCreate,
  type CookUpdate,
  type CutDetail,
  type SessionDeleted,
  type SessionUpdate,
} from "../api";
import { ApiError } from "../../../shared/api/errors";
import { orderIds } from "../reorder";

/**
 * Every error but a 401 reaches `RouteError`. A 401 means the session is
 * gone: the query cache clears `["me"]` and `RequireUser` shows the welcome
 * page instead.
 */
function throwUnlessSignedOut(error: Error): boolean {
  return !(error instanceof ApiError && error.status === 401);
}

/** Prefix of every cook query; every cook mutation invalidates it. */
export const COOKS_QUERY_KEY = ["cooks"] as const;

export function useCooks(params: CookListParams): UseQueryResult<Cook[]> {
  return useQuery({
    queryKey: [...COOKS_QUERY_KEY, "list", params],
    queryFn: () => listCooks(params),
    placeholderData: keepPreviousData,
  });
}

export function useCook(
  id: string,
  options: { missingOk?: boolean } = {},
): UseQueryResult<CookDetail> {
  return useQuery({
    queryKey: [...COOKS_QUERY_KEY, "cook", id],
    queryFn: () => getCook(id),
    // `missingOk`: a cook that is gone (404) is data to render nothing for,
    // not a page-level error; every other error still reaches RouteError.
    throwOnError: (error) =>
      throwUnlessSignedOut(error) &&
      !(options.missingOk && error instanceof ApiError && error.status === 404),
  });
}

export function useCookFacets(): UseQueryResult<CookFacets> {
  return useQuery({
    queryKey: [...COOKS_QUERY_KEY, "facets"],
    queryFn: getCookFacets,
  });
}

/** The cut chosen for the cook form, keyed apart from the catalog's own queries. */
export function useCutForCook(id: string | null): UseQueryResult<CutDetail> {
  return useQuery({
    queryKey: [...COOKS_QUERY_KEY, "cut", id],
    queryFn: () => getCutForCook(id!),
    enabled: id !== null,
    throwOnError: throwUnlessSignedOut,
  });
}

export function useRecordCooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CookingCreate) => recordCooking(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY }),
  });
}

function isCookQuery(key: readonly unknown[], id: string): boolean {
  return key[1] === "cook" && key[2] === id;
}

/**
 * Drops a removed cook from every cached list, active or not: invalidating
 * refetches only the active ones, and an inactive list (the cut page while
 * another page shows) would still hold the cook when the user returns.
 */
function dropFromLists(queryClient: QueryClient, id: string) {
  queryClient.setQueriesData<Cook[]>(
    { queryKey: [...COOKS_QUERY_KEY, "list"] },
    (list) => list?.filter((cook) => cook.id !== id),
  );
}

// A join answers with the other cook: this one is gone. Its own queries are
// dropped only once the edit page has unmounted, so that page never refetches
// its own 404; the lists lose it at once.
export function useUpdateCook(id: string) {
  const queryClient = useQueryClient();
  const joined = useRef(false);
  const latest = useRef({ id, queryClient });
  useEffect(() => {
    latest.current = { id, queryClient };
  });
  useEffect(
    () => () => {
      if (!joined.current) return;
      const { id: removed, queryClient: client } = latest.current;
      client.removeQueries({ queryKey: [...COOKS_QUERY_KEY, "cook", removed] });
    },
    [],
  );
  return useMutation({
    mutationFn: (body: CookUpdate) => updateCook(id, body),
    onSuccess: (saved) => {
      if (saved.id !== id) {
        joined.current = true;
        dropFromLists(queryClient, id);
      }
      return queryClient.invalidateQueries({
        queryKey: COOKS_QUERY_KEY,
        // The joined cook's page is still mounted: it must not refetch a 404.
        predicate: (query) => !isCookQuery(query.queryKey, id),
      });
    },
  });
}

// A delete leaves its page; only once that page has unmounted are the cook's
// own queries dropped and the rest refreshed, so the page being left can
// never refetch its own 404. `leave` navigates away.
export function useDeleteCook(id: string, leave: () => void) {
  const queryClient = useQueryClient();
  const deleted = useRef(false);
  const latest = useRef({ id, queryClient });
  useEffect(() => {
    latest.current = { id, queryClient };
  });
  useEffect(
    () => () => {
      if (!deleted.current) return;
      const { id: removed, queryClient: client } = latest.current;
      client.removeQueries({ queryKey: [...COOKS_QUERY_KEY, "cook", removed] });
      void client.invalidateQueries({ queryKey: COOKS_QUERY_KEY });
    },
    [],
  );
  return useMutation({
    mutationFn: async () => {
      await deleteCook(id);
      deleted.current = true;
      leave();
    },
  });
}

export function useUpdateSession(cookId: string, sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SessionUpdate) => updateSession(cookId, sessionId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY }),
  });
}

/**
 * Deletes one session. When it was the cook's last the cook went with it, and
 * `leave` gets `cook_deleted` to pick where to go; the cook's own queries are
 * dropped before the refresh then, so nothing refetches a 404.
 */
export function useDeleteSession(
  cookId: string,
  sessionId: string,
  leave: (result: SessionDeleted) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteSession(cookId, sessionId),
    onSuccess: async (result) => {
      if (result.cook_deleted) {
        queryClient.removeQueries({
          queryKey: [...COOKS_QUERY_KEY, "cook", cookId],
        });
        dropFromLists(queryClient, cookId);
      }
      await queryClient.invalidateQueries({
        queryKey: COOKS_QUERY_KEY,
        refetchType: "all",
      });
      leave(result);
    },
  });
}

const ORDER_MUTATION_KEY = [...COOKS_QUERY_KEY, "order"] as const;

/**
 * Saves a new custom order: the list of `params` shows it at once, then the
 * full id list goes to `PUT /api/cooks/order`, one save at a time. Once the
 * last pending save settles the cook queries are refreshed, so a refused one
 * (a `409` stale list, or any other error) brings back the server's order.
 */
export function useSetCookOrder(params: CookListParams) {
  const queryClient = useQueryClient();
  const listKey = [...COOKS_QUERY_KEY, "list", params];
  return useMutation({
    mutationKey: ORDER_MUTATION_KEY,
    // Saves run one after the other, so an older order never lands last.
    scope: { id: "cooks-order" },
    mutationFn: (cooks: Cook[]) => setCookOrder(orderIds(cooks)),
    onMutate: async (cooks) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      queryClient.setQueryData(listKey, cooks);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ORDER_MUTATION_KEY }) === 1) {
        return queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY });
      }
    },
  });
}
