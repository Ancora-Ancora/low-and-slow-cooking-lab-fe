import { describe, expect, it } from "vitest";
import { cookFixture } from "../../test/cook";
import { cookingOutcome, paramsOf } from "./outcome";

const base = {
  method: "Sous vide",
  cooking_temperature_c: 68,
  core_temperature_c: 60,
  cooking_time_min: 90,
};

describe("cookingOutcome", () => {
  it("is a session of the cook with the same parameters", () => {
    const cook = cookFixture({ id: "a", number: 1, ...base });
    expect(cookingOutcome([cook], paramsOf(cook))).toEqual({
      kind: "session",
      cook,
    });
  });

  it("is a new cook when the core temperature changed", () => {
    const a = cookFixture({ id: "a", number: 1, ...base });
    const b = cookFixture({
      id: "b",
      number: 3,
      ...base,
      core_temperature_c: 55,
    });
    const out = cookingOutcome([a, b], { ...paramsOf(a), coreC: 58 });
    expect(out).toEqual({
      kind: "cook",
      number: 4,
      closest: expect.objectContaining({ id: "a" }) as unknown,
      differs: ["coreC"],
    });
  });

  it("counts two null values as equal", () => {
    const cook = cookFixture({ ...base, core_temperature_c: null });
    const out = cookingOutcome([cook], { ...paramsOf(cook), coreC: null });
    expect(out.kind).toBe("session");
  });

  it("compares methods ignoring case and spacing", () => {
    const cook = cookFixture({ ...base });
    const out = cookingOutcome([cook], {
      ...paramsOf(cook),
      method: "sousvide",
    });
    expect(out.kind).toBe("session");
  });

  it("compares after rounding to the stored scale", () => {
    const cook = cookFixture({ ...base, cooking_temperature_c: 67.78 });
    const out = cookingOutcome([cook], {
      ...paramsOf(cook),
      cookingC: 67.777,
    });
    expect(out.kind).toBe("session");
  });

  it("skips the cook being edited", () => {
    const cook = cookFixture({ id: "a", number: 2, ...base });
    const out = cookingOutcome([cook], paramsOf(cook), "a");
    expect(out).toEqual({
      kind: "cook",
      number: 1,
      closest: null,
      differs: [],
    });
  });

  it("picks the closest cook, ties to the latest cooked", () => {
    const older = cookFixture({
      id: "o",
      number: 1,
      ...base,
      cooking_time_min: 60,
      last_cooked: "2026-01-01",
    });
    const newer = cookFixture({
      id: "n",
      number: 2,
      ...base,
      cooking_time_min: 120,
      last_cooked: "2026-02-01",
    });
    const far = cookFixture({
      id: "f",
      number: 3,
      ...base,
      cooking_time_min: 30,
      core_temperature_c: 1,
      last_cooked: "2026-03-01",
    });
    const out = cookingOutcome([older, newer, far], {
      method: "Sous vide",
      cookingC: 68,
      coreC: 60,
      minutes: 90,
    });
    expect(out).toMatchObject({
      kind: "cook",
      number: 4,
      differs: ["minutes"],
      closest: { id: "n" },
    });
  });
});
