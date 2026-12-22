import type { UaCard, UaDataset } from "./CardCatalog";

export type CardFile = Pick<UaDataset, "dataUrl" | "syncedAt">;

const requests = new Map<string, Promise<UaCard[]>>();

function loadDataset(dataset: CardFile) {
  const key = `${dataset.dataUrl}|${dataset.syncedAt}`;
  let request = requests.get(key);
  if (!request) {
    request = fetch(dataset.dataUrl).then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as { cards?: UaCard[] };
      if (!data.cards?.length) throw new Error("empty");
      return data.cards;
    });
    requests.set(key, request);
    // A failure must not be remembered.
    request.catch(() => requests.delete(key));
  }
  return request;
}

/** Cards of one or more products without duplicates, shared by all pages until a reload. */
export async function loadCards(datasets: CardFile[]) {
  const cards = new Map<string, UaCard>();
  for (const card of (await Promise.all(datasets.map(loadDataset))).flat()) cards.set(card.image, card);
  return [...cards.values()];
}
