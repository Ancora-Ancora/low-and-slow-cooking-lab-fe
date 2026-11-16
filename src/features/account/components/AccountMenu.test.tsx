import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { navigateTo } from "../../../shared/navigation";
import { renderWithProviders } from "../../../test/render";

vi.mock("../../../shared/navigation", () => ({ navigateTo: vi.fn() }));

function stubApi(signedIn: boolean, logoutStatus = 200) {
  const fetchMock = vi.fn((request: Request) => {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/auth/logout" && logoutStatus !== 200) {
      return Promise.resolve(
        Response.json(
          { type: "about:blank", title: "Internal Server Error", status: 500 },
          { status: logoutStatus },
        ),
      );
    }
    if (pathname === "/api/auth/logout") {
      return Promise.resolve(Response.json({ redirect_to: "/welcome" }));
    }
    if (pathname === "/api/me") {
      return Promise.resolve(
        signedIn
          ? Response.json({ display_name: "Matteo", language: "en" })
          : Response.json(
              { type: "about:blank", title: "Unauthorized", status: 401 },
              { status: 401 },
            ),
      );
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
}

describe("AccountMenu", () => {
  beforeEach(() => {
    initI18n("en");
    localStorage.clear();
    vi.mocked(navigateTo).mockClear();
  });

  it("test sign out from the menu", async () => {
    const fetchMock = stubApi(true);
    renderAt("/");
    await screen.findByText("Hello, Matteo!");
    const button = screen.getByRole("button", { name: "Account" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).not.toHaveAttribute("aria-controls");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Matteo", { selector: "p" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => {
      expect(navigateTo).toHaveBeenCalledWith("/welcome");
    });
    const logout = fetchMock.mock.calls
      .map(([request]) => request)
      .find((request) => new URL(request.url).pathname === "/api/auth/logout");
    expect(logout?.method).toBe("POST");
  });

  it("test no account menu when signed out", async () => {
    stubApi(false);
    renderAt("/welcome");
    await screen.findByRole("link", { name: "Sign in / Sign up" });
    expect(screen.queryByRole("button", { name: "Account" })).toBeNull();
  });

  it("test sign out failure", async () => {
    stubApi(true, 500);
    renderAt("/");
    await screen.findByText("Hello, Matteo!");
    const button = screen.getByRole("button", { name: "Account" });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sign-out did not succeed. Please try again.",
    );
    expect(navigateTo).not.toHaveBeenCalled();
    expect(button).toHaveAttribute("aria-expanded", "true");
  });
});
