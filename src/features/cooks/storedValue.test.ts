import { describe, expect, it } from "vitest";
import { roundStored, valueToSend } from "./storedValue";
import { toStored } from "../../shared/units/units";

describe("roundStored", () => {
  it("rounds temperatures half-up to two decimals, without float artefacts", () => {
    expect(roundStored("cooking_temperature_c", 1.005)).toBe(1.01);
    expect(roundStored("core_temperature_c", 2.675)).toBe(2.68);
    expect(roundStored("cooking_temperature_c", 67.777)).toBe(67.78);
    expect(roundStored("cooking_temperature_c", 68)).toBe(68);
  });

  it("rounds weights half-up to three decimals", () => {
    expect(roundStored("weight_kg", 1.0005)).toBe(1.001);
    expect(roundStored("weight_kg", 0.2825)).toBe(0.283);
    expect(roundStored("weight_kg", 2.5)).toBe(2.5);
  });
});

describe("valueToSend", () => {
  it("sends the stored value of an untouched field, whatever the units", () => {
    const started = { text: "154", stored: 68 };
    expect(valueToSend("cooking_temperature_c", "154", started, "us")).toBe(68);
  });

  it("converts and rounds a typed value", () => {
    const started = { text: "154", stored: 68 };
    expect(valueToSend("cooking_temperature_c", "155", started, "us")).toBe(
      roundStored(
        "cooking_temperature_c",
        toStored("cooking_temperature_c", 155, "us"),
      ),
    );
  });

  it("converts when the field had no start", () => {
    expect(valueToSend("weight_kg", "2", undefined, "us")).toBe(
      roundStored("weight_kg", toStored("weight_kg", 2, "us")),
    );
  });

  it("sends null for an empty text, even when it was started", () => {
    expect(valueToSend("weight_kg", "  ", undefined, "metric")).toBeNull();
    expect(
      valueToSend("weight_kg", "", { text: "1.5", stored: 1.5 }, "metric"),
    ).toBeNull();
  });

  it("sends the started null for an untouched empty field", () => {
    expect(
      valueToSend("weight_kg", "", { text: "", stored: null }, "metric"),
    ).toBeNull();
  });
});
