import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebounced } from "./useDebounced";

describe("useDebounced", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("follows the value only after it has been still for the delay", async () => {
    const { result, rerender } = renderHook(({ v }) => useDebounced(v, 300), {
      initialProps: { v: "a" },
    });
    rerender({ v: "ab" });
    await act(() => vi.advanceTimersByTimeAsync(299));
    expect(result.current).toBe("a");
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current).toBe("ab");
  });
});
