import { formatDuration, toShown, type Units } from "../../shared/units/units";
import type { Cook } from "./api";

/**
 * A cook's parameters on one line, in the user's units and without the ones
 * it has no value for: "68° · core 60° · 36 h". `core` marks the core
 * temperature, which a bare number would not tell from the cooking one.
 */
export function paramsLine(
  cook: Pick<
    Cook,
    "cooking_temperature_c" | "core_temperature_c" | "cooking_time_min"
  >,
  units: Units,
  locale = "en",
): string {
  const degrees = (field: "cooking_temperature_c" | "core_temperature_c") => {
    const stored = cook[field];
    return stored === null
      ? null
      : `${new Intl.NumberFormat(locale).format(toShown(field, stored, units))}°`;
  };
  const cooking = degrees("cooking_temperature_c");
  const core = degrees("core_temperature_c");
  return [
    cooking,
    core === null ? null : `core ${core}`,
    cook.cooking_time_min === null
      ? null
      : formatDuration(cook.cooking_time_min),
  ]
    .filter((part) => part !== null)
    .join(" · ");
}
