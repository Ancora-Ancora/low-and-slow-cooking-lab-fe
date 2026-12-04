import {
  toStored,
  type MeasureField,
  type Units,
} from "../../shared/units/units";

/** What a numeric field started with: its text and the stored value behind it. */
export type Started = { text: string; stored: number | null };

/**
 * Round half-up to the column scale, as the be's `_decimal` does: °C to two
 * decimals, kg to three. The product is cut to 15 significant digits first, so
 * a float artefact such as 1.005 * 100 = 100.49999999999999 still rounds up.
 */
export function roundStored(field: MeasureField, value: number): number {
  const scale = 10 ** (field === "weight_kg" ? 3 : 2);
  return Math.round(Number((value * scale).toPrecision(15))) / scale;
}

/**
 * The value a form sends for a numeric field: the stored value it started
 * from while its text is untouched (a °F user keeps 68.00 °C, not 67.78), the
 * typed value converted and rounded otherwise, `null` for an empty text.
 */
export function valueToSend(
  field: MeasureField,
  text: string,
  started: Started | undefined,
  units: Units,
): number | null {
  if (started && text === started.text) return started.stored;
  const trimmed = text.trim();
  if (trimmed === "") return null;
  return roundStored(field, toStored(field, Number(trimmed), units));
}
