import { screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../shared/api/errors";
import { AppProviders } from "./providers";
import { createQueryClient } from "./queryClient";
import { renderWithProviders } from "../test/render";
import { render } from "@testing-library/react";
import { appRoutes, routes } from "./router";

function renderAt(path: string, tree = routes) {
  const router = createMemoryRouter(tree, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

function stubApi(meStatus: 200 | 401 | 500 | 503) {
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      if (new URL(request.url).pathname === "/api/me") {
        return Promise.resolve(
          meStatus === 200
            ? Response.json({ display_name: "Matteo", language: "en" })
            : meStatus === 503
              ? new Response(null, { status: 503 })
              : meStatus === 500
                ? Response.json(
                    {
                      type: "about:blank",
                      title: "Internal Server Error",
                      status: 500,
                    },
                    { status: 500 },
                  )
                : Response.json(
                    {
                      type: "about:blank",
                      title: "Unauthorized",
                      status: 401,
                      detail: "Sign-in required",
                    },
                    { status: 401 },
                  ),
        );
      }
      return new Promise<Response>(() => {});
    }),
  );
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
    vi.restoreAllMocks();
  });

  it("signed-in user opens the root address", async () => {
    stubApi(200);
    renderAt("/");
    expect(
      await screen.findByRole("link", { name: "Browse cuts" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Custom" })).toBeChecked();
  });

  it("signed-out visitor opens the root address", async () => {
    stubApi(401);
    const router = renderAt("/");
    expect(await screen.findByText("Sign in / Sign up")).toBeInTheDocument();
    expect(router.state.location.pathname + router.state.location.search).toBe(
      "/welcome?next=%2F",
    );
  });

  it("session expires while using the app", async () => {
    stubApi(200);
    const client = createQueryClient();
    const router = createMemoryRouter(routes, { initialEntries: ["/"] });
    render(
      <AppProviders client={client}>
        <RouterProvider router={router} />
      </AppProviders>,
    );
    expect(
      await screen.findByRole("link", { name: "Browse cuts" }),
    ).toBeInTheDocument();
    await client
      .fetchQuery({
        queryKey: ["probe"],
        queryFn: () => Promise.reject(new ApiError(401)),
      })
      .catch(() => {});
    await waitFor(() => {
      expect(client.getQueryData(["me"])).toBeNull();
    });
    const link = await screen.findByRole("link", { name: "Sign in / Sign up" });
    expect(link).toHaveAttribute(
      "href",
      "/api/auth/login?return_to=%2F&language=en",
    );
  });

  it("failed /api/me shows the error page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubApi(500);
    renderAt("/");
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("500 Internal Server Error")).toBeInTheDocument();
  });

  it("503 of /api/me shows the unreachable page, not the error page", async () => {
    stubApi(503);
    renderAt("/");
    expect(await screen.findByText("Service unreachable")).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong")).toBeNull();
  });

  it("keeps the home when a refetch of /api/me fails", async () => {
    stubApi(200);
    const router = renderAt("/");
    expect(
      await screen.findByRole("link", { name: "Browse cuts" }),
    ).toBeInTheDocument();
    await router.navigate("/status");
    expect(await screen.findByRole("status")).toBeInTheDocument();
    stubApi(500);
    await router.navigate("/");
    await waitFor(() => {
      expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(0);
    });
    expect(
      await screen.findByRole("link", { name: "Browse cuts" }),
    ).toBeInTheDocument();
  });

  it("start sign-in from the welcome page", async () => {
    stubApi(401);
    renderAt("/welcome");
    expect(
      await screen.findByRole("link", { name: "Sign in / Sign up" }),
    ).toHaveAttribute("href", "/api/auth/login?return_to=%2F&language=en");
  });

  it("does not carry a foreign next into the sign-in link", async () => {
    stubApi(401);
    renderAt("/welcome?next=//evil.example");
    expect(
      await screen.findByRole("link", { name: "Sign in / Sign up" }),
    ).toHaveAttribute("href", "/api/auth/login?return_to=%2F&language=en");
  });

  it("sign-in failed", async () => {
    stubApi(401);
    renderAt("/welcome?signin=failed");
    expect(
      await screen.findByText("Sign-in did not succeed. Please try again."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Sign in / Sign up" }),
    ).toBeInTheDocument();
  });

  it("signed-in user opens the welcome page", async () => {
    stubApi(200);
    renderAt("/welcome");
    expect(
      await screen.findByRole("link", { name: "Browse cuts" }),
    ).toBeInTheDocument();
  });

  it("open the status page signed out", async () => {
    stubApi(401);
    const router = renderAt("/status");
    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/status");
  });

  it("renders the not-found page for an unknown path", () => {
    renderAt("/no-such-page");
    expect(
      screen.getByRole("heading", { name: "Low & Slow Cooking Lab" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Page not found")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to the home" }),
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
      screen.getByRole("link", { name: "Back to the home" }),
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
      screen.getByRole("link", { name: "Back to the home" }),
    ).toHaveAttribute("href", "/");
  });
});
