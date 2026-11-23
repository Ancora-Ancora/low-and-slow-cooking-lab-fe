import { afterEach, describe, expect, it, vi } from "vitest";
import { preferredStyle, readStyle, saveStyle } from "./styleChoice";

describe("styleChoice", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("round-trips a style", () => {
    expect(readStyle()).toBeNull();
    saveStyle("american");
    expect(readStyle()).toBe("american");
  });

  it("prefers the stored style, else the language's own", () => {
    expect(preferredStyle("american", "it")).toBe("american");
    expect(preferredStyle(null, "it-IT")).toBe("italian");
    expect(preferredStyle(null, "en")).toBe("american");
  });

  it("swallows storage errors", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveStyle("italian")).not.toThrow();
    expect(readStyle()).toBeNull();
  });
});
