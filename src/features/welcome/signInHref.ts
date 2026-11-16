import type { Language } from "../../shared/i18n";

const MAX_LENGTH = 2048;

/** The `return_to` rule of the be: one leading `/`, no `//` or `/\`, no control characters. */
export function safeNext(value: string | null): string {
  if (
    value === null ||
    value.length > MAX_LENGTH ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    // eslint-disable-next-line no-control-regex -- control characters are exactly what is rejected
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/";
  }
  return value;
}

export function signInHref(input: {
  next: string;
  language: Language;
  choice: Language | null;
}): string {
  const params = new URLSearchParams({
    return_to: input.next,
    language: input.choice ?? input.language,
  });
  if (input.choice) params.set("set_language", "true");
  return `/api/auth/login?${params.toString()}`;
}
