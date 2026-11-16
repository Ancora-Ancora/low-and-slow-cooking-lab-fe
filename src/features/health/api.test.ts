import { afterEach, describe, expect, it, vi } from "vitest";
import { stubFetch, stubFetchHanging } from "../../test/fetch";
import { checkHealth, HEALTH_TIMEOUT_MS } from "./api";

describe("checkHealth", () => {
  afterEach(() => vi.useRealTimers());

  it("returns up for 200 with status ok", async () => {
    const fetchMock = stubFetch(
      new Response('{"status":"ok"}', { status: 200 }),
    );
    await expect(checkHealth()).resolves.toEqual({ kind: "up" });
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(new URL(request.url).pathname).toBe("/api/health");
    expect(request.headers.get("Accept")).toBe("application/json");
  });

  it.each([404, 500, 501, 505])(
    "returns an error with the status for %i",
    async (status) => {
      stubFetch(new Response("", { status }));
      await expect(checkHealth()).resolves.toEqual({
        kind: "error",
        detail: `HTTP ${status}`,
      });
    },
  );

  it.each([502, 503, 504])("returns unreachable for %i", async (status) => {
    stubFetch(new Response("", { status }));
    await expect(checkHealth()).resolves.toEqual({ kind: "unreachable" });
  });

  it("returns unreachable when fetch rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );
    await expect(checkHealth()).resolves.toEqual({ kind: "unreachable" });
  });

  it("returns Unexpected response for 204 No Content", async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(checkHealth()).resolves.toEqual({
      kind: "error",
      detail: "Unexpected response",
    });
  });

  it.each(['{"status":"down"}', "null", "[]", "{}", "<html>"])(
    "returns Unexpected response for 200 with body %s",
    async (body) => {
      stubFetch(new Response(body, { status: 200 }));
      await expect(checkHealth()).resolves.toEqual({
        kind: "error",
        detail: "Unexpected response",
      });
    },
  );

  it("returns unreachable when no response arrives within HEALTH_TIMEOUT_MS", async () => {
    vi.useFakeTimers();
    stubFetchHanging();
    const result = checkHealth();
    await vi.advanceTimersByTimeAsync(HEALTH_TIMEOUT_MS);
    await expect(result).resolves.toEqual({ kind: "unreachable" });
  });

  it("leaves no timer running after a response", async () => {
    vi.useFakeTimers();
    stubFetch(new Response('{"status":"ok"}', { status: 200 }));
    await expect(checkHealth()).resolves.toEqual({ kind: "up" });
    expect(vi.getTimerCount()).toBe(0);
  });
});
