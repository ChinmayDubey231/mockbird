"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Calls `tick` every `ms` while `ref` is on screen and the tab is in the
 * foreground, and not at all under prefers-reduced-motion. The landing page's
 * live figures used plain intervals, which re-rendered them several times a
 * second for as long as the page stayed open, scrolled away or not.
 */
export function useVisibleInterval(ref: RefObject<Element>, tick: () => void, ms: number) {
  const latest = useRef(tick);
  useEffect(() => {
    latest.current = tick;
  }, [tick]);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let id: number | undefined;
    let onScreen = false;
    const sync = () => {
      const run = onScreen && document.visibilityState === "visible";
      if (run && id === undefined) {
        id = window.setInterval(() => latest.current(), ms);
      } else if (!run && id !== undefined) {
        window.clearInterval(id);
        id = undefined;
      }
    };

    // No IntersectionObserver: treat the figure as always visible.
    if (!("IntersectionObserver" in window)) {
      onScreen = true;
      sync();
      return () => window.clearInterval(id);
    }

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.clearInterval(id);
    };
  }, [ref, ms]);
}
