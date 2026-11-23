import type { TFunction } from "i18next";
import { ApiError } from "../../../shared/api/errors";

/** The message for a refused delete: how many cooks use it, else a generic one. */
export function deleteFailureText(error: unknown, t: TFunction): string {
  if (
    error instanceof ApiError &&
    error.status === 409 &&
    error.cooksInUse !== undefined
  ) {
    return t("catalog.edit.inUse", { count: error.cooksInUse });
  }
  return t("catalog.edit.error");
}
