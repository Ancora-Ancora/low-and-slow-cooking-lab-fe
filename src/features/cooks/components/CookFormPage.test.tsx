import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { Cook } from "../api";
import { draftKey, readDraft, saveDraft, type Values } from "../formDraft";

const CUT = cookFixture().cut;
const OTHER_CUT = {
  ...CUT,
  id: "beef-italian-8",
  number: 8,
  names: { it: "Biancostato", en: "Short plate" },
};

const EMPTY: Values = {
  name: "",
  method: "",
  cooking_temperature_c: "",
  core_temperature_c: "",
  weight_kg: "",
  hours: "",
  minutes: "",
  notes: "",
  last_cooked: "2026-11-19",
};

// A cook with all three parameters: the edit form requires them.
const FULL = cookFixture({
  cooking_temperature_c: 70,
  core_temperature_c: 60,
  cooking_time_min: 2160,
});
// Another cook of the cut that the edit can be made to match.
const COOK2 = cookFixture({
  id: "c2",
  number: 2,
  cooking_temperature_c: 68,
  core_temperature_c: 60,
  cooking_time_min: 2160,
  session_count: 2,
});

type Stub = {
  cook?: Cook;
  cooks?: Cook[];
  patchReply?: Cook;
  me?: ReturnType<typeof meFixture>;
  methods?: string[];
  facetsFail?: boolean;
  patchStatus?: number;
  patchBody?: object;
};

