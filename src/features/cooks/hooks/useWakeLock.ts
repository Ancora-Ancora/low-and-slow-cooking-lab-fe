import { useCallback, useEffect, useRef, useState } from "react";

export type WakeLockState =
  | "unsupported"
  | "requesting"
  | "active"
  | "waiting-for-tap"
  | "unavailable"
  | "off";

// Activation-triggering events: a mouse `pointerdown`, a touch or pen
// `pointerup` (a touch `pointerdown` grants none), and `keydown`.
const TAP_EVENTS = ["pointerdown", "pointerup", "keydown"] as const;

type Controller = { setOn: (on: boolean) => void; dispose: () => void };

/**
 * One screen lock for the lifetime of a mount (design D10). The browser drops
 * the lock when the page is hidden and never takes it back, so this asks again
 * on `release` and on `visibilitychange`. WebKit wants a user activation, so a
 * refused first request waits for one tap or key press, and the toggle's click
 * handler makes its request itself.
 */
function createController(
  lock: WakeLock,
  setState: (state: WakeLockState) => void,
): Controller {
  let disposed = false;
  let off = false;
  let pending = false;
  let sentinel: WakeLockSentinel | null = null;
  let current: WakeLockState | null = null;

  function set(state: WakeLockState) {
    current = state;
    if (!disposed) setState(state);
  }

  function stopWaitingForTap() {
    for (const type of TAP_EVENTS) document.removeEventListener(type, onTap);
  }

  function waitForTap() {
    // The same function object is not added twice.
    for (const type of TAP_EVENTS) document.addEventListener(type, onTap);
    set("waiting-for-tap");
  }

  function onTap(event: Event) {
    const { pointerType } = event as PointerEvent;
    if (event.type === "pointerdown" && pointerType !== "mouse") return;
    if (event.type === "pointerup" && pointerType === "mouse") return;
    if (pending) return;
    stopWaitingForTap();
    void request(true);
  }

  function onRelease() {
    sentinel = null;
    if (document.visibilityState === "visible") void request(false);
  }

  function onVisibility() {
    if (document.visibilityState === "visible") void request(false);
  }

  async function request(afterTap: boolean) {
    if (disposed || off || pending || sentinel) return;
    pending = true;
    // A retry on its own from `unavailable` stays silent, so the toggle does
    // not flicker (design H7); the toggle's own tap request is not silent.
    const silent = !afterTap && current === "unavailable";
    if (!silent) set("requesting");
    try {
      const granted = await lock.request("screen");
      pending = false;
      if (disposed || off) {
        void granted.release();
        return;
      }
      stopWaitingForTap();
      sentinel = granted;
      granted.addEventListener("release", onRelease);
      set("active");
    } catch {
      // Any refusal means "not held" (research note 2026-11-19 §5).
      pending = false;
      if (disposed || off) return;
      if (silent) {
        // A toggle tap absorbed by this request ends here, not in `off`.
        if (current !== "unavailable") set("unavailable");
        return;
      }
      if (afterTap) {
        stopWaitingForTap();
        set("unavailable");
      } else {
        waitForTap();
      }
    }
  }

  function releaseSentinel() {
    const held = sentinel;
    sentinel = null;
    if (held) {
      held.removeEventListener("release", onRelease);
      void held.release();
    }
  }

  document.addEventListener("visibilitychange", onVisibility);
  void request(false);

  return {
    setOn(on) {
      if (disposed) return;
      if (on) {
        off = false;
        void request(true);
      } else {
        off = true;
        stopWaitingForTap();
        releaseSentinel();
        set("off");
      }
    },
    dispose() {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      stopWaitingForTap();
      releaseSentinel();
    },
  };
}

/** Keeps the screen awake while the component using it is mounted. */
export function useWakeLock(): {
  state: WakeLockState;
  setOn: (on: boolean) => void;
} {
  const [state, setState] = useState<WakeLockState>(() =>
    "wakeLock" in navigator ? "requesting" : "unsupported",
  );
  const controller = useRef<Controller | null>(null);

  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    const current = createController(navigator.wakeLock, setState);
    controller.current = current;
    return () => {
      current.dispose();
      controller.current = null;
    };
  }, []);

  const setOn = useCallback((on: boolean) => {
    controller.current?.setOn(on);
  }, []);

  return { state, setOn };
}
