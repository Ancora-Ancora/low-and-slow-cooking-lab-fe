import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { initI18n } from "../shared/i18n";
import { MainNav } from "./MainNav";

function renderAt(path: string) {
  initI18n("en");
  const router = createMemoryRouter([{ path: "*", element: <MainNav /> }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
}

describe("MainNav", () => {
  it("has an accessible name", () => {
    renderAt("/x");
    expect(
      screen.getByRole("navigation", { name: "Main" }),
    ).toBeInTheDocument();
  });

  it("links to the home and the animals page", () => {
    renderAt("/x");
    expect(screen.getByRole("link", { name: "My cooks" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: "Browse cuts" })).toHaveAttribute(
      "href",
      "/animals",
    );
  });

  it("marks the current page", () => {
    renderAt("/");
    expect(screen.getByRole("link", { name: "My cooks" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getByRole("link", { name: "Browse cuts" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("marks Browse cuts below the animals page", () => {
    renderAt("/animals/beef");
    expect(screen.getByRole("link", { name: "Browse cuts" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "My cooks" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
