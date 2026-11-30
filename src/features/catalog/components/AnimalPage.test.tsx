import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";
import styles from "./ButcherChart.module.css";

const italian = { id: "italian", names: { it: "Italiano", en: "Italian" } };
const american = { id: "american", names: { it: "Americano", en: "American" } };

const animals = [
  {
    id: "beef",
    names: { it: "Manzo", en: "Beef" },
    custom: false,
    charts: [
      { id: "beef-italian", style: italian },
      { id: "beef-american", style: american },
    ],
  },
  {
    id: "pork",
    names: { it: "Maiale", en: "Pork" },
    custom: false,
    charts: [
      { id: "pork-italian", style: italian },
      { id: "pork-american", style: american },
    ],
  },
  {
    id: "a1b2",
    names: { it: "Cinghiale", en: "Cinghiale" },
    custom: true,
    charts: [{ id: "a1b2-chart", style: null }],
  },
];

function cut(chart: string, number: number, it: string, en: string) {
  return {
    id: `${chart}-${number}`,
    number,
    names: { it, en },
    synonyms: { it: [], en: [] },
    custom: false,
    has_area: number < 90,
    parts: [],
  };
}

const charts: Record<string, unknown> = {
  "beef-italian": {
    id: "beef-italian",
    style: italian,
    animal: animals[0],
    cuts: [
      cut("beef-italian", 1, "Collo", "Neck"),
      cut("beef-italian", 7, "Punta di petto", "Brisket"),
      cut("beef-italian", 90, "Frattaglie", "Offal"),
      cut("beef-italian", 99, "Animale intero", "Whole animal"),
    ],
  },
  "beef-american": {
    id: "beef-american",
    style: american,
    animal: animals[0],
    cuts: [cut("beef-american", 1, "Chuck", "Chuck")],
  },
  "pork-italian": {
    id: "pork-italian",
    style: italian,
    animal: animals[1],
    cuts: [cut("pork-italian", 1, "Testa", "Head")],
  },
  "pork-american": {
    id: "pork-american",
    style: american,
    animal: animals[1],
    cuts: [cut("pork-american", 1, "Jowl", "Jowl")],
  },
  "a1b2-chart": {
    id: "a1b2-chart",
    style: null,
    animal: animals[2],
    cuts: [
      {
        ...cut("a1b2-chart", 1, "Spalla", "Shoulder"),
        has_area: false,
        custom: true,
      },
    ],
  },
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
      if (path === "/api/catalog/animals") {
        return Promise.resolve(Response.json(animals));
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

describe("AnimalPage", () => {
  beforeEach(() => {
    initI18n("it");
    sessionStorage.clear();
  });
  afterEach(() => {
    sessionStorage.clear();
  });

  it("opens the cut when an area of the chart is tapped", async () => {
    stubApi();
    const router = renderAt("/animals/beef");
    expect(
      await screen.findByRole("heading", { name: "Manzo" }),
    ).toBeInTheDocument();
    const area = await screen.findByRole("link", {
      name: "Punta di petto",
      hidden: false,
    });
    await userEvent.click(
      document.querySelector<SVGElement>("[data-cut='7']") ?? area,
    );
    expect(router.state.location.pathname).toBe("/cuts/beef-italian-7");
  });

  it("lists every cut of the chart, with and without an area", async () => {
    stubApi();
    renderAt("/animals/beef");
    const list = await screen.findByRole("list", { name: "Tagli" });
    const links = within(list).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "1 · Collo",
      "7 · Punta di petto",
      "90 · Frattaglie",
      "99 · Animale intero",
    ]);
    expect(links[2]).toHaveAttribute("href", "/cuts/beef-italian-90");
  });

  it("remembers the chosen style for the session", async () => {
    stubApi();
    renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("radio", { name: "Americano" }),
    );
    expect(await screen.findByText("1 · Chuck")).toBeInTheDocument();
    expect(sessionStorage.getItem("lsl.catalog.style")).toBe("american");
  });

  it("applies the remembered style to another animal", async () => {
    sessionStorage.setItem("lsl.catalog.style", "american");
    stubApi();
    renderAt("/animals/pork");
    expect(await screen.findByText("1 · Jowl")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Americano" })).toBeChecked();
  });

  it("defaults to the American style for an English interface", async () => {
    initI18n("en");
    stubApi("en");
    renderAt("/animals/beef");
    expect(await screen.findByText("1 · Chuck")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "American" })).toBeChecked();
  });

  it("defaults to the Italian style for an Italian interface", async () => {
    stubApi();
    renderAt("/animals/beef");
    expect(await screen.findByText("1 · Collo")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Italiano" })).toBeChecked();
  });

  it("shows only the list for a custom animal", async () => {
    stubApi();
    renderAt("/animals/a1b2");
    expect(await screen.findByText("1 · Spalla")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(document.querySelector("svg")).toBeNull();
  });

  it("still renders when sessionStorage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    stubApi();
    renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("radio", { name: "Americano" }),
    );
    expect(await screen.findByText("1 · Chuck")).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it("shows the error page with 404 for an unknown animal", async () => {
    stubApi();
    renderAt("/animals/nope");
    expect(await screen.findByText(/404/)).toBeInTheDocument();
  });

  describe("two columns", () => {
    const area = (n: number) => document.querySelector(`[data-cut='${n}']`);

    it("marks a cut's area while the pointer is over its row", async () => {
      stubApi();
      renderAt("/animals/beef");
      const row = await screen.findByRole("link", {
        name: "7 · Punta di petto",
      });
      await userEvent.hover(row);
      expect(area(7)).toHaveClass(styles.highlight);
      await userEvent.unhover(row);
      expect(area(7)).not.toHaveClass(styles.highlight);
    });

    it("marks a cut's area while its row has the focus", async () => {
      stubApi();
      renderAt("/animals/beef");
      const row = await screen.findByRole("link", {
        name: "7 · Punta di petto",
      });
      act(() => row.focus());
      expect(area(7)).toHaveClass(styles.highlight);
      act(() => row.blur());
      expect(area(7)).not.toHaveClass(styles.highlight);
    });

    it("marks nothing for a cut with no area", async () => {
      stubApi();
      renderAt("/animals/beef");
      const row = await screen.findByRole("link", { name: "90 · Frattaglie" });
      await userEvent.hover(row);
      expect(document.querySelector(`.${styles.highlight}`)).toBeNull();
      expect(document.querySelector(`.${styles.dimmed}`)).toBeNull();
    });

    it("lays the chart and the cuts in two columns", async () => {
      stubApi();
      renderAt("/animals/beef");
      await screen.findByRole("list", { name: "Tagli" });
      expect(
        document.querySelector('[data-layout="two-columns"]'),
      ).not.toBeNull();
    });

    it("keeps pick mode in two columns", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook");
      expect(
        await screen.findByText("Scegli un taglio per la tua cotta"),
      ).toBeInTheDocument();
      expect(
        document.querySelector('[data-layout="two-columns"]'),
      ).not.toBeNull();
      await userEvent.click(
        within(await screen.findByRole("list", { name: "Tagli" })).getByRole(
          "link",
          {
            name: "1 · Collo",
          },
        ),
      );
      expect(router.state.location.pathname).toBe("/cooks/new");
      expect(router.state.location.search).toBe("?cut=beef-italian-1");
    });

    it("renders a custom animal without two columns", async () => {
      stubApi();
      renderAt("/animals/a1b2");
      expect(await screen.findByText("1 · Spalla")).toBeInTheDocument();
      expect(document.querySelector('[data-layout="two-columns"]')).toBeNull();
    });
  });

  describe("pick mode", () => {
    it("shows the banner and cancels back to the home", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook");
      expect(
        await screen.findByText("Scegli un taglio per la tua cotta"),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole("link", { name: "Annulla" }));
      expect(router.state.location.pathname).toBe("/");
    });

    it("cancels back to the cook's edit form", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook&cook=c1");
      await userEvent.click(
        await screen.findByRole("link", { name: "Annulla" }),
      );
      expect(router.state.location.pathname).toBe("/cooks/c1/edit");
    });

    it("has no banner outside pick mode", async () => {
      stubApi();
      renderAt("/animals/beef");
      await screen.findByRole("heading", { name: "Manzo" });
      expect(
        screen.queryByText("Scegli un taglio per la tua cotta"),
      ).toBeNull();
    });

    it("chooses a cut from an area of the chart", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook");
      await screen.findByRole("link", { name: "Punta di petto" });
      await userEvent.click(
        document.querySelector<SVGElement>("[data-cut='7']")!,
      );
      expect(router.state.location.pathname).toBe("/cooks/new");
      expect(router.state.location.search).toBe("?cut=beef-italian-7");
    });

    it("chooses the whole animal from the list", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook");
      const list = await screen.findByRole("list", { name: "Tagli" });
      await userEvent.click(
        within(list).getByRole("link", { name: "99 · Animale intero" }),
      );
      expect(router.state.location.pathname).toBe("/cooks/new");
      expect(router.state.location.search).toBe("?cut=beef-italian-99");
    });

    it("chooses a cut for an existing cook", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook&cook=c1");
      const list = await screen.findByRole("list", { name: "Tagli" });
      await userEvent.click(
        within(list).getByRole("link", { name: "1 · Collo" }),
      );
      expect(router.state.location.pathname).toBe("/cooks/c1/edit");
      expect(router.state.location.search).toBe("?cut=beef-italian-1");
    });

    it("keeps the pick when the style is switched", async () => {
      stubApi();
      const router = renderAt("/animals/beef?pick=cook&cook=c1");
      await userEvent.click(
        await screen.findByRole("radio", { name: "Americano" }),
      );
      expect(await screen.findByText("1 · Chuck")).toBeInTheDocument();
      expect(router.state.location.search).toBe("?pick=cook&cook=c1");
      await userEvent.click(screen.getByRole("link", { name: "1 · Chuck" }));
      expect(router.state.location.pathname).toBe("/cooks/c1/edit");
      expect(router.state.location.search).toBe("?cut=beef-american-1");
    });
  });
});
