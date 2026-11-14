import { vi } from "vitest";

/** Stub global fetch to resolve with `response`; returns the mock. */
export function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
