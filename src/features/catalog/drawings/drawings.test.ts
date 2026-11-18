import { describe, expect, it } from "vitest";
import areas from "./catalog-areas.json";
import { checkDrawing } from "./checkDrawing";

// Vite's `?raw` glob reads the files as text, like ButcherChart will;
// node:fs is not typed in the app tsconfig.
const charts = import.meta.glob<string>("./*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});
const sprites = import.meta.glob<string>("./sprites/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Charts drawn in a later task (ei9.11).
const pending = new Set([
  "lamb-american",
  "lamb-italian",
  "chicken-american",
  "chicken-italian",
]);

const chartAreas: Record<string, number[]> = areas;

function colours(svg: string): string[] {
  return [...svg.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);
}

function expectDrawingRules(svg: string, viewBox: string) {
  expect(svg).toContain(`viewBox="${viewBox}"`);
  expect(svg).not.toMatch(/<text|<script|<image|style=|href=|<style/);
  for (const value of colours(svg)) {
    expect(value).toMatch(/^(none|var\(--chart-[a-z-]+\))$/);
  }
}

describe("butcher chart drawings", () => {
  for (const [chartId, cuts] of Object.entries(chartAreas)) {
    const svg = charts[`./${chartId}.svg`];
    if (pending.has(chartId) && svg === undefined) {
      it.todo(`${chartId}.svg draws every area once`);
      continue;
    }

    it(`${chartId}.svg draws every area once`, () => {
      expect(svg).toBeDefined();
      expect(checkDrawing(svg, cuts)).toEqual({
        unknown: [],
        duplicate: [],
        missing: [],
      });
    });

    it(`${chartId}.svg has an outline and follows the drawing rules`, () => {
      expectDrawingRules(svg, "0 0 400 240");
      expect(svg).toMatch(/<path class="outline"/);
    });
  }

  it("has no chart file outside catalog-areas.json", () => {
    const ids = Object.keys(charts).map((path) => path.slice(2, -4));
    expect(ids.filter((id) => !(id in chartAreas))).toEqual([]);
  });

  for (const animal of ["beef", "pork"]) {
    it(`sprites/${animal}.svg follows the drawing rules`, () => {
      const svg = sprites[`./sprites/${animal}.svg`];
      expect(svg).toBeDefined();
      expectDrawingRules(svg, "0 0 64 64");
    });
  }
});
