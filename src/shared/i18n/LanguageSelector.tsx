import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "./resolveLanguage";

const NAMES: Record<Language, string> = { it: "Italiano", en: "English" };

export function LanguageSelector(props: {
  value: Language;
  onChange: (next: Language) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{t("language.label")}</label>
      <select
        id={id}
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value === "it" ? "it" : "en");
        }}
      >
        <option value="it">{NAMES.it}</option>
        <option value="en">{NAMES.en}</option>
      </select>
    </>
  );
}
