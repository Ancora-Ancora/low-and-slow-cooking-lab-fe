import { afterEach, describe, expect, it, vi } from "vitest";
import {
  draftKey,
  dropDraft,
  readDraft,
  saveDraft,
  type FormDraft,
} from "./formDraft";

const DRAFT: FormDraft = {
  values: {
    name: "",
    method: "Smoker",
    cooking_temperature_c: "110",
    core_temperature_c: "",
    weight_kg: "",
    hours: "",
    minutes: "",
    notes: "",
    last_cooked: "2026-11-19",
  },
  rating: 3,
  cutId: "beef-italian-1",
  units: "metric",
};

describe("formDraft", () => {
  afterEach(() => sessionStorage.clear());

  it("keys the new form and each cook apart", () => {
    expect(draftKey()).toBe("lsl.cooks.draft.new");
    expect(draftKey("c1")).toBe("lsl.cooks.draft.c1");
  });

  it("round-trips a draft and drops it", () => {
    saveDraft(draftKey(), DRAFT);
    expect(readDraft(draftKey())).toEqual(DRAFT);
    expect(readDraft(draftKey())).toEqual(DRAFT);
    dropDraft(draftKey());
    expect(readDraft(draftKey())).toBeNull();
  });

  it("reads null when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readDraft(draftKey())).toBeNull();
    vi.restoreAllMocks();
  });

  it("does not throw when storage refuses", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveDraft(draftKey(), DRAFT)).not.toThrow();
    expect(() => dropDraft(draftKey())).not.toThrow();
    vi.restoreAllMocks();
  });

  it("reads null for malformed JSON", () => {
    sessionStorage.setItem(draftKey(), "{nope");
    expect(readDraft(draftKey())).toBeNull();
    sessionStorage.setItem(draftKey(), "7");
    expect(readDraft(draftKey())).toBeNull();
  });
});
