const KEY = "lsl.catalog.style";

/** The butchery style chosen earlier in this browser session, if any. */
export function readStyle(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveStyle(style: string): void {
  try {
    sessionStorage.setItem(KEY, style);
  } catch {
    // Storage blocked: the choice just does not outlive the page.
  }
}

/**
 * The style to show: the one chosen earlier in the session, else the
 * interface language's own (`italian` for `it*`, `american` otherwise).
 */
export function preferredStyle(
  stored: string | null,
  language: string,
): string {
  return stored ?? (language.startsWith("it") ? "italian" : "american");
}
