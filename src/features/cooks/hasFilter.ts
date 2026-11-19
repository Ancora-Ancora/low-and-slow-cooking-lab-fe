import type { CookListParams } from "./api";

/** Whether the list is narrowed by a search text, an animal or a method. */
export function hasFilter(
  params: Pick<CookListParams, "q" | "animal" | "method">,
): boolean {
  return Boolean(params.q || params.animal || params.method);
}
