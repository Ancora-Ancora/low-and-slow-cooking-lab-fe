import { act, fireEvent, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

const italian = { id: "italian", names: { it: "Italiano", en: "Italian" } };
const american = { id: "american", names: { it: "Americano", en: "American" } };
const beef = { id: "beef", names: { it: "Manzo", en: "Beef" }, custom: false };

const animals = [
  {
    ...beef,
    charts: [
      { id: "beef-italian", style: italian },
      { id: "beef-american", style: american },
    ],
  },
  {
    id: "a1b2",
    names: { it: "Cinghiale", en: "Cinghiale" },
    custom: true,
    charts: [{ id: "a1b2-chart", style: null }],
  },
];

const brisket = {
  id: "beef-italian-7",
  number: 7,
  names: { it: "Punta di petto", en: "Brisket" },
  synonyms: { it: [], en: [] },
  custom: false,
  has_area: true,
  parts: [],
  chart: { id: "beef-italian", animal: beef, style: italian },
};

type Search = { exact: boolean; animals: unknown[]; cuts: unknown[] };
const none: Search = { exact: false, animals: [], cuts: [] };

/** `answers` maps a search text to a response, or to a function that returns a promise. */
function stubApi(answers: Record<string, Search | (() => Promise<Search>)>) {
  const fetchMock = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/api/me") {
      return Response.json({ display_name: "Matteo", language: "it" });
    }
    if (path === "/api/catalog/animals" && request.method === "GET") {
      return Response.json(animals);
    }
    if (path === "/api/catalog/search") {
      if (url.searchParams.get("q") === "boom") {
        return Response.json({ title: "Error", status: 500 }, { status: 500 });
      }
      const a = answers[url.searchParams.get("q") ?? ""] ?? none;
      return Response.json(typeof a === "function" ? await a() : a);
    }
    if (path === "/api/catalog/animals" && request.method === "POST") {
      const { name } = (await request.json()) as { name: string };
      return Response.json(
        {
          id: "new1",
          names: { it: name, en: name },
          custom: true,
          charts: [{ id: "new1-chart", style: null }],
        },
        { status: 201 },
      );
    }
    const chartCuts = /^\/api\/catalog\/charts\/(.+)\/cuts$/.exec(path)?.[1];
    if (chartCuts && request.method === "POST") {
      const { name } = (await request.json()) as { name: string };
      if (name === "Brisket") {
        return Response.json(
          {
            title: "Conflict",
            status: 409,
            existing: { kind: "cut", id: "beef-italian-7" },
          },
          { status: 409 },
        );
      }
      return Response.json(
        { ...brisket, id: "new-cut", names: { it: name, en: name } },
        { status: 201 },
      );
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const searchCalls = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls
    .map(([r]) => new URL(r.url))
    .filter((u) => u.pathname === "/api/catalog/search")
    .map((u) => u.searchParams.get("q"));

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

// userEvent hangs under Vitest fake timers (Testing Library only detects Jest's),
// so the tests drive the DOM with fireEvent.
const user = () => ({
  type: (input: HTMLElement, text: string) => {
    fireEvent.change(input, { target: { value: text } });
    return Promise.resolve();
  },
  clear: (input: HTMLElement) => {
    fireEvent.change(input, { target: { value: "" } });
    return Promise.resolve();
  },
  click: (el: HTMLElement) => {
    fireEvent.click(el);
    return Promise.resolve();
  },
});
const settle = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function openSearch() {
  await settle(10);
  return screen.getByLabelText("Cerca animali e tagli");
}

describe("CatalogSearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    initI18n("it");
  });
  afterEach(() => vi.useRealTimers());

  it("lists cuts as 'Name · Animal · Style' and opens one", async () => {
    stubApi({ petto: { exact: true, animals: [], cuts: [brisket] } });
    const router = renderAt("/animals");
    const u = user();
    await u.type(await openSearch(), "petto");
    await settle(300);
    await settle(10);
    const link = screen.getByRole("link", {
      name: "Punta di petto · Manzo · Italiano",
    });
    await u.click(link);
    await settle(10);
    expect(router.state.location.pathname).toBe("/cuts/beef-italian-7");
  });

  it("waits for the debounce and sends nothing for blank text", async () => {
    const fetchMock = stubApi({});
    renderAt("/animals");
    const u = user();
    const input = await openSearch();
    await u.type(input, "   ");
    await settle(400);
    expect(searchCalls(fetchMock)).toEqual([]);
    await u.clear(input);
    await u.type(input, " pet");
    await settle(299);
    expect(searchCalls(fetchMock)).toEqual([]);
    await settle(1);
    expect(searchCalls(fetchMock)).toEqual(["pet"]);
    expect(screen.queryByRole("button", { name: /Aggiungi «/ })).toBeNull();
  });

  it("shows no add offers when the match is exact", async () => {
    stubApi({ manzo: { exact: true, animals: [beef], cuts: [] } });
    renderAt("/animals");
    await user().type(await openSearch(), "manzo");
    await settle(300);
    await settle(10);
    expect(
      within(screen.getByRole("list", { name: "Risultati" })).getByRole(
        "link",
        {
          name: "Manzo",
        },
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Aggiungi «/ })).toBeNull();
  });

  it("adds the text as an animal and opens it", async () => {
    const fetchMock = stubApi({});
    const router = renderAt("/animals");
    const u = user();
    await u.type(await openSearch(), "capra");
    await settle(300);
    await settle(10);
    await u.click(
      screen.getByRole("button", { name: "Aggiungi «capra» come animale" }),
    );
    await settle(10);
    const post = fetchMock.mock.calls.find(
      ([r]) =>
        r.method === "POST" &&
        new URL(r.url).pathname === "/api/catalog/animals",
    );
    expect(post).toBeDefined();
    expect(router.state.location.pathname).toBe("/animals/new1");
  });

  it("adds the text as a cut on a chosen chart and opens it", async () => {
    const fetchMock = stubApi({});
    const router = renderAt("/animals");
    const u = user();
    await u.type(await openSearch(), "spider steak");
    await settle(300);
    await settle(10);
    await u.click(
      screen.getByRole("button", {
        name: "Aggiungi «spider steak» come taglio",
      }),
    );
    expect(screen.getByRole("button", { name: "Cinghiale" })).toBeVisible();
    await u.click(screen.getByRole("button", { name: "Manzo · Americano" }));
    await settle(10);
    expect(
      fetchMock.mock.calls.some(
        ([r]) =>
          r.method === "POST" &&
          new URL(r.url).pathname === "/api/catalog/charts/beef-american/cuts",
      ),
    ).toBe(true);
    expect(router.state.location.pathname).toBe("/cuts/new-cut");
  });

  describe("pick mode", () => {
    async function search(text: string) {
      const u = user();
      await u.type(await openSearch(), text);
      await settle(300);
      await settle(10);
      return u;
    }

    it("chooses a found cut instead of opening it", async () => {
      stubApi({ petto: { exact: true, animals: [], cuts: [brisket] } });
      const router = renderAt("/animals?pick=cook&cook=c1");
      const u = await search("petto");
      await u.click(
        screen.getByRole("link", { name: "Punta di petto · Manzo · Italiano" }),
      );
      await settle(10);
      expect(router.state.location.pathname).toBe("/cooks/c1/edit");
      expect(router.state.location.search).toBe("?cut=beef-italian-7");
    });

    it("keeps the pick on a found animal", async () => {
      stubApi({ manzo: { exact: true, animals: [beef], cuts: [] } });
      const router = renderAt("/animals?pick=cook");
      const u = await search("manzo");
      await u.click(
        within(screen.getByRole("list", { name: "Risultati" })).getByRole(
          "link",
          { name: "Manzo" },
        ),
      );
      await settle(10);
      expect(router.state.location.pathname).toBe("/animals/beef");
      expect(router.state.location.search).toBe("?pick=cook");
    });

    it("keeps the pick on an animal added from the search", async () => {
      stubApi({});
      const router = renderAt("/animals?pick=cook");
      const u = await search("capra");
      await u.click(
        screen.getByRole("button", { name: "Aggiungi «capra» come animale" }),
      );
      await settle(10);
      expect(router.state.location.pathname).toBe("/animals/new1");
      expect(router.state.location.search).toBe("?pick=cook");
    });

    it("chooses a cut added from the search", async () => {
      stubApi({});
      const router = renderAt("/animals?pick=cook");
      const u = await search("spider steak");
      await u.click(
        screen.getByRole("button", {
          name: "Aggiungi «spider steak» come taglio",
        }),
      );
      await u.click(screen.getByRole("button", { name: "Manzo · Americano" }));
      await settle(10);
      expect(router.state.location.pathname).toBe("/cooks/new");
      expect(router.state.location.search).toBe("?cut=new-cut");
    });
  });

  it("disables every chart choice while one add is pending", async () => {
    const fetchMock = stubApi({});
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((request: Request) =>
      request.method === "POST"
        ? new Promise<Response>(() => {})
        : base(request),
    );
    renderAt("/animals");
    const u = user();
    await u.type(await openSearch(), "spider steak");
    await settle(300);
    await settle(10);
    await u.click(
      screen.getByRole("button", {
        name: "Aggiungi «spider steak» come taglio",
      }),
    );
    await u.click(screen.getByRole("button", { name: "Manzo · Americano" }));
    await settle(10);
    for (const name of ["Manzo · Italiano", "Manzo · Americano", "Cinghiale"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
  });

  it("links to the existing cut when adding hits a conflict", async () => {
    stubApi({});
    renderAt("/animals");
    const u = user();
    await u.type(await openSearch(), "Brisket");
    await settle(300);
    await settle(10);
    await u.click(
      screen.getByRole("button", { name: "Aggiungi «Brisket» come taglio" }),
    );
    await u.click(screen.getByRole("button", { name: "Manzo · Italiano" }));
    await settle(10);
    expect(screen.getByRole("alert")).toHaveTextContent("Esiste già");
    expect(screen.getByRole("link", { name: "Aprilo" })).toHaveAttribute(
      "href",
      "/cuts/beef-italian-7",
    );
  });

  it("never lets a slow older response replace the newer results", async () => {
    let releasePet!: () => void;
    const slowPet = new Promise<Search>((resolve) => {
      releasePet = () =>
        resolve({
          exact: true,
          animals: [],
          cuts: [
            { ...brisket, id: "old", names: { it: "Vecchio", en: "Old" } },
          ],
        });
    });
    stubApi({
      pet: () => slowPet,
      petto: { exact: true, animals: [], cuts: [brisket] },
    });
    renderAt("/animals");
    const u = user();
    const input = await openSearch();
    await u.type(input, "pet");
    await settle(300);
    await settle(10);
    await u.type(input, "petto");
    await settle(300);
    await settle(10);
    expect(
      screen.getByRole("link", { name: "Punta di petto · Manzo · Italiano" }),
    ).toBeInTheDocument();
    releasePet();
    await settle(10);
    expect(screen.queryByRole("link", { name: /Vecchio/ })).toBeNull();
    expect(
      screen.getByRole("link", { name: "Punta di petto · Manzo · Italiano" }),
    ).toBeInTheDocument();
  });

  it("hides the add offers while the new text is still being debounced", async () => {
    stubApi({ pet: none });
    renderAt("/animals");
    const u = user();
    const input = await openSearch();
    await u.type(input, "pet");
    await settle(300);
    await settle(10);
    expect(
      screen.getAllByRole("button", { name: /Aggiungi «pet»/ }),
    ).toHaveLength(2);
    await u.type(input, "petto");
    expect(screen.queryByRole("button", { name: /Aggiungi «/ })).toBeNull();
  });

  it("shows no results and no offers for text over 60 characters", async () => {
    const fetchMock = stubApi({
      pet: { exact: true, animals: [beef], cuts: [] },
    });
    renderAt("/animals");
    const u = user();
    const input = await openSearch();
    await u.type(input, "pet");
    await settle(300);
    await settle(10);
    expect(screen.getByRole("list", { name: "Risultati" })).toBeVisible();
    await u.type(input, "x".repeat(61));
    await settle(300);
    await settle(10);
    expect(screen.queryByRole("list", { name: "Risultati" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Aggiungi «/ })).toBeNull();
    expect(searchCalls(fetchMock)).toEqual(["pet"]);
  });

  it("shows an inline error when the search fails", async () => {
    stubApi({});
    renderAt("/animals");
    await user().type(await openSearch(), "boom");
    await settle(300);
    await settle(10);
    expect(screen.getByRole("alert")).toHaveTextContent("Ricerca non riuscita");
    expect(screen.getByLabelText("Cerca animali e tagli")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Aggiungi «/ })).toBeNull();
  });
});
