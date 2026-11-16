export type Language = "it" | "en";

export const LANGUAGES: readonly Language[] = ["it", "en"];

export function resolveLanguage(input: {
  saved: Language | null;
  choice: Language | null;
  browser: readonly string[];
}): Language {
  if (input.saved) return input.saved;
  if (input.choice) return input.choice;
  const first = input.browser[0]?.toLowerCase() ?? "";
  return first.startsWith("it") ? "it" : "en";
}
