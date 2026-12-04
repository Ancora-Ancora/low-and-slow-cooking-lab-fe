import { describe, expect, it } from "vitest";
import { paramsLine } from "./paramsLine";

const full = {
  cooking_temperature_c: 68,
  core_temperature_c: 60,
  cooking_time_min: 2160,
};

describe("paramsLine", () => {
  it("joins the three parameters", () => {
    expect(paramsLine(full, "metric")).toBe("68° · core 60° · 36 h");
  });

  it("skips a missing value", () => {
    expect(paramsLine({ ...full, core_temperature_c: null }, "metric")).toBe(
      "68° · 36 h",
    );
    expect(paramsLine({ ...full, cooking_time_min: null }, "metric")).toBe(
      "68° · core 60°",
    );
  });

  it("is empty when the cook has none", () => {
    expect(
      paramsLine(
        {
          cooking_temperature_c: null,
          core_temperature_c: null,
          cooking_time_min: null,
        },
        "metric",
      ),
    ).toBe("");
  });

  it("converts to US units and formats hours and minutes", () => {
    expect(
      paramsLine(
        { ...full, cooking_temperature_c: 107.22, cooking_time_min: 750 },
        "us",
      ),
    ).toBe("225° · core 140° · 12 h 30 min");
  });
});
