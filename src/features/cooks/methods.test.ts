import { describe, expect, it } from "vitest";
import { methodKey, methodSuggestions } from "./methods";

describe("methods", () => {
  it("test methodKey ignores case and whitespace", () => {
    expect(methodKey("Slow  Cooker")).toBe(methodKey("slowcooker"));
    expect(methodKey(" Smoker ")).toBe(methodKey("smoker"));
  });

  it("test methodKey keeps punctuation", () => {
    expect(methodKey("sous-vide")).not.toBe(methodKey("sous vide"));
  });

  it("test methodSuggestions puts the user's methods first", () => {
    expect(
      methodSuggestions(["Smoker", "Pit"], ["sous-vide", "smoker", "oven"]),
    ).toEqual(["Smoker", "Pit", "sous-vide", "oven"]);
  });

  it("test methodSuggestions with no user methods is the starter list", () => {
    expect(methodSuggestions([], ["sous-vide", "oven"])).toEqual([
      "sous-vide",
      "oven",
    ]);
  });
});
