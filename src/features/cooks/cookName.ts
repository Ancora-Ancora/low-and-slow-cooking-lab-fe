import i18n from "i18next";
import { localName } from "../../shared/catalog/localName";
import type { Cook } from "./api";

/** The cook's own name, else "<cut> · cook N" in the interface language. */
export function cookName(cook: Cook, language: string): string {
  return (
    cook.name ??
    i18n.t("cooks.card.unnamed", {
      lng: language,
      cut: localName(cook.cut.names, language),
      number: cook.number,
    })
  );
}
