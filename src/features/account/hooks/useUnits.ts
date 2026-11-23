import { useMutation, useQueryClient } from "@tanstack/react-query";
import { setUnits } from "../api";
import { ME_QUERY_KEY } from "./useMe";

/** Save the display units; the answer replaces the cached user. */
export function useSetUnits() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: setUnits,
    onSuccess: (updated) => {
      client.setQueryData(ME_QUERY_KEY, updated);
    },
  });
}
