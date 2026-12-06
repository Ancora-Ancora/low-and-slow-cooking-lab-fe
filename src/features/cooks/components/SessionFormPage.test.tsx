import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { meFixture } from "../../../test/me";
import { renderWithProviders } from "../../../test/render";
import type { CookingSession } from "../api";

const SESSION: CookingSession = {
  id: "s1",
  day: "2026-07-02",
  weight_kg: 2.2,
  rating: 4,
  notes: "Bones pulled clean.",
  created_at: "2026-07-02T10:00:00Z",
  updated_at: "2026-07-02T10:00:00Z",
};

function stubApi(
  options: {
    me?: ReturnType<typeof meFixture>;
    patchStatus?: number;
    patchBody?: object;
  } = {},
) {
  let cook = {
    ...cookFixture({
      id: "c3",
      number: 3,
      cooking_temperature_c: 68,
      core_temperature_c: 60,
      cooking_time_min: 2160,
    }),
    sessions: [SESSION],
  };
  const patches: object[] = [];
  const fetchMock = vi.fn((request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/me") {
      return Promise.resolve(Response.json(options.me ?? meFixture()));
    }
    if (url.pathname === "/api/cooks/c3") {
      return Promise.resolve(Response.json(cook));
    }
    if (url.pathname === "/api/cooks/c3/sessions/s1") {
      return request
        .clone()
        .json()
        .then((body: Partial<CookingSession>) => {
          patches.push(body);
          if (options.patchStatus) {
            return Response.json(options.patchBody, {
              status: options.patchStatus,
            });
          }
          const saved = { ...cook.sessions[0], ...body };
          cook = { ...cook, sessions: [saved] };
          return Response.json(saved);
        });
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, patches };
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("SessionFormPage", () => {
  beforeEach(() => initI18n("en"));

  it("starts from the session's values", async () => {
    stubApi();
    renderAt("/cooks/c3/sessions/s1/edit");
    expect(await screen.findByLabelText("Day")).toHaveValue("2026-07-02");
    expect(screen.getByLabelText("Weight (kg)")).toHaveValue(2.2);
    expect(screen.getByLabelText("Rating: 4 of 5")).toBeChecked();
    expect(screen.getByLabelText("Notes")).toHaveValue("Bones pulled clean.");
  });

  it("saves a rating of five flames and shows them on the session's page", async () => {
    const { patches } = stubApi();
    const router = renderAt("/cooks/c3/sessions/s1/edit");
    await userEvent.click(await screen.findByLabelText("Rating: 5 of 5"));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("img", { name: "Rating: 5 of 5" }),
    ).toBeVisible();
    expect(patches).toEqual([{ rating: 5 }]);
    expect(router.state.location.pathname).toBe("/cooks/c3/sessions/s1");
  });

  it("sends a weight typed in lb as kg and clears emptied values", async () => {
    const { patches } = stubApi({ me: meFixture({ units: "us" }) });
    renderAt("/cooks/c3/sessions/s1/edit");
    const weight = await screen.findByLabelText("Weight (lb)");
    await userEvent.clear(weight);
    await userEvent.type(weight, "5");
    await userEvent.clear(screen.getByLabelText("Notes"));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toEqual({ weight_kg: 2.268, notes: null });
  });

  it("does not send an untouched weight in lb back", async () => {
    const { patches } = stubApi({ me: meFixture({ units: "us" }) });
    renderAt("/cooks/c3/sessions/s1/edit");
    await userEvent.click(await screen.findByLabelText("Rating: 3 of 5"));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toEqual({ rating: 3 });
  });

  it("refuses a day in the future and a weight out of range", async () => {
    const { patches } = stubApi();
    renderAt("/cooks/c3/sessions/s1/edit");
    const day = await screen.findByLabelText("Day");
    await userEvent.clear(day);
    await userEvent.type(day, "2999-01-01");
    await userEvent.clear(screen.getByLabelText("Weight (kg)"));
    await userEvent.type(screen.getByLabelText("Weight (kg)"), "500");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Enter a day no later than today."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a value from 0.01 to 200 kg."),
    ).toBeInTheDocument();
    expect(patches).toHaveLength(0);
  });

  it("shows the be's message under its field on a 422", async () => {
    stubApi({
      patchStatus: 422,
      patchBody: {
        title: "Unprocessable",
        status: 422,
        errors: [{ loc: ["body", "notes"], msg: "Too long", type: "x" }],
      },
    });
    renderAt("/cooks/c3/sessions/s1/edit");
    await userEvent.click(await screen.findByLabelText("Rating: 2 of 5"));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Too long")).toBeInTheDocument();
  });
});
