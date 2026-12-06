/**
 * When two methods are the same: mirrors the be's `name_key` (NFKC, lower
 * case, every whitespace removed). The be stays authoritative.
 */
export function methodKey(text: string): string {
  return text.normalize("NFKC").toLocaleLowerCase("und").replace(/\s+/gu, "");
}

/** The user's methods first, then the starter entries they do not already have. */
export function methodSuggestions(
  userMethods: string[],
  starter: string[],
): string[] {
  const taken = new Set(userMethods.map(methodKey));
  return [...userMethods, ...starter.filter((m) => !taken.has(methodKey(m)))];
}

/** The translation keys of the starter methods, under `cooks.methods.starter`. */
export const STARTER_METHODS = [
  "sousVide",
  "smoker",
  "oven",
  "barbecue",
  "kamado",
  "slowCooker",
] as const;
