import { describe, expect, it } from "vitest";
import { resolveLanguage } from "./resolveLanguage";

describe("resolveLanguage", () => {
  it("prefers the saved language over choice and browser", () => {
    expect(
      resolveLanguage({ saved: "en", choice: "it", browser: ["it-IT"] }),
    ).toBe("en");
  });

  it("prefers the choice over the browser", () => {
    expect(
      resolveLanguage({ saved: null, choice: "en", browser: ["it-IT"] }),
    ).toBe("en");
  });

  it("maps it-IT to it", () => {
    expect(
      resolveLanguage({ saved: null, choice: null, browser: ["it-IT"] }),
    ).toBe("it");
  });

  it("maps it to it", () => {
    expect(
      resolveLanguage({ saved: null, choice: null, browser: ["it"] }),
    ).toBe("it");
  });

  it("falls back to en for other languages", () => {
    expect(
      resolveLanguage({ saved: null, choice: null, browser: ["de-DE"] }),
    ).toBe("en");
  });

  it("falls back to en without browser languages", () => {
    expect(resolveLanguage({ saved: null, choice: null, browser: [] })).toBe(
      "en",
    );
  });
});
