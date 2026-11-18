import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

function renderHome() {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) =>
      new URL(request.url).pathname === "/api/me"
        ? Promise.resolve(
            Response.json({ display_name: "Matteo", language: null }),
          )
        : new Promise<Response>(() => {}),
    ),
  );
  const router = createMemoryRouter(routes, { initialEntries: ["/"] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("HomePage", () => {
  it("greets the user and offers Browse cuts", async () => {
    initI18n("en");
    renderHome();
    expect(await screen.findByText("Hello, Matteo!")).toBeInTheDocument();
    expect(screen.getByText("No cooks yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse cuts" })).toHaveAttribute(
      "href",
      "/animals",
    );
  });

  it("says Sfoglia i tagli in Italian and opens the animals page", async () => {
    initI18n("it");
    const router = renderHome();
    expect(await screen.findByText("Ciao, Matteo!")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("link", { name: "Sfoglia i tagli" }),
    );
    expect(router.state.location.pathname).toBe("/animals");
  });
});
