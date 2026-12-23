"use client";

import { useEffect } from "react";
import { scrollChange, type Place } from "./keep-place";

const ITEMS = ".card, .series-choice, .deck-card, .release-product, .group .row";

/** Lower edge of what covers the top of the page. */
function ceiling() {
  return Math.max(0, document.querySelector(".toolbar")?.getBoundingClientRect().bottom ?? 0);
}

/**
 * Opening or closing a folding phone, or turning any phone, changes the number
 * of columns. The item at the top of the screen stays there.
 */
export function KeepPlace() {
  useEffect(() => {
    let width = window.innerWidth;
    let kept: { item: Element; place: Place } | null = null;
    let restoredAt = -1;
    let timer = 0;

    const remember = () => {
      // The page moved with the new width, or because of the line below, not by hand.
      if (window.innerWidth !== width || Math.abs(window.scrollY - restoredAt) < 2) return;
      restoredAt = -1;
      const top = ceiling();
      const items = [...document.querySelectorAll(ITEMS)];
      const index = items.findIndex((item) => {
        const box = item.getBoundingClientRect();
        return box.height > 0 && box.top + box.height / 2 > top;
      });
      // Before the first item the page is at its beginning and stays there.
      kept = index > 0 ? { item: items[index], place: { offset: items[index].getBoundingClientRect().top - top } } : null;
    };
    const scrolled = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(remember, 120);
    };
    const restore = () => {
      if (!kept?.item.isConnected) return;
      const change = scrollChange(kept.place, kept.item.getBoundingClientRect().top, ceiling());
      if (Math.abs(change) >= 1) window.scrollBy({ top: change, behavior: "instant" });
      restoredAt = window.scrollY;
    };
    const resized = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      restore();
      // The bar at the top may only now have reached its new place.
      requestAnimationFrame(restore);
    };

    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("resize", resized);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("resize", resized);
    };
  }, []);
  return null;
}
