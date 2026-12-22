"use client";

import { useEffect, useMemo, useState } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { createPriceFinder, totalPrice, type ShopOffer, type ShopPrices } from "./shop-offers";

const requests = new Map<string, Promise<ShopPrices>>();

function loadPrices(workCode: string) {
  let request = requests.get(workCode);
  if (!request) {
    request = fetch(`/api/prices?series=${encodeURIComponent(workCode)}`).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<ShopPrices>;
    });
    requests.set(workCode, request);
    // A failure must not be remembered.
    request.catch(() => requests.delete(workCode));
  }
  return request;
}

export type Prices = {
  find: (card: UaCard) => ShopOffer | null;
  state: "failed" | "loading" | "ready";
  /** Sum over the cards sold by the shop; null without any, and until every work has been read. */
  total: (items: Array<{ card: UaCard; count: number }>) => number | null;
  /** Day in Japan on which the oldest of these prices was read. */
  updatedOn: string;
};

type Loaded = { key: string; prices: ShopPrices[] | null };

/** Prices of one or more works. They arrive after the cards and never hold them up. */
export function usePrices(workCodes: string[]): Prices {
  const key = [...new Set(workCodes)].sort().join(",");
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    Promise.all(key.split(",").map(loadPrices))
      .then((prices) => { if (!cancelled) setLoaded({ key, prices }); })
      .catch(() => { if (!cancelled) setLoaded({ key, prices: null }); });
    return () => { cancelled = true; };
  }, [key]);

  return useMemo(() => {
    const current = loaded?.key === key ? loaded : null;
    const prices = key ? current?.prices : [];
    const find = createPriceFinder(prices?.flatMap((price) => price.offers) ?? []);
    const updatedAt = prices?.map((price) => price.updatedAt).sort()[0];
    return {
      find,
      state: prices ? "ready" : current ? "failed" : "loading",
      total: (items) => prices ? totalPrice(find, items) : null,
      updatedOn: updatedAt ? new Date(Date.parse(updatedAt) + 9 * 3_600_000).toISOString().slice(0, 10).replaceAll("-", ".") : "",
    };
  }, [key, loaded]);
}
