import type { Cook } from "./api";
import { methodKey } from "./methods";
import { roundStored } from "./storedValue";

export type Params = {
  method: string;
  cookingC: number | null;
  coreC: number | null;
  minutes: number | null;
};
export type ParamKey = "method" | "cookingC" | "coreC" | "minutes";
export type Outcome =
  | { kind: "session"; cook: Cook }
  | { kind: "cook"; number: number; closest: Cook | null; differs: ParamKey[] };

const KEYS: ParamKey[] = ["method", "cookingC", "coreC", "minutes"];

export function paramsOf(cook: Cook): Params {
  return {
    method: cook.method,
    cookingC: cook.cooking_temperature_c ?? null,
    coreC: cook.core_temperature_c ?? null,
    minutes: cook.cooking_time_min ?? null,
  };
}

function comparable(params: Params): Record<ParamKey, string | number | null> {
  const round = (
    field: "cooking_temperature_c" | "core_temperature_c",
    v: number | null,
  ) => (v === null ? null : roundStored(field, v));
  return {
    method: methodKey(params.method),
    cookingC: round("cooking_temperature_c", params.cookingC),
    coreC: round("core_temperature_c", params.coreC),
    minutes: params.minutes,
  };
}

/**
 * What saving a cooking with these parameters would do: add a session to the
 * cook that has them, or start a new cook. `cooks` are the cut's cooks;
 * `exclude` is the id of the cook being edited. The number is a preview: the
 * be's answer wins.
 */
export function cookingOutcome(
  cooks: Cook[],
  params: Params,
  exclude?: string,
): Outcome {
  const wanted = comparable(params);
  const others = cooks.filter((c) => c.id !== exclude);
  let closest: Cook | null = null;
  let closestDiffers: ParamKey[] = [];
  for (const cook of others) {
    const have = comparable(paramsOf(cook));
    const differs = KEYS.filter((k) => have[k] !== wanted[k]);
    if (differs.length === 0) return { kind: "session", cook };
    if (
      closest === null ||
      differs.length < closestDiffers.length ||
      (differs.length === closestDiffers.length &&
        cook.last_cooked > closest.last_cooked)
    ) {
      closest = cook;
      closestDiffers = differs;
    }
  }
  const number = Math.max(0, ...others.map((c) => c.number)) + 1;
  return { kind: "cook", number, closest, differs: closestDiffers };
}
