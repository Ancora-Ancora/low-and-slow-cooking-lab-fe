import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addAnimal,
  addCut,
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

// A delete leaves its page before the refetch: the deleted page would
// otherwise refetch its own 404. `leave` navigates away once the delete is done.
export function useDeleteAnimal(id: string, leave: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async () => {
      await deleteAnimal(id);
      leave();
    },
    onSuccess: () => void invalidate(),
  });
}

export function useDeleteCut(id: string, leave: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async () => {
      await deleteCut(id);
      leave();
    },
    onSuccess: () => void invalidate(),
  });
}
