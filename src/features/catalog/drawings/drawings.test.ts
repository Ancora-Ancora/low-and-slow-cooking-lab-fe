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
const sprites = import.meta.glob<string>(
  "../../../shared/catalog/sprites/*.svg",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

const chartAreas: Record<string, number[]> = areas;

function colours(svg: string): string[] {
  return [...svg.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);
}

function expectDrawingRules(svg: string, viewBox: string) {
  expect(svg).toContain(`viewBox="${viewBox}"`);
  expect(svg).not.toMatch(/<text|<script|<image|style=|href=|<style/);
  expect(svg).not.toMatch(/\son[a-z]+\s*=/);
  for (const value of colours(svg)) {
    expect(value).toMatch(/^(none|var\(--chart-[a-z-]+\))$/);
  }
}

describe("butcher chart drawings", () => {
  for (const [chartId, cuts] of Object.entries(chartAreas)) {
    const svg = charts[`./${chartId}.svg`];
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

  it("rejects a drawing with an event-handler attribute", () => {
    for (const svg of [
      '<svg viewBox="0 0 64 64"><path onload="x()"/></svg>',
      '<svg viewBox="0 0 64 64" onclick = "x()"></svg>',
    ]) {
      expect(() => expectDrawingRules(svg, "0 0 64 64")).toThrow();
    }
  });

  it("has a file for every chart in catalog-areas.json", () => {
    const missing = Object.keys(chartAreas).filter(
      (id) => charts[`./${id}.svg`] === undefined,
    );
    expect(missing).toEqual([]);
  });

  it("has no chart file outside catalog-areas.json", () => {
    const ids = Object.keys(charts).map((path) => path.slice(2, -4));
    expect(ids.filter((id) => !(id in chartAreas))).toEqual([]);
  });

  for (const animal of ["beef", "pork", "lamb", "chicken", "custom"]) {
    it(`sprites/${animal}.svg follows the drawing rules`, () => {
      const svg = sprites[`../../../shared/catalog/sprites/${animal}.svg`];
      expect(svg).toBeDefined();
      expectDrawingRules(svg, "0 0 64 64");
    });
  }
});
