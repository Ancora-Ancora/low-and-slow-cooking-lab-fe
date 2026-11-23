import type { Cook } from "./api";

function groups(cooks: Cook[]): [Cook[], Cook[]] {
  return [cooks.filter((c) => c.favorite), cooks.filter((c) => !c.favorite)];
}

/**
 * The cooks, favorites first, with `id` moved to index `to` of its own group
 * (favorites or the others). An index outside the group, or an unknown id,
 * leaves the order as it is: a cook never crosses into the other group.
 */
export function moveWithinGroup(cooks: Cook[], id: string, to: number): Cook[] {
  const [favorites, others] = groups(cooks);
  const cook = cooks.find((c) => c.id === id);
  if (!cook) return [...favorites, ...others];
  const group = cook.favorite ? favorites : others;
  if (to < 0 || to >= group.length) return [...favorites, ...others];
  const moved = group.filter((c) => c.id !== id);
  moved.splice(to, 0, cook);
  return cook.favorite ? [...moved, ...others] : [...favorites, ...moved];
}

/** The ids for `PUT /api/cooks/order`: favorites first, each group in order. */
export function orderIds(cooks: Cook[]): string[] {
  return groups(cooks)
    .flat()
    .map((c) => c.id);
}
