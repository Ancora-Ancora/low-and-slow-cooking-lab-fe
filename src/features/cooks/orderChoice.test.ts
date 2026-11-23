import { afterEach, describe, expect, it, vi } from "vitest";
import { readOrder, saveOrder } from "./orderChoice";

describe("orderChoice", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("falls back to the custom order", () => {
    expect(readOrder()).toBe("custom");
  });

  it("reads back a saved order", () => {
    saveOrder("rating");
    expect(localStorage.getItem("lsl.cooks.order")).toBe("rating");
    expect(readOrder()).toBe("rating");
  });

  it("ignores an unknown stored value", () => {
    localStorage.setItem("lsl.cooks.order", "newest");
    expect(readOrder()).toBe("custom");
  });

  it("survives a storage that throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readOrder()).toBe("custom");
    expect(() => saveOrder("last_cooked")).not.toThrow();
    vi.restoreAllMocks();
  });
});
