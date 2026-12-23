"use client";

import { useEffect, useMemo, useState } from "react";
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

type Loaded = { key: string; prices: ShopPrices[] | null };

const dayInJapan = (time: string) => new Date(Date.parse(time) + 9 * 3_600_000).toISOString().slice(5, 10).replace("-", ".");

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

  return useMemo(() => {
    const read = shops.map(({ id, name, origin, printing }) => {
      const current = loaded[id]?.key === key ? loaded[id] : null;
      const prices = key ? current?.prices : [];
      const find = createPriceFinder(prices?.flatMap((price) => price.offers) ?? []);
      const oldest = prices?.map((price) => price.updatedAt).sort()[0];
      return {
        find: (card: UaCard) => find(printing(card)),
        id,
        isRead: Boolean(prices),
        name,
        origin,
        status: oldest ? dayInJapan(oldest) : prices ? "-" : current ? "读取失败" : "读取中",
      };
    });
    const find = (card: UaCard) => bestOffer(read.map((shop) => shop.find(card)));
    return { find, shops: read, total: (items) => read.some((shop) => shop.isRead) ? totalPrice(find, items) : null };
  }, [key, loaded]);
}
