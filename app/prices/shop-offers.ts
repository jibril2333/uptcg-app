/** One listing of a shop. Prices are in yen. */
export type ShopOffer = {
  /** What the shop pays for the card; null while it does not buy it. */
  buy: number | null;
  name: string;
  /** Card number as the shop gives it, such as UA44BT/EVA-1-005. */
  number: string;
  /** Address of the listing below the shop. */
  path: string;
  rarity: string;
  sell: number;
  /** ◯ for plenty, a number of copies, × when sold out. */
  stock: string;
};

export type ShopPrices = { offers: ShopOffer[]; updatedAt: string };

type PricedCard = { cardNo: string; imageFileName: string; rarity?: string };

/**
 * PAO leaves the set out of the card number, except for starter decks and
 * promotional cards. Reprints in other products cannot be told apart from the
 * first printing there, so they keep their set and find nothing.
 */
function paoPrinting(card: PricedCard): PricedCard {
  const [set, number = ""] = card.cardNo.split("/", 2);
  const prefix = /(?:BT|NC|PC)$/.test(set) ? "" : set.endsWith("ST") ? "ST/" : `${set}/`;
  const isParallelActionPoint = /-AP\d+★$/.test(number) || /-AP\d+$/.test(number) && /_p\d+\./.test(card.imageFileName);
  return { ...card, cardNo: prefix + number.replace("★", ""), rarity: isParallelActionPoint ? "★" : card.rarity };
}

/** The shops in the order they are shown; `printing` names a card the way the shop does. */
export const shops = [
  { id: "yuyutei", name: "遊々亭", origin: "https://yuyu-tei.jp", printing: (card: PricedCard) => card },
  { id: "pao", name: "PAO", origin: "https://pao-onlineshop.com", printing: paoPrinting },
] as const;

export type ShopId = (typeof shops)[number]["id"];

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

/** The cheapest of the offers that can be bought, else the cheapest that was sold. */
export function bestOffer(offers: Array<ShopOffer | null>) {
  const isSoldOut = (offer: ShopOffer) => Number(offer.stock === "×");
  return offers.filter((offer) => offer !== null).sort((a, b) => isSoldOut(a) - isSoldOut(b) || a.sell - b.sell)[0] ?? null;
}

/** Sum of the selling prices; null when none of the cards is sold anywhere. */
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
