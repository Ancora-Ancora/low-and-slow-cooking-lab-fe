import i18n, { type i18n as I18n } from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import en from "../../locales/en.json";
import it from "../../locales/it.json";
import { LANGUAGES, type Language } from "./resolveLanguage";

export { LANGUAGES, resolveLanguage, type Language } from "./resolveLanguage";
export {
  clearLanguageChoice,
  getLanguageChoice,
  saveLanguageChoice,
} from "./languageChoice";
export { LanguageSelector } from "./LanguageSelector";

export function initI18n(language: Language): I18n {
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, it: { translation: it } },
    lng: language,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  if (typeof document !== "undefined") document.documentElement.lang = language;
  return i18n;
}

export function useLanguageSwitch(): {
  language: Language;
  switchTo: (next: Language) => void;
} {
  const { i18n: instance } = useTranslation();
  const language = LANGUAGES.find((l) => l === instance.language) ?? "en";
  return {
    language,
    switchTo(next) {
      void instance.changeLanguage(next);
      document.documentElement.lang = next;
    },
  };
}
