import { screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

// The session is valid when the page opens, then expires before the catalog
// answers: every catalog call gets a 401.
function stubExpiredSession() {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      if (new URL(request.url).pathname === "/api/me") {
        return Promise.resolve(
          Response.json({ display_name: "Matteo", language: "en" }),
        );
      }
      return Promise.resolve(
        Response.json(
          { type: "about:blank", title: "Unauthorized", status: 401 },
          { status: 401 },
        ),
      );
    }),
  );
}

describe("catalog queries", () => {
  beforeEach(() => initI18n("en"));

  for (const path of ["/animals", "/animals/beef", "/cuts/beef-italian-7"]) {
    it(`show the welcome page when the session expires on ${path}`, async () => {
      stubExpiredSession();
      const router = createMemoryRouter(routes, { initialEntries: [path] });
      renderWithProviders(<RouterProvider router={router} />);
      expect(await screen.findByText("Sign in / Sign up")).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/welcome");
      expect(screen.queryByText(/401/)).not.toBeInTheDocument();
    });
  }
});
