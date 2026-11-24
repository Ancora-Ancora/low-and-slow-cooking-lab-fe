import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { stubFetch } from "../test/fetch";
import { meFixture } from "../test/me";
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

  test("a network failure of useMe shows the unreachable page", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    expect(await screen.findByText("Service unreachable")).toBeInTheDocument();
  });

  test("a 502 of /api/me while online shows the unreachable page", async () => {
    setOnline(true);
    stubFetch(new Response(null, { status: 502 }));
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    expect(await screen.findByText("Service unreachable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("content")).toBeNull();
    expect(screen.queryByText("You're offline")).toBeNull();
  });

  test("retry after a 502 shows the page once the backend answers", async () => {
    setOnline(true);
    let up = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          up ? Response.json(meFixture()) : new Response(null, { status: 502 }),
        ),
      ),
    );
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    await screen.findByText("Service unreachable");
    up = true;
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("content")).toBeInTheDocument();
    expect(screen.queryByText("Service unreachable")).toBeNull();
  });

  test("Retry is disabled while /api/me is asked again", async () => {
    setOnline(true);
    let hang = false;
    const answers: ((response: Response) => void)[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        hang
          ? new Promise<Response>((resolve) => answers.push(resolve))
          : Promise.resolve(new Response(null, { status: 502 })),
      ),
    );
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    await screen.findByText("Service unreachable");
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
    hang = true;
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByRole("button", { name: "Retry" })).toBeDisabled();
    expect(screen.getByText("Service unreachable")).toBeInTheDocument();
    await vi.waitFor(() => expect(answers.length).toBeGreaterThan(0));
    for (const answer of answers) answer(Response.json(meFixture()));
    expect(await screen.findByText("content")).toBeInTheDocument();
  });

  test("a 502 while the device is offline keeps the offline text", () => {
    setOnline(false);
    stubFetch(new Response(null, { status: 502 }));
    renderWithProviders(
      <OfflineGate>
        <p>content</p>
      </OfflineGate>,
    );
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.queryByText("Service unreachable")).toBeNull();
  });
});
