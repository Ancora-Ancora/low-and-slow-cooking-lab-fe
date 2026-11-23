import { useEffect, useRef } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  cookedAgain,
  createCook,
  deleteCook,
  getCook,
  getCookFacets,
  getCutForCook,
  listCooks,
  setCookOrder,
  updateCook,
  type Cook,
  type CookedAgain,
  type CookCreate,
  type CookFacets,
  type CookListParams,
  type CookUpdate,
  type CutDetail,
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

export function useCook(id: string): UseQueryResult<Cook> {
  return useQuery({
    queryKey: [...COOKS_QUERY_KEY, "cook", id],
    queryFn: () => getCook(id),
    throwOnError: throwUnlessSignedOut,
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

export function useCreateCook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CookCreate) => createCook(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY }),
  });
}

export function useUpdateCook(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CookUpdate) => updateCook(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY }),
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

export function useCookedAgain(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CookedAgain) => cookedAgain(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY }),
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
