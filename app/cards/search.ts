import { buildWorks } from "../card-data";
import type { UaCard } from "./CardCatalog";
import { searchText } from "./card-search";
import { simplify } from "./simplified";

export type FoundCard = { card: UaCard; workCode: string };

declare global {
  // Set by the local server, which reads the cards from the /data volume.
  var __UPTCG_CARDS__: (() => Promise<FoundCard[]>) | undefined;
}

/** Address of the product a card belongs to, such as /cards/ua44bt/. */
const folder = (address: string) => address.slice(0, address.lastIndexOf("/") + 1);

const ordered = new WeakMap<FoundCard[], FoundCard[]>();

/** All cards in the order of the card list: by work, then by product. */
async function allCards(works: ReturnType<typeof buildWorks>) {
  const cards = await globalThis.__UPTCG_CARDS__?.() ?? [];
  let list = ordered.get(cards);
  if (!list) {
    const position = new Map(works.flatMap((work) => work.datasets).map((dataset, index) => [folder(dataset.dataUrl), index]));
    list = cards
      .map((item) => ({ item, position: position.get(folder(item.card.image)) ?? position.size }))
      .sort((a, b) => a.position - b.position)
      .map(({ item }) => item);
    ordered.set(cards, list);
  }
  return list;
}

/**
 * Finds works by name, original name or the code of a product, and cards by what
 * is printed on them. Every word has to occur. The names of works count as the
 * same in traditional and simplified characters.
 */
export async function searchCards(query: string) {
  const works = buildWorks();
  const words = query.toLocaleLowerCase("ja").split(/\s+/).filter(Boolean);
  const simplifiedWords = words.map(simplify);
  return {
    cards: (await allCards(works)).filter(({ card }) => words.every((word) => searchText(card).includes(word))),
    works: works.filter((work) => {
      const text = simplify([work.name, work.originalName, work.code, ...work.datasets.map((dataset) => dataset.setCode)].join(" "));
      return simplifiedWords.every((word) => text.includes(word));
    }).map((work) => work.code),
  };
}
