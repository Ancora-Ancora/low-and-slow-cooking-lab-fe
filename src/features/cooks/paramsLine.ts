import {
  formatDuration,
  formatMeasure,
  type Units,
} from "../../shared/units/units";
import type { Cook } from "./api";

/**
 * A cook's parameters on one line, in the user's units and without the ones
 * it has no value for: "68 °C · core 60 °C · 36 h". `core` (the translated label) marks the core
 * temperature, which a bare number would not tell from the cooking one.
 */
export function paramsLine(
  cook: Pick<
    Cook,
    "cooking_temperature_c" | "core_temperature_c" | "cooking_time_min"
  >,
  units: Units,
  { locale, core }: { locale: string; core: string },
): string {
  const degrees = (field: "cooking_temperature_c" | "core_temperature_c") => {
    const stored = cook[field];
    return stored === null ? null : formatMeasure(field, stored, units, locale);
  };
  const cooking = degrees("cooking_temperature_c");
  const coreTemperature = degrees("core_temperature_c");
  return [
    cooking,
    coreTemperature === null ? null : `${core} ${coreTemperature}`,
    cook.cooking_time_min === null
      ? null
      : formatDuration(cook.cooking_time_min),
  ]
    .filter((part) => part !== null)
    .join(" · ");
}
