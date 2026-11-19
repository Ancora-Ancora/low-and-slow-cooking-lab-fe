import { describe, expect, it } from "vitest";
import { checkDrawing } from "./checkDrawing";

function svg(...cuts: number[]): string {
  const paths = cuts.map((n) => `<path data-cut="${n}" d="M0 0h1v1z"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">${paths.join("")}</svg>`;
}

describe("checkDrawing", () => {
  it("reports nothing when every area is drawn once", () => {
    expect(checkDrawing(svg(1, 2, 3), [1, 2, 3])).toEqual({
      unknown: [],
      duplicate: [],
      missing: [],
    });
  });

  it("reports a number that is not an area", () => {
    expect(checkDrawing(svg(1, 2, 3, 99), [1, 2, 3]).unknown).toEqual([99]);
  });

  it("reports an area drawn twice", () => {
    expect(checkDrawing(svg(1, 2, 2, 3), [1, 2, 3]).duplicate).toEqual([2]);
  });

  it("reports an area that is not drawn", () => {
    expect(checkDrawing(svg(1, 2), [1, 2, 3]).missing).toEqual([3]);
  });
});
