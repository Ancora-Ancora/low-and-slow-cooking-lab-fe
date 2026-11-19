import { localName } from "../../shared/catalog/localName";
import type { Cook } from "./api";

/** The cook's own name, or its cut's name in the interface language. */
export function cookName(cook: Cook, language: string): string {
  return cook.name ?? localName(cook.cut.names, language);
}
