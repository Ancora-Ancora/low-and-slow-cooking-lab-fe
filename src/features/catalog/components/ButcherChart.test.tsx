import { fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import type { Cut } from "../api";
import { ButcherChart } from "./ButcherChart";
import styles from "./ButcherChart.module.css";

function cut(number: number, it: string, en: string): Cut {
  return {
    id: `beef-italian-${number}`,
    number,
    names: { it, en },
    synonyms: { it: [], en: [] },
    custom: false,
    has_area: true,
    parts: [],
  };
}

const cuts = [cut(1, "Collo", "Neck"), cut(7, "Punta di petto", "Brisket")];

function renderChart(props: Partial<Parameters<typeof ButcherChart>[0]> = {}) {
  const onSelect = vi.fn();
  const { container } = renderWithProviders(
    <ButcherChart
      chartId="beef-italian"
      cuts={cuts}
      onSelect={onSelect}
      {...props}
    />,
  );
  const area = (n: number) =>
    container.querySelector<SVGElement>(`[data-cut="${n}"]`)!;
  return { container, area, onSelect };
}

describe("ButcherChart", () => {
  it("makes the areas of known cuts links named after the cut", () => {
    const { area } = renderChart();
    expect(area(7)).toHaveAttribute("role", "link");
    expect(area(7)).toHaveAttribute("tabindex", "0");
    expect(area(7)).toHaveAttribute("aria-label", "Brisket");
    expect(area(1)).toHaveAttribute("aria-label", "Neck");
  });

  it("leaves areas without a cut in the list inert", () => {
    const { area } = renderChart();
    expect(area(2)).not.toHaveAttribute("role");
    expect(area(2)).not.toHaveAttribute("tabindex");
  });

  it("marks the highlighted numbers", () => {
    const { area } = renderChart({ highlight: [7] });
    expect(area(7)).toHaveClass(styles.highlight);
    expect(area(1)).not.toHaveClass(styles.highlight);
  });

  it("dims every other area while some are highlighted", () => {
    const { container, area } = renderChart({ highlight: [7] });
    const chart = container.firstElementChild!;
    expect(chart).toHaveClass(styles.chart, styles.dimmed);
    expect(area(7)).toHaveClass(styles.highlight);
  });

  it("dims nothing without a highlight", () => {
    const { container } = renderChart();
    expect(container.firstElementChild).not.toHaveClass(styles.dimmed);
  });

  it("calls onSelect with the cut id on click and on Enter", async () => {
    const { area, onSelect } = renderChart();
    await userEvent.click(area(1));
    expect(onSelect).toHaveBeenLastCalledWith("beef-italian-1");
    fireEvent.keyDown(area(7), { key: "Enter" });
    expect(onSelect).toHaveBeenLastCalledWith("beef-italian-7");
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("ignores clicks on areas without a cut", async () => {
    const { area, onSelect } = renderChart();
    await userEvent.click(area(2));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("renders nothing for a chart with no drawing", () => {
    const { container } = renderChart({ chartId: "custom-abc" });
    expect(container.querySelector("svg")).toBeNull();
  });

  it("takes every colour from the chart tokens", () => {
    const { container } = renderChart({ highlight: [7] });
    const values = [...container.querySelectorAll("[fill],[stroke]")].flatMap(
      (el) => [el.getAttribute("fill"), el.getAttribute("stroke")],
    );
    expect(values.length).toBeGreaterThan(0);
    for (const value of values.filter((v) => v !== null && v !== "none")) {
      expect(value).toMatch(/^var\(--chart-/);
    }
  });
});
