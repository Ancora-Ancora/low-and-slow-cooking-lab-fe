import { describe, expect, it } from "vitest";
import { paramsLine } from "./paramsLine";

const en = { locale: "en", core: "core" };

const full = {
  cooking_temperature_c: 68,
  core_temperature_c: 60,
  cooking_time_min: 2160,
};

describe("paramsLine", () => {
  it("joins the three parameters", () => {
    expect(paramsLine(full, "metric", en)).toBe("68 °C · core 60 °C · 36 h");
  });

  it("skips a missing value", () => {
    expect(
      paramsLine({ ...full, core_temperature_c: null }, "metric", en),
    ).toBe("68 °C · 36 h");
    expect(paramsLine({ ...full, cooking_time_min: null }, "metric", en)).toBe(
      "68 °C · core 60 °C",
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
        en,
      ),
    ).toBe("");
  });

  it("converts to US units and formats hours and minutes", () => {
    expect(
      paramsLine(
        { ...full, cooking_temperature_c: 107.22, cooking_time_min: 750 },
        "us",
        en,
      ),
    ).toBe("225 °F · core 140 °F · 12 h 30 min");
  });

  it("uses the translated label and number format", () => {
    expect(
      paramsLine({ ...full, cooking_temperature_c: 68.5 }, "metric", {
        locale: "it",
        core: "cuore",
      }),
    ).toBe("68,5 °C · cuore 60 °C · 36 h");
  });
});
