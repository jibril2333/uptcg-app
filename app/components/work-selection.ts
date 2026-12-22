"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { UaWork } from "../cards/CardCatalog";
import { rememberCover } from "./cover-morph";

const OPENED_HERE = "uptcgOpenedWork";

/**
 * The work shown by a catalogue, kept in the address. Opening one adds a
 * history entry, so the back gesture returns to the list where it was left.
 */
export function useSelectedWork(works: UaWork[]) {
  const requested = useSearchParams()?.get("series")?.toUpperCase() ?? "";
  const [code, setCode] = useState(requested);
  const listPosition = useRef<number | null>(null);

  useEffect(() => { setCode(requested); }, [requested]);
  useEffect(() => {
    const read = () => setCode(new URLSearchParams(window.location.search).get("series")?.toUpperCase() ?? "");
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  useLayoutEffect(() => {
    if (code || listPosition.current === null) return;
    window.scrollTo(0, listPosition.current);
    listPosition.current = null;
  }, [code]);

  const open = useCallback((work: UaWork, tile?: Element | null) => {
    rememberCover(tile, work.code);
    listPosition.current = window.scrollY;
    // The names are the router's own; it restores the same place after a reload.
    window.history.replaceState({ ...window.history.state, __vinext_scrollX: 0, __vinext_scrollY: window.scrollY }, "");
    const url = new URL(window.location.href);
    url.searchParams.set("series", work.code);
    window.history.pushState({ [OPENED_HERE]: true }, "", url);
    flushSync(() => setCode(work.code));
    window.scrollTo(0, 0);
  }, []);

  const close = useCallback((cover?: Element | null) => {
    rememberCover(cover, code);
    if (window.history.state?.[OPENED_HERE]) { window.history.back(); return; }
    const url = new URL(window.location.href);
    url.searchParams.delete("series");
    window.history.replaceState({}, "", url);
    flushSync(() => setCode(""));
    window.scrollTo(0, 0);
  }, [code]);

  return { close, open, work: works.find((work) => work.code === code) };
}
