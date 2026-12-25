export const ACTION_POINT = "アクションポイント";

/**
 * Every action point card of the catalogue in one answer. They are spread over
 * nearly all products, so a page would otherwise have to read each of them.
 */
export function createActionPointList(readCards) {
  let known = null;

  return async () => {
    const cards = await readCards();
    if (known?.cards !== cards) known = { cards, items: cards.filter(({ card }) => card.category === ACTION_POINT) };
    return known.items;
  };
}
