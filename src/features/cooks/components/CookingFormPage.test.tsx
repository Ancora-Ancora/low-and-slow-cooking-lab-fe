import { act, screen, within } from "@testing-library/react";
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

// Three cooks of the cut: cook 3 is the latest cooked, cook 2 is 68 °C.
const COOK1 = cookFixture({
  id: "c1",
  number: 1,
  method: "Smoker",
  cooking_temperature_c: 110,
  core_temperature_c: 93,
  cooking_time_min: 600,
  last_cooked: "2026-11-01",
});
const COOK2 = cookFixture({
  id: "c2",
  number: 2,
  method: "Sous vide",
  cooking_temperature_c: 68,
  core_temperature_c: 60,
  cooking_time_min: 2160,
  last_cooked: "2026-11-10",
  session_count: 2,
});
const COOK3 = cookFixture({
  id: "c3",
  number: 3,
  method: "Oven",
  cooking_temperature_c: 150,
  core_temperature_c: 90,
  cooking_time_min: 270,
  last_cooked: "2026-11-16",
});

type Stub = {
  cooks?: Cook[];
  me?: ReturnType<typeof meFixture>;
  methods?: string[];
  facetsFail?: boolean;
  createStatus?: number;
  createBody?: object;
  recordedNumber?: number;
};

