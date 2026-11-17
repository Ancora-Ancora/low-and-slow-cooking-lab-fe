import { LANGUAGES, type Language } from "./resolveLanguage";

const KEY = "lsl.languageChoice";

export function getLanguageChoice(): Language | null {
  try {
    const value = localStorage.getItem(KEY);
    return LANGUAGES.find((language) => language === value) ?? null;
  } catch {
    return null;
  }
}

export function saveLanguageChoice(language: Language): void {
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Storage unavailable: the choice just is not remembered.
  }
}

export function clearLanguageChoice(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
