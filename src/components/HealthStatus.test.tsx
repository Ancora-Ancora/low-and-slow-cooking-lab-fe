import { cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HealthStatus } from "./HealthStatus";

function renderStatus() {
  render(
    <StrictMode>
      <HealthStatus />
    </StrictMode>,
  );
}

describe("HealthStatus", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the checking state while the request is pending", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    renderStatus();
    expect(screen.getByRole("status")).toHaveTextContent(/^Checking backend…$/);
  });

  it("shows that the backend is up", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ status: "ok" }))),
    );
    renderStatus();
    expect(await screen.findByText("Backend is up")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/^Backend is up$/);
  });

  it("shows the error detail on an HTTP 500", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("boom", { status: 500 }))),
    );
    renderStatus();
    expect(
      await screen.findByText("Backend error: HTTP 500"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows unreachable when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    renderStatus();
    expect(
      await screen.findByText("Backend is unreachable"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows unreachable on a 502", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 502 }))),
    );
    renderStatus();
    expect(
      await screen.findByText("Backend is unreachable"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
