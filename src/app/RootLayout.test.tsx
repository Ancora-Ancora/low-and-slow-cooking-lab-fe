import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { stubFetch } from "../test/fetch";
import { renderWithProviders } from "../test/render";
import { appRoutes } from "./router";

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
