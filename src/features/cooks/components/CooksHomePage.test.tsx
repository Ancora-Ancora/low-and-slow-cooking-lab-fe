import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { Cook } from "../api";

function stubApi(cooks: Cook[]) {
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") {
      return Promise.resolve(Response.json(meFixture({ language: "it" })));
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
});
