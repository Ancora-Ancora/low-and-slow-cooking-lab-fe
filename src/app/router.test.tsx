import { screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../shared/api/errors";
import { renderWithProviders } from "../test/render";
import { appRoutes, routes } from "./router";

function renderAt(path: string, tree = routes) {
  const router = createMemoryRouter(tree, { initialEntries: [path] });
  return renderWithProviders(<RouterProvider router={router} />);
}

function ThrowsError(): never {
  throw new Error("x");
}

function ThrowsApiError(): never {
  throw new ApiError(404, { title: "Not Found" });
}

describe("router", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders the status page at /", () => {
    renderAt("/");
    expect(
      screen.getByRole("heading", { name: "Low & Slow Cooking Lab" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Checking backend…");
  });

  it("renders the not-found page for an unknown path", () => {
    renderAt("/no-such-page");
    expect(
      screen.getByRole("heading", { name: "Low & Slow Cooking Lab" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Page not found")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to the status page" }),
    ).toHaveAttribute("href", "/");
  });

  it("shows the error page when a page throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderAt("/boom", appRoutes([{ path: "boom", element: <ThrowsError /> }]));
    expect(
      screen.getByRole("heading", { name: "Low & Slow Cooking Lab" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to the status page" }),
    ).toHaveAttribute("href", "/");
  });

  it("shows the status and title of a thrown ApiError", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderAt(
      "/boom",
      appRoutes([{ path: "boom", element: <ThrowsApiError /> }]),
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Low & Slow Cooking Lab" }),
    ).toBeInTheDocument();
    expect(screen.getByText("404 Not Found")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to the status page" }),
    ).toHaveAttribute("href", "/");
  });
});
