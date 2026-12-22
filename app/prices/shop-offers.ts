export const SHOP_ORIGIN = "https://yuyu-tei.jp";

/** One listing of the shop. Prices are in yen. */
export type ShopOffer = {
  /** What the shop pays for the card; null while it does not buy it. */
  buy: number | null;
  name: string;
  /** Card number as printed, such as UA44BT/EVA-1-005. */
  number: string;
  /** Address of the listing below the shop. */
  path: string;
  rarity: string;
  sell: number;
  /** ◯ for plenty, a number for the last ones, × when sold out. */
  stock: string;
};

export type ShopPrices = { offers: ShopOffer[]; updatedAt: string };

type PricedCard = { cardNo: string; imageFileName: string; rarity?: string };

const entities: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", quot: '"' };
const plain = (value: string) => value.replace(/&(?:#(\d+)|([a-z]+));/gi, (entity, code, name) => (
  code ? String.fromCodePoint(Number.parseInt(code, 10)) : entities[name.toLowerCase()] ?? entity
)).trim();

/** Listing pages of each work: the shop numbers the volumes, such as gim1 and gim2 for GIM. */
export function parseShopPages(html: string) {
  const pages = new Map<string, string[]>();
  for (const page of [...new Set([...html.matchAll(/\/sell\/ua\/s\/([a-z]{2}[a-z0-9]{0,3}\d)\b|value="([a-z]{2}[a-z0-9]{0,3}\d)"/g)].map((match) => match[1] ?? match[2]))].sort()) {
    const work = page.slice(0, -1).toUpperCase();
    pages.set(work, [...pages.get(work) ?? [], page]);
  }
  return pages;
}

type Listing = Omit<ShopOffer, "buy" | "sell"> & { price: number };

export function parseListings(html: string): Listing[] {
  return html.split('class="card-product').slice(1).flatMap((item) => {
    const card = item.match(/alt="(\S+\/\S+)\s+(\S+)\s+([^"]*)"\s+class="card/);
    // A reduced price comes first; the former one follows struck through.
    const price = item.match(/([\d,]+)\s*円/)?.[1];
    if (!card || !price) return [];
    return [{
      name: plain(card[3]),
      number: card[1],
      path: item.match(/href="https:\/\/yuyu-tei\.jp(\/[^"]+\/card\/[^"]+)"/)?.[1] ?? "",
      price: Number.parseInt(price.replaceAll(",", ""), 10),
      rarity: card[2],
      stock: item.match(/在庫\s*:\s*([^<\s]+)/)?.[1] ?? "",
    }];
  });
}

/** Joins what the shop sells with what it pays for the same listing. */
export function joinOffers(selling: Listing[], buying: Listing[]): ShopOffer[] {
  const id = ({ path }: Listing) => path.split("/").slice(-2).join("/");
  const paid = new Map(buying.map((listing) => [id(listing), listing.price]));
  return selling.map(({ price, ...listing }) => ({ ...listing, buy: paid.get(id({ price, ...listing })) ?? null, sell: price }));
}

/** The shop marks promotional printings with PR- and leaves action points without a rarity. */
const plainRarity = (rarity = "") => rarity === "-" ? "" : rarity.replace(/^PR-(?=.)/, "");
const isWinnerPrint = (name: string) => /WINNER/i.test(name);

/**
 * Finds the listing of a card by number and rarity. A second printing with the
 * same rarity is either the winner prize, which the shop names, or not sold
 * there: it must not take the price of the regular card. Where the shop
 * distinguishes printings the official list does not, the cheapest counts.
 */
export function createPriceFinder(offers: ShopOffer[]) {
  const byNumber = new Map<string, ShopOffer[]>();
  for (const offer of offers) byNumber.set(offer.number, [...byNumber.get(offer.number) ?? [], offer]);
  return (card: PricedCard): ShopOffer | null => {
    const rarity = plainRarity(card.rarity);
    const isSecondPrint = /_p\d+\./.test(card.imageFileName) && !rarity.includes("★");
    const matches = (byNumber.get(card.cardNo) ?? [])
      .filter((offer) => plainRarity(offer.rarity) === rarity && isWinnerPrint(offer.name) === isSecondPrint)
      .sort((a, b) => a.sell - b.sell);
    return matches[0] ?? null;
  };
}

/** Sum of the selling prices; null when none of the cards is sold there. */
export function totalPrice<Card extends PricedCard>(find: (card: Card) => ShopOffer | null, items: Array<{ card: Card; count: number }>) {
  const priced = items.flatMap(({ card, count }) => { const offer = find(card); return offer ? [offer.sell * count] : []; });
  return items.length && !priced.length ? null : priced.reduce((sum, value) => sum + value, 0);
}

export function formatYen(value: number | null | undefined) {
  return value == null ? "-" : `¥${value.toLocaleString("en-US")}`;
}

export function formatStock(stock: string) {
  if (stock === "×") return "0 张";
  return /^\d+$/.test(stock) ? `${stock} 张` : stock ? "有货" : "-";
}
