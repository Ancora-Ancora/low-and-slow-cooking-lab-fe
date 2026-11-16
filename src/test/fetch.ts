import { vi } from "vitest";

/** Stub global fetch to resolve with `response`; returns the mock. */
export function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/**
 * Stub global fetch with a request that never resolves and rejects with the
 * signal's reason when the Request's signal aborts; returns the mock.
 */
export function stubFetchHanging() {
  const fetchMock = vi.fn(
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal.addEventListener("abort", () =>
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- signal.reason is typed `any`; it is the abort reason, which real fetch rejects with
          reject(request.signal.reason),
        );
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
