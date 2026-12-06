import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { CookDetail, CookingSession } from "../api";

function sessionFixture(
  overrides: Partial<CookingSession> = {},
): CookingSession {
  return {
    id: "s1",
    day: "2026-07-02",
    weight_kg: null,
    rating: null,
    notes: null,
    created_at: "2026-07-02T10:00:00Z",
    updated_at: "2026-07-02T10:00:00Z",
    ...overrides,
  };
}

const COOK3 = {
  id: "c3",
  number: 3,
  method: "Sous vide",
  cooking_temperature_c: 68,
  core_temperature_c: 60,
  cooking_time_min: 2160,
};

function detail(
  cook: Partial<CookDetail>,
  sessions: CookingSession[],
): CookDetail {
  return {
    ...cookFixture(cook),
    sessions,
  };
}

function stubApi(
  initial: CookDetail,
  options: { me?: ReturnType<typeof meFixture> } = {},
) {
  let cook = initial;
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") {
      return Promise.resolve(Response.json(options.me ?? meFixture()));
    }
    const match = /^\/api\/cooks\/([^/]+)(?:\/sessions\/([^/]+))?$/.exec(
      url.pathname,
    );
    if (match && match[1] === cook.id) {
      const [, , sessionId] = match;
      if (sessionId && request.method === "DELETE") {
        const left = cook.sessions.filter((s) => s.id !== sessionId);
        const cookDeleted = left.length === 0;
        cook = { ...cook, sessions: left };
        return Promise.resolve(Response.json({ cook_deleted: cookDeleted }));
      }
      if (!sessionId && cook.sessions.length === 0) {
        return Promise.resolve(
          Response.json({ title: "Not Found", status: 404 }, { status: 404 }),
        );
      }
      if (!sessionId) return Promise.resolve(Response.json(cook));
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("SessionPage", () => {
  beforeEach(() => initI18n("en"));

  it("opens a session: path, cook parameters and the session's values", async () => {
    stubApi(
      detail(COOK3, [
        sessionFixture({
          weight_kg: 2.5,
          rating: 4,
          notes: "Bones pulled clean.",
        }),
      ]),
    );
    renderAt("/cooks/c3/sessions/s1");
    const path = await screen.findByRole("navigation", { name: "Path" });
    expect(path).toHaveTextContent("Brisket › Cook 3 › Jul 2, 2026");
    expect(within(path).getByRole("link", { name: "Cook 3" })).toHaveAttribute(
      "href",
      "/cuts/beef-italian-7?cook=3",
    );
    expect(within(path).getByRole("link", { name: "Brisket" })).toHaveAttribute(
      "href",
      "/cuts/beef-italian-7",
    );
    expect(
      screen.getByText("3: Sous vide, 68 °C · core 60 °C · 36 h"),
    ).toBeInTheDocument();
    expect(screen.getByText("2.5 kg")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rating: 4 of 5" })).toBeVisible();
    expect(screen.getByText("Bones pulled clean.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/cooks/c3/sessions/s1/edit",
    );
  });

  it("shows temperatures in °F and weight in lb for a US-unit user", async () => {
    stubApi(detail(COOK3, [sessionFixture({ weight_kg: 2.5 })]), {
      me: meFixture({ units: "us" }),
    });
    renderAt("/cooks/c3/sessions/s1");
    expect(await screen.findByText(/154 °F · core 140 °F/)).toBeInTheDocument();
    expect(screen.getByText(/lb$/)).toBeInTheDocument();
  });

  it("shows a dash for a missing weight, rating and notes, and no null", async () => {
    stubApi(
      detail(
        {
          ...COOK3,
          core_temperature_c: null,
          cooking_temperature_c: null,
          cooking_time_min: null,
        },
        [sessionFixture()],
      ),
    );
    renderAt("/cooks/c3/sessions/s1");
    await screen.findByRole("navigation", { name: "Path" });
    expect(screen.getAllByText("–")).toHaveLength(3);
    expect(screen.getByText("3: Sous vide")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("null");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("deletes the only session after saying the cook goes too, then shows the cut", async () => {
    stubApi(detail(COOK3, [sessionFixture()]));
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    const router = renderAt("/cooks/c3/sessions/s1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(confirm).toHaveBeenCalledWith(
      "This is the only session of cook 3: deleting it deletes cook 3 too.",
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/cuts/beef-italian-7"),
    );
    expect(router.state.location.search).toBe("");
  });

  it("deletes one of several sessions and shows the cut with the cook open", async () => {
    stubApi(
      detail(COOK3, [
        sessionFixture(),
        sessionFixture({ id: "s2", day: "2026-03-10" }),
      ]),
    );
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    // A render that threw (the refreshed cook has no such session) is logged.
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const router = renderAt("/cooks/c3/sessions/s1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(confirm).toHaveBeenCalledWith("Delete this session?");
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/cuts/beef-italian-7"),
    );
    expect(router.state.location.search).toBe("?cook=3");
    expect(logged).not.toHaveBeenCalled();
  });

  it("keeps the session when the confirmation is refused", async () => {
    const fetchMock = stubApi(detail(COOK3, [sessionFixture()]));
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );
    renderAt("/cooks/c3/sessions/s1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(
      fetchMock.mock.calls.filter(([r]) => r.method === "DELETE"),
    ).toHaveLength(0);
  });

  it("shows the route error page for an unknown session", async () => {
    stubApi(detail(COOK3, [sessionFixture()]));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderAt("/cooks/c3/sessions/nope");
    expect(await screen.findByText(/not found/i)).toBeInTheDocument();
  });
});
