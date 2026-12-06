import { ApiError } from "../../shared/api/errors";
import type { Values } from "./formDraft";

/** The longest cooking time the be accepts: 14 days. */
export const MAX_TIME_MIN = 20160;

/** An empty number input is `null` (it clears the value), never `0` or `NaN`. */
export function numberOf(input: string): number | null {
  return input.trim() === "" ? null : Number(input);
}

/** The cooking time the hours and minutes inputs hold, `null` when both are empty. */
export function minutesOf(
  values: Pick<Values, "hours" | "minutes">,
): number | null {
  const hours = numberOf(values.hours);
  const minutes = numberOf(values.minutes);
  if (hours === null && minutes === null) return null;
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

/** Whether a cooking time is one the be accepts: whole minutes, 1 to 14 days. */
export function validMinutes(minutes: number | null): minutes is number {
  return (
    minutes !== null &&
    Number.isInteger(minutes) &&
    minutes >= 1 &&
    minutes <= MAX_TIME_MIN
  );
}

/** The hours and minutes inputs' starting strings for a stored time. */
export function timeTexts(time: number | null): {
  hours: string;
  minutes: string;
} {
  if (time === null) return { hours: "", minutes: "" };
  const hours = Math.floor(time / 60);
  const minutes = time % 60;
  return {
    hours: hours === 0 ? "" : String(hours),
    minutes: minutes === 0 && hours > 0 ? "" : String(minutes),
  };
}

/**
 * The be's `422` messages by field, for the `fields` a message can be shown
 * under; anything else is a form-wide error (`null`).
 */
export function serverErrors<K extends string>(
  error: unknown,
  fields: readonly K[],
): Partial<Record<K, string>> | null {
  if (!(error instanceof ApiError) || error.status !== 422) return null;
  const errors: Partial<Record<K, string>> = {};
  for (const item of error.errors ?? []) {
    const [where, field] = item.loc;
    if (where === "body" && typeof field === "string") {
      if ((fields as readonly string[]).includes(field)) {
        errors[field as K] ??= item.msg;
      }
    }
  }
  return Object.keys(errors).length > 0 ? errors : null;
}
