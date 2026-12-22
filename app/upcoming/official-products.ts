export type ProductKind = "boosters" | "decks" | "other";

/** An entry of the official product list. */
export type OfficialProduct = {
  /** A day (2027-01-15), a month (2027-04), or empty while no date is announced. */
  date: string;
  kind: ProductKind;
  name: string;
  /** Address below the product directory, such as boosters/icg-1. */
  path: string;
  price: string;
  /** Code of the work, such as ICG. */
  workCode: string;
};

/** What only the page of a product tells. */
export type ProductDetails = {
  cardsPerPack: string;
  deckCards: string;
  packsPerBox: string;
  rarities: Array<{ count: string; name: string }>;
  setCode: string;
};

export type ReleaseProduct = OfficialProduct & ProductDetails & { originalName: string };
export type UpcomingProduct = ReleaseProduct & { daysLeft: number | null };

const entities: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"' };

export function text(html = "") {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|([a-z]+));/gi, (entity, hex, decimal, name) => {
      if (hex) return String.fromCodePoint(Number.parseInt(hex, 16));
      if (decimal) return String.fromCodePoint(Number.parseInt(decimal, 10));
      return entities[name.toLowerCase()] ?? entity;
    })
    .replace(/\s+/g, " ")
    .trim();
}

export function isProductPath(path: string) {
  return /^(?:boosters|decks|other)(?:\/[a-z0-9_-]{1,60}){1,3}$/i.test(path);
}

/** Reads 2027.02.12, 2027年2月12日, 2027年4月 and the first day of a period. */
export function parseReleaseDate(value: string) {
  const match = value.match(/(\d{4})\s*[.年/-]\s*(\d{1,2})(?:\s*[.月/-]\s*(\d{1,2}))?/);
  if (!match) return "";
  const [, year, month, day] = match;
  return [year, month.padStart(2, "0"), day?.padStart(2, "0")].filter(Boolean).join("-");
}

/** Packs, decks and the card selections; sleeves, playmats and boxes are left out. */
function containsCards(path: string) {
  return /^(?:boosters|decks|other\/new_card_selection)\//.test(path);
}

export function parseProductList(html: string): OfficialProduct[] {
  const products: OfficialProduct[] = [];
  for (const [, attributes, item] of html.matchAll(/<li class="productsDetail"([^>]*)>([\s\S]*?)<\/li>/g)) {
    const path = item.match(/href="(?:\.\/|\/(?:jp|tc)\/products\/)?([^"]+?)\.php"/)?.[1] ?? "";
    if (!isProductPath(path) || !containsCards(path)) continue;
    const field = (name: string) => item.match(new RegExp(`class="${name}">\\s*(?:<span[^>]*>[^<]*</span>)?([\\s\\S]*?)</dd>`))?.[1];
    const title = item.match(/js_productsTit">([\s\S]*?)<\/span>/)?.[1] ?? "";
    // The kind of product stands on a line of its own before the name.
    const [first, ...rest] = title.split(/<br\s*\/?>/i);
    products.push({
      date: parseReleaseDate(text(field("productsDate"))),
      kind: path.split("/")[0] as ProductKind,
      name: text(rest.join(" ")) || text(first),
      path,
      price: text(field("productsPrice")).match(/([\d,]+)円/)?.[1] ?? "",
      workCode: attributes.match(/data-tags="[^"]*?\b([A-Z][A-Z0-9]{2,4})\b/)?.[1] ?? "",
    });
  }
  return products;
}

export function parseProductPage(html: string): ProductDetails {
  const content = text(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " "));
  const rarities = [...content.matchAll(/・\s*(SR|R|U|C|AP)\s*[(（][^)）]*[)）]\s*[：:]\s*(\d+)種/g)];
  return {
    cardsPerPack: content.match(/・\s*カード\s*[：:]\s*(\d+)枚/)?.[1] ?? "",
    deckCards: content.match(/構築済みデッキ\s*[：:]\s*(\d+)枚/)?.[1] ?? "",
    packsPerBox: content.match(/1ボックス\s*[：:]\s*(\d+)パック/)?.[1] ?? "",
    rarities: rarities.map(([, name, count]) => ({ count, name })),
    setCode: text(html.match(/<title>([^<]*)<\/title>/i)?.[1]).match(/【\s*([A-Z0-9]+)\s*】/)?.[1] ?? "",
  };
}

/** Releases are dated in Japan. */
export function tokyoDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}

export function isUpcoming({ date }: { date: string }, today: string) {
  if (!date) return true;
  return date.length === 7 ? date >= today.slice(0, 7) : date > today;
}

/** Soonest first; within a month, exact days before "some time this month", unknown dates last. */
export function upcomingProducts(products: ReleaseProduct[], today: string): UpcomingProduct[] {
  const order = (date: string) => date ? date.padEnd(10, "~") : "~";
  return products
    .filter((product) => isUpcoming(product, today))
    .map((product) => ({
      ...product,
      daysLeft: product.date.length === 10 ? Math.round((Date.parse(product.date) - Date.parse(today)) / 86_400_000) : null,
    }))
    .sort((a, b) => (order(a.date) < order(b.date) ? -1 : order(a.date) > order(b.date) ? 1 : a.kind.localeCompare(b.kind)));
}
