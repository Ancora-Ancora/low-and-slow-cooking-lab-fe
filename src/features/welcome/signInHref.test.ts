import { describe, expect, it } from "vitest";
import { safeNext, signInHref } from "./signInHref";

describe("safeNext", () => {
  it("keeps a local path", () => {
    expect(safeNext("/status")).toBe("/status");
    expect(safeNext("/a?b=1")).toBe("/a?b=1");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    "relative",
    "/a\tb",
    "/a\nb",
    "/" + "a".repeat(2048),
    null,
  ])("turns %j into /", (value) => {
    expect(safeNext(value)).toBe("/");
  });
});

describe("signInHref", () => {
  it("passes the next path and the shown language", () => {
    expect(signInHref({ next: "/", language: "en", choice: null })).toBe(
      "/api/auth/login?return_to=%2F&language=en",
    );
  });

  it("asks to save the language when a choice exists", () => {
    expect(signInHref({ next: "/status", language: "en", choice: "it" })).toBe(
      "/api/auth/login?return_to=%2Fstatus&language=it&set_language=true",
    );
  });
});
