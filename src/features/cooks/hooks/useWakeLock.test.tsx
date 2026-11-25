import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWakeLock } from "./useWakeLock";

class FakeSentinel extends EventTarget {
  released = false;
  release = vi.fn(() => {
    if (!this.released) {
      this.released = true;
      this.dispatchEvent(new Event("release"));
    }
    return Promise.resolve();
  });
  /** The browser drops the lock, e.g. when the document is hidden. */
  drop() {
    void this.release();
  }
}

type Outcome = "grant" | "refuse" | "pending";

/** Installs a fake `navigator.wakeLock`; `outcomes` are consumed per request, then `grant`. */
function installWakeLock(outcomes: Outcome[] = []) {
  const sentinels: FakeSentinel[] = [];
  const pending: ((outcome: "grant" | "refuse") => void)[] = [];
  const request = vi.fn((type: string) => {
    void type;
    const outcome = outcomes.shift() ?? "grant";
    const settle = (kind: "grant" | "refuse") => {
      if (kind === "refuse") {
        return Promise.reject(new DOMException("denied", "NotAllowedError"));
      }
      const sentinel = new FakeSentinel();
      sentinels.push(sentinel);
      return Promise.resolve(sentinel);
    };
    if (outcome === "pending") {
      return new Promise<FakeSentinel>((resolve, reject) => {
        pending.push((kind) => {
          void settle(kind).then(resolve, reject);
        });
      });
    }
    return settle(outcome);
  });
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: { request },
  });
  return { request, sentinels, pending, outcomes };
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

function pointer(type: "pointerdown" | "pointerup", pointerType: string) {
  const event = new Event(type);
  Object.defineProperty(event, "pointerType", { value: pointerType });
  return event;
}

function mount() {
  return renderHook(() => useWakeLock(), { wrapper: StrictMode });
}

const live = (sentinels: FakeSentinel[]) =>
  sentinels.filter((s) => !s.released);

afterEach(() => {
  Reflect.deleteProperty(navigator, "wakeLock");
  Reflect.deleteProperty(document, "visibilityState");
});

