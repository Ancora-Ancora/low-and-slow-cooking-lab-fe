import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { AppProviders } from "../../../app/providers";
import { createQueryClient } from "../../../app/queryClient";
import { render } from "@testing-library/react";
import { renderWithProviders } from "../../../test/render";

function stubApi(
  me: { display_name: string; language: "it" | "en" | null },
  patchStatus = 200,
) {
  const patched: unknown[] = [];
  const fetchMock = vi.fn((request: Request) => {
    const { pathname } = new URL(request.url);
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
      return request.json().then((body: { language: "it" | "en" }) => {
        patched.push(body);
        return Response.json({ ...me, language: body.language });
      });
    }
    if (pathname === "/api/me") return Promise.resolve(Response.json(me));
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, patched };
}

function renderHome() {
  const router = createMemoryRouter(routes, { initialEntries: ["/"] });
  renderWithProviders(<RouterProvider router={router} />);
}

// The header and the open menu both offer the link: use the nav that is not
// inside the menu popover (the popover has an id); the name follows the language.
const headerLink = (name: string) =>
  within(
    screen
      .getAllByRole("navigation", { name: /^(Main|Principale)$/ })
      .find((nav) => !nav.closest("[id]")) as HTMLElement,
  ).getByRole("link", { name });

describe("useLanguage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("test saved language on a new device", async () => {
    initI18n("it");
    stubApi({ display_name: "Matteo", language: "en" });
    renderHome();
    expect(
      await screen.findByRole("button", { name: "Menu" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("test choice saved", async () => {
    initI18n("en");
    const { patched } = stubApi({ display_name: "Matteo", language: "en" });
    renderHome();
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Italiano",
    );
    await waitFor(() => {
      expect(headerLink("Sfoglia i tagli")).toBeInTheDocument();
    });
    expect(patched).toEqual([{ language: "it" }]);
  });

  it("test choice not saved", async () => {
    initI18n("en");
    stubApi({ display_name: "Matteo", language: "en" }, 500);
    renderHome();
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Italiano",
    );
    await waitFor(() => {
      expect(headerLink("Browse cuts")).toBeInTheDocument();
    });
    expect(document.documentElement.lang).toBe("en");
  });

  it("test a refetch during a slow save does not revert the choice", async () => {
    initI18n("en");
    let finishPatch: () => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((request: Request) => {
        if (new URL(request.url).pathname !== "/api/me") {
          return new Promise<Response>(() => {});
        }
        if (request.method === "PATCH") {
          return new Promise<Response>((resolve) => {
            finishPatch = () => {
              resolve(
                Response.json({ display_name: "Matteo", language: "it" }),
              );
            };
          });
        }
        return Promise.resolve(
          Response.json({ display_name: "Matteo", language: "en" }),
        );
      }),
    );
    const client = createQueryClient();
    const router = createMemoryRouter(routes, { initialEntries: ["/"] });
    render(
      <AppProviders client={client}>
        <RouterProvider router={router} />
      </AppProviders>,
    );
    await screen.findByRole("button", { name: "Menu" });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Language" }),
      "Italiano",
    );
    await waitFor(() => {
      expect(headerLink("Sfoglia i tagli")).toBeInTheDocument();
    });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(headerLink("Sfoglia i tagli")).toBeInTheDocument();
    await act(async () => {
      finishPatch();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(headerLink("Sfoglia i tagli")).toBeInTheDocument();
    });
    expect(document.documentElement.lang).toBe("it");
  });

  it("test the choice is cleared once me has a language", async () => {
    initI18n("en");
    localStorage.setItem("lsl.languageChoice", "it");
    stubApi({ display_name: "Matteo", language: "it" });
    renderHome();
    await waitFor(() => {
      expect(headerLink("Sfoglia i tagli")).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(localStorage.getItem("lsl.languageChoice")).toBeNull();
    });
  });

  it("keeps the choice while me has no language yet", async () => {
    initI18n("en");
    localStorage.setItem("lsl.languageChoice", "it");
    stubApi({ display_name: "Matteo", language: null });
    renderHome();
    await screen.findByRole("button", { name: "Menu" });
    expect(localStorage.getItem("lsl.languageChoice")).toBe("it");
  });
});
