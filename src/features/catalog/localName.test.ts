import { describe, expect, it } from "vitest";
import { localName } from "./localName";

describe("localName", () => {
  const names = { it: "Manzo", en: "Beef" };

  it("uses the Italian name for an Italian language", () => {
    expect(localName(names, "it")).toBe("Manzo");
    expect(localName(names, "it-IT")).toBe("Manzo");
  });

  it("uses the English name otherwise", () => {
    expect(localName(names, "en")).toBe("Beef");
    expect(localName(names, "fr")).toBe("Beef");
  });
});
