import {
  act,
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

const facets = {
  animals: [
    { id: "beef", names: { it: "Manzo", en: "Beef" }, custom: false },
    { id: "pork", names: { it: "Maiale", en: "Pork" }, custom: false },
  ],
  methods: ["Smoker", "Oven"],
};

function stubApi(cooks: Cook[], cookFacets = facets) {
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") {
      return Promise.resolve(Response.json(meFixture({ language: "it" })));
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
    expect(card).toHaveAttribute("href", "/cooks/c1");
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

  it("opens the cook page from a card", async () => {
    stubApi([cookFixture()]);
    const router = renderAt();
    await userEvent.click(
      await screen.findByRole("link", { name: /Punta di petto/ }),
    );
    expect(router.state.location.pathname).toBe("/cooks/c1");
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

  it("opens the animals page from Browse cuts", async () => {
    stubApi([]);
    const router = renderAt();
    await userEvent.click(
      await screen.findByRole("link", { name: "Sfoglia i tagli" }),
    );
    expect(router.state.location.pathname).toBe("/animals");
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
      expect(screen.getByText("Punta di petto")).toBeVisible();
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
  });
});
