import type { ReactNode } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { navigateTo } from "../../../shared/navigation";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import { MainMenu } from "./MainMenu";

vi.mock("../../../shared/navigation", () => ({ navigateTo: vi.fn() }));

function stubApi(
  signedIn: boolean,
  logoutStatus = 200,
  initial: ReturnType<typeof meFixture> = meFixture(),
  patchStatus = 200,
) {
  let me = initial;
  const patches: unknown[] = [];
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
    if (
      pathname === "/api/me" &&
      request.method === "PATCH" &&
      patchStatus !== 200
    ) {
      return Promise.resolve(
        Response.json(
          { type: "about:blank", title: "Internal Server Error", status: 500 },
          { status: patchStatus },
        ),
      );
    }
    if (pathname === "/api/me" && request.method === "PATCH") {
      return request.json().then((body: Partial<typeof me>) => {
        patches.push(body);
        me = { ...me, ...body };
        return Response.json(me);
      });
    }
    if (pathname === "/api/me") {
      return Promise.resolve(
        signedIn
          ? Response.json(me)
          : Response.json(
              { type: "about:blank", title: "Unauthorized", status: 401 },
              { status: 401 },
            ),
      );
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, patches };
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
}

function renderWith(nav: ReactNode) {
  renderWithProviders(<MainMenu nav={nav} />);
}

describe("MainMenu", () => {
  beforeEach(() => {
    initI18n("en");
    localStorage.clear();
    vi.mocked(navigateTo).mockClear();
  });

  it("test the toggle is named Menu", async () => {
    stubApi(true);
    renderAt("/");
    expect(
      await screen.findByRole("button", { name: "Menu" }),
    ).toBeInTheDocument();
  });

  it("test nav renders above the account block", async () => {
    stubApi(true);
    renderWith(<a href="/x">Go</a>);
    await userEvent.click(await screen.findByRole("button", { name: "Menu" }));
    const link = screen.getByRole("link", { name: "Go" });
    const name = screen.getByText("Matteo", { selector: "p" });
    expect(
      link.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("test choosing a link closes the menu", async () => {
    stubApi(true);
    renderWith(
      <a
        href="#go"
        onClick={(event) => {
          event.preventDefault();
        }}
      >
        Go
      </a>,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Menu" }));
    await userEvent.click(screen.getByRole("link", { name: "Go" }));
    expect(screen.queryByRole("radiogroup", { name: "Units" })).toBeNull();
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("test sign out from the menu", async () => {
    const { fetchMock } = stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    const button = screen.getByRole("button", { name: "Menu" });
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

  it("test Escape closes the menu and focuses its toggle", async () => {
    stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    const button = screen.getByRole("button", { name: "Menu" });
    await userEvent.click(button);
    expect(screen.getByRole("radiogroup", { name: "Units" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("radiogroup", { name: "Units" })).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("test Escape from a units radio closes the menu", async () => {
    stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    const button = screen.getByRole("button", { name: "Menu" });
    await userEvent.click(button);
    screen.getByRole("radio", { name: "US (°F, lb)" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("radiogroup", { name: "Units" })).toBeNull();
    expect(button).toHaveFocus();
  });

  it("test a click outside closes the menu", async () => {
    stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    const button = screen.getByRole("button", { name: "Menu" });
    await userEvent.click(button);
    // The header and the open menu both offer the link: click the header's,
    // the navigation outside the menu popover (the popover has an id).
    const headerNav = screen
      .getAllByRole("navigation", { name: "Main" })
      .find((nav) => !nav.closest("[id]")) as HTMLElement;
    await userEvent.click(
      within(headerNav).getByRole("link", {
        name: "Browse cuts",
      }),
    );
    expect(screen.queryByRole("radiogroup", { name: "Units" })).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("test a click inside the menu keeps it open", async () => {
    stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    await userEvent.click(screen.getByText("Matteo", { selector: "p" }));
    expect(screen.getByRole("radiogroup", { name: "Units" })).toBeVisible();
  });

  it("test Tab past the last control closes the menu", async () => {
    stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    screen.getByRole("button", { name: "Sign out" }).focus();
    await userEvent.tab();
    expect(screen.queryByRole("radiogroup", { name: "Units" })).toBeNull();
  });

  it("test no main menu when signed out", async () => {
    stubApi(false);
    renderAt("/welcome");
    await screen.findByRole("link", { name: "Sign in / Sign up" });
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
  });

  it("test sign out failure", async () => {
    stubApi(true, 500);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    const button = screen.getByRole("button", { name: "Menu" });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sign-out did not succeed. Please try again.",
    );
    expect(navigateTo).not.toHaveBeenCalled();
    expect(button).toHaveAttribute("aria-expanded", "true");
  });

  it("test units selector shows the choice and saves a change", async () => {
    const { patches } = stubApi(true);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    const group = screen.getByRole("radiogroup", { name: "Units" });
    expect(group).toBeInTheDocument();
    const metric = screen.getByRole("radio", { name: "Metric (°C, kg)" });
    const us = screen.getByRole("radio", { name: "US (°F, lb)" });
    expect(metric).toBeChecked();
    expect(us).not.toBeChecked();
    await userEvent.click(us);
    await waitFor(() => {
      expect(us).toBeChecked();
    });
    expect(metric).not.toBeChecked();
    expect(patches).toEqual([{ units: "us" }]);
  });

  it("test units not saved shows a message and keeps the choice", async () => {
    stubApi(true, 200, meFixture(), 500);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    await userEvent.click(screen.getByRole("radio", { name: "US (°F, lb)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Units not saved. Try again.",
    );
    expect(
      screen.getByRole("radio", { name: "Metric (°C, kg)" }),
    ).toBeChecked();
  });

  it("test units selector reads a me without units as metric", async () => {
    const old = { display_name: "Matteo", language: "en" };
    stubApi(true, 200, old as ReturnType<typeof meFixture>);
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(
      screen.getByRole("radio", { name: "Metric (°C, kg)" }),
    ).toBeChecked();
  });
});
