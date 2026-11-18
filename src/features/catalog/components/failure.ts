import { ApiError } from "../../../shared/api/errors";

/** Why an add or rename failed; a conflict carries the link to the existing item. */
export type Failure =
  | { kind: "exists"; to: string | null }
  | { kind: "invalid" }
  | { kind: "error" };

export function failureOf(error: unknown): Failure {
  if (error instanceof ApiError && error.status === 409) {
    const existing = error.existing;
    const to = existing
      ? `/${existing.kind === "animal" ? "animals" : "cuts"}/${existing.id}`
      : null;
    return { kind: "exists", to };
  }
  if (error instanceof ApiError && error.status === 422) {
    return { kind: "invalid" };
  }
  return { kind: "error" };
}
