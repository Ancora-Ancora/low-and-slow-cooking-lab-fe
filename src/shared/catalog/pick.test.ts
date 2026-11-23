import { describe, expect, it } from "vitest";
import { pickCutHref, pickedCutHref, readPick, withPick } from "./pick";

describe("pickCutHref", () => {
  it("starts a pick for a new cook", () => {
    expect(pickCutHref()).toBe("/animals?pick=cook");
  });

  it("starts a pick for an existing cook", () => {
    expect(pickCutHref("c1")).toBe("/animals?pick=cook&cook=c1");
  });
});

describe("readPick", () => {
  it("is null without pick=cook", () => {
    expect(readPick(new URLSearchParams(""))).toBeNull();
    expect(readPick(new URLSearchParams("pick=other"))).toBeNull();
    expect(readPick(new URLSearchParams("cook=c1"))).toBeNull();
  });

  it("reads a pick for a new cook", () => {
    expect(readPick(new URLSearchParams("pick=cook"))).toEqual({});
  });

  it("reads a pick for an existing cook", () => {
    expect(readPick(new URLSearchParams("pick=cook&cook=c1"))).toEqual({
      cook: "c1",
    });
  });
});

describe("pickedCutHref", () => {
  it("opens the new-cook form", () => {
    expect(pickedCutHref("7", {})).toBe("/cooks/new?cut=7");
  });

  it("opens the edit form of the cook", () => {
    expect(pickedCutHref("7", { cook: "c1" })).toBe("/cooks/c1/edit?cut=7");
  });
});

describe("withPick", () => {
  it("leaves the path alone without a pick", () => {
    expect(withPick("/animals/beef", null)).toBe("/animals/beef");
  });

  it("appends the pick query", () => {
    expect(withPick("/animals/beef", {})).toBe("/animals/beef?pick=cook");
    expect(withPick("/animals/beef", { cook: "c1" })).toBe(
      "/animals/beef?pick=cook&cook=c1",
    );
  });

  it("joins an existing query with &", () => {
    expect(withPick("/animals/beef?style=italian", { cook: "c1" })).toBe(
      "/animals/beef?style=italian&pick=cook&cook=c1",
    );
  });
});
