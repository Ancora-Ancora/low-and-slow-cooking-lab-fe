/** Query parameter that turns the catalog into a cut picker for a cook. */
export const PICK_PARAM = "pick";
const PICK_COOK = "cook";
const COOK_PARAM = "cook";

/** A running pick: `cook` is the cook being edited, absent for a new cook. */
export type Pick = { cook?: string };

function pickQuery(pick: Pick): string {
  const params = new URLSearchParams({ [PICK_PARAM]: PICK_COOK });
  if (pick.cook) params.set(COOK_PARAM, pick.cook);
  return params.toString();
}

/** The catalog entry point for choosing the cut of a (new or existing) cook. */
export function pickCutHref(cookId?: string): string {
  return `/animals?${pickQuery({ cook: cookId })}`;
}

/** The pick in the URL, or null when the catalog is browsed normally. */
export function readPick(params: URLSearchParams): Pick | null {
  if (params.get(PICK_PARAM) !== PICK_COOK) return null;
  const cook = params.get(COOK_PARAM);
  return cook ? { cook } : {};
}

/** Where choosing a cut leads: the new-cook form or the cook's edit form. */
export function pickedCutHref(cutId: string, pick: Pick): string {
  const cut = `cut=${encodeURIComponent(cutId)}`;
  return pick.cook
    ? `/cooks/${encodeURIComponent(pick.cook)}/edit?${cut}`
    : `/cooks/new?${cut}`;
}

/** A catalog path that keeps the pick, so it survives browsing. */
export function withPick(path: string, pick: Pick | null): string {
  if (!pick) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${pickQuery(pick)}`;
}
