import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { Cook, CookingSession } from "../api";

function sessionFixture(
  overrides: Partial<CookingSession> = {},
): CookingSession {
  return {
    id: "s1",
    day: "2026-11-15",
    weight_kg: null,
    rating: null,
    notes: null,
    created_at: "2026-11-15T10:00:00Z",
    updated_at: "2026-11-15T10:00:00Z",
    ...overrides,
  };
}

function stubApi(
  cooks: Cook[],
  options: {
    sessions?: Record<string, CookingSession[]>;
    me?: ReturnType<typeof meFixture>;
  } = {},
) {
  let current = cooks;
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") {
      return Promise.resolve(Response.json(options.me ?? meFixture()));
    }
    if (url.pathname === "/api/cooks") {
      return Promise.resolve(Response.json(current));
    }
    if (url.pathname === "/api/catalog/cuts/beef-italian-7") {
      return Promise.resolve(Response.json(cookFixture().cut));
    }
    const match = /^\/api\/cooks\/([^/]+)$/.exec(url.pathname);
    if (match) {
      const id = match[1];
      if (request.method === "DELETE") {
        current = current.filter((c) => c.id !== id);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (request.method === "PATCH") {
        return request
          .clone()
          .json()
          .then((body: object) => {
            current = current.map((c) => (c.id === id ? { ...c, ...body } : c));
            return Response.json(current.find((c) => c.id === id));
          });
      }
      const cook = current.find((c) => c.id === id);
      return Promise.resolve(
        cook
          ? Response.json({ ...cook, sessions: options.sessions?.[id] ?? [] })
          : Response.json({ title: "Not Found" }, { status: 404 }),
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
  return router;
}

const toggleOf = (name: RegExp) => screen.findByRole("button", { name });

const two = () => [
  cookFixture({
    id: "c2",
    number: 2,
    method: "Sous vide",
    cooking_temperature_c: 64,
    core_temperature_c: 60,
    cooking_time_min: 1440,
    session_count: 1,
    last_cooked: "2026-11-28",
  }),
  cookFixture({
    id: "c1",
    number: 1,
    method: "Smoked",
    cooking_temperature_c: 107.22,
    cooking_time_min: 750,
    session_count: 3,
    last_cooked: "2026-07-02",
  }),
];

describe("CutCooks", () => {
  const scrollIntoView = vi.fn();
  beforeEach(() => {
    initI18n("en");
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  it("lists the cooks of the cut, latest first and the latest open", async () => {
    const fetchMock = stubApi(two(), {
      sessions: { c2: [sessionFixture({ id: "s9" })] },
    });
    renderAt("/cuts/beef-italian-7");
    const list = await screen.findByRole("list", { name: "Your cooks" });
    const toggles = await within(list).findAllByRole("button", {
      name: /^Cook \d/,
    });
    expect(toggles[0]).toHaveAccessibleName(/^Cook 2/);
    expect(toggles[1]).toHaveAccessibleName(/^Cook 1/);
    expect(toggles[0]).toHaveAttribute("aria-expanded", "true");
    expect(toggles[1]).toHaveAttribute("aria-expanded", "false");
    expect(toggles[0]).toHaveTextContent("64 °C · core 60 °C · 24 h");
    expect(toggles[0]).toHaveTextContent("Sous vide");
    expect(toggles[1]).toHaveTextContent("×3");
    const url = fetchMock.mock.calls
      .map(([r]) => new URL(r.url))
      .find((u) => u.pathname === "/api/cooks")!;
    expect(url.searchParams.get("cut")).toBe("beef-italian-7");
    expect(url.searchParams.get("order")).toBe("last_cooked");
  });

  it("opens the cook named in the address and scrolls to it", async () => {
    stubApi(two());
    renderAt("/cuts/beef-italian-7?cook=1");
    const first = await toggleOf(/^Cook 1/);
    await waitFor(() => expect(first).toHaveAttribute("aria-expanded", "true"));
    expect(screen.getByRole("button", { name: /^Cook 2/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("opens the latest cook when the address names an unknown one", async () => {
    stubApi(two());
    renderAt("/cuts/beef-italian-7?cook=9");
    const latest = await toggleOf(/^Cook 2/);
    expect(latest).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("opens another cook on a click and closes the open one", async () => {
    stubApi(two());
    renderAt("/cuts/beef-italian-7");
    const second = await toggleOf(/^Cook 1/);
    await userEvent.click(second);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /^Cook 2/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await userEvent.click(second);
    expect(second).toHaveAttribute("aria-expanded", "false");
  });

  it("says so when the cut has no cook", async () => {
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    expect(
      await screen.findByText("You have not cooked this cut yet."),
    ).toBeInTheDocument();
  });

  it("links to the cooking form with the cut", async () => {
    stubApi([]);
    const router = renderAt("/cuts/beef-italian-7");
    await userEvent.click(await screen.findByRole("link", { name: "Cook" }));
    expect(router.state.location.pathname).toBe("/cooks/new");
    expect(router.state.location.search).toBe("?cut=beef-italian-7");
  });

  it("lists the sessions of an open cook, latest first", async () => {
    stubApi(two(), {
      sessions: {
        c1: [
          sessionFixture({ id: "s3", day: "2026-07-02", weight_kg: 2.4 }),
          sessionFixture({ id: "s2", day: "2026-03-10", rating: 4 }),
          sessionFixture({
            id: "s1",
            day: "2026-01-05",
            notes: "Bones pulled clean.",
          }),
        ],
      },
    });
    renderAt("/cuts/beef-italian-7?cook=1");
    const links = await screen.findAllByRole("link", { name: /2026/ });
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveTextContent("2 Jul 2026");
    expect(links[0]).toHaveTextContent("2.4 kg");
    expect(links[1]).toHaveTextContent("10 Mar 2026");
    expect(links[2]).toHaveTextContent("5 Jan 2026");
    expect(links[2]).toHaveTextContent("Bones pulled clean.");
    expect(links[0]).toHaveAttribute("href", "/cooks/c1/sessions/s3");
    expect(links[1]).toHaveAttribute("href", "/cooks/c1/sessions/s2");
  });

  it("shows the cook's notes when it has some", async () => {
    stubApi([cookFixture({ notes: "Rub, 2 h smoke after" })]);
    renderAt("/cuts/beef-italian-7");
    expect(await screen.findByText("Rub, 2 h smoke after")).toBeInTheDocument();
  });

  it("deletes a cook once confirmed, naming its sessions", async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    const fetchMock = stubApi(two());
    renderAt("/cuts/beef-italian-7?cook=1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(confirm).toHaveBeenCalledWith("Delete cook 1 and its 3 sessions?");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^Cook 1/ })).toBeNull(),
    );
    expect(fetchMock.mock.calls.map(([r]) => r.method)).toContain("DELETE");
    expect(screen.getByRole("button", { name: /^Cook 2/ })).toBeInTheDocument();
  });

  it("does not delete when the confirmation is cancelled", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );
    const fetchMock = stubApi(two());
    renderAt("/cuts/beef-italian-7?cook=1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(fetchMock.mock.calls.map(([r]) => r.method)).not.toContain("DELETE");
  });

  it("links 'Cooked again' to the cooking form from the cook", async () => {
    stubApi(two());
    const router = renderAt("/cuts/beef-italian-7");
    await userEvent.click(
      await screen.findByRole("link", { name: "Cooked again" }),
    );
    expect(router.state.location.pathname).toBe("/cooks/new");
    expect(router.state.location.search).toBe("?cut=beef-italian-7&from=c2");
  });

  it("links 'Edit' to the cook's edit form", async () => {
    stubApi(two());
    renderAt("/cuts/beef-italian-7");
    expect(await screen.findByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/cooks/c2/edit",
    );
  });

  it("marks a cook as favorite", async () => {
    const fetchMock = stubApi(two());
    renderAt("/cuts/beef-italian-7");
    const favorite = await screen.findAllByRole("button", {
      name: "Favorite",
    });
    expect(favorite[0]).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(favorite[0]);
    const patch = fetchMock.mock.calls
      .map(([r]) => r)
      .find((r) => r.method === "PATCH")!;
    expect(patch.url).toContain("/api/cooks/c2");
    expect(await patch.clone().json()).toEqual({
      favorite: true,
      merge: false,
    });
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Favorite" })[0],
      ).toHaveAttribute("aria-pressed", "true"),
    );
  });

  it("shows temperatures in US units", async () => {
    stubApi([cookFixture({ cooking_temperature_c: 107.22 })], {
      me: meFixture({ units: "us" }),
    });
    renderAt("/cuts/beef-italian-7");
    expect(
      await screen.findByRole("button", { name: /^Cook 1/ }),
    ).toHaveTextContent("225 °F");
  });

  it("shows temperatures in metric units", async () => {
    stubApi([cookFixture({ cooking_temperature_c: 107.22 })]);
    renderAt("/cuts/beef-italian-7");
    expect(
      await screen.findByRole("button", { name: /^Cook 1/ }),
    ).toHaveTextContent("107.2 °C");
  });

  it("shows the cooking time in hours and minutes", async () => {
    stubApi([cookFixture({ cooking_time_min: 750 })]);
    renderAt("/cuts/beef-italian-7");
    expect(
      await screen.findByRole("button", { name: /^Cook 1/ }),
    ).toHaveTextContent("12 h 30 min");
  });

  it("shows a session's weight in lb for US units", async () => {
    stubApi([cookFixture()], {
      me: meFixture({ units: "us" }),
      sessions: { c1: [sessionFixture({ weight_kg: 2.5 })] },
    });
    renderAt("/cuts/beef-italian-7");
    expect(await screen.findByText(/5\.51 lb/)).toBeInTheDocument();
  });

  it("leaves out a parameter the cook does not have", async () => {
    stubApi([
      cookFixture({
        cooking_temperature_c: 68,
        core_temperature_c: null,
        cooking_time_min: 2160,
      }),
    ]);
    renderAt("/cuts/beef-italian-7");
    const toggle = await screen.findByRole("button", { name: /^Cook 1/ });
    expect(toggle).toHaveTextContent("68 °C · 36 h");
    expect(toggle).not.toHaveTextContent("core");
  });

  it("deleting the only session of the latest cook returns to the cut page, without an error page", async () => {
    // A stateful server: the cook goes with its last session.
    let cooks = [
      cookFixture({
        id: "c1",
        number: 1,
        session_count: 1,
        last_cooked: "2026-11-15",
      }),
    ];
    const session = sessionFixture({ id: "s1" });
    vi.stubGlobal(
      "fetch",
      vi.fn((request: Request) => {
        const { pathname } = new URL(request.url);
        if (pathname === "/api/me") {
          return Promise.resolve(Response.json(meFixture()));
        }
        if (pathname === "/api/cooks") {
          return Promise.resolve(Response.json(cooks));
        }
        if (pathname === "/api/catalog/cuts/beef-italian-7") {
          return Promise.resolve(Response.json(cookFixture().cut));
        }
        if (pathname === "/api/cooks/c1/sessions/s1") {
          cooks = [];
          return Promise.resolve(Response.json({ cook_deleted: true }));
        }
        if (pathname === "/api/cooks/c1") {
          return Promise.resolve(
            cooks.length > 0
              ? Response.json({ ...cooks[0], sessions: [session] })
              : Response.json({ title: "Not Found" }, { status: 404 }),
          );
        }
        return new Promise<Response>(() => {});
      }),
    );
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const router = renderAt("/cuts/beef-italian-7");
    await userEvent.click(await screen.findByRole("link", { name: /Nov/ }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/cuts/beef-italian-7"),
    );
    expect(
      await screen.findByText("You have not cooked this cut yet."),
    ).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/not found/i)).toBeNull();
  });
});

describe("CutCooks wake lock", () => {
  beforeEach(() => initI18n("en"));
  afterEach(() => {
    Reflect.deleteProperty(navigator, "wakeLock");
    Reflect.deleteProperty(document, "visibilityState");
  });

  type Held = EventTarget & { released: boolean; release: () => Promise<void> };
  // StrictMode mounts the block twice, so what the device answers is a mode
  // the test switches, not a queue of answers.
  function install(initial: "grant" | "refuse" = "grant") {
    const device = { mode: initial };
    const held: Held[] = [];
    const request = vi.fn(() => {
      if (device.mode === "refuse") {
        return Promise.reject(new DOMException("denied", "NotAllowedError"));
      }
      const sentinel: Held = Object.assign(new EventTarget(), {
        released: false,
        release() {
          sentinel.released = true;
          sentinel.dispatchEvent(new Event("release"));
          return Promise.resolve();
        },
      });
      held.push(sentinel);
      return Promise.resolve(sentinel);
    });
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request },
    });
    const live = () => held.filter((sentinel) => !sentinel.released);
    return { request, held, live, device };
  }
  const visibility = (state: "visible" | "hidden") => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => state,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  };
  const toggle = () =>
    screen.findByRole("switch", { name: "Keep the screen on" });

  it("keeps the screen awake on open", async () => {
    const { request } = install();
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    expect(await toggle()).toHaveAttribute("aria-checked", "true");
    expect(request).toHaveBeenCalledWith("screen");
  });

  it("asks again after switching apps", async () => {
    const { request, live } = install();
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    await waitFor(() => expect(live()).toHaveLength(1));
    const before = request.mock.calls.length;
    act(() => visibility("hidden"));
    await act(() => live()[0].release());
    act(() => visibility("visible"));
    await waitFor(() => expect(request.mock.calls.length).toBe(before + 1));
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(await toggle()).toHaveAttribute("aria-checked", "true");
  });

  it("waits for a tap when the first request is refused", async () => {
    const { live, device } = install("refuse");
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    await toggle();
    expect(live()).toHaveLength(0);
    device.mode = "grant";
    await userEvent.click(document.body);
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(await toggle()).toHaveAttribute("aria-checked", "true");
  });

  it("says it is not available when the device refuses after a tap", async () => {
    install("refuse");
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    await toggle();
    await userEvent.click(document.body);
    expect(
      await screen.findByText("Not available on this device"),
    ).toBeInTheDocument();
  });

  it("keeps saying it is not available when refused again after switching apps", async () => {
    install("refuse");
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    await toggle();
    await userEvent.click(document.body);
    await screen.findByText("Not available on this device");
    act(() => visibility("hidden"));
    act(() => visibility("visible"));
    await act(() => Promise.resolve());
    expect(
      screen.getByText("Not available on this device"),
    ).toBeInTheDocument();
    expect(await toggle()).toHaveAttribute("aria-checked", "false");
  });

  it("turns on again when the device grants the lock after switching apps", async () => {
    const { device } = install("refuse");
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    await toggle();
    await userEvent.click(document.body);
    await screen.findByText("Not available on this device");
    device.mode = "grant";
    act(() => visibility("hidden"));
    act(() => visibility("visible"));
    await waitFor(async () =>
      expect(await toggle()).toHaveAttribute("aria-checked", "true"),
    );
    expect(
      screen.queryByText("Not available on this device"),
    ).not.toBeInTheDocument();
  });

  it("lets the screen sleep when the toggle is turned off", async () => {
    const { live } = install();
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    const sw = await toggle();
    await waitFor(() => expect(live()).toHaveLength(1));
    await userEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(live()).toHaveLength(0);
  });

  it("shows no toggle without wake lock support", async () => {
    stubApi([]);
    renderAt("/cuts/beef-italian-7");
    await screen.findByText("You have not cooked this cut yet.");
    expect(screen.queryByRole("switch")).toBeNull();
  });
});
