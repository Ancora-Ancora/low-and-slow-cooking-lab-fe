import type { TFunction } from "i18next";
import {
  rangeIn,
  toInput,
  unitSymbol,
  type MeasureField,
  type Units,
} from "../../shared/units/units";
import type { Cook } from "./api";
import type { Values } from "./formDraft";
import { minutesOf, numberOf, validMinutes } from "./formValues";
import { cookingOutcome, type Params } from "./outcome";
import { valueToSend, type Started } from "./storedValue";
import type { ParamErrors } from "./components/ParamsFields";

export type Temperature = "cooking_temperature_c" | "core_temperature_c";

export const TEMPERATURES: readonly Temperature[] = [
  "cooking_temperature_c",
  "core_temperature_c",
];

/** What each temperature started with: its text and the stored value. */
export type StartedTemperatures = Partial<Record<Temperature, Started>>;

/** What each numeric field of a cook shows: its text and the stored value. */
export function startedOf(
  cook: Cook | null,
  units: Units,
): StartedTemperatures {
  const started: StartedTemperatures = {};
  for (const field of TEMPERATURES) {
    const stored = cook?.[field] ?? null;
    if (stored !== null) {
      started[field] = { text: String(toInput(field, stored, units)), stored };
    }
  }
  return started;
}

/** Whether a text is a number inside the field's range in the user's units. */
export function inRange(
  field: MeasureField,
  text: string,
  units: Units,
): boolean {
  const input = numberOf(text);
  const [min, max] = rangeIn(field, units);
  return input !== null && input >= min && input <= max;
}

/** The parameters the inputs hold, `null` until they are all valid. */
export function readParams(
  values: Values,
  started: StartedTemperatures,
  units: Units,
): Params | null {
  const method = values.method.trim();
  const minutes = minutesOf(values);
  if (
    method === "" ||
    !validMinutes(minutes) ||
    !TEMPERATURES.every((field) => inRange(field, values[field], units))
  ) {
    return null;
  }
  return {
    method,
    cookingC: valueToSend(
      "cooking_temperature_c",
      values.cooking_temperature_c,
      started.cooking_temperature_c,
      units,
    ),
    coreC: valueToSend(
      "core_temperature_c",
      values.core_temperature_c,
      started.core_temperature_c,
      units,
    ),
    minutes,
  };
}

/** The parameters of the starting cook that the inputs now differ in. */
export function changedFrom(
  cook: Cook | null,
  values: Values,
  started: StartedTemperatures,
  units: Units,
) {
  if (cook === null) return [];
  const typed = (field: Temperature) =>
    inRange(field, values[field], units)
      ? valueToSend(field, values[field], started[field], units)
      : null;
  const minutes = minutesOf(values);
  const outcome = cookingOutcome([cook], {
    method: values.method.trim(),
    cookingC: typed("cooking_temperature_c"),
    coreC: typed("core_temperature_c"),
    minutes: validMinutes(minutes) ? minutes : null,
  });
  return outcome.kind === "cook" ? outcome.differs : [];
}

/** The messages for the method and the three parameters, all required. */
export function validateParams(
  values: Values,
  units: Units,
  t: TFunction,
  locale: string,
): ParamErrors {
  const found: ParamErrors = {};
  const number = new Intl.NumberFormat(locale);
  if (values.method.trim() === "") {
    found.method = t("cooks.form.methodRequired");
  }
  const labels = {
    cooking_temperature_c: t("cooks.field.cookingTemperature"),
    core_temperature_c: t("cooks.field.coreTemperature"),
  };
  for (const field of TEMPERATURES) {
    if (numberOf(values[field]) === null) {
      found[field] = t("cooks.form.required", { label: labels[field] });
    } else if (!inRange(field, values[field], units)) {
      const [min, max] = rangeIn(field, units);
      found[field] = t("cooks.form.range", {
        min: number.format(min),
        max: number.format(max),
        unit: unitSymbol(field, units),
      });
    }
  }
  if (!validMinutes(minutesOf(values))) {
    found.cooking_time_min = t("cooks.form.timeRange");
  }
  return found;
}
