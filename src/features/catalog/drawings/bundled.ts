// Bundled drawings, read as text so they can be inlined (taps and theming).
const drawings = import.meta.glob<string>("./*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The SVG text of a chart's bundled drawing, `undefined` when it has none. */
export function drawingOf(chartId: string): string | undefined {
  return drawings[`./${chartId}.svg`];
}

export function hasDrawing(chartId: string): boolean {
  return drawingOf(chartId) !== undefined;
}
