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

type Stub = {
  cook?: Cook;
  me?: ReturnType<typeof meFixture>;
  methods?: string[];
  facetsFail?: boolean;
  createStatus?: number;
  createBody?: object;
};

function stubApi({
  cook = cookFixture(),
  me = meFixture(),
  methods = [],
  facetsFail = false,
  createStatus = 201,
  createBody,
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
    if (pathname === `/api/catalog/cuts/${CUT.id}`) {
      return Promise.resolve(Response.json(CUT));
    }
    if (pathname === `/api/catalog/cuts/${OTHER_CUT.id}`) {
      return Promise.resolve(Response.json(OTHER_CUT));
    }
    if (pathname === "/api/cooks/cookings" && request.method === "POST") {
      return request
        .clone()
        .json()
        .then((body: object) => {
          if (createStatus !== 201) {
            return Response.json(createBody, { status: createStatus });
          }
          current = cookFixture({ ...body, id: "c2" });
          return Response.json(
            { cook: current, session: {}, new_cook: true },
            { status: 201 },
          );
        });
    }
    if (pathname === "/api/cooks/c1" || pathname === "/api/cooks/c2") {
      if (request.method === "PATCH") {
        return request
          .clone()
          .json()
          .then((body: object) => {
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

/** The parameters a new cooking needs: the two temperatures and the time. */
async function fillParameters() {
  await userEvent.type(screen.getByLabelText(/^Cooking temperature/), "110");
  await userEvent.type(screen.getByLabelText(/^Core temperature/), "93");
  await userEvent.type(screen.getByLabelText("Hours"), "10");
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

  it("test save a new cook", async () => {
    const fetchMock = stubApi();
    const router = renderAt(`/cooks/new?cut=${CUT.id}`);
    expect(await screen.findByText("Brisket")).toBeInTheDocument();
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    await fillParameters();
    await save();
    expect(await sentBody(fetchMock, "POST")).toEqual({
      cut_id: CUT.id,
      method: "Smoker",
      cooking_temperature_c: 110,
      core_temperature_c: 93,
      cooking_time_min: 600,
      day: "2026-11-19",
    });
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/cooks/c2"),
    );
    expect(
      await screen.findByRole("button", { name: "Favorite" }),
    ).toBeInTheDocument();
  });

  it("test the last cooked day defaults to local today and cannot be later", async () => {
    stubApi();
    renderAt(`/cooks/new?cut=${CUT.id}`);
    const day = await screen.findByLabelText("Last cooked");
    expect(day).toHaveValue("2026-11-19");
    expect(day).toHaveAttribute("max", "2026-11-19");
  });

  it("test a new cook with every field", async () => {
    const fetchMock = stubApi();
    renderAt(`/cooks/new?cut=${CUT.id}`);
    await screen.findByText("Brisket");
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    await userEvent.type(
      screen.getByLabelText("Cooking temperature (°C)"),
      "107.22",
    );
    await userEvent.type(screen.getByLabelText("Core temperature (°C)"), "95");
    await userEvent.type(screen.getByLabelText("Weight (kg)"), "5.5");
    await userEvent.type(screen.getByLabelText("Hours"), "12");
    await userEvent.type(screen.getByLabelText("Minutes"), "30");
    await userEvent.type(screen.getByLabelText("Notes"), "Wrap at the stall");
    await userEvent.click(
      screen.getByRole("radio", { name: "Rating: 4 of 5" }),
    );
    await save();
    expect(await sentBody(fetchMock, "POST")).toEqual({
      cut_id: CUT.id,
      method: "Smoker",
      day: "2026-11-19",
      cooking_temperature_c: 107.22,
      core_temperature_c: 95,
      weight_kg: 5.5,
      cooking_time_min: 750,
      notes: "Wrap at the stall",
      rating: 4,
    });
  });

  it("test empty method shows a message and sends nothing", async () => {
    const fetchMock = stubApi();
    renderAt(`/cooks/new?cut=${CUT.id}`);
    await screen.findByText("Brisket");
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "   ",
    );
    await save();
    expect(screen.getByText("Enter the method.")).toBeInTheDocument();
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("test a new cook without a cut links to the cut picker", async () => {
    stubApi();
    renderAt("/cooks/new");
    expect(
      await screen.findByRole("link", { name: "Choose a cut" }),
    ).toHaveAttribute("href", "/animals?pick=cook");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("test change cut links to the picker for a new cook", async () => {
    stubApi();
    renderAt(`/cooks/new?cut=${CUT.id}`);
    expect(
      await screen.findByRole("link", { name: "Change cut" }),
    ).toHaveAttribute("href", "/animals?pick=cook");
  });

  it("keeps the typed method through Change cut", async () => {
    stubApi();
    const confirm = vi.spyOn(window, "confirm");
    const router = renderAt(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(
      await screen.findByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    await userEvent.click(screen.getByRole("link", { name: "Change cut" }));
    expect(confirm).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals"),
    );
    await act(() => router.navigate(`/cooks/new?cut=${OTHER_CUT.id}`));
    expect(await screen.findByText("Short plate")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue(
      "Smoker",
    );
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
    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue(
      `${cookFixture().notes ?? ""} more`,
    );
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
    const c1 = cookFixture({ id: "c1", method: "Smoked" });
    const c2 = cookFixture({ id: "c2", method: "Oven", notes: "Second" });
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
      cook: cookFixture({ notes: "Wrapped at 70" }),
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
    renderAt(`/cooks/new?cut=${CUT.id}`);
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
    renderAt(`/cooks/new?cut=${CUT.id}`);
    await screen.findByText("Brisket");
    await vi.waitFor(() => expect(suggestions()[0]).toBe("Smoker"));
    expect(suggestions().filter((m) => m.toLowerCase() === "smoker")).toEqual([
      "Smoker",
    ]);
  });

  it("test a facets failure still offers the starter list", async () => {
    stubApi({ facetsFail: true });
    renderAt(`/cooks/new?cut=${CUT.id}`);
    await screen.findByText("Brisket");
    expect(suggestions()).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("test a US user enters °F", async () => {
    const fetchMock = stubApi({ me: meFixture({ units: "us" }) });
    renderAt(`/cooks/new?cut=${CUT.id}`);
    await screen.findByText("Brisket");
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    const temperature = screen.getByLabelText("Cooking temperature (°F)");
    expect(temperature).toHaveAttribute("step", "1");
    await userEvent.type(temperature, "225");
    await userEvent.type(screen.getByLabelText("Core temperature (°F)"), "200");
    await userEvent.type(screen.getByLabelText("Hours"), "10");
    await save();
    expect(await sentBody(fetchMock, "POST")).toMatchObject({
      cooking_temperature_c: 107.22,
    });
  });

  it("test a US core temperature out of range", async () => {
    const fetchMock = stubApi({ me: meFixture({ units: "us" }) });
    renderAt(`/cooks/new?cut=${CUT.id}`);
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
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("test a cooking time out of range", async () => {
    const fetchMock = stubApi();
    renderAt(`/cooks/new?cut=${CUT.id}`);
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
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("test a 422 shows the message under its field", async () => {
    stubApi({
      createStatus: 422,
      createBody: {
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
    renderAt(`/cooks/new?cut=${CUT.id}`);
    await screen.findByText("Brisket");
    await userEvent.type(
      screen.getByRole("combobox", { name: "Method" }),
      "Smoker",
    );
    await fillParameters();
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
      cook: cookFixture({ cooking_temperature_c: 107.22 }),
    });
    const router = renderAt("/cooks/c1/edit");
    expect(
      await screen.findByLabelText("Cooking temperature (°C)"),
    ).toHaveValue(107.22);
    await save();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/cooks/c1"),
    );
    // Nothing changed, so nothing is sent: no measure can drift through a unit round trip.
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
  });

  it("test_edit_unchanged_keeps_values (US)", async () => {
    const fetchMock = stubApi({
      cook: cookFixture({ cooking_temperature_c: 107.22 }),
      me: meFixture({ units: "us" }),
    });
    const router = renderAt("/cooks/c1/edit");
    expect(
      await screen.findByLabelText("Cooking temperature (°F)"),
    ).toHaveValue(225);
    await save();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/cooks/c1"),
    );
    // Nothing changed, so nothing is sent: no measure can drift through a unit round trip.
    expect(requests(fetchMock, "PATCH")).toHaveLength(0);
    expect(await screen.findByText("225 °F")).toBeInTheDocument();
  });

  it("test edit sends only the changed fields", async () => {
    const fetchMock = stubApi({
      cook: cookFixture({ cooking_temperature_c: 107.22 }),
    });
    renderAt("/cooks/c1/edit");
    const method = await screen.findByRole("combobox", { name: "Method" });
    await userEvent.clear(method);
    await userEvent.type(method, "Kamado");
    await userEvent.type(screen.getByLabelText("Minutes"), "45");
    await save();
    expect(await sentBody(fetchMock, "PATCH")).toEqual({
      method: "Kamado",
      cooking_time_min: 45,
      merge: false,
    });
  });

  it("test an emptied name and notes are sent as null", async () => {
    const fetchMock = stubApi({
      cook: cookFixture({ name: "Sunday", notes: "Wrap at the stall" }),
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
});
