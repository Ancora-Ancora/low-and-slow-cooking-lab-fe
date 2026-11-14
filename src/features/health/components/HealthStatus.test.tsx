import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { stubFetch } from "../../../test/fetch";
import { renderWithProviders } from "../../../test/render";
import { HealthStatus } from "./HealthStatus";

function renderStatus() {
  renderWithProviders(<HealthStatus />);
}

describe("HealthStatus", () => {
  it("shows the checking state while the request is pending", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    renderStatus();
    expect(screen.getByRole("status")).toHaveTextContent(/^Checking backend…$/);
  });

  it("shows that the backend is up", async () => {
    stubFetch(Response.json({ status: "ok" }));
    renderStatus();
    expect(await screen.findByText("Backend is up")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/^Backend is up$/);
  });

  it("shows the error detail on an HTTP 500", async () => {
    stubFetch(new Response("boom", { status: 500 }));
    renderStatus();
    expect(
      await screen.findByText("Backend error: HTTP 500"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      /^Backend error: HTTP 500$/,
    );
  });

  it("shows unreachable when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    renderStatus();
    expect(
      await screen.findByText("Backend is unreachable"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      /^Backend is unreachable$/,
    );
  });

  it("shows unreachable on a 502", async () => {
    stubFetch(new Response("", { status: 502 }));
    renderStatus();
    expect(
      await screen.findByText("Backend is unreachable"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      /^Backend is unreachable$/,
    );
  });
});
