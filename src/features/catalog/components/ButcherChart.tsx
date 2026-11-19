import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import type { Cut } from "../api";
import { localName } from "../../../shared/catalog/localName";
import styles from "./ButcherChart.module.css";

// Bundled drawings, read as text so they can be inlined (taps and theming).
const drawings = import.meta.glob<string>("../drawings/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

export interface ButcherChartProps {
  chartId: string;
  cuts: Cut[];
  /**
   * Cut numbers whose areas are marked with `--chart-highlight`; while any
   * are, every other area is dimmed to `--chart-area`.
   */
  highlight?: number[];
  onSelect?: (cutId: string) => void;
}

function cutOf(target: EventTarget, cuts: Cut[]): Cut | undefined {
  if (!(target instanceof Element)) return undefined;
  const area = target.closest("[data-cut]");
  if (!area) return undefined;
  const number = Number(area.getAttribute("data-cut"));
  return cuts.find((cut) => cut.number === number);
}

/** A butcher chart drawn inline; every area of a cut in `cuts` is a link. */
export function ButcherChart({
  chartId,
  cuts,
  highlight = [],
  onSelect,
}: ButcherChartProps) {
  const { i18n } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const svg = drawings[`../drawings/${chartId}.svg`];
  const language = i18n.language;
  const highlightKey = highlight.join(",");

  useEffect(() => {
    const marked = new Set(highlightKey.split(",").map(Number));
    for (const area of ref.current?.querySelectorAll("[data-cut]") ?? []) {
      const number = Number(area.getAttribute("data-cut"));
      const cut = cuts.find((c) => c.number === number);
      if (cut) {
        area.setAttribute("role", "link");
        area.setAttribute("tabindex", "0");
        area.setAttribute("aria-label", localName(cut.names, language));
      } else {
        area.removeAttribute("role");
        area.removeAttribute("tabindex");
        area.removeAttribute("aria-label");
      }
      area.classList.toggle(styles.highlight, marked.has(number));
    }
  }, [svg, cuts, highlightKey, language]);

  if (svg === undefined) return null;

  function select(target: EventTarget) {
    const cut = cutOf(target, cuts);
    if (cut) onSelect?.(cut.id);
  }

  return (
    <div
      ref={ref}
      className={
        highlight.length > 0 ? `${styles.chart} ${styles.dimmed}` : styles.chart
      }
      onClick={(event: MouseEvent) => select(event.target)}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Enter") select(event.target);
      }}
      // The SVG is a bundled asset (src/features/catalog/drawings), never
      // user input; drawings.test.ts forbids scripts, styles and links in it.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
