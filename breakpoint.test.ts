// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const widths = (css: string) =>
  [...css.matchAll(/@media\s*\(\s*min-width:\s*([^)\s]+)\s*\)/g)].map(
    (match) => match[1],
  );

describe("layout breakpoint", () => {
  const files = {
    RootLayout: read("./src/app/RootLayout.module.css"),
    TwoColumns: read("./src/shared/layout/TwoColumns.module.css"),
    CooksHomePage: read(
      "./src/features/cooks/components/CooksHomePage.module.css",
    ),
  };

  it("has a min-width media query in each file", () => {
    for (const css of Object.values(files)) {
      expect(widths(css).length).toBeGreaterThan(0);
    }
  });

  it("uses one breakpoint, 64rem, across all files", () => {
    const all = Object.values(files).flatMap(widths);
    expect([...new Set(all)]).toEqual(["64rem"]);
  });
});
