import { readFile } from "node:fs/promises";
import path from "node:path";

export const ACTION_POINT = "アクションポイント";

/**
 * Every action point card of the catalogue in one answer. They are spread over
 * nearly all products, so a page would otherwise have to read each of them.
 * The list is read once and again whenever the catalogue is replaced.
 */
export function createActionPointList({ cardAssetRoot, getCatalog }) {
  let known = null;

  const readProduct = async (product) => {
    try {
      const file = path.join(cardAssetRoot, product.dataUrl.replace(/^\/cards\//, ""));
      const { cards } = JSON.parse(await readFile(file, "utf8"));
      return cards.filter((card) => card.category === ACTION_POINT).map((card) => ({ card, workCode: product.workCode }));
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
