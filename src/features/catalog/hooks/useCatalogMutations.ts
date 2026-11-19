import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addAnimal,
  addCut,
  type Chart,
  deleteAnimal,
  deleteCut,
  renameAnimal,
  renameCut,
} from "../api";
import { CATALOG_QUERY_KEY } from "./useCatalog";

/** Each mutation refreshes every catalog query once it succeeds. */
function useInvalidate() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CATALOG_QUERY_KEY });
}

export function useAddAnimal() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: addAnimal, onSuccess: invalidate });
}

export function useAddCut(chartId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (name: string) => addCut(chartId, name),
    onSuccess: invalidate,
  });
}

export function useRenameAnimal(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (name: string) => renameAnimal(id, name),
    onSuccess: invalidate,
  });
}

export function useRenameCut(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (name: string) => renameCut(id, name),
    onSuccess: invalidate,
  });
}

// A delete leaves its page; only once that page has unmounted are the
// entity's own queries dropped and the rest refreshed, so the page being left
// can never refetch its own 404. `leave` navigates away.
function useDelete(
  remove: () => Promise<void>,
  leave: () => void,
  keys: (readonly unknown[])[],
) {
  const queryClient = useQueryClient();
  const deleted = useRef(false);
  const latest = useRef({ keys, queryClient });
  useEffect(() => {
    latest.current = { keys, queryClient };
  });
  useEffect(
    () => () => {
      if (!deleted.current) return;
      const { keys: dropped, queryClient: client } = latest.current;
      for (const queryKey of dropped) client.removeQueries({ queryKey });
      void client.invalidateQueries({ queryKey: CATALOG_QUERY_KEY });
    },
    [],
  );
  return useMutation({
    mutationFn: async () => {
      await remove();
      deleted.current = true;
      leave();
    },
  });
}

export function useDeleteAnimal(
  id: string,
  chartIds: string[],
  leave: () => void,
) {
  return useDelete(
    () => deleteAnimal(id),
    leave,
    chartIds.map((c) => [...CATALOG_QUERY_KEY, "chart", c]),
  );
}

export function useDeleteCut(id: string, chartId: string, leave: () => void) {
  const queryClient = useQueryClient();
  return useDelete(
    () => deleteCut(id),
    () => {
      // The page we go to paints from the cached chart before it refetches:
      // drop the cut from it first so that paint is already right.
      queryClient.setQueryData<Chart>(
        [...CATALOG_QUERY_KEY, "chart", chartId],
        (chart) =>
          chart && { ...chart, cuts: chart.cuts.filter((c) => c.id !== id) },
      );
      leave();
    },
    [[...CATALOG_QUERY_KEY, "cut", id]],
  );
}
