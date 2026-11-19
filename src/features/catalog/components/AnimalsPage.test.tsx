import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

const animals = [
  {
    id: "beef",
    names: { it: "Manzo", en: "Beef" },
    custom: false,
    charts: [],
  },
  {
    id: "pork",
    names: { it: "Maiale", en: "Pork" },
    custom: false,
    charts: [],
  },
  {
    id: "a1b2",
    names: { it: "Cinghiale", en: "Cinghiale" },
    custom: true,
    charts: [],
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
    expect(tiles[0].querySelector("[data-sprite]")).toHaveAttribute(
      "data-sprite",
      "beef",
    );
    expect(tiles[2].querySelector("[data-sprite]")).toHaveAttribute(
      "data-sprite",
      "custom",
    );
    expect(tiles[2].querySelector("svg")).not.toBeNull();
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
});
