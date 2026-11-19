import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

const animals = [
  {
    id: "beef",
    names: { it: "Manzo", en: "Beef" },
    custom: false,
    charts: [
      {
        id: "beef-italian",
        style: { id: "italian", names: { it: "Italiano", en: "Italian" } },
      },
      {
        id: "beef-american",
        style: { id: "american", names: { it: "Americano", en: "American" } },
      },
    ],
  },
  {
    id: "pork",
    names: { it: "Maiale", en: "Pork" },
    custom: false,
    charts: [{ id: "pork-american", style: null }],
  },
  {
    id: "a1b2",
    names: { it: "Cinghiale", en: "Cinghiale" },
    custom: true,
    charts: [{ id: "6f1c2b7e-0d4a-4f3e-9a51-2c7b8e4d1a90", style: null }],
  },
];

function stubApi(signedIn: boolean, language: "it" | "en" = "it") {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === "/api/me") {
        return Promise.resolve(
          signedIn
            ? Response.json({ display_name: "Matteo", language })
            : Response.json(
                { type: "about:blank", title: "Unauthorized", status: 401 },
                { status: 401 },
              ),
        );
      }
      if (path === "/api/catalog/animals") {
        return Promise.resolve(Response.json(animals));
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

describe("AnimalsPage", () => {
  beforeEach(() => {
    initI18n("it");
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("shows the catalog animals first and custom animals last", async () => {
    stubApi(true);
    renderAt("/animals");
    const list = await screen.findByRole("list");
    const tiles = within(list).getAllByRole("link");
    expect(tiles.map((tile) => tile.textContent?.trim())).toEqual([
      "Manzo",
      "Maiale",
      "Cinghiale",
    ]);
    expect(tiles[0]).toHaveAccessibleName("Manzo");
    expect(tiles[0].querySelector("[data-sprite]")).toBeNull();
    expect(tiles[2].querySelector("[data-sprite]")).toHaveAttribute(
      "data-sprite",
      "custom",
    );
    expect(tiles[2].querySelector("svg")).not.toBeNull();
  });

  it("draws the chart of the chosen style as a decorative miniature", async () => {
    sessionStorage.setItem("lsl.catalog.style", "american");
    stubApi(true);
    renderAt("/animals");
    const tile = await screen.findByRole("link", { name: "Manzo" });
    const mini = await waitFor(() => {
      const found = tile.querySelector("[data-cut]");
      expect(found).not.toBeNull();
      return found!;
    });
    expect(mini.closest("[aria-hidden='true']")).not.toBeNull();
    expect(tile.querySelector("[role='link']")).toBeNull();
    expect(tile.querySelector("[data-sprite]")).toBeNull();
    const american = document.createElement("div");
    american.innerHTML = (
      await import("../drawings/beef-american.svg?raw")
    ).default;
    expect(tile.querySelectorAll("[data-cut]")).toHaveLength(
      american.querySelectorAll("[data-cut]").length,
    );
  });

  it("falls back to the first chart when the style has none", async () => {
    sessionStorage.setItem("lsl.catalog.style", "italian");
    stubApi(true);
    renderAt("/animals");
    const tile = await screen.findByRole("link", { name: "Maiale" });
    await waitFor(() =>
      expect(tile.querySelector("[data-cut]")).not.toBeNull(),
    );
  });

  it("opens the animal's page when a tile is chosen", async () => {
    stubApi(true);
    const router = renderAt("/animals");
    await userEvent.click(await screen.findByRole("link", { name: "Manzo" }));
    expect(router.state.location.pathname).toBe("/animals/beef");
  });

  it("names the animals in English when the interface is English", async () => {
    initI18n("en");
    stubApi(true, "en");
    renderAt("/animals");
    expect(await screen.findByRole("link", { name: "Beef" })).toHaveAttribute(
      "href",
      "/animals/beef",
    );
    expect(
      screen.getByRole("heading", { name: "Animals" }),
    ).toBeInTheDocument();
  });

  it("shows the welcome page when signed out", async () => {
    stubApi(false);
    const router = renderAt("/animals");
    expect(
      await screen.findByRole("link", { name: "Accedi / Registrati" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/welcome");
  });

  describe("pick mode", () => {
    it("keeps the pick on the tiles and opens an animal", async () => {
      stubApi(true);
      const router = renderAt("/animals?pick=cook&cook=c1");
      expect(
        await screen.findByText("Scegli un taglio per la tua cotta"),
      ).toBeInTheDocument();
      await userEvent.click(await screen.findByRole("link", { name: "Manzo" }));
      expect(router.state.location.pathname).toBe("/animals/beef");
      expect(router.state.location.search).toBe("?pick=cook&cook=c1");
    });

    it("cancels back to the home for a new cook", async () => {
      stubApi(true);
      const router = renderAt("/animals?pick=cook");
      await userEvent.click(
        await screen.findByRole("link", { name: "Annulla" }),
      );
      expect(router.state.location.pathname).toBe("/");
    });

    it("has no banner and plain links outside pick mode", async () => {
      stubApi(true);
      renderAt("/animals");
      const tile = await screen.findByRole("link", { name: "Manzo" });
      expect(tile).toHaveAttribute("href", "/animals/beef");
      expect(
        screen.queryByText("Scegli un taglio per la tua cotta"),
      ).toBeNull();
    });
  });
});