function stubApi({
  cook = FULL,
  cooks = [],
  patchReply,
  me = meFixture(),
  methods = [],
  facetsFail = false,
  patchStatus = 200,
  patchBody,
}: Stub = {}) {
  let current = cook;
  const fetchMock = vi.fn((request: Request) => {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/me") return Promise.resolve(Response.json(me));
    if (pathname === "/api/cooks/facets") {
      return Promise.resolve(
        facetsFail
          ? Response.json({ status: 500, title: "Boom" }, { status: 500 })
          : Response.json({ animals: [], methods }),
      );
    }
    if (pathname === "/api/cooks" && request.method === "GET") {
      return Promise.resolve(Response.json(cooks));
    }
    if (pathname === `/api/catalog/cuts/${CUT.id}`) {
      return Promise.resolve(Response.json(CUT));
    }
    if (pathname === `/api/catalog/cuts/${OTHER_CUT.id}`) {
      return Promise.resolve(Response.json(OTHER_CUT));
    }
    if (pathname === "/api/cooks/c1" || pathname === "/api/cooks/c2") {
      if (request.method === "PATCH" && patchStatus !== 200) {
        return Promise.resolve(
          Response.json(patchBody, { status: patchStatus }),
        );
      }
      if (request.method === "PATCH") {
        return request
          .clone()
          .json()
          .then((body: object) => {
            if (patchReply) return Response.json(patchReply);
            current = { ...current, ...body };
            return Response.json(current);
          });
      }
      return Promise.resolve(Response.json(current));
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

function requests(fetchMock: ReturnType<typeof stubApi>, method: string) {
  return fetchMock.mock.calls
    .map(([r]) => r)
    .filter((r) => r.method === method);
}

async function sentBody(
  fetchMock: ReturnType<typeof stubApi>,
  method: string,
): Promise<Record<string, unknown>> {
  await vi.waitFor(() => expect(requests(fetchMock, method)).toHaveLength(1));
  return (await requests(fetchMock, method)[0].clone().json()) as Record<
    string,
    unknown
  >;
}

function suggestions(): string[] {
  const input = screen.getByRole("combobox", { name: "Method" });
  const list = document.getElementById(input.getAttribute("list")!)!;
  return [...list.querySelectorAll("option")].map((o) => o.value);
}

const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Save" }));

describe("CookFormPage", () => {
  beforeEach(() => {
    initI18n("en");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 19, 10, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it("test empty method shows a message and sends nothing", async () => {
    const fetchMock = stubApi();
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    await userEvent.clear(screen.getByRole("combobox", { name: "Method" }));
    await save();
    expect(screen.getByText("Enter the method.")).toBeInTheDocument();
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
  });

  it("Cancel opens the cut page with the cook open and saves nothing", async () => {
    const fetchMock = stubApi();
    const router = renderAt("/cooks/c1/edit");
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Notes" }),
      " more",
    );
    await userEvent.click(screen.getByRole("link", { name: "Cancel" }));
    await vi.waitFor(() =>
      expect(
        router.state.location.pathname + router.state.location.search,
      ).toBe(`/cuts/${CUT.id}?cook=1`),
    );
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
    expect(readDraft(draftKey("c1"))).toBeNull();
  });

  it("cancelling the pick keeps the cut picked before", async () => {
    stubApi();
    const router = renderAt(`/cooks/c1/edit?cut=${OTHER_CUT.id}`);
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Notes" }),
      " more",
    );
    await userEvent.click(screen.getByRole("link", { name: "Change cut" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals"),
    );
    await act(() => router.navigate("/cooks/c1/edit"));
    expect(await screen.findByText("Short plate")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue(" more");
  });

  it("New cook starts clean", async () => {
    stubApi();
    saveDraft(draftKey(), {
      values: { ...EMPTY, method: "Smoker" },
      rating: null,
      cutId: CUT.id,
      units: "metric",
    });
    renderAt("/");
    await userEvent.click(
      await screen.findByRole("link", { name: "New cook" }),
    );
    expect(readDraft(draftKey())).toBeNull();
  });

  it("ignores a draft in other units", async () => {
    stubApi();
    saveDraft(draftKey("c1"), {
      values: { ...EMPTY, method: "Grill" },
      rating: null,
      cutId: OTHER_CUT.id,
      units: "us",
    });
    renderAt("/cooks/c1/edit");
    expect(await screen.findByText("Brisket")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue(
      cookFixture().method,
    );
  });

  it("starts another cook's edit form from that cook", async () => {
    const c1 = { ...FULL, id: "c1", method: "Smoked" };
    const c2 = { ...FULL, id: "c2", method: "Oven", notes: "Second" };
    vi.stubGlobal(
      "fetch",
      vi.fn((request: Request) => {
        const { pathname } = new URL(request.url);
        if (pathname === "/api/me") {
          return Promise.resolve(Response.json(meFixture()));
        }
        if (pathname === "/api/cooks/facets") {
          return Promise.resolve(Response.json({ animals: [], methods: [] }));
        }
        if (pathname === `/api/catalog/cuts/${CUT.id}`) {
          return Promise.resolve(Response.json(CUT));
        }
        if (pathname === "/api/cooks/c1") {
          return Promise.resolve(Response.json(c1));
        }
        if (pathname === "/api/cooks" && request.method === "GET") {
          return Promise.resolve(Response.json([]));
        }
        if (pathname === "/api/cooks/c2") {
          return Promise.resolve(Response.json(c2));
        }
        return new Promise<Response>(() => {});
      }),
    );
    saveDraft(draftKey("c1"), {
      values: { ...EMPTY, method: "Grill", notes: "Draft of c1" },
      rating: null,
      cutId: CUT.id,
      units: "metric",
    });
    const router = renderAt("/cooks/c1/edit");
    expect(await screen.findByRole("combobox", { name: "Method" })).toHaveValue(
      "Grill",
    );
    await act(() => router.navigate("/cooks/c2/edit"));
    await vi.waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue(
        "Second",
      ),
    );
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue(
      "Oven",
    );
  });

  it("fills what an older draft lacks from the cook", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, notes: "Wrapped at 70" },
    });
    // An older draft shape: some inputs are missing.
    saveDraft(draftKey("c1"), {
      values: { method: "Grill" } as Values,
      rating: null,
      cutId: CUT.id,
      units: "metric",
    });
    renderAt("/cooks/c1/edit");
    expect(await screen.findByRole("combobox", { name: "Method" })).toHaveValue(
      "Grill",
    );
    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue(
      "Wrapped at 70",
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      method: "Grill",
      merge: false,
    });
  });

  it("test starter list with no cooks", async () => {
    stubApi();
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    await vi.waitFor(() =>
      expect(suggestions()).toEqual([
        "sous-vide",
        "smoker",
        "oven",
        "barbecue",
        "kamado",
        "slow cooker",
      ]),
    );
  });

  it("test the user's spelling replaces the starter entry", async () => {
    stubApi({ methods: ["Smoker"] });
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    await vi.waitFor(() => expect(suggestions()[0]).toBe("Smoker"));
    expect(suggestions().filter((m) => m.toLowerCase() === "smoker")).toEqual([
      "Smoker",
    ]);
  });

  it("test a facets failure still offers the starter list", async () => {
    stubApi({ facetsFail: true });
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    expect(suggestions()).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("test a US core temperature out of range", async () => {
    const fetchMock = stubApi({ me: meFixture({ units: "us" }) });
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    await userEvent.type(screen.getByLabelText("Core temperature (°F)"), "400");
    await save();
    expect(
      screen.getByText("Enter a value from 32 to 302 °F."),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
  });

  it("test a cooking time out of range", async () => {
    const fetchMock = stubApi();
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    await userEvent.type(screen.getByLabelText("Hours"), "337");
    await save();
    expect(
      screen.getByText("Enter a time from 1 minute to 336 hours."),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
  });

  it("test a 422 shows the message under its field", async () => {
    stubApi({
      patchStatus: 422,
      patchBody: {
        status: 422,
        title: "Unprocessable Entity",
        errors: [
          {
            loc: ["body", "method"],
            msg: "Method has control characters",
            type: "value_error",
          },
        ],
      },
    });
    renderAt("/cooks/c1/edit");
    await screen.findByText("Brisket");
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "x");
    await save();
    const message = await screen.findByText("Method has control characters");
    expect(
      screen.getByRole("combobox", { name: "Method" }),
    ).toHaveAccessibleDescription("Method has control characters");
    expect(message).toBeInTheDocument();
  });

  it("test edit form has no date field", async () => {
    stubApi();
    renderAt("/cooks/c1/edit");
    expect(await screen.findByRole("combobox", { name: "Method" })).toHaveValue(
      "Smoked",
    );
    expect(screen.queryByLabelText("Last cooked")).toBeNull();
    expect(screen.getByRole("link", { name: "Change cut" })).toHaveAttribute(
      "href",
      "/animals?pick=cook&cook=c1",
    );
  });

  it("test_edit_unchanged_keeps_values (metric)", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, cooking_temperature_c: 107.22 },
    });
    const router = renderAt("/cooks/c1/edit");
    expect(
      await screen.findByLabelText("Cooking temperature (°C)"),
    ).toHaveValue(107.22);
    await save();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(`/cuts/${CUT.id}`),
    );
    expect(router.state.location.search).toBe("?cook=1");
    // Nothing changed, so nothing is sent: no measure can drift through a unit round trip.
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
  });

  it("test_edit_unchanged_keeps_values (US)", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, cooking_temperature_c: 107.22 },
      me: meFixture({ units: "us" }),
    });
    const router = renderAt("/cooks/c1/edit");
    expect(
      await screen.findByLabelText("Cooking temperature (°F)"),
    ).toHaveValue(225);
    await save();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(`/cuts/${CUT.id}`),
    );
    // Nothing changed, so nothing is sent: no measure can drift through a unit round trip.
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
  });

  it("test edit sends only the changed fields", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, cooking_temperature_c: 107.22 },
    });
    renderAt("/cooks/c1/edit");
    const method = await screen.findByRole("combobox", { name: "Method" });
    await userEvent.clear(method);
    await userEvent.type(method, "Kamado");
    await userEvent.type(screen.getByLabelText("Minutes"), "45");
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      method: "Kamado",
      cooking_time_min: 2205,
      merge: false,
    });
  });

  it("test an emptied name and notes are sent as null", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, name: "Sunday", notes: "Wrap at the stall" },
    });
    renderAt("/cooks/c1/edit");
    await userEvent.clear(await screen.findByLabelText("Name"));
    await userEvent.clear(screen.getByLabelText("Notes"));
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      name: null,
      notes: null,
      merge: false,
    });
  });

  it("test a cook's edit form has no weight and no rating", async () => {
    stubApi();
    renderAt("/cooks/c1/edit");
    await screen.findByRole("combobox", { name: "Method" });
    expect(screen.queryByLabelText(/^Weight/)).toBeNull();
    expect(screen.queryByRole("radio", { name: "No rating" })).toBeNull();
  });

  it("test ?cut= overrides the cook's cut on edit", async () => {
    const fetchMock = stubApi();
    renderAt(`/cooks/c1/edit?cut=${OTHER_CUT.id}`);
    expect(await screen.findByText("Short plate")).toBeInTheDocument();
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      cut_id: OTHER_CUT.id,
      merge: false,
    });
  });

  it("Edit into another cook", async () => {
    stubApi({ cooks: [FULL, COOK2] });
    renderAt("/cooks/c1/edit");
    const cooking = await screen.findByLabelText("Cooking temperature (°C)");
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    await userEvent.clear(cooking);
    await userEvent.type(cooking, "68");
    expect(await screen.findByText("Joins cook 2")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Join cook 2" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("Join", async () => {
    const fetchMock = stubApi({ cooks: [FULL, COOK2], patchReply: COOK2 });
    const router = renderAt("/cooks/c1/edit");
    const cooking = await screen.findByLabelText("Cooking temperature (°C)");
    await userEvent.clear(cooking);
    await userEvent.type(cooking, "68");
    await userEvent.click(
      await screen.findByRole("button", { name: "Join cook 2" }),
    );
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      cooking_temperature_c: 68,
      merge: true,
    });
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(`/cuts/${CUT.id}`),
    );
    expect(router.state.location.search).toBe("?cook=2");
    // The joined cook is gone: nothing asks for its page again (it would 404).
    const calls = fetchMock.mock.calls.map(([request]) => request);
    const patched = calls.findIndex((request) => request.method === "PATCH");
    const refetched = calls
      .slice(patched + 1)
      .filter(
        (request) =>
          request.method === "GET" &&
          new URL(request.url).pathname === "/api/cooks/c1",
      );
    expect(refetched).toEqual([]);
  });

  it("Plain edit", async () => {
    const fetchMock = stubApi({ cooks: [FULL, COOK2] });
    const router = renderAt("/cooks/c1/edit");
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Sunday",
    );
    expect(screen.queryByText(/^Joins cook/)).toBeNull();
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      name: "Sunday",
      merge: false,
    });
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(`/cuts/${CUT.id}`),
    );
    expect(router.state.location.search).toBe("?cook=1");
  });

  it("Untouched value saved as stored", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, cooking_temperature_c: 68 },
      me: meFixture({ units: "us" }),
    });
    renderAt("/cooks/c1/edit");
    const cooking = await screen.findByLabelText("Cooking temperature (°F)");
    expect(cooking).toHaveValue(154);
    await userEvent.type(
      screen.getByRole("textbox", { name: "Name" }),
      "Sunday",
    );
    expect(cooking).not.toHaveAttribute("data-changed");
    await save();
    // The temperature is not sent at all: it stays 68 °C, not 67.78 or 68.0.
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      name: "Sunday",
      merge: false,
    });
  });

  it("marks a typed temperature as changed", async () => {
    stubApi();
    renderAt("/cooks/c1/edit");
    const cooking = await screen.findByLabelText("Cooking temperature (°C)");
    expect(cooking).not.toHaveAttribute("data-changed");
    await userEvent.type(cooking, "5");
    expect(cooking).toHaveAttribute("data-changed");
  });

  it("asks a migrated cook for its missing parameter", async () => {
    const fetchMock = stubApi({
      cook: { ...FULL, core_temperature_c: null },
    });
    renderAt("/cooks/c1/edit");
    const core = await screen.findByLabelText("Core temperature (°C)");
    expect(core).toHaveValue(null);
    await userEvent.type(
      screen.getByRole("textbox", { name: "Name" }),
      "Sunday",
    );
    await save();
    expect(
      await screen.findByText("Core temperature is required."),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
    await userEvent.type(core, "62");
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      name: "Sunday",
      core_temperature_c: 62,
      merge: false,
    });
  });

  it("a 409 from a race shows the join box", async () => {
    const fetchMock = stubApi({
      patchStatus: 409,
      patchBody: {
        status: 409,
        title: "Conflict",
        same_cook_id: "c2",
        same_cook_number: 2,
      },
    });
    renderAt("/cooks/c1/edit");
    const cooking = await screen.findByLabelText("Cooking temperature (°C)");
    await userEvent.clear(cooking);
    await userEvent.type(cooking, "68");
    await save();
    expect(await screen.findByText("Joins cook 2")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Join cook 2" }),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "PATCH")).toHaveLength(1);
  });

  it("joining after a 409 race sends merge: true", async () => {
    const fetchMock = stubApi({
      patchStatus: 409,
      patchBody: {
        status: 409,
        title: "Conflict",
        same_cook_id: "c2",
        same_cook_number: 2,
      },
    });
    renderAt("/cooks/c1/edit");
    const cooking = await screen.findByLabelText("Cooking temperature (°C)");
    await userEvent.clear(cooking);
    await userEvent.type(cooking, "68");
    await save();
    await userEvent.click(
      await screen.findByRole("button", { name: "Join cook 2" }),
    );
    await vi.waitFor(() =>
      expect(requests(fetchMock, "PATCH")).toHaveLength(2),
    );
    const second: unknown = await requests(fetchMock, "PATCH")[1]
      .clone()
      .json();
    expect(second).toEqual({ cooking_temperature_c: 68, merge: true });
  });
});
