import { useLayoutEffect, type RefObject } from "react";
import { invalidateScene } from "./scene-lens";
import { morphStart } from "./scene-geometry";

const DURATION = 520;
let origin: { box: DOMRect; code: string; time: number } | null = null;

/** Remembers where a cover is on screen, so the next one can grow out of it. */
export function rememberCover(element: Element | null | undefined, code: string) {
  origin = element ? { box: element.getBoundingClientRect(), code, time: performance.now() } : null;
}

/**
 * Lets a cover start at the place of the one that was opened or closed. The
 * artwork stays in its normal layer, beneath the glass that bends it.
 */
export function useCoverMorph(target: RefObject<HTMLElement | null>, code: string, top?: "page") {
  useLayoutEffect(() => {
    const from = origin;
    const element = target.current;
    if (!element || !from || from.code !== code) return;
    origin = null;
    if (performance.now() - from.time > 2500 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Wait for the scroll position that belongs to the new view; nothing is painted before.
    queueMicrotask(() => {
      const box = element.getBoundingClientRect();
      const place = { left: box.left, top: box.top + (top === "page" ? window.scrollY : 0), width: box.width, height: box.height };
      if (!place.width || !place.height) return;
      element.style.transformOrigin = "0 0";
      element.style.zIndex = "1";
      const motion = element.animate(
        [morphStart(from.box, place, 18), { clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "none" }],
        { duration: DURATION, easing: "cubic-bezier(.32, .72, 0, 1)" },
      );
      invalidateScene(DURATION + 50);
      motion.onfinish = () => { element.style.transformOrigin = element.style.zIndex = ""; };
    });
  }, [code, target, top]);
}
