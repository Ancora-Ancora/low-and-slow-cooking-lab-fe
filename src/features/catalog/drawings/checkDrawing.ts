export interface DrawingCheck {
  /** Numbers drawn in the SVG that are not areas of the chart. */
  unknown: number[];
  /** Numbers drawn more than once. */
  duplicate: number[];
  /** Areas of the chart with no drawing. */
  missing: number[];
}

/** Compares the `data-cut` numbers of a chart SVG with the chart's areas. */
export function checkDrawing(svg: string, areas: number[]): DrawingCheck {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const drawn = Array.from(doc.querySelectorAll("[data-cut]"), (element) =>
    Number(element.getAttribute("data-cut")),
  );
  const expected = new Set(areas);
  const seen = new Set<number>();
  const duplicate = new Set<number>();
  for (const cut of drawn) {
    if (seen.has(cut)) duplicate.add(cut);
    seen.add(cut);
  }
  const sorted = (values: Iterable<number>) =>
    [...values].sort((a, b) => a - b);
  return {
    unknown: sorted(new Set(drawn.filter((cut) => !expected.has(cut)))),
    duplicate: sorted(duplicate),
    missing: sorted(areas.filter((cut) => !seen.has(cut))),
  };
}
