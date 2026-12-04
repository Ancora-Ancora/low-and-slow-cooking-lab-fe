import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "../../../shared/i18n";
import { cookFixture } from "../../../test/cook";
import { renderWithProviders } from "../../../test/render";
import { localToday } from "../localDay";
import { CookedAgainDialog } from "./CookedAgainDialog";

function stubApi() {
  const fetchMock = vi.fn((request: Request) =>
    request
      .clone()
      .json()
      .then((body: object) =>
        Response.json(
          { cook: cookFixture({ ...body }), session: {}, new_cook: false },
          { status: 201 },
        ),
      ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** A cook with the parameters a cooking is recorded with. */
function parametrized(overrides: Parameters<typeof cookFixture>[0] = {}) {
  return cookFixture({
    cooking_temperature_c: 110,
    core_temperature_c: 93,
    cooking_time_min: 600,
    ...overrides,
  });
}

const PARAMETERS = {
  cut_id: "beef-italian-7",
  method: "Smoked",
  cooking_temperature_c: 110,
  core_temperature_c: 93,
  cooking_time_min: 600,
};

describe("CookedAgainDialog", () => {
  beforeEach(() => {
    initI18n("en");
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });

  it("confirms with today, the picked rating and the current notes", async () => {
    const fetchMock = stubApi();
    const onClose = vi.fn();
    renderWithProviders(
      <CookedAgainDialog
        cook={parametrized({ notes: "Wrap at the stall" })}
        open
        onClose={onClose}
      />,
    );
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Day")).toHaveValue(localToday());
    expect(within(dialog).getByLabelText("Notes")).toHaveValue(
      "Wrap at the stall",
    );
    await userEvent.click(within(dialog).getByLabelText("Rating: 4 of 5"));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Confirm" }),
    );
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    const request = fetchMock.mock.calls[0][0];
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/cooks/cookings");
    expect(await request.clone().json()).toEqual({
      ...PARAMETERS,
      day: localToday(),
      rating: 4,
      notes: "Wrap at the stall",
    });
  });

  it("sends null for No rating and for emptied notes", async () => {
    const fetchMock = stubApi();
    renderWithProviders(
      <CookedAgainDialog
        cook={parametrized({ notes: "x", rating: 3 })}
        open
        onClose={vi.fn()}
      />,
    );
    await userEvent.clear(screen.getByLabelText("Notes"));
    await userEvent.click(screen.getByLabelText("No rating"));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(await fetchMock.mock.calls[0][0].clone().json()).toEqual({
      ...PARAMETERS,
      day: localToday(),
      rating: null,
      notes: null,
    });
  });

  it('sends a null rating when "No rating" is chosen', async () => {
    const fetchMock = stubApi();
    renderWithProviders(
      <CookedAgainDialog
        cook={parametrized({ rating: 4 })}
        open
        onClose={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByLabelText("No rating"));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const request = fetchMock.mock.calls[0][0];
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/cooks/cookings");
    const body = (await request.clone().json()) as { rating: number | null };
    expect(body.rating).toBeNull();
  });

  it("sends nothing on cancel", async () => {
    const fetchMock = stubApi();
    const onClose = vi.fn();
    renderWithProviders(
      <CookedAgainDialog cook={parametrized()} open onClose={onClose} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
