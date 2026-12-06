import { describe, expect, it } from "vitest";
import { formatSessionDay } from "./sessionDay";

describe("formatSessionDay", () => {
  it("writes day, month, year in English", () => {
    expect(formatSessionDay("2026-07-02", "en")).toBe("2 Jul 2026");
    expect(formatSessionDay("2026-03-10", "en")).toBe("10 Mar 2026");
  });

  it("writes day, month, year in Italian", () => {
    expect(formatSessionDay("2026-07-02", "it")).toBe("2 lug 2026");
  });
});
