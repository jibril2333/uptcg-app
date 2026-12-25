"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UaCard } from "../cards/CardCatalog";
import { createQueue } from "./request-queue";
import { bestOffer, createPriceFinder, shops, totalPrice, type ShopId, type ShopOffer, type ShopPrices } from "./shop-offers";

const requests = new Map<string, Promise<ShopPrices>>();
/** A browser opens six connections to a server. Prices can take long, so they leave some for saving and images. */
const inTurn = createQueue(3);

function loadPrices(shop: ShopId, workCode: string) {
  const address = `/api/prices?series=${encodeURIComponent(workCode)}&shop=${shop}`;
  let request = requests.get(address);
  if (!request) {
    request = inTurn(async () => {
      const response = await fetch(address);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<ShopPrices>;
    });
    requests.set(address, request);
    // A failure must not be remembered.
    request.catch(() => requests.delete(address));
  }
  return request;
}

export type PricedShop = {
  find: (card: UaCard) => ShopOffer | null;
  id: ShopId;
  name: string;
  origin: string;
  /** Day in Japan on which the oldest of these prices was read, or why there is none. */
  status: string;
};

export type Prices = {
  /** The best offer of all shops. */
  find: (card: UaCard) => ShopOffer | null;
  shops: PricedShop[];
  /** Sum of the best offers; null without any, and until one shop has been read for every work. */
  total: (items: Array<{ card: UaCard; count: number }>) => number | null;
};

const dayInJapan = (time: string) => new Date(Date.parse(time) + 9 * 3_600_000).toISOString().slice(5, 10).replace("-", ".");

/** The lists read from each shop: nothing while they are being read, null when that failed. */
type ShopLists = Partial<Record<ShopId, ShopPrices[] | null>>;

function combine(lists: ShopLists): Prices {
  const read = shops.map(({ id, name, origin, printing }) => {
    const prices = lists[id];
    const find = createPriceFinder(prices?.flatMap((price) => price.offers) ?? []);
    const oldest = prices?.map((price) => price.updatedAt).sort()[0];
    return {
      find: (card: UaCard) => find(printing(card)),
      id,
      isRead: Boolean(prices),
      name,
      origin,
      status: oldest ? dayInJapan(oldest) : prices ? "-" : prices === null ? "读取失败" : "读取中",
    };
  });
  const find = (card: UaCard) => bestOffer(read.map((shop) => shop.find(card)));
  return { find, shops: read, total: (items) => read.some((shop) => shop.isRead) ? totalPrice(find, items) : null };
}

const listsOf = (lists: (id: ShopId) => ShopPrices[] | null | undefined) => Object.fromEntries(shops.map(({ id }) => [id, lists(id)])) as ShopLists;

type Loaded = { key: string; prices: ShopPrices[] | null };

/** Prices of one or more works. They arrive after the cards, shop by shop, and never hold them up. */
export function usePrices(workCodes: string[]): Prices {
  const key = [...new Set(workCodes)].sort().join(",");
  const [loaded, setLoaded] = useState<Partial<Record<ShopId, Loaded>>>({});

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    for (const { id } of shops) {
      const keep = (prices: ShopPrices[] | null) => { if (!cancelled) setLoaded((current) => ({ ...current, [id]: { key, prices } })); };
      Promise.all(key.split(",").map((workCode) => loadPrices(id, workCode))).then(keep, () => keep(null));
    }
    return () => { cancelled = true; };
  }, [key]);

  return useMemo(() => combine(listsOf((id) => {
    if (!key) return [];
    const current = loaded[id];
    return current?.key === key ? current.prices : undefined;
  })), [key, loaded]);
}

/**
 * Prices for cards from any number of works. Those of a work are read once they
 * are asked for, one work after the other, so that the shops do not get many
 * requests at once. The last one asked for comes first, as its cards are in view.
 */
export function usePricesOnDemand() {
  const [lists, setLists] = useState<ShopLists>(() => listsOf(() => []));
  const asked = useRef(new Set<string>());
  const waiting = useRef<string[]>([]);
  const isReading = useRef(false);

  const ask = useCallback((workCode: string) => {
    if (asked.current.has(workCode)) return;
    asked.current.add(workCode);
    waiting.current.push(workCode);
    if (isReading.current) return;
    isReading.current = true;
    void (async () => {
      for (let next = waiting.current.pop(); next; next = waiting.current.pop()) {
        const code = next;
        await Promise.all(shops.map(({ id }) => loadPrices(id, code).then(
          (prices) => setLists((current) => ({ ...current, [id]: [...current[id] ?? [], prices] })),
          () => undefined,
        )));
      }
      isReading.current = false;
    })();
  }, []);
  // Leaving the page takes back what has not been read yet.
  useEffect(() => () => { waiting.current = []; }, []);

  return { ask, prices: useMemo(() => combine(lists), [lists]) };
}
