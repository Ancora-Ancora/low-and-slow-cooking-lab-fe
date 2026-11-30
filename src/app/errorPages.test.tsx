import { screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { stubFetch } from "../test/fetch";
import { renderWithProviders } from "../test/render";
import { appRoutes } from "./router";

function renderAt(path: string) {
  stubFetch(Response.json({ display_name: "Ada", language: "en" }));
  const router = createMemoryRouter(
    appRoutes([
      {
        path: "boom",
        loader: () => {
          throw new Error("boom");
        },
        element: <p>never</p>,
      },
    ]),
    { initialEntries: [path] },
  );
  renderWithProviders(<RouterProvider router={router} />);
}

// jsdom has no layout: assert the structure the centred-column CSS relies on,
// main's only child being the section that holds the back link.
function expectLinkInOnlySection(link: HTMLElement) {
  const main = link.closest("main") as HTMLElement;
  expect(main.children).toHaveLength(1);
  const section = main.firstElementChild as HTMLElement;
  expect(section.tagName).toBe("SECTION");
  expect(section).toContainElement(link);
}

describe("error pages", () => {
  it("keeps the 404 back link inside the page section", async () => {
    renderAt("/nowhere");
    expectLinkInOnlySection(
      await screen.findByRole("link", { name: /back|home/i }),
    );
  });

  it("keeps the route error back link inside the page section", async () => {
    renderAt("/boom");
    expectLinkInOnlySection(
      await screen.findByRole("link", { name: /back|home/i }),
    );
  });
});
