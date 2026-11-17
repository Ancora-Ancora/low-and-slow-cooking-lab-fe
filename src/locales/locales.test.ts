import { describe, expect, it } from "vitest";
import en from "./en.json";
import it_ from "./it.json";

function flatten(value: unknown, prefix = ""): string[] {
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, child]) =>
      flatten(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

describe("locales", () => {
  it("test the two files have the same keys", () => {
    expect(flatten(it_).sort()).toEqual(flatten(en).sort());
  });
});
