import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { localToday } from "../localDay";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { Cook } from "../api";

function stubApi(initial: Cook | null, me = meFixture()) {
  let cook = initial;
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") return Promise.resolve(Response.json(me));
    if (url.pathname === "/api/cooks/c1") {
      if (!cook) {
        return Promise.resolve(
          Response.json({ title: "Not Found" }, { status: 404 }),
        );
      }
      if (request.method === "DELETE") {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (request.method === "PATCH") {
        return request
          .clone()
          .json()
          .then((body: object) => {
            cook = { ...cook!, ...body };
            return Response.json(cook);
          });
      }
      return Promise.resolve(Response.json(cook));
    }
    if (url.pathname === "/api/cooks/cookings" && cook) {
      return request
        .clone()
        .json()
        .then((body: { day: string; rating?: number }) => {
          cook = {
            ...cook!,
            last_cooked: body.day,
            rating: body.rating ?? null,
          };
          return Response.json(
            { cook, session: {}, new_cook: false },
            { status: 201 },
          );
        });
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

const methods = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.map(([r]) => r.method);

function stubWakeLock(request: () => Promise<unknown>) {
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: { request: vi.fn(request) },
  });
}

const grant = () =>
  Promise.resolve(
    Object.assign(new EventTarget(), {
      released: false,
      release: () => Promise.resolve(),
    }),
  );

describe("CookPage", () => {
  beforeEach(() => initI18n("en"));
  afterEach(() => Reflect.deleteProperty(navigator, "wakeLock"));

  it("shows no wake lock toggle without wake lock support", async () => {
    stubApi(cookFixture());
    renderAt("/cooks/c1");
    await screen.findByRole("heading", { name: "Brisket" });
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("keeps the screen on by default and lets the user switch it off", async () => {
    stubWakeLock(grant);
    stubApi(cookFixture());
    renderAt("/cooks/c1");
    const toggle = await screen.findByRole("switch", {
      name: "Keep the screen on",
    });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  it("says the lock is not available when the device refuses it after a tap", async () => {
    stubWakeLock(() =>
      Promise.reject(new DOMException("denied", "NotAllowedError")),
    );
    stubApi(cookFixture());
    renderAt("/cooks/c1");
    await screen.findByRole("switch", { name: "Keep the screen on" });
    await userEvent.click(document.body);
    expect(
      await screen.findByText("Not available on this device"),
    ).toBeInTheDocument();
  });

  it("shows the cook with metric measures", async () => {
    stubApi(
      cookFixture({
        name: "Sunday brisket",
        cooking_temperature_c: 107.22,
        core_temperature_c: 95,
        cooking_time_min: 750,
        notes: "Wrap at the stall",
        rating: 4,
      }),
    );
    renderAt("/cooks/c1");
    expect(
      await screen.findByRole("heading", { name: "Sunday brisket" }),
    ).toBeInTheDocument();
    expect(screen.getByText("107.2 °C")).toBeInTheDocument();
    expect(screen.getByText("95 °C")).toBeInTheDocument();
    expect(screen.getByText("12 h 30 min")).toBeInTheDocument();
    expect(screen.getByText("Wrap at the stall")).toBeInTheDocument();
    expect(screen.getByText("Smoked")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Brisket/ })).toHaveAttribute(
      "href",
      "/cuts/beef-italian-7",
    );
    expect(screen.getByText("Beef")).toBeInTheDocument();
    expect(screen.getByLabelText("Rating: 4 of 5")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/cooks/c1/edit",
    );
  });

  it("names an unnamed cook after its cut", async () => {
    stubApi(cookFixture());
    renderAt("/cooks/c1");
    expect(
      await screen.findByRole("heading", { name: "Brisket" }),
    ).toBeInTheDocument();
  });

  it("shows the last cooked day as a local date", async () => {
    stubApi(cookFixture({ last_cooked: "2026-11-15" }));
    renderAt("/cooks/c1");
    await screen.findByRole("heading", { name: "Brisket" });
    expect(screen.getByText("November 15, 2026")).toBeInTheDocument();
  });

  it("omits the measures a cook does not have", async () => {
    stubApi(cookFixture());
    renderAt("/cooks/c1");
    await screen.findByRole("heading", { name: "Brisket" });
    expect(screen.queryByText(/°/)).toBeNull();
    expect(screen.queryByText(/kg/)).toBeNull();
    expect(screen.queryByText(/min/)).toBeNull();
  });

  it("shows US units in °F", async () => {
    stubApi(
      cookFixture({ cooking_temperature_c: 107.22 }),
      meFixture({ units: "us" }),
    );
    renderAt("/cooks/c1");
    expect(await screen.findByText("225 °F")).toBeInTheDocument();
  });

  it("reads a me without units as metric", async () => {
    const old = { display_name: "Matteo", language: "en" };
    stubApi(
      cookFixture({ cooking_temperature_c: 107.22 }),
      old as ReturnType<typeof meFixture>,
    );
    renderAt("/cooks/c1");
    expect(await screen.findByText("107.2 °C")).toBeInTheDocument();
  });

  it("toggles the favorite", async () => {
    const fetchMock = stubApi(cookFixture());
    renderAt("/cooks/c1");
    const toggle = await screen.findByRole("button", { name: "Favorite" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(toggle);
    const patch = fetchMock.mock.calls
      .map(([r]) => r)
      .find((r) => r.method === "PATCH")!;
    expect(await patch.clone().json()).toEqual({
      favorite: true,
      merge: false,
    });
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Favorite" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
  });

  it("deletes the cook once confirmed and goes home", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const fetchMock = stubApi(cookFixture());
    const router = renderAt("/cooks/c1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(methods(fetchMock)).toContain("DELETE");
  });

  it("does not delete when the confirmation is cancelled", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );
    const fetchMock = stubApi(cookFixture());
    const router = renderAt("/cooks/c1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(methods(fetchMock)).not.toContain("DELETE");
    expect(router.state.location.pathname).toBe("/cooks/c1");
  });

  it("records cooking again and shows the new rating and day", async () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
    const fetchMock = stubApi(
      cookFixture({
        last_cooked: "2026-01-02",
        cooking_temperature_c: 110,
        core_temperature_c: 93,
        cooking_time_min: 600,
      }),
    );
    renderAt("/cooks/c1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Cooked again" }),
    );
    await userEvent.click(screen.getByLabelText("Rating: 4 of 5"));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    // The dialog's own RatingInput also shows 4: wait for it to close, then
    // read the page's read-only flames, which only a refetch can change.
    await vi.waitFor(() =>
      expect(document.querySelector("dialog[open]")).toBeNull(),
    );
    expect(
      await screen.findByRole("img", { name: "Rating: 4 of 5" }),
    ).toBeInTheDocument();
    const post = fetchMock.mock.calls
      .map(([r]) => r)
      .find((r) => r.method === "POST")!;
    expect(await post.clone().json()).toEqual({
      cut_id: "beef-italian-7",
      method: "Smoked",
      cooking_temperature_c: 110,
      core_temperature_c: 93,
      cooking_time_min: 600,
      day: localToday(),
      rating: 4,
      notes: null,
    });
    const [year, month, day] = localToday().split("-").map(Number);
    expect(
      await screen.findByText(
        new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(
          new Date(year, month - 1, day),
        ),
      ),
    ).toBeInTheDocument();
  });

  it("shows the error page with 404 for an unknown cook", async () => {
    stubApi(null);
    renderAt("/cooks/c1");
    expect(await screen.findByText(/404/)).toBeInTheDocument();
  });
});
