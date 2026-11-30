import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { stubFetch } from "../test/fetch";
import { renderWithProviders } from "../test/render";
import { appRoutes } from "./router";
import styles from "./RootLayout.module.css";

const pages = [
  { index: true, element: <p>home</p> },
  { path: "x", element: <p>page x</p> },
  { path: "welcome", element: <p>welcome page</p> },
];

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes(pages), {
    initialEntries: [path],
  });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("RootLayout back arrow", () => {
  // useMe must not fail, or the OfflineGate would replace the pages.
  beforeEach(() => {
    stubFetch(
      new Response(JSON.stringify({ display_name: "Ada", language: "en" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  });

  it("returns home from a page opened directly", async () => {
    renderAt("/x");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("home")).toBeInTheDocument();
  });

  it("returns to the previous page", async () => {
    const router = renderAt("/");
    await act(() => router.navigate("/x"));
    expect(screen.getByText("page x")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("home")).toBeInTheDocument();
  });

  it("has no back arrow on the home", () => {
    renderAt("/");
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("has no back arrow on the welcome page", () => {
    renderAt("/welcome");
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });
});

describe("RootLayout navigation", () => {
  it("shows header links with the desktop class when signed in", async () => {
    stubFetch(Response.json({ display_name: "Ada", language: "en" }));
    renderAt("/");
    await screen.findByRole("button", { name: "Menu" });
    const header = screen.getByRole("banner");
    for (const name of ["My cooks", "Browse cuts"]) {
      const link = within(header).getByRole("link", { name });
      expect(link.closest(`.${styles.headerNav}`)).not.toBeNull();
    }
  });

  it("puts the navigation in the menu with the phone class", async () => {
    stubFetch(Response.json({ display_name: "Ada", language: "en" }));
    renderAt("/");
    await userEvent.click(await screen.findByRole("button", { name: "Menu" }));
    const popover = document.getElementById(
      screen
        .getByRole("button", { name: "Menu" })
        .getAttribute("aria-controls") ?? "",
    );
    expect(popover).not.toBeNull();
    for (const name of ["My cooks", "Browse cuts"]) {
      const link = within(popover as HTMLElement).getByRole("link", { name });
      expect(link.closest(`.${styles.menuNav}`)).not.toBeNull();
    }
  });

  it("choosing the current page's link closes the menu", async () => {
    stubFetch(Response.json({ display_name: "Ada", language: "en" }));
    renderAt("/");
    const toggle = await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(toggle);
    const popover = document.getElementById(
      toggle.getAttribute("aria-controls") ?? "",
    ) as HTMLElement;
    await userEvent.click(
      within(popover).getByRole("link", { name: "My cooks" }),
    );
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).not.toHaveAttribute("aria-controls");
  });

  it("shows no navigation and no menu when signed out", async () => {
    stubFetch(
      Response.json(
        { type: "about:blank", title: "Unauthorized", status: 401 },
        { status: 401 },
      ),
    );
    renderAt("/welcome");
    await screen.findByText("welcome page");
    expect(screen.queryByRole("link", { name: "My cooks" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
  });
});
