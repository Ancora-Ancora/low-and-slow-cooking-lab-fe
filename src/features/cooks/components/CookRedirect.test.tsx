import { screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";

function stubApi(found: boolean) {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/me") {
        return Promise.resolve(Response.json(meFixture()));
      }
      if (url.pathname === "/api/cooks/c2") {
        return Promise.resolve(
          found
            ? Response.json({
                ...cookFixture({ id: "c2", number: 2 }),
                sessions: [],
              })
            : Response.json(
                { title: "Not Found", status: 404 },
                { status: 404 },
              ),
        );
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

describe("CookRedirect", () => {
  beforeEach(() => {
    initI18n("en");
  });

  it("sends the old link to a cook to its cut page, replacing the entry", async () => {
    stubApi(true);
    const router = renderAt("/cooks/c2");
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/cuts/beef-italian-7"),
    );
    expect(router.state.location.search).toBe("?cook=2");
    expect(router.state.historyAction).toBe("REPLACE");
  });

  it("shows the route error page for an unknown cook", async () => {
    stubApi(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const router = renderAt("/cooks/c2");
    expect(await screen.findByText(/not found/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/cooks/c2");
  });
});
