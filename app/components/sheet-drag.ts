import { useEffect, type RefObject } from "react";

const DISMISS_DISTANCE = 120;
const DISMISS_SPEED = 0.55;
const SWIPE_DISTANCE = 56;
/** Swipes from the edge of the screen belong to the browser. */
const SCREEN_EDGE = 28;

/**
 * Pulls a sheet down with the finger. The gesture starts anywhere on the sheet
 * as long as its content is at the top; otherwise the content scrolls.
 */
export function useSheetDrag(target: RefObject<HTMLElement | null>, onDismiss: () => void) {
  useEffect(() => {
    const sheet = target.current;
    if (!sheet) return;
    let start: { x: number; y: number } | null = null;
    let previous = { y: 0, time: 0 };
    let speed = 0;
    let isPulling = false;

    const begin = (event: TouchEvent) => {
      const [touch] = event.touches;
      const scroller = event.target instanceof Element ? event.target.closest(".card-sheet__scroll") : null;
      start = event.touches.length === 1 && (scroller?.scrollTop ?? 0) <= 0 ? { x: touch.clientX, y: touch.clientY } : null;
      previous = { y: touch.clientY, time: event.timeStamp };
      speed = 0;
      isPulling = false;
    };
    const move = (event: TouchEvent) => {
      if (!start) return;
      const [touch] = event.touches;
      const distance = touch.clientY - start.y;
      if (!isPulling) {
        if (Math.abs(distance) < 6 && Math.abs(touch.clientX - start.x) < 6) return;
        if (distance <= 0 || distance < Math.abs(touch.clientX - start.x)) { start = null; return; }
        isPulling = true;
        sheet.style.transition = "none";
      }
      event.preventDefault();
      speed = (touch.clientY - previous.y) / Math.max(1, event.timeStamp - previous.time);
      previous = { y: touch.clientY, time: event.timeStamp };
      sheet.style.translate = `0 ${Math.max(0, distance)}px`;
    };
    const end = () => {
      if (!start || !isPulling) return;
      const distance = previous.y - start.y;
      start = null;
      if (distance > DISMISS_DISTANCE || speed > DISMISS_SPEED) { onDismiss(); return; }
      sheet.style.transition = "translate .2s ease-out";
      sheet.style.translate = "";
    };

    sheet.addEventListener("touchstart", begin, { passive: true });
    sheet.addEventListener("touchmove", move, { passive: false });
    sheet.addEventListener("touchend", end);
    sheet.addEventListener("touchcancel", end);
    return () => {
      sheet.removeEventListener("touchstart", begin);
      sheet.removeEventListener("touchmove", move);
      sheet.removeEventListener("touchend", end);
      sheet.removeEventListener("touchcancel", end);
    };
  }, [onDismiss, target]);
}

/** A swipe to the side with one finger; -1 is to the previous page and 1 to the next. */
export function useSwipe(target: RefObject<HTMLElement | null>, onSwipe: (direction: -1 | 1) => void) {
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    let start: { time: number; x: number; y: number } | null = null;

    const begin = (event: TouchEvent) => {
      const [touch] = event.touches;
      // An enlarged page is moved about with the finger, and a field has its own cursor.
      const isFree = event.touches.length === 1
        && (window.visualViewport?.scale ?? 1) < 1.05
        && touch.clientX > SCREEN_EDGE && touch.clientX < window.innerWidth - SCREEN_EDGE
        && !(event.target instanceof HTMLInputElement);
      start = isFree ? { time: event.timeStamp, x: touch.clientX, y: touch.clientY } : null;
    };
    const end = (event: TouchEvent) => {
      if (!start) return;
      const [touch] = event.changedTouches;
      const distance = touch.clientX - start.x;
      const isSwipe = Math.abs(distance) > SWIPE_DISTANCE
        && Math.abs(distance) > Math.abs(touch.clientY - start.y) * 2
        && event.timeStamp - start.time < 700;
      start = null;
      if (isSwipe) onSwipe(distance < 0 ? 1 : -1);
    };
    const cancel = () => { start = null; };

    element.addEventListener("touchstart", begin, { passive: true });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", cancel);
    return () => {
      element.removeEventListener("touchstart", begin);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", cancel);
    };
  }, [onSwipe, target]);
}
