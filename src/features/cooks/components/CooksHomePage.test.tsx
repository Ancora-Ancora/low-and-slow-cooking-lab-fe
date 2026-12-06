import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { Cook } from "../api";
import styles from "./CooksHomePage.module.css";

const facets = {
  animals: [
    { id: "beef", names: { it: "Manzo", en: "Beef" }, custom: false },
    { id: "pork", names: { it: "Maiale", en: "Pork" }, custom: false },
  ],
  methods: ["Smoker", "Oven"],
};

function stubApi(
  cooks: Cook[],
  me = meFixture({ language: "it" }),
  cookFacets = facets,
) {
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") {
      return Promise.resolve(Response.json(me));
    }
    if (url.pathname === "/api/cooks/facets") {
      return Promise.resolve(Response.json(cookFacets));
    }
    if (url.pathname === "/api/cooks") {
      return Promise.resolve(Response.json(cooks));
    }
    if (url.pathname === "/api/cooks/c1") {
      return Promise.resolve(Response.json(cooks[0]));
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAt(path = "/") {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const listUrls = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls
    .map(([r]) => new URL(r.url))
    .filter((u) => u.pathname === "/api/cooks");

describe("CooksHomePage", () => {
  beforeEach(() => {
    initI18n("it");
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("shows an unnamed cook as a card", async () => {
    stubApi([cookFixture({ rating: 4 })]);
    renderAt();
    const card = await screen.findByRole("link", { name: /Punta di petto/ });
    expect(card).toHaveAttribute("href", "/cuts/beef-italian-7?cook=1");
    expect(card).toHaveTextContent("Manzo");
    expect(card).toHaveTextContent("Smoked");
    expect(card).toHaveTextContent("15 nov 2026");
    expect(card.querySelector('[role="img"][aria-label]')).toHaveAccessibleName(
      "Valutazione: 4 su 5",
    );
    expect(card.querySelector('[data-sprite="beef"]')).not.toBeNull();
  });

  it("shows the cook's own name when it has one", async () => {
    stubApi([cookFixture({ name: "Domenica" })]);
    renderAt();
    expect(
      await screen.findByRole("link", { name: /Domenica/ }),
    ).toBeInTheDocument();
  });

  it("opens a cook from the home", async () => {
    stubApi([cookFixture({ number: 2 })]);
    const router = renderAt();
    await userEvent.click(
      await screen.findByRole("link", { name: /Punta di petto/ }),
    );
    expect(router.state.location.pathname).toBe("/cuts/beef-italian-7");
    expect(router.state.location.search).toBe("?cook=2");
  });

  describe("card of a cook", () => {
    const full = {
      number: 2,
      cooking_temperature_c: 110,
      core_temperature_c: 93,
      cooking_time_min: 720,
      method: "Smoker",
      rating: 4.5,
      session_count: 2,
    };

    it("without a name shows its cut and number, parameters and sessions", async () => {
      stubApi([cookFixture(full)]);
      renderAt();
      const card = await screen.findByRole("link", {
        name: /Punta di petto · cottura 2/,
      });
      expect(card.querySelector("strong")).toHaveTextContent(
        "Punta di petto · cottura 2",
      );
      expect(card).toHaveTextContent("Manzo");
      expect(card).toHaveTextContent("110 °C · cuore 93 °C · 12 h");
      expect(card).toHaveTextContent("Smoker");
      expect(card).toHaveTextContent("×2");
      expect(
        card.querySelector('[role="img"][aria-label]'),
      ).toHaveAccessibleName("Valutazione: 5 su 5");
    });

    it("shows the temperatures in Fahrenheit for a user in US units", async () => {
      stubApi([cookFixture(full)], meFixture({ language: "it", units: "us" }));
      renderAt();
      const card = await screen.findByRole("link", { name: /cottura 2/ });
      expect(card).toHaveTextContent("230 °F");
      expect(card).not.toHaveTextContent("110 °C");
    });

    it("of a migrated cook without a core temperature has no hole in it", async () => {
      stubApi([
        cookFixture({ ...full, core_temperature_c: null, rating: null }),
      ]);
      renderAt();
      const card = await screen.findByRole("link", { name: /cottura 2/ });
      expect(card).toHaveTextContent("110 °C · 12 h");
      expect(card).not.toHaveTextContent(/null|cuore|undefined|NaN/);
    });
  });

  it("invites the first cook when there are none", async () => {
    stubApi([]);
    renderAt();
    expect(await screen.findByText("Ancora nessuna cottura.")).toBeVisible();
    const links = screen.getAllByRole("link", { name: "Nuova cottura" });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "/animals?pick=cook");
    }
  });

  it("offers a floating New cook link when there are cooks", async () => {
    stubApi([cookFixture()]);
    renderAt();
    await screen.findByRole("link", { name: /Punta di petto/ });
    expect(screen.getByRole("link", { name: "Nuova cottura" })).toHaveAttribute(
      "href",
      "/animals?pick=cook",
    );
  });

  it("offers no Browse cuts link", async () => {
    stubApi([]);
    renderAt();
    await screen.findByRole("link", { name: "Nuova cottura" });
    // The frame offers it in its header; the page itself does not.
    expect(
      within(screen.getByRole("main")).queryByRole("link", {
        name: "Sfoglia i tagli",
      }),
    ).toBeNull();
  });

  it("lays out the filters before the cooks in two columns", async () => {
    stubApi([cookFixture()]);
    renderAt();
    const card = await screen.findByRole("link", { name: /Punta di petto/ });
    const search = screen.getByRole("searchbox");
    expect(
      search.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      document.querySelector('[data-layout="two-columns"]'),
    ).not.toBeNull();
  });

  it("uses the grid only for the plain list", async () => {
    stubApi([cookFixture()]);
    renderAt();
    await screen.findByRole("link", { name: /Punta di petto/ });
    // The custom order is the sortable list: no grid.
    expect(document.querySelector(`.${styles.grid}`)).toBeNull();
    await userEvent.click(
      screen.getByRole("radio", { name: "Ultima cottura" }),
    );
    await screen.findByRole("link", { name: /Punta di petto/ });
    const list = screen.getByRole("list");
    expect(list).toHaveClass(styles.grid);
  });

  it("keeps the empty state in the end column without a grid", async () => {
    stubApi([]);
    renderAt();
    await screen.findByText("Ancora nessuna cottura.");
    const [invite] = screen.getAllByRole("link", { name: "Nuova cottura" });
    expect(document.querySelector(`.${styles.grid}`)).toBeNull();
    expect(invite.closest('[data-layout="two-columns"]')).not.toBeNull();
  });

  it("lists in the custom order, then in the remembered one", async () => {
    const first = stubApi([cookFixture()]);
    renderAt();
    await screen.findByRole("link", { name: /Punta di petto/ });
    expect(listUrls(first)[0].searchParams.get("order")).toBe("custom");
    expect(screen.getByRole("radio", { name: "Personalizzato" })).toBeChecked();

    await userEvent.click(screen.getByRole("radio", { name: "Valutazione" }));
    await waitFor(() =>
      expect(
        listUrls(first).some((u) => u.searchParams.get("order") === "rating"),
      ).toBe(true),
    );
    expect(localStorage.getItem("lsl.cooks.order")).toBe("rating");

    document.body.innerHTML = "";
    const second = stubApi([cookFixture()]);
    renderAt();
    await screen.findByRole("link", { name: /Punta di petto/ });
    expect(listUrls(second)[0].searchParams.get("order")).toBe("rating");
    expect(screen.getByRole("radio", { name: "Valutazione" })).toBeChecked();
  });

  it("shows the home at the root address", async () => {
    stubApi([cookFixture({ name: "Domenica" })]);
    renderAt("/");
    expect(await screen.findByText("Domenica")).toBeInTheDocument();
  });

  describe("reordering", () => {
    const brisket = cookFixture({ id: "c1", name: "Brisket" });
    const ribs = cookFixture({ id: "c2", name: "Ribs" });
    const pulled = cookFixture({ id: "c3", name: "Pulled", favorite: true });

    /** A server whose custom order `PUT /api/cooks/order` rewrites. */
    function stubServer(initial: Cook[], orderStatus = 204) {
      let cooks = initial;
      const fetchMock = vi.fn(async (request: Request) => {
        const url = new URL(request.url);
        if (url.pathname === "/api/me") {
          return Response.json(meFixture({ language: "it" }));
        }
        if (url.pathname === "/api/cooks/facets") {
          return Response.json(facets);
        }
        if (url.pathname === "/api/cooks") {
          return Response.json(cooks);
        }
        if (url.pathname === "/api/cooks/order") {
          if (orderStatus !== 204) {
            return Response.json(
              { title: "Conflict", status: orderStatus },
              {
                status: orderStatus,
                headers: { "Content-Type": "application/problem+json" },
              },
            );
          }
          const { ids } = (await request.clone().json()) as { ids: string[] };
          cooks = ids.map((id) => cooks.find((c) => c.id === id)!);
          return new Response(null, { status: 204 });
        }
        return new Promise<Response>(() => {});
      });
      vi.stubGlobal("fetch", fetchMock);
      return fetchMock;
    }

    const orderBodies = (fetchMock: ReturnType<typeof stubServer>) =>
      Promise.all(
        fetchMock.mock.calls
          .map(([r]) => r)
          .filter((r) => new URL(r.url).pathname === "/api/cooks/order")
          .map(async (r) => ({
            method: r.method,
            body: (await r.clone().json()) as unknown,
          })),
      );

    const cardNames = () =>
      screen
        .getAllByRole("link", { name: /Brisket|Ribs|Pulled|Chops/ })
        .map((link) => link.querySelector("strong")!.textContent);

    it("moves a cook up within its group and saves the order", async () => {
      const fetchMock = stubServer([pulled, brisket, ribs]);
      renderAt();
      await screen.findByRole("link", { name: /Ribs/ });
      expect(
        screen.getByRole("button", { name: "Sposta su: Brisket" }),
      ).toHaveAttribute("aria-disabled", "true");
      expect(
        screen.getByRole("button", { name: "Sposta giù: Ribs" }),
      ).toHaveAttribute("aria-disabled", "true");
      expect(
        screen.getByRole("button", { name: "Sposta su: Pulled" }),
      ).toHaveAttribute("aria-disabled", "true");
      expect(
        screen.getByRole("button", { name: "Sposta giù: Pulled" }),
      ).toHaveAttribute("aria-disabled", "true");
      expect(
        screen.getByRole("button", { name: "Trascina: Ribs" }),
      ).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "Sposta su: Ribs" }),
      );
      expect(cardNames()).toEqual(["Pulled", "Ribs", "Brisket"]);
      await waitFor(async () =>
        expect(await orderBodies(fetchMock)).toEqual([
          { method: "PUT", body: { ids: ["c3", "c2", "c1"] } },
        ]),
      );

      document.body.innerHTML = "";
      renderAt();
      await screen.findByRole("link", { name: /Ribs/ });
      expect(cardNames()).toEqual(["Pulled", "Ribs", "Brisket"]);
    });

    it("keeps focus on the moved cook and announces its place", async () => {
      const chops = cookFixture({ id: "c4", name: "Chops" });
      stubServer([brisket, ribs, chops]);
      renderAt();
      await screen.findByRole("link", { name: /Chops/ });

      await userEvent.click(
        screen.getByRole("button", { name: "Sposta giù: Brisket" }),
      );
      expect(cardNames()).toEqual(["Ribs", "Brisket", "Chops"]);
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Sposta giù: Brisket" }),
      );
      const status = screen.getByText("Brisket è in posizione 2 di 3.");
      expect(status).toHaveAttribute("aria-live", "polite");

      await userEvent.click(
        screen.getByRole("button", { name: "Sposta su: Brisket" }),
      );
      expect(cardNames()).toEqual(["Brisket", "Ribs", "Chops"]);
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Sposta giù: Brisket" }),
      );
      expect(status).toHaveTextContent("Brisket è in posizione 1 di 3.");
    });

    it("refetches the list when the order is stale", async () => {
      const fetchMock = stubServer([brisket, ribs], 409);
      renderAt();
      await screen.findByRole("link", { name: /Ribs/ });
      const before = listUrls(fetchMock).length;
      await userEvent.click(
        screen.getByRole("button", { name: "Sposta su: Ribs" }),
      );
      await waitFor(() =>
        expect(listUrls(fetchMock).length).toBeGreaterThan(before),
      );
      await waitFor(() => expect(cardNames()).toEqual(["Brisket", "Ribs"]));
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("says so when saving the order fails otherwise", async () => {
      stubServer([brisket, ribs], 500);
      renderAt();
      await screen.findByRole("link", { name: /Ribs/ });
      await userEvent.click(
        screen.getByRole("button", { name: "Sposta su: Ribs" }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Ordine non salvato. Riprova.",
      );
      await waitFor(() => expect(cardNames()).toEqual(["Brisket", "Ribs"]));
    });

    it("offers no reordering while a method chip is chosen", async () => {
      stubServer([brisket, ribs]);
      renderAt();
      await screen.findByRole("button", { name: "Sposta su: Ribs" });
      await userEvent.click(screen.getByRole("button", { name: "Smoker" }));
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: /Sposta/ })).toBeNull(),
      );
      expect(screen.queryByRole("button", { name: /Trascina/ })).toBeNull();
      expect(screen.getByRole("link", { name: /Ribs/ })).toBeInTheDocument();
    });

    it("offers no reordering while searching", async () => {
      stubServer([brisket, ribs]);
      renderAt();
      await screen.findByRole("button", { name: "Sposta su: Ribs" });
      await userEvent.type(
        screen.getByRole("searchbox", { name: "Cerca" }),
        "rib",
      );
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: /Sposta/ })).toBeNull(),
      );
      expect(screen.queryByRole("button", { name: /Trascina/ })).toBeNull();
    });

    it("drops the save failure once reordering is not offered", async () => {
      stubServer([brisket, ribs], 500);
      renderAt();
      await screen.findByRole("link", { name: /Ribs/ });
      await userEvent.click(
        screen.getByRole("button", { name: "Sposta su: Ribs" }),
      );
      await screen.findByText("Ordine non salvato. Riprova.");
      await userEvent.click(screen.getByRole("radio", { name: "Valutazione" }));
      expect(screen.queryByText("Ordine non salvato. Riprova.")).toBeNull();
      await userEvent.click(
        screen.getByRole("radio", { name: "Personalizzato" }),
      );
      await screen.findByRole("button", { name: "Sposta su: Ribs" });
      expect(screen.queryByText("Ordine non salvato. Riprova.")).toBeNull();
    });

    it("offers no reordering in the rating order", async () => {
      localStorage.setItem("lsl.cooks.order", "rating");
      stubServer([brisket, ribs]);
      renderAt();
      await screen.findByRole("link", { name: /Ribs/ });
      expect(screen.queryByRole("button", { name: /Sposta/ })).toBeNull();
      expect(screen.queryByRole("button", { name: /Trascina/ })).toBeNull();
    });
  });

  describe("typing in the search", () => {
    // Real timers: user-event waits on a real setTimeout between keys.
    it("keeps the caret when editing the search mid-text", async () => {
      stubApi([cookFixture()]);
      const router = renderAt("/?q=brisket");
      const box = await screen.findByRole("searchbox", { name: "Cerca" });
      await screen.findByRole("link", { name: /Punta di petto/ });
      await userEvent.type(box, "XY", {
        initialSelectionStart: 3,
        initialSelectionEnd: 3,
      });
      expect(box).toHaveValue("briXYsket");
      await waitFor(() =>
        expect(router.state.location.search).toBe("?q=briXYsket"),
      );
      expect(box).toHaveValue("briXYsket");
    });

    it("sends one list request for a typed word, after the debounce", async () => {
      const fetchMock = stubApi([cookFixture()]);
      const router = renderAt();
      const box = await screen.findByRole("searchbox", { name: "Cerca" });
      await screen.findByRole("link", { name: /Punta di petto/ });
      await userEvent.type(box, "rib");
      expect(router.state.location.search).toBe("");
      await waitFor(() => expect(router.state.location.search).toBe("?q=rib"));
      await new Promise((resolve) => setTimeout(resolve, 400));
      const searched = listUrls(fetchMock).filter((u) =>
        u.searchParams.has("q"),
      );
      expect(searched.map((u) => u.searchParams.get("q"))).toEqual(["rib"]);
    });
  });

  describe("search and filters", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const settle = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const lastList = (fetchMock: ReturnType<typeof stubApi>) =>
      listUrls(fetchMock).at(-1)!.searchParams;

    it("offers one chip per animal and per method", async () => {
      stubApi([cookFixture()]);
      renderAt();
      await settle(10);
      const animals = screen.getByRole("group", { name: "Animale" });
      expect(within(animals).getAllByRole("button")).toHaveLength(2);
      expect(
        within(animals).getByRole("button", { name: "Manzo" }),
      ).toHaveAttribute("aria-pressed", "false");
      const methods = screen.getByRole("group", { name: "Metodo" });
      expect(within(methods).getAllByRole("button")).toHaveLength(2);
    });

    it("searches the debounced, trimmed text", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt();
      await settle(10);
      expect(lastList(fetchMock).has("q")).toBe(false);
      fireEvent.change(screen.getByRole("searchbox", { name: "Cerca" }), {
        target: { value: " brisket " },
      });
      await settle(299);
      expect(lastList(fetchMock).has("q")).toBe(false);
      await settle(1);
      await settle(10);
      expect(lastList(fetchMock).get("q")).toBe("brisket");
      expect(lastList(fetchMock).get("order")).toBe("custom");
      expect(screen.getByText("Punta di petto · cottura 1")).toBeVisible();
    });

    it("omits q when the text is blank", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt();
      await settle(10);
      fireEvent.change(screen.getByRole("searchbox", { name: "Cerca" }), {
        target: { value: "   " },
      });
      await settle(400);
      expect(listUrls(fetchMock).every((u) => !u.searchParams.has("q"))).toBe(
        true,
      );
    });

    it("filters by a method chip and clears it when chosen again", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt();
      await settle(10);
      const chip = screen.getByRole("button", { name: "Smoker" });
      fireEvent.click(chip);
      await settle(10);
      expect(lastList(fetchMock).get("method")).toBe("Smoker");
      expect(chip).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(chip);
      await settle(10);
      expect(lastList(fetchMock).has("method")).toBe(false);
      expect(chip).toHaveAttribute("aria-pressed", "false");
    });

    it("keeps one animal chip chosen at a time", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt();
      await settle(10);
      fireEvent.click(screen.getByRole("button", { name: "Manzo" }));
      fireEvent.click(screen.getByRole("button", { name: "Maiale" }));
      await settle(10);
      expect(lastList(fetchMock).get("animal")).toBe("pork");
      expect(screen.getByRole("button", { name: "Manzo" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });

    it("says no cooks match instead of inviting a first cook", async () => {
      stubApi([]);
      renderAt();
      await settle(10);
      expect(screen.getByText("Ancora nessuna cottura.")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Smoker" }));
      await settle(10);
      expect(screen.getByText("Nessuna cottura corrisponde.")).toBeVisible();
      expect(screen.queryByText("Ancora nessuna cottura.")).toBeNull();
    });

    it("keeps the floating New cook link with no cooks and with no match", async () => {
      stubApi([]);
      renderAt();
      await settle(10);
      // The empty home has its invitation link and the floating one.
      expect(
        screen.getAllByRole("link", { name: "Nuova cottura" }),
      ).toHaveLength(2);
      fireEvent.click(screen.getByRole("button", { name: "Smoker" }));
      await settle(10);
      expect(screen.getByText("Nessuna cottura corrisponde.")).toBeVisible();
      expect(
        screen.getByRole("link", { name: "Nuova cottura" }),
      ).toHaveAttribute("href", "/animals?pick=cook");
    });

    it("never sends a search text over 60 characters", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt();
      await settle(10);
      const box = screen.getByRole("searchbox", { name: "Cerca" });
      expect(box).toHaveAttribute("maxlength", "60");
      fireEvent.change(box, { target: { value: "x".repeat(70) } });
      await settle(400);
      const sent = listUrls(fetchMock).map((u) => u.searchParams.get("q"));
      expect(sent.every((q) => q === null || q.length <= 60)).toBe(true);
      expect(lastList(fetchMock).get("q")).toBe("x".repeat(60));
    });

    it("keeps the search and chip after going back from a cook", async () => {
      const fetchMock = stubApi([cookFixture()]);
      const router = renderAt();
      await settle(10);
      fireEvent.change(screen.getByRole("searchbox", { name: "Cerca" }), {
        target: { value: "brisket" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Manzo" }));
      await settle(400);
      fireEvent.click(screen.getByRole("link", { name: /Punta di petto/ }));
      await settle(10);
      expect(router.state.location.pathname).toBe("/cuts/beef-italian-7");
      await act(() => router.navigate(-1));
      await settle(400);
      expect(screen.getByRole("searchbox", { name: "Cerca" })).toHaveValue(
        "brisket",
      );
      expect(screen.getByRole("button", { name: "Manzo" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const last = listUrls(fetchMock).at(-1)!.searchParams;
      expect(last.get("q")).toBe("brisket");
      expect(last.get("animal")).toBe("beef");
    });

    it("reads the search from the URL on load", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt("/?q=brisket");
      await settle(400);
      expect(screen.getByRole("searchbox", { name: "Cerca" })).toHaveValue(
        "brisket",
      );
      expect(lastList(fetchMock).get("q")).toBe("brisket");
    });

    it("typing does not add history entries", async () => {
      stubApi([cookFixture()]);
      const router = createMemoryRouter(routes, {
        initialEntries: ["/cooks/x", "/"],
        initialIndex: 1,
      });
      renderWithProviders(<RouterProvider router={router} />);
      await settle(10);
      const box = screen.getByRole("searchbox", { name: "Cerca" });
      for (const value of ["b", "br", "bri", "brisket"]) {
        fireEvent.change(box, { target: { value } });
      }
      await settle(400);
      await act(() => router.navigate(-1));
      expect(router.state.location.pathname).toBe("/cooks/x");
    });

    it("follows the URL's search when it changes from outside", async () => {
      const fetchMock = stubApi([cookFixture()]);
      const router = createMemoryRouter(routes, {
        initialEntries: ["/?q=ribs", "/?q=brisket"],
        initialIndex: 1,
      });
      renderWithProviders(<RouterProvider router={router} />);
      await settle(400);
      await act(() => router.navigate(-1));
      await settle(400);
      expect(screen.getByRole("searchbox", { name: "Cerca" })).toHaveValue(
        "ribs",
      );
      expect(lastList(fetchMock).get("q")).toBe("ribs");
      expect(router.state.location.search).toBe("?q=ribs");
    });

    it("sanitizes the filters read from the URL", async () => {
      const fetchMock = stubApi([cookFixture()]);
      renderAt(`/?q=%00brisket&method=${"m".repeat(50)}`);
      await settle(400);
      let last = lastList(fetchMock);
      expect(last.get("q")).toBe("brisket");
      expect(last.get("method")).toBe("m".repeat(40));
      cleanup();
      renderAt(`/?q=${"x".repeat(70)}`);
      await settle(400);
      last = lastList(fetchMock);
      expect(last.get("q")).toBe("x".repeat(60));
      for (const u of listUrls(fetchMock)) {
        expect(u.search).not.toMatch(/%[01][0-9A-F]|%7F/i);
      }
    });
  });
});
