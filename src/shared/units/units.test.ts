import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatMeasure,
  inputStep,
  rangeIn,
  toInput,
  toShown,
  toStored,
  unitSymbol,
} from "./units";

describe("units", () => {
  it("test toShown rounds to the display precision", () => {
    expect(toShown("cooking_temperature_c", 107.22, "us")).toBe(225);
    expect(toShown("cooking_temperature_c", 107.22, "metric")).toBe(107.2);
    expect(toShown("weight_kg", 2.5, "us")).toBe(5.51);
    expect(toShown("weight_kg", 2.5, "metric")).toBe(2.5);
    expect(toShown("weight_kg", 2.4567, "metric")).toBe(2.457);
  });

  it("test toInput keeps the storage precision", () => {
    expect(toInput("cooking_temperature_c", 107.22, "metric")).toBe(107.22);
    expect(toInput("cooking_temperature_c", 107.22, "us")).toBe(225);
    expect(toInput("core_temperature_c", 93.33, "metric")).toBe(93.33);
    expect(toInput("weight_kg", 2.457, "metric")).toBe(2.457);
    expect(toInput("weight_kg", 2.5, "us")).toBe(5.51);
  });

  it("test toStored converts to storage precision", () => {
    expect(toStored("cooking_temperature_c", 225, "us")).toBe(107.22);
    expect(toStored("cooking_temperature_c", 107.224, "metric")).toBe(107.22);
    expect(toStored("weight_kg", 5.51, "us")).toBe(2.499);
    expect(toStored("weight_kg", 2.4567, "metric")).toBe(2.457);
  });

  it("test a US round trip does not drift", () => {
    const stored = toStored("cooking_temperature_c", 225, "us");
    expect(toShown("cooking_temperature_c", stored, "us")).toBe(225);
  });

  it("test formatMeasure drops trailing zeros and follows the locale", () => {
    expect(formatMeasure("weight_kg", 2.5, "metric", "en")).toBe("2.5 kg");
    expect(formatMeasure("weight_kg", 2.5, "us", "en")).toBe("5.51 lb");
    expect(formatMeasure("cooking_temperature_c", 107.22, "us", "en")).toBe(
      "225 °F",
    );
    expect(formatMeasure("cooking_temperature_c", 107.22, "metric", "it")).toBe(
      "107,2 °C",
    );
    expect(formatMeasure("core_temperature_c", 93, "metric", "en")).toBe(
      "93 °C",
    );
  });

  it("test formatMeasure can show more decimals", () => {
    expect(formatMeasure("cooking_temperature_c", 68.04, "metric", "en")).toBe(
      "68 °C",
    );
    expect(
      formatMeasure("cooking_temperature_c", 68.04, "metric", "en", 1),
    ).toBe("68.04 °C");
    expect(formatMeasure("cooking_temperature_c", 68, "us", "en", 1)).toBe(
      "154.4 °F",
    );
  });

  it("test formatDuration", () => {
    expect(formatDuration(750)).toBe("12 h 30 min");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2 h");
  });

  it("test rangeIn converts the metric ranges", () => {
    expect(rangeIn("core_temperature_c", "us")).toEqual([32, 302]);
    expect(rangeIn("core_temperature_c", "metric")).toEqual([0, 150]);
    expect(rangeIn("cooking_temperature_c", "us")).toEqual([32, 932]);
    expect(rangeIn("weight_kg", "us")).toEqual([0.03, 440.92]);
    expect(rangeIn("weight_kg", "metric")).toEqual([0.01, 200]);
  });

  it("test the bounds of rangeIn store inside the metric range", () => {
    const metric = {
      cooking_temperature_c: [0, 500],
      core_temperature_c: [0, 150],
      weight_kg: [0.01, 200],
    } as const;
    for (const field of Object.keys(metric) as (keyof typeof metric)[]) {
      for (const units of ["metric", "us"] as const) {
        const [min, max] = rangeIn(field, units);
        const [low, high] = metric[field];
        expect(toStored(field, min, units)).toBeGreaterThanOrEqual(low);
        expect(toStored(field, max, units)).toBeLessThanOrEqual(high);
      }
    }
  });

  it("test inputStep follows the input precision", () => {
    expect(inputStep("cooking_temperature_c", "metric")).toBe("0.01");
    expect(inputStep("cooking_temperature_c", "us")).toBe("1");
    expect(inputStep("weight_kg", "metric")).toBe("0.001");
    expect(inputStep("weight_kg", "us")).toBe("0.01");
  });

  it("test unitSymbol", () => {
    expect(unitSymbol("core_temperature_c", "us")).toBe("°F");
    expect(unitSymbol("weight_kg", "metric")).toBe("kg");
  });
});
