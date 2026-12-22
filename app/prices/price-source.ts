import { parsePaoCategories, parsePaoListings, parsePaoPageCount, withoutSharedNumbers } from "./pao";
import { shops, type ShopId, type ShopOffer, type ShopPrices } from "./shop-offers";
import { joinOffers, parseListings, parseShopPages } from "./yuyutei";

const DAY = 24 * 3_600_000;
const PAUSE = 400;

type Known<T> = { time: number; value: T };
type ReadPage = (path: string) => Promise<string>;

/** Reads one page of a shop at a time with a pause in between, whatever is asked for at once. */
function pageReader(origin: string): ReadPage {
  let queue: Promise<unknown> = Promise.resolve();
  return (path) => {
    const page = queue.then(async () => {
      const response = await fetch(`${origin}${path}`, {
        headers: { Accept: "text/html", "User-Agent": "UPTCG/1.0" },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    });
    queue = page.catch(() => undefined).then(() => new Promise((resolve) => setTimeout(resolve, PAUSE)));
    return page;
  };
}

/**
 * Keeps a value in memory for a day. An older one is still answered at once
 * while it is renewed, and stays when the shop does not answer.
 */
function daily<T>(read: () => Promise<T>) {
  let known: Known<T> | null = null;
  let pending: Promise<T> | null = null;
  const refresh = () => {
    pending ??= read()
      .then((value) => { known = { time: Date.now(), value }; return value; })
      .finally(() => { pending = null; });
    return pending;
  };
  return async () => {
    if (!known) return refresh();
    if (Date.now() - known.time > DAY) void refresh().catch(() => {});
    return known.value;
  };
}

type Shop<Pages> = {
  /** Where the shop lists the cards of each work. */
  index: (read: ReadPage) => Promise<Map<string, Pages>>;
  offers: (read: ReadPage, pages: Pages) => Promise<ShopOffer[]>;
};

/** Offers for all cards of a work, read only when somebody looks at that work. */
function priceSource<Pages>(id: ShopId, shop: Shop<Pages>) {
  const readPage = pageReader(shops.find((entry) => entry.id === id)!.origin);
  const index = daily(async () => {
    const works = await shop.index(readPage);
    if (!works.size) throw new Error("empty_shop_index");
    return works;
  });
  const works = new Map<string, () => Promise<ShopPrices>>();
  return async (workCode: string): Promise<ShopPrices> => {
    if (!(await index()).has(workCode)) return { offers: [], updatedAt: new Date().toISOString() };
    const read = works.get(workCode) ?? daily(async () => {
      const pages = (await index()).get(workCode);
      const offers = pages ? await shop.offers(readPage, pages) : [];
      if (!offers.length) throw new Error("empty_listing");
      return { offers, updatedAt: new Date().toISOString() };
    });
    works.set(workCode, read);
    return read();
  };
}

const sources: Record<ShopId, (workCode: string) => Promise<ShopPrices>> = {
  pao: priceSource<string>("pao", {
    index: async (read) => parsePaoCategories(await read("/view/category/unionarena")),
    offers: async (read, category) => {
      const first = await read(`/view/category/${category}`);
      const others = Array.from({ length: parsePaoPageCount(first) - 1 }, (_, page) => read(`/view/category/${category}?page=${page + 2}`));
      return withoutSharedNumbers([first, ...await Promise.all(others)].flatMap(parsePaoListings));
    },
  }),
  yuyutei: priceSource<string[]>("yuyutei", {
    index: async (read) => parseShopPages(await read("/top/ua")),
    offers: async (read, pages) => (await Promise.all(pages.map(async (page) => {
      const [selling, buying] = await Promise.all([read(`/sell/ua/s/${page}`), read(`/buy/ua/s/${page}`)]);
      return joinOffers(parseListings(selling), parseListings(buying));
    }))).flat(),
  }),
};

export function loadShopPrices(shop: ShopId, workCode: string) {
  return sources[shop](workCode);
}
