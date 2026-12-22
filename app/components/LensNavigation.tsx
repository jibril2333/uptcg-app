"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { GlassSurface } from "./GlassSurface";

/** Movement in pixels before a press counts as dragging the lens. */
const DRAG_THRESHOLD = 6;
const JELLY = "cubic-bezier(.3, .7, .3, 1)";

/**
 * A list of links with one glass lens marking the current page. Pressing lifts
 * the lens above the labels, it follows the finger, and releasing opens the
 * link it stopped on. Plain clicks and the keyboard use the links as usual.
 */
export function LensNavigation({ activeKey, children, className, label, minimizes = false }: {
  activeKey: string;
  children: ReactNode;
  className: string;
  label: string;
  minimizes?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const nav = root.current;
    const marker = lens.current;
    if (!nav || !marker) return;
    const links = () => [...nav.querySelectorAll<HTMLAnchorElement>("a")];
    const current = () => nav.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
    let pressed: HTMLAnchorElement | null = null;
    let target: HTMLAnchorElement | null = null;
    let origin = { x: 0, y: 0 };
    let dragged = false;
    let settle = 0;
    let last = { x: 0, y: 0, time: 0 };
    const still = matchMedia("(prefers-reduced-motion: reduce)");

    /** A lens on its way to another link stretches along its path, then settles. */
    const travel = (link: HTMLAnchorElement | null) => {
      if (!link || still.matches) return;
      const dx = Math.abs(link.offsetLeft - Number.parseFloat(marker.style.getPropertyValue("--lens-x") || "0"));
      const dy = Math.abs(link.offsetTop - Number.parseFloat(marker.style.getPropertyValue("--lens-y") || "0"));
      const distance = Math.hypot(dx, dy);
      if (distance < 4) return;
      const stretch = Math.min(0.3, 0.1 + distance / 900);
      const flat = 1 - stretch * 0.45;
      marker.animate(
        [{ scale: "1 1" }, { scale: dx > dy ? `${1 + stretch} ${flat}` : `${flat} ${1 + stretch}`, offset: 0.32 }, { scale: "1 1" }],
        { duration: 480, easing: JELLY },
      );
    };
    const magnify = (link: HTMLAnchorElement | null) => {
      for (const item of links()) item.toggleAttribute("data-magnified", item === link);
    };

    const place = (link: HTMLAnchorElement | null, offset = { x: 0, y: 0 }) => {
      if (!link) return;
      marker.style.width = `${link.offsetWidth}px`;
      marker.style.height = `${link.offsetHeight}px`;
      marker.style.setProperty("--lens-x", `${link.offsetLeft + offset.x}px`);
      marker.style.setProperty("--lens-y", `${link.offsetTop + offset.y}px`);
    };
    const nearest = (event: PointerEvent) => links().reduce<HTMLAnchorElement | null>((best, link) => {
      const distance = (item: HTMLAnchorElement) => {
        const box = item.getBoundingClientRect();
        return Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
      };
      return !best || distance(link) < distance(best) ? link : best;
    }, null);
    const lift = () => { window.clearTimeout(settle); marker.dataset.lifted = "true"; };
    const rest = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => { delete marker.dataset.lifted; magnify(null); }, 260);
    };

    const press = (event: PointerEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (nav.hasAttribute("data-minimized")) return;
      pressed = target = link;
      origin = { x: event.clientX, y: event.clientY };
      last = { ...origin, time: event.timeStamp };
      dragged = false;
      lift();
      travel(link);
      place(link);
      magnify(link);
    };
    const drag = (event: PointerEvent) => {
      if (!pressed) return;
      if (!dragged && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < DRAG_THRESHOLD) return;
      dragged = true;
      marker.dataset.dragging = "true";
      target = nearest(event) ?? target;
      magnify(target);
      // Speed in pixels per millisecond: a fast lens is long and thin.
      const elapsed = Math.max(1, event.timeStamp - last.time);
      const speed = { x: Math.abs(event.clientX - last.x) / elapsed, y: Math.abs(event.clientY - last.y) / elapsed };
      last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      const stretch = Math.min(0.2, Math.max(speed.x, speed.y) * 0.12);
      const flat = 1 - stretch * 0.5;
      marker.style.scale = still.matches ? "" : speed.x > speed.y ? `${1 + stretch} ${flat}` : `${flat} ${1 + stretch}`;
      const all = links();
      const first = all[0];
      const end = all[all.length - 1];
      if (!first || !end) return;
      const bounds = nav.getBoundingClientRect();
      const along = (pointer: number, size: number, from: number, to: number) => Math.max(from, Math.min(to, pointer - size / 2));
      marker.style.setProperty("--lens-x", `${along(event.clientX - bounds.left, marker.offsetWidth, first.offsetLeft, end.offsetLeft)}px`);
      marker.style.setProperty("--lens-y", `${along(event.clientY - bounds.top, marker.offsetHeight, first.offsetTop, end.offsetTop)}px`);
    };
    const release = (event: PointerEvent) => {
      if (!pressed) return;
      const link = event.type === "pointerup" ? target : current();
      const openLink = dragged && event.type === "pointerup" && link && link !== pressed;
      delete marker.dataset.dragging;
      marker.style.scale = "";
      place(link);
      pressed = null;
      rest();
      if (openLink) link.click();
    };
    // The browser clicks the link a drag started on; only the last one counts.
    const click = (event: MouseEvent) => {
      if (nav.hasAttribute("data-minimized")) {
        event.preventDefault();
        event.stopPropagation();
        nav.removeAttribute("data-minimized");
        return;
      }
      if (dragged && event.isTrusted) {
        const link = event.target instanceof Element ? event.target.closest("a") : null;
        if (link !== target) { event.preventDefault(); event.stopPropagation(); }
        dragged = false;
      }
    };

    const observer = new ResizeObserver(() => { if (!pressed) place(current()); });
    observer.observe(nav);
    if (marker.style.width) travel(current());
    place(current());
    // The page changed while the lens was still up: it has to come down here,
    // because the timer of the previous page is gone.
    if (marker.dataset.lifted) rest();
    nav.addEventListener("pointerdown", press);
    window.addEventListener("pointermove", drag, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    nav.addEventListener("click", click, true);
    return () => {
      observer.disconnect();
      window.clearTimeout(settle);
      nav.removeEventListener("pointerdown", press);
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      nav.removeEventListener("click", click, true);
    };
  }, [activeKey]);

  // The tab bar shrinks to the current page while reading down, and returns on
  // the way up.
  useEffect(() => {
    const nav = root.current;
    if (!minimizes || !nav) return;
    let previous = window.scrollY;
    const scroll = () => {
      const position = window.scrollY;
      if (Math.abs(position - previous) < 12) return;
      nav.toggleAttribute("data-minimized", position > previous && position > 120);
      previous = position;
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      nav.removeAttribute("data-minimized");
    };
  }, [activeKey, minimizes]);

  return (
    <nav ref={root} className={`lens-navigation ${className}`} aria-label={label}>
      <GlassSurface variant="clear"><span ref={lens} className="lens" aria-hidden="true" /></GlassSurface>
      {children}
    </nav>
  );
}
