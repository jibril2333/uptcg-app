import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Every card of the catalogue with the code of its work, in one list. The
 * products are read once and again whenever the catalogue is replaced.
 */
export function createCardList({ cardAssetRoot, getCatalog }) {
  let known = null;

  const readProduct = async (product) => {
    try {
      const file = path.join(cardAssetRoot, product.dataUrl.replace(/^\/cards\//, ""));
      const { cards } = JSON.parse(await readFile(file, "utf8"));
      return cards.map((card) => ({ card, workCode: product.workCode }));
    } catch {
      // One unreadable product must not hide the others.
      return [];
    }
  };

  return () => {
    const catalog = getCatalog();
    if (known?.catalog !== catalog) {
      known = { catalog, items: Promise.all((catalog?.series ?? []).map(readProduct)).then((lists) => {
        const items = new Map(lists.flat().map((item) => [item.card.image, item]));
        return [...items.values()];
      }) };
    }
    return known.items;
  };
}
