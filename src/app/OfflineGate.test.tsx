import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { stubFetch } from "../test/fetch";
import { renderWithProviders } from "../test/render";
import { OfflineGate } from "./OfflineGate";

function setOnline(value: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
}

const me = () =>
  new Response(JSON.stringify({ display_name: "Ada", language: "en" }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

describe("OfflineGate", () => {
  test("open the app offline", () => {
    setOnline(false);
    stubFetch(me());
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("content")).toBeNull();
  });

  test("retry shows the page once online", async () => {
    setOnline(false);
    stubFetch(me());
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    setOnline(true);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("content")).toBeInTheDocument();
    expect(screen.queryByText("You're offline")).toBeNull();
  });

  test("the offline event shows the page, the online event hides it", async () => {
    setOnline(true);
    stubFetch(me());
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    expect(await screen.findByText("content")).toBeInTheDocument();
    setOnline(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(await screen.findByText("content")).toBeInTheDocument();
  });

  test("a network failure of useMe shows the offline page", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    expect(await screen.findByText("You're offline")).toBeInTheDocument();
  });
});
