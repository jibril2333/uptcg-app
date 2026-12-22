import { joinOffers, parseListings, parseShopPages, SHOP_ORIGIN, type ShopPrices } from "./shop-offers";

const DAY = 24 * 3_600_000;
const PAUSE = 400;

type Known<T> = { time: number; value: T };

let queue: Promise<unknown> = Promise.resolve();

/** One page at a time with a pause in between, whatever is asked for at once. */
function readPage(path: string) {
  const page = queue.then(async () => {
    const response = await fetch(`${SHOP_ORIGIN}${path}`, {
      headers: { Accept: "text/html", "User-Agent": "UPTCG/1.0" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  });
  queue = page.catch(() => undefined).then(() => new Promise((resolve) => setTimeout(resolve, PAUSE)));
  return page;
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

const shopPages = daily(async () => {
  const pages = parseShopPages(await readPage("/top/ua"));
  if (!pages.size) throw new Error("empty_shop_index");
  return pages;
});

const works = new Map<string, () => Promise<ShopPrices>>();

/** Offers for all cards of a work, read only when somebody looks at that work. */
export async function loadShopPrices(workCode: string): Promise<ShopPrices> {
  if (!(await shopPages()).has(workCode)) return { offers: [], updatedAt: new Date().toISOString() };
  const read = works.get(workCode) ?? daily(async () => {
    const pages = (await shopPages()).get(workCode) ?? [];
    const offers = await Promise.all(pages.map(async (page) => {
      const [selling, buying] = await Promise.all([readPage(`/sell/ua/s/${page}`), readPage(`/buy/ua/s/${page}`)]);
      return joinOffers(parseListings(selling), parseListings(buying));
    }));
    if (!offers.flat().length) throw new Error("empty_listing");
    return { offers: offers.flat(), updatedAt: new Date().toISOString() };
  });
  works.set(workCode, read);
  return read();
}
