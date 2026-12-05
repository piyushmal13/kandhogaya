import { useEffect, useRef } from "react";

/**
 * Visibility-aware polling interval hook.
 * Pauses background timer ticks when the browser tab is hidden so 10,000+ open tabs
 * do not hammer API endpoints while inactive.
 */
export function useVisibilityInterval(
  callback: () => void | Promise<void>,
  intervalMs: number,
  options?: { runOnMount?: boolean; minFocusGapMs?: number }
): void {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  const lastRunRef = useRef(0);
  const runOnMount = options?.runOnMount ?? true;
  const minFocusGapMs = options?.minFocusGapMs ?? 15_000;

  useEffect(() => {
    const invoke = () => {
      lastRunRef.current = Date.now();
      void cbRef.current();
    };

    if (runOnMount && (typeof document === "undefined" || document.visibilityState === "visible")) {
      invoke();
    }

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      invoke();
    }, intervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (Date.now() - lastRunRef.current >= minFocusGapMs) {
          invoke();
        }
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      window.clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }, [intervalMs, runOnMount, minFocusGapMs]);
}
