import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";
import styles from "./ButcherChart.module.css";

const italian = { id: "italian", names: { it: "Italiano", en: "Italian" } };
const beef = { id: "beef", names: { it: "Manzo", en: "Beef" }, custom: false };
const chicken = {
  id: "chicken",
  names: { it: "Pollo", en: "Chicken" },
  custom: false,
};

function cut(chart: string, number: number, it: string, en: string) {
  return {
    id: `${chart}-${number}`,
    number,
    names: { it, en },
    synonyms: { it: [], en: [] },
    custom: false,
    has_area: true,
    parts: [] as string[],
  };
}

const beefCuts = [
  cut("beef-italian", 1, "Collo", "Neck"),
  cut("beef-italian", 7, "Punta di petto", "Brisket"),
];
const chickenCuts = [
  cut("chicken-italian", 5, "Coscia", "Thigh"),
  cut("chicken-italian", 6, "Sovracoscia", "Drumstick"),
  { ...cut("chicken-italian", 7, "Zampe", "Legs"), has_area: false },
];

const details: Record<string, unknown> = {
  "beef-italian-7": {
    ...beefCuts[1],
    chart: { id: "beef-italian", animal: beef, style: italian },
    synonyms: { it: ["Pancia"], en: ["Plate", "Navel"] },
  },
  "chicken-italian-7": {
    ...chickenCuts[2],
    chart: { id: "chicken-italian", animal: chicken, style: italian },
    parts: ["chicken-italian-5", "chicken-italian-6"],
  },
  "beef-null-1": {
    ...cut("beef-null", 1, "Mio", "Mine"),
    has_area: false,
    custom: true,
    chart: { id: "a1b2-chart", animal: beef, style: null },
  },
};
const charts: Record<string, unknown> = {
  "beef-italian": {
    id: "beef-italian",
    style: italian,
    animal: beef,
    cuts: beefCuts,
  },
  "chicken-italian": {
    id: "chicken-italian",
    style: italian,
    animal: chicken,
    cuts: chickenCuts,
  },
  "a1b2-chart": { id: "a1b2-chart", style: null, animal: beef, cuts: [] },
};

function stubApi(language: "it" | "en" = "it") {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === "/api/me") {
        return Promise.resolve(
          Response.json({ display_name: "Matteo", language }),
        );
      }
      const id = /^\/api\/catalog\/cuts\/(.+)$/.exec(path)?.[1];
      if (id) {
        return Promise.resolve(
          details[id]
            ? Response.json(details[id])
            : Response.json({ title: "Not Found" }, { status: 404 }),
        );
      }
      const chart = /^\/api\/catalog\/charts\/(.+)$/.exec(path)?.[1];
      if (chart && charts[chart]) {
        return Promise.resolve(Response.json(charts[chart]));
      }
      return new Promise<Response>(() => {});
    }),
  );
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const area = (n: number) => document.querySelector(`[data-cut='${n}']`);

describe("CutPage", () => {
  beforeEach(() => initI18n("it"));

  it("shows the facts, the synonyms and the highlighted area", async () => {
    stubApi();
    renderAt("/cuts/beef-italian-7");
    expect(
      await screen.findByRole("heading", { name: "Punta di petto" }),
    ).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manzo" })).toHaveAttribute(
      "href",
      "/animals/beef",
    );
    expect(screen.getByText("Italiano")).toBeInTheDocument();
    const items = screen.getAllByRole("listitem").map((i) => i.textContent);
    expect(items).toEqual(["Pancia", "Plate", "Navel"]);
    await vi.waitFor(() => expect(area(7)).toHaveClass(styles.highlight));
    expect(area(1)).not.toHaveClass(styles.highlight);
  });

  it("puts the English synonyms first for an English interface", async () => {
    initI18n("en");
    stubApi("en");
    renderAt("/cuts/beef-italian-7");
    await screen.findByRole("heading", { name: "Brisket" });
    const items = screen.getAllByRole("listitem").map((i) => i.textContent);
    expect(items).toEqual(["Plate", "Navel", "Pancia"]);
  });

  it("highlights the parts of a composite cut", async () => {
    stubApi();
    renderAt("/cuts/chicken-italian-7");
    await screen.findByRole("heading", { name: "Zampe" });
    await vi.waitFor(() => expect(area(5)).toHaveClass(styles.highlight));
    expect(area(6)).toHaveClass(styles.highlight);
    expect(area(1)).not.toHaveClass(styles.highlight);
  });

  it("opens another cut when its area is tapped", async () => {
    stubApi();
    const router = renderAt("/cuts/beef-italian-7");
    await screen.findByRole("heading", { name: "Punta di petto" });
    await vi.waitFor(() => expect(area(1)).toHaveAttribute("role", "link"));
    await userEvent.click(area(1)!);
    expect(router.state.location.pathname).toBe("/cuts/beef-italian-1");
  });

  it("shows no chart for a custom cut without an area", async () => {
    stubApi();
    renderAt("/cuts/beef-null-1");
    await screen.findByRole("heading", { name: "Mio" });
    expect(document.querySelector("svg")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("does not fetch the chart when it shows none", async () => {
    stubApi();
    renderAt("/cuts/beef-null-1");
    await screen.findByRole("heading", { name: "Mio" });
    const paths = vi
      .mocked(fetch)
      .mock.calls.map(([r]) => new URL((r as Request).url).pathname);
    expect(paths.filter((p) => p.startsWith("/api/catalog/charts/"))).toEqual(
      [],
    );
  });

  it("shows the error page with 404 for an unknown cut", async () => {
    stubApi();
    renderAt("/cuts/nope");
    expect(await screen.findByText(/404/)).toBeInTheDocument();
  });
});
