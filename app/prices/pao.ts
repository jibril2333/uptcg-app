import type { ShopOffer } from "./shop-offers";

/** Categories of each work. A code taken by another game carries UA in front, such as UADGM for DGM. */
export function parsePaoCategories(html: string) {
  const list = html.slice(html.indexOf('data-listname="ユニオンアリーナ > タイトル別"'));
  const end = [...list.matchAll(/data-listname="([^"]*)"/g)].find(([, name]) => !name.startsWith("ユニオンアリーナ"))?.index;
  const categories = new Map<string, string>();
  for (const [, category] of list.slice(0, end).matchAll(/href="\/view\/category\/([\w-]+)" class="tsc_cat"/g)) {
    const work = category.match(/^(?:UA)?([A-Z0-9]{3})$/)?.[1];
    if (work) categories.set(work, category);
  }
  return categories;
}

export function parsePaoPageCount(html: string) {
  return Math.max(1, ...[...html.matchAll(/<li class="pager-list[^>]*>\s*<a href="[^"]*\bpage=(\d+)/g)].map(([, page]) => Number(page)));
}

/**
 * The shop has one line of text for each listing, such as
 * 「惣流・アスカ・ラングレー SR★★ EVA-1-1132 ST」: name, rarity, number and, for
 * starter decks, ST. The number of a parallel card ends with one more digit
 * that counts its stars. Played and damaged copies are left out: a price
 * always stands for a card in good condition.
 */
export function parsePaoListings(html: string): ShopOffer[] {
  return html.split('<li class="itemList__unit').slice(1).flatMap((item) => {
    const text = (part: string) => item.match(new RegExp(`class="${part}"[^>]*>([\\s\\S]*?)</p>`))?.[1].replace(/<[^>]+>/g, "").normalize("NFKC").trim();
    const name = (text("itemName") ?? "").replaceAll("&amp;", "&");
    const price = (text("itemPrice itemPrice--sale") ?? text("itemPrice") ?? text("itemPrice itemPrice--regular"))?.match(/([\d,]+)円/)?.[1];
    const card = name.match(/^(.*?)(?:(UAPR|UAPB)[\s/])?([A-Z0-9]{3}-(?:\d-|P-)?)(AP?)?(\d+)[NW]?(?=[\s(]|$)/);
    if (!card || !price || /[【(][^】)]*(?:プレイ用|キズ|傷|あり)[^】)]*[】)]/.test(name)) return [];
    const [, before, promotion, work, actionPoint, digits] = card;
    const rarity = before.match(/(?:^|[^A-Za-z])((?:Pc)?(?:SR|SP|UR|OBC|PR|AP\d*|[CUR])★*)\s*(?:\([^)]*\)\s*)*$/)?.[1] ?? (work.endsWith("P-") ? "PR" : "");
    const length = actionPoint ? 2 : 3;
    const set = promotion ? `${promotion}/` : /ST\)|\sST$/.test(name) ? "ST/" : "";
    const stock = item.match(/残りあと([\d,]+)個/)?.[1].replaceAll(",", "");
    return [{
      buy: null,
      name,
      number: `${set}${work}${actionPoint ? "AP" : ""}${rarity.includes("★") ? digits.slice(0, length) : digits}`,
      path: item.match(/href="(\/view\/item\/\d+)/)?.[1] ?? "",
      rarity: rarity.replace(/^AP\d*/, ""),
      sell: Number.parseInt(price.replaceAll(",", ""), 10),
      stock: stock === "0" || item.includes("売り切れ") ? "×" : stock ?? "◯",
    }];
  });
}

/** Leaves out action points whose number stands for different cards, since nothing tells which one is meant. */
export function withoutSharedNumbers(offers: ShopOffer[]) {
  const subjects = new Map<string, string | undefined>();
  const shared = new Set<string>();
  for (const { name, number, rarity } of offers) {
    if (!/-AP\d+$/.test(number)) continue;
    const printing = `${number} ${rarity}`;
    const subject = name.match(/\(([^)]*)\)/)?.[1];
    if (subjects.has(printing) && subjects.get(printing) !== subject) shared.add(number);
    subjects.set(printing, subject);
  }
  return offers.filter(({ number }) => !shared.has(number));
}
