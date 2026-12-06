export type Units = "metric" | "us";
export type MeasureField =
  "cooking_temperature_c" | "core_temperature_c" | "weight_kg";

/**
 * The display units of a `/me` body. A be that predates the field sends none
 * during the be-before-fe deploy window: that reads as metric.
 */
export function unitsOf(me: { units?: Units | null }): Units {
  return me.units ?? "metric";
}

const LB_PER_KG = 2.20462262185;

/** The metric (stored) ranges, as the be validates them. */
const RANGES: Record<MeasureField, [number, number]> = {
  cooking_temperature_c: [0, 500],
  core_temperature_c: [0, 150],
  weight_kg: [0.01, 200],
};

const SYMBOLS: Record<Units, Record<MeasureField, string>> = {
  metric: {
    cooking_temperature_c: "°C",
    core_temperature_c: "°C",
    weight_kg: "kg",
  },
  us: {
    cooking_temperature_c: "°F",
    core_temperature_c: "°F",
    weight_kg: "lb",
  },
};

function isTemperature(field: MeasureField): boolean {
  return field !== "weight_kg";
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function convert(field: MeasureField, stored: number, units: Units): number {
  if (units === "metric") return stored;
  return isTemperature(field) ? (stored * 9) / 5 + 32 : stored * LB_PER_KG;
}

function decimals(
  field: MeasureField,
  units: Units,
  kind: "shown" | "input",
): number {
  if (isTemperature(field)) {
    if (units === "us") return 0;
    return kind === "shown" ? 1 : 2;
  }
  return units === "us" ? 2 : 3;
}

/** A stored value as displayed: °F whole, °C one decimal, lb two, kg three. */
export function toShown(
  field: MeasureField,
  stored: number,
  units: Units,
): number {
  return round(convert(field, stored, units), decimals(field, units, "shown"));
}

/** A stored value as a form prefill: °C at storage precision (two decimals). */
export function toInput(
  field: MeasureField,
  stored: number,
  units: Units,
): number {
  return round(convert(field, stored, units), decimals(field, units, "input"));
}

/** A typed value back to storage: °C two decimals, kg three. */
export function toStored(
  field: MeasureField,
  input: number,
  units: Units,
): number {
  if (isTemperature(field)) {
    return round(units === "us" ? ((input - 32) * 5) / 9 : input, 2);
  }
  return round(units === "us" ? input / LB_PER_KG : input, 3);
}

/** The unit a field is shown and entered in: °C, °F, kg or lb. */
export function unitSymbol(field: MeasureField, units: Units): string {
  return SYMBOLS[units][field];
}

/** The `step` of a field's number input: one unit of its input precision. */
export function inputStep(field: MeasureField, units: Units): string {
  const places = decimals(field, units, "input");
  return places === 0 ? "1" : `0.${"0".repeat(places - 1)}1`;
}

/**
 * A stored value with its unit, as displayed. `extraDecimals` adds places
 * beyond the display precision, to tell two close values apart.
 */
export function formatMeasure(
  field: MeasureField,
  stored: number,
  units: Units,
  locale: string,
  extraDecimals = 0,
): string {
  const places = decimals(field, units, "shown") + extraDecimals;
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: places,
  }).format(round(convert(field, stored, units), places));
  return `${number} ${unitSymbol(field, units)}`;
}

export function formatDuration(min: number): string {
  const hours = Math.floor(min / 60);
  const rest = min % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * The metric range of a field in the chosen units (°F whole, lb two decimals).
 * The minimum rounds up and the maximum down at input precision, so both
 * bounds convert back inside the metric range.
 */
export function rangeIn(field: MeasureField, units: Units): [number, number] {
  const [low, high] = RANGES[field];
  if (units === "metric") return [low, high];
  const places = decimals(field, units, "input");
  const factor = 10 ** places;
  // round(..., 6) first: float noise must not push an exact bound over.
  const at = (stored: number) =>
    round(convert(field, stored, units), 6) * factor;
  return [Math.ceil(at(low)) / factor, Math.floor(at(high)) / factor];
}
