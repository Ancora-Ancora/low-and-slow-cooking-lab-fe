import type { components } from "../api/schema";

type Names = components["schemas"]["Names"];

/** The name in the interface language: Italian for `it*`, else English. */
export function localName(names: Names, language: string): string {
  return language.startsWith("it") ? names.it : names.en;
}