function stubApi({
  cooks = [COOK1, COOK2, COOK3],
  me = meFixture(),
  methods = [],
  facetsFail = false,
  createStatus = 201,
  createBody,
  recordedNumber = 2,
}: Stub = {}) {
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
      // Like the server: latest cooked first, a tie keeps the given order.
      const ordered = [...cooks].sort((a, b) =>
        a.last_cooked < b.last_cooked
          ? 1
          : a.last_cooked > b.last_cooked
            ? -1
            : 0,
      );
      return Promise.resolve(Response.json(ordered));
    }
    if (pathname === `/api/catalog/cuts/${CUT.id}`) {
      return Promise.resolve(Response.json(CUT));
    }
    if (pathname === `/api/catalog/cuts/${OTHER_CUT.id}`) {
      return Promise.resolve(Response.json(OTHER_CUT));
    }
    if (pathname === "/api/cooks/cookings" && request.method === "POST") {
      if (createStatus !== 201) {
        return Promise.resolve(
          Response.json(createBody, { status: createStatus }),
        );
      }
      return Promise.resolve(
        Response.json(
          {
            cook: cookFixture({ id: "cx", number: recordedNumber }),
            session: {},
            new_cook: false,
          },
          { status: 201 },
        ),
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

function requests(fetchMock: ReturnType<typeof stubApi>, method: string) {
  return fetchMock.mock.calls
    .map(([r]) => r)
    .filter((r) => r.method === method && r.url.includes("/cookings"));
}

async function sentBody(
  fetchMock: ReturnType<typeof stubApi>,
): Promise<Record<string, unknown>> {
  await vi.waitFor(() => expect(requests(fetchMock, "POST")).toHaveLength(1));
  return (await requests(fetchMock, "POST")[0].clone().json()) as Record<
    string,
    unknown
  >;
}

const method = () => screen.getByRole("combobox", { name: "Method" });
const cooking = () => screen.getByLabelText(/^Cooking temperature/);
const core = () => screen.getByLabelText(/^Core temperature/);
const hours = () => screen.getByLabelText("Hours");
const minutes = () => screen.getByLabelText("Minutes");
const outcome = () => screen.getByRole("status");

async function replace(input: HTMLElement, text: string) {
  await userEvent.clear(input);
  if (text !== "") await userEvent.type(input, text);
}

/** The parameters of a new cook: the two temperatures and the time. */
async function fillParameters() {
  await userEvent.type(method(), "Smoker");
  await userEvent.type(cooking(), "110");
  await userEvent.type(core(), "93");
  await userEvent.type(hours(), "10");
}

async function openForm(path: string) {
  const router = renderAt(path);
  await screen.findByText("Brisket");
  await screen.findByRole("status");
  return router;
}

describe("CookingFormPage", () => {
  beforeEach(() => {
    initI18n("en");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 19, 10, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it("Required parameters", async () => {
    const fetchMock = stubApi({ cooks: [] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(method(), "Smoker");
    await userEvent.type(core(), "93");
    await userEvent.type(hours(), "10");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      screen.getByText("Cooking temperature is required."),
    ).toBeInTheDocument();
    expect(cooking()).toHaveAccessibleDescription(
      "Cooking temperature is required.",
    );
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("an empty method and time are required too", async () => {
    const fetchMock = stubApi({ cooks: [] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(cooking(), "110");
    await userEvent.type(core(), "93");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Enter the method.")).toBeInTheDocument();
    expect(
      screen.getByText("Enter a time from 1 minute to 336 hours."),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("Save opens the cut page", async () => {
    const fetchMock = stubApi({ cooks: [COOK2], recordedNumber: 2 });
    const router = await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    await userEvent.click(
      screen.getByRole("button", { name: "Add session to cook 2" }),
    );
    await sentBody(fetchMock);
    await vi.waitFor(() =>
      expect(
        router.state.location.pathname + router.state.location.search,
      ).toBe(`/cuts/${CUT.id}?cook=2`),
    );
  });

  it("Cancel opens the cut page and records nothing", async () => {
    const fetchMock = stubApi({ cooks: [COOK2] });
    const router = await openForm(`/cooks/new?cut=${CUT.id}`);
    await replace(core(), "62");
    await userEvent.click(screen.getByRole("link", { name: "Cancel" }));
    await vi.waitFor(() =>
      expect(
        router.state.location.pathname + router.state.location.search,
      ).toBe(`/cuts/${CUT.id}`),
    );
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it('"Cooked again" Cancel opens the cut page with that cook open', async () => {
    stubApi({ cooks: [COOK2] });
    const router = await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    await userEvent.click(screen.getByRole("link", { name: "Cancel" }));
    await vi.waitFor(() =>
      expect(
        router.state.location.pathname + router.state.location.search,
      ).toBe(`/cuts/${CUT.id}?cook=2`),
    );
  });

  it('"Cook" starts from the latest cook', async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}`);
    expect(method()).toHaveValue("Oven");
    expect(cooking()).toHaveValue(150);
    expect(core()).toHaveValue(90);
    expect(hours()).toHaveValue(4);
    expect(minutes()).toHaveValue(30);
    expect(
      screen.getByRole("button", { name: "Add session to cook 3" }),
    ).toBeInTheDocument();
  });

  it('"Cook" starts from the first cook of the list when last_cooked ties', async () => {
    // The list is ordered by last_cooked: the cut page opens its first cook.
    stubApi({ cooks: [COOK3, { ...COOK2, last_cooked: COOK3.last_cooked }] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    expect(method()).toHaveValue("Oven");
    expect(
      screen.getByRole("button", { name: "Add session to cook 3" }),
    ).toBeInTheDocument();
  });

  it('"Cooked again" starts from the chosen cook', async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}&from=c1`);
    expect(method()).toHaveValue("Smoker");
    expect(cooking()).toHaveValue(110);
    expect(hours()).toHaveValue(10);
    expect(minutes()).toHaveValue(null);
  });

  it("starts empty with no cook of the cut", async () => {
    stubApi({ cooks: [] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    expect(method()).toHaveValue("");
    expect(cooking()).toHaveValue(null);
    expect(outcome()).toHaveTextContent(
      "Fill in the method and the three parameters.",
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("the day defaults to local today and cannot be later", async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}`);
    const day = screen.getByLabelText("Day");
    expect(day).toHaveValue("2026-11-19");
    expect(day).toHaveAttribute("max", "2026-11-19");
  });

  it("records every session field", async () => {
    const fetchMock = stubApi({ cooks: [] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(method(), "Smoker");
    await userEvent.type(cooking(), "107.22");
    await userEvent.type(core(), "95");
    await userEvent.type(hours(), "12");
    await userEvent.type(minutes(), "30");
    await userEvent.type(screen.getByLabelText("Weight (kg)"), "5.5");
    await userEvent.type(screen.getByLabelText("Notes"), "Wrap at the stall");
    await userEvent.click(
      screen.getByRole("radio", { name: "Rating: 4 of 5" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create cook 1" }),
    );
    expect(await sentBody(fetchMock)).toEqual({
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

  it("Untouched values in US units find the cook", async () => {
    const fetchMock = stubApi({ me: meFixture({ units: "us" }) });
    await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    expect(cooking()).toHaveValue(154);
    expect(core()).toHaveValue(140);
    expect(cooking()).not.toHaveAttribute("data-changed");
    expect(core()).not.toHaveAttribute("data-changed");
    await userEvent.click(
      screen.getByRole("button", { name: "Add session to cook 2" }),
    );
    expect(await sentBody(fetchMock)).toMatchObject({
      method: "Sous vide",
      cooking_temperature_c: 68,
      core_temperature_c: 60,
      cooking_time_min: 2160,
    });
  });

  it("Same parameters", async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}&from=c3`);
    await replace(method(), "sous vide");
    await replace(cooking(), "68");
    await replace(core(), "60");
    await replace(hours(), "36");
    await replace(minutes(), "");
    expect(outcome()).toHaveTextContent("Adds a session to cook 2");
    expect(outcome()).toHaveTextContent("session 3");
    expect(
      screen.getByRole("button", { name: "Add session to cook 2" }),
    ).toBeInTheDocument();
  });

  it("Changed parameter", async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    expect(core()).not.toHaveAttribute("data-changed");
    await replace(core(), "50");
    expect(outcome()).toHaveTextContent("Creates cook 4");
    expect(outcome()).toHaveTextContent(
      "Differs from cook 2 in the core temperature (50 °C instead of 60 °C).",
    );
    expect(
      screen.getByRole("button", { name: "Create cook 4" }),
    ).toBeInTheDocument();
    expect(core()).toHaveAttribute("data-changed", "true");
    expect(cooking()).not.toHaveAttribute("data-changed");
  });

  it("marks a really changed field in US units, and only that one", async () => {
    stubApi({ me: meFixture({ units: "us" }) });
    await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    await replace(core(), "120");
    expect(core()).toHaveAttribute("data-changed", "true");
    expect(cooking()).not.toHaveAttribute("data-changed");
  });

  it("a cancelled pick in US units leaves the untouched fields unmarked", async () => {
    stubApi({ me: meFixture({ units: "us" }) });
    const router = await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    await userEvent.click(screen.getByRole("link", { name: "Change cut" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals"),
    );
    await act(() => router.navigate("/cooks/new"));
    await screen.findByText("Brisket");
    await screen.findByRole("status");
    expect(cooking()).toHaveValue(154);
    expect(cooking()).not.toHaveAttribute("data-changed");
    expect(core()).not.toHaveAttribute("data-changed");
    expect(outcome()).toHaveTextContent("Adds a session to cook 2");
  });

  it("shows temperatures in the user's units in the box", async () => {
    stubApi({ me: meFixture({ units: "us" }) });
    await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    await replace(core(), "120");
    expect(outcome()).toHaveTextContent("(120 °F instead of 140 °F)");
  });

  it("shows one more decimal when two temperatures look equal", async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}&from=c2`);
    await replace(cooking(), "68.04");
    expect(outcome()).toHaveTextContent(
      "the cooking temperature (68.04 °C instead of 68 °C)",
    );
  });

  it("Pick a cut on the chart", async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}`);
    expect(screen.getByRole("link", { name: "Change cut" })).toHaveAttribute(
      "href",
      "/animals?pick=cook",
    );
  });

  it("Pick a cut with no area", async () => {
    stubApi({ cooks: [] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    expect(screen.getByText("Beef")).toBeInTheDocument();
  });

  it("a form without a cut links to the cut picker", async () => {
    stubApi();
    renderAt("/cooks/new");
    expect(
      await screen.findByRole("link", { name: "Choose a cut" }),
    ).toHaveAttribute("href", "/animals?pick=cook");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("Change cut keeps the typed values", async () => {
    stubApi({ cooks: [] });
    const confirm = vi.spyOn(window, "confirm");
    const router = await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(method(), "Smoker");
    await userEvent.type(screen.getByLabelText("Notes"), "Hot");
    await userEvent.click(screen.getByRole("link", { name: "Change cut" }));
    expect(confirm).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals"),
    );
    await act(() => router.navigate(`/cooks/new?cut=${OTHER_CUT.id}`));
    expect(await screen.findByText("Short plate")).toBeInTheDocument();
    expect(method()).toHaveValue("Smoker");
    expect(screen.getByLabelText("Notes")).toHaveValue("Hot");
  });

  it("cancelling the pick returns to the cut shown before", async () => {
    stubApi({ cooks: [] });
    const router = await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(method(), "Smoker");
    await userEvent.click(screen.getByRole("link", { name: "Change cut" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals"),
    );
    await act(() => router.navigate("/cooks/new"));
    expect(await screen.findByText("Brisket")).toBeInTheDocument();
    expect(method()).toHaveValue("Smoker");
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
    stubApi({ cooks: [] });
    saveDraft(draftKey(), {
      values: { ...EMPTY, method: "Grill" },
      rating: null,
      cutId: CUT.id,
      units: "us",
    });
    renderAt("/cooks/new");
    expect(
      await screen.findByRole("link", { name: "Choose a cut" }),
    ).toBeVisible();
  });

  it("Enter a temperature in °F", async () => {
    const fetchMock = stubApi({ cooks: [], me: meFixture({ units: "us" }) });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(method(), "Smoker");
    expect(screen.getByLabelText("Cooking temperature (°F)")).toHaveAttribute(
      "step",
      "1",
    );
    await userEvent.type(cooking(), "225");
    await userEvent.type(core(), "200");
    await userEvent.type(hours(), "10");
    await userEvent.click(
      screen.getByRole("button", { name: "Create cook 1" }),
    );
    expect(await sentBody(fetchMock)).toMatchObject({
      cooking_temperature_c: 107.22,
    });
  });

  it("Range checked in the chosen units", async () => {
    const fetchMock = stubApi({ cooks: [], me: meFixture({ units: "us" }) });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await userEvent.type(method(), "Smoker");
    await userEvent.type(cooking(), "225");
    await userEvent.type(core(), "400");
    await userEvent.type(hours(), "10");
    expect(outcome()).toHaveTextContent(
      "Fill in the method and the three parameters.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      screen.getByText("Enter a value from 32 to 302 °F."),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("a cooking time out of range", async () => {
    const fetchMock = stubApi({ cooks: [] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await fillParameters();
    await replace(hours(), "337");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      screen.getByText("Enter a time from 1 minute to 336 hours."),
    ).toBeInTheDocument();
    expect(requests(fetchMock, "POST")).toHaveLength(0);
  });

  it("offers the starter methods and the user's own", async () => {
    stubApi({ cooks: [], methods: ["Smoker"] });
    await openForm(`/cooks/new?cut=${CUT.id}`);
    const list = document.getElementById(method().getAttribute("list")!)!;
    await vi.waitFor(() => {
      const options = [...list.querySelectorAll("option")].map((o) => o.value);
      expect(options[0]).toBe("Smoker");
      expect(options.filter((m) => m.toLowerCase() === "smoker")).toEqual([
        "Smoker",
      ]);
      expect(options).toHaveLength(6);
    });
  });

  it("a 422 shows the message under its field", async () => {
    stubApi({
      cooks: [],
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
    await openForm(`/cooks/new?cut=${CUT.id}`);
    await fillParameters();
    await userEvent.click(
      screen.getByRole("button", { name: "Create cook 1" }),
    );
    await screen.findByText("Method has control characters");
    expect(method()).toHaveAccessibleDescription(
      "Method has control characters",
    );
  });

  it("keeps the parameters on one row", async () => {
    stubApi();
    await openForm(`/cooks/new?cut=${CUT.id}`);
    const row = cooking().closest("[data-params-row]")!;
    expect(within(row as HTMLElement).getByLabelText(/^Core/)).toBe(core());
    expect(within(row as HTMLElement).getByLabelText("Hours")).toBe(hours());
  });
});
