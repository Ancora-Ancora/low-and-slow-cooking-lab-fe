import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
      return Promise.resolve(Response.json(meFixture()));
    }
    if (url.pathname === "/api/cooks") {
      return Promise.resolve(Response.json(cooks));
    }
    if (url.pathname === "/api/catalog/cuts/beef-italian-7") {
      return Promise.resolve(Response.json(cookFixture().cut));
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("CutCooks", () => {
  beforeEach(() => initI18n("en"));

  it("lists the cooks of the cut, most recent first", async () => {
    const fetchMock = stubApi([
      cookFixture({ id: "c2", name: "Sunday brisket" }),
      cookFixture({ id: "c1", name: "First try" }),
    ]);
    renderAt("/cuts/beef-italian-7");
    const heading = await screen.findByRole("heading", {
      name: "Your cooks",
    });
    const list = await screen.findByRole("list", { name: "Your cooks" });
    expect(heading).toBeInTheDocument();
    const items = within(list).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Sunday brisket");
    expect(items[1]).toHaveTextContent("First try");
    const url = fetchMock.mock.calls
      .map(([r]) => new URL(r.url))
      .find((u) => u.pathname === "/api/cooks")!;
    expect(url.searchParams.get("cut")).toBe("beef-italian-7");
    expect(url.searchParams.get("order")).toBe("last_cooked");
  });

  it("says so when the cut has no cook", async () => {
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    expect(
      await screen.findByText("You have not cooked this cut yet."),
    ).toBeInTheDocument();
  });

  it("links to a new cook with this cut", async () => {
    stubApi([]);
    const router = renderAt("/cuts/beef-italian-7");
    await userEvent.click(
      await screen.findByRole("link", { name: "New cook with this cut" }),
    );
    expect(router.state.location.pathname).toBe("/cooks/new");
    expect(router.state.location.search).toBe("?cut=beef-italian-7");
  });
});
