import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

function renderWelcome() {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        Response.json(
          { type: "about:blank", title: "Unauthorized", status: 401 },
          { status: 401 },
        ),
      ),
    ),
  );
  const router = createMemoryRouter(routes, { initialEntries: ["/welcome"] });
  renderWithProviders(<RouterProvider router={router} />);
}

describe("WelcomePage language", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("test choice before sign-in", async () => {
    initI18n("it");
    renderWelcome();
    await userEvent.selectOptions(
      await screen.findByRole("combobox", { name: "Lingua" }),
      "English",
    );
    expect(localStorage.getItem("lsl.languageChoice")).toBe("en");
    expect(
      screen.getByRole("link", { name: "Sign in / Sign up" }),
    ).toHaveAttribute(
      "href",
      "/api/auth/login?return_to=%2F&language=en&set_language=true",
    );
  });

  it("test no choice, no saved language", async () => {
    initI18n("it");
    renderWelcome();
    const link = await screen.findByRole("link", {
      name: "Accedi / Registrati",
    });
    expect(link).toHaveAttribute(
      "href",
      "/api/auth/login?return_to=%2F&language=it",
    );
    expect(link.getAttribute("href")).not.toContain("set_language");
  });

  it("test sign-in link is styled as a button", async () => {
    initI18n("en");
    renderWelcome();
    const link = await screen.findByRole("link", { name: "Sign in / Sign up" });
    expect(link.className).toMatch(/signIn/);
  });
});