describe("useWakeLock", () => {
  it("is unsupported without navigator.wakeLock", () => {
    const { result } = mount();
    expect(result.current.state).toBe("unsupported");
  });

  it("requests a screen lock on mount and becomes active", async () => {
    const { request, sentinels } = installWakeLock();
    const { result } = mount();
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    expect(request).toHaveBeenCalledWith("screen");
    // StrictMode mounts twice: only one sentinel may stay held.
    expect(live(sentinels)).toHaveLength(1);
  });

  it("requests again when the sentinel is released while visible", async () => {
    const { request, sentinels } = installWakeLock();
    const { result } = mount();
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    const before = request.mock.calls.length;
    act(() => live(sentinels)[0].drop());
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(before + 1));
    await vi.waitFor(() => expect(live(sentinels)).toHaveLength(1));
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
  });

  it("does not request on a release while the page is hidden, then does when visible", async () => {
    const { request, sentinels } = installWakeLock();
    const { result } = mount();
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    const before = request.mock.calls.length;
    setVisibility("hidden");
    act(() => live(sentinels)[0].drop());
    setVisibility("hidden");
    expect(request).toHaveBeenCalledTimes(before);
    setVisibility("visible");
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(before + 1));
    await vi.waitFor(() => expect(live(sentinels)).toHaveLength(1));
  });

  it("does not stack requests while one is pending", async () => {
    const { request, pending, sentinels, outcomes } = installWakeLock();
    const { result } = mount();
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    request.mockClear();
    outcomes.push("pending");
    act(() => live(sentinels)[0].drop());
    expect(request).toHaveBeenCalledTimes(1);
    act(() => {
      setVisibility("visible");
      setVisibility("visible");
    });
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending[0]("grant");
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    expect(request).toHaveBeenCalledTimes(1);
    expect(live(sentinels)).toHaveLength(1);
  });

  it("waits for a tap after a refusal, then requests again", async () => {
    const { request, sentinels } = installWakeLock(["refuse", "refuse"]);
    const { result } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    // StrictMode's first request was refused too: settle on the counted calls.
    request.mockClear();
    act(() => {
      document.dispatchEvent(pointer("pointerdown", "mouse"));
    });
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    expect(request).toHaveBeenCalledTimes(1);
    expect(live(sentinels)).toHaveLength(1);
    // The listener is gone: another tap requests nothing.
    document.dispatchEvent(pointer("pointerdown", "mouse"));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("also accepts a key press as the tap", async () => {
    installWakeLock(["refuse", "refuse"]);
    const { result } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    act(() => {
      document.dispatchEvent(new Event("keydown"));
    });
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
  });

  it("is unavailable when the request after a tap is refused too", async () => {
    installWakeLock(["refuse", "refuse", "refuse"]);
    const { result } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    act(() => {
      document.dispatchEvent(pointer("pointerdown", "mouse"));
    });
    await vi.waitFor(() => expect(result.current.state).toBe("unavailable"));
  });

  async function reachUnavailable(outcomes: Outcome[]) {
    const wake = installWakeLock(outcomes);
    const states: string[] = [];
    const hook = renderHook(
      () => {
        const value = useWakeLock();
        states.push(value.state);
        return value;
      },
      { wrapper: StrictMode },
    );
    await vi.waitFor(() =>
      expect(hook.result.current.state).toBe("waiting-for-tap"),
    );
    act(() => {
      document.dispatchEvent(pointer("pointerdown", "mouse"));
    });
    await vi.waitFor(() =>
      expect(hook.result.current.state).toBe("unavailable"),
    );
    wake.request.mockClear();
    return { ...wake, ...hook, states, from: states.length };
  }

  it("stays unavailable when refused again after coming back", async () => {
    const { request, outcomes, result, states, from } = await reachUnavailable([
      "refuse",
      "refuse",
      "refuse",
    ]);
    outcomes.push("refuse");
    act(() => setVisibility("hidden"));
    act(() => setVisibility("visible"));
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(result.current.state).toBe("unavailable");
    expect(states.slice(from).every((s) => s === "unavailable")).toBe(true);
  });

  it("ends unavailable when toggled off and on during a silent request that is refused", async () => {
    const { request, outcomes, pending, result } = await reachUnavailable([
      "refuse",
      "refuse",
      "refuse",
    ]);
    outcomes.push("pending");
    act(() => setVisibility("visible"));
    expect(request).toHaveBeenCalledTimes(1);
    act(() => result.current.setOn(false));
    expect(result.current.state).toBe("off");
    act(() => result.current.setOn(true));
    await act(async () => {
      pending[0]("refuse");
      await Promise.resolve();
    });
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(result.current.state).toBe("unavailable");
  });

  it("ends active when toggled off and on during a silent request that is granted", async () => {
    const { outcomes, pending, result } = await reachUnavailable([
      "refuse",
      "refuse",
      "refuse",
    ]);
    outcomes.push("pending");
    act(() => setVisibility("visible"));
    act(() => result.current.setOn(false));
    act(() => result.current.setOn(true));
    await act(async () => {
      pending[0]("grant");
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
  });

  it("releases a silent grant that arrives while toggled off", async () => {
    const { outcomes, pending, sentinels, result } = await reachUnavailable([
      "refuse",
      "refuse",
      "refuse",
    ]);
    outcomes.push("pending");
    act(() => setVisibility("visible"));
    act(() => result.current.setOn(false));
    await act(async () => {
      pending[0]("grant");
      await Promise.resolve();
    });
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(result.current.state).toBe("off");
    expect(live(sentinels)).toHaveLength(0);
  });

  it("becomes active when granted after coming back", async () => {
    const { request, result, states, from } = await reachUnavailable([
      "refuse",
      "refuse",
      "refuse",
    ]);
    act(() => setVisibility("visible"));
    expect(request).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    const after = new Set(states.slice(from));
    expect(after.has("requesting")).toBe(false);
    expect(after.has("waiting-for-tap")).toBe(false);
  });

  it("accepts a touch pointerup alone as the tap", async () => {
    const { request } = installWakeLock(["refuse", "refuse"]);
    const { result } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    request.mockClear();
    act(() => {
      document.dispatchEvent(pointer("pointerup", "touch"));
    });
    expect(request).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
  });

  it("makes one request for a touch pointerdown followed by a pointerup", async () => {
    const { request } = installWakeLock(["refuse", "refuse", "pending"]);
    const { result } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    request.mockClear();
    act(() => {
      document.dispatchEvent(pointer("pointerdown", "touch"));
    });
    expect(request).not.toHaveBeenCalled();
    act(() => {
      document.dispatchEvent(pointer("pointerup", "touch"));
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("requests on a mouse pointerdown and ignores a mouse pointerup", async () => {
    const { request } = installWakeLock(["refuse", "refuse", "pending"]);
    const { result } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    request.mockClear();
    act(() => {
      document.dispatchEvent(pointer("pointerup", "mouse"));
    });
    expect(request).not.toHaveBeenCalled();
    act(() => {
      document.dispatchEvent(pointer("pointerdown", "mouse"));
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("drops the tap listeners on unmount from waiting-for-tap", async () => {
    const { request } = installWakeLock(["refuse", "refuse"]);
    const { result, unmount } = mount();
    await vi.waitFor(() =>
      expect(result.current.state).toBe("waiting-for-tap"),
    );
    unmount();
    request.mockClear();
    document.dispatchEvent(pointer("pointerdown", "mouse"));
    document.dispatchEvent(pointer("pointerup", "touch"));
    document.dispatchEvent(new Event("keydown"));
    expect(request).not.toHaveBeenCalled();
  });

  it("releases the sentinel when switched off and asks again when switched on", async () => {
    const { request, sentinels } = installWakeLock();
    const { result } = mount();
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    const held = live(sentinels)[0];
    act(() => result.current.setOn(false));
    expect(held.release).toHaveBeenCalled();
    expect(result.current.state).toBe("off");
    const before = request.mock.calls.length;
    setVisibility("visible");
    expect(request).toHaveBeenCalledTimes(before);
    // The click handler itself makes the request.
    act(() => result.current.setOn(true));
    expect(request).toHaveBeenCalledTimes(before + 1);
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    expect(live(sentinels)).toHaveLength(1);
  });

  it("releases a request that resolves after unmount", async () => {
    const { pending, sentinels } = installWakeLock(["pending", "pending"]);
    const { unmount } = mount();
    unmount();
    await act(async () => {
      pending.forEach((settle) => settle("grant"));
      await Promise.resolve();
    });
    expect(sentinels.length).toBeGreaterThan(0);
    expect(live(sentinels)).toHaveLength(0);
  });

  it("releases the sentinel and drops the listeners on unmount", async () => {
    const { request, sentinels } = installWakeLock();
    const { result, unmount } = mount();
    await vi.waitFor(() => expect(result.current.state).toBe("active"));
    unmount();
    expect(live(sentinels)).toHaveLength(0);
    const before = request.mock.calls.length;
    setVisibility("visible");
    document.dispatchEvent(pointer("pointerdown", "mouse"));
    expect(request).toHaveBeenCalledTimes(before);
  });
});
