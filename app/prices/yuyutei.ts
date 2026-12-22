import type { ShopOffer } from "./shop-offers";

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
