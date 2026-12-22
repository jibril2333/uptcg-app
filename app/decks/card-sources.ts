import { buildWorks } from "../card-data";
import type { CardSources } from "./use-shortage";

export function buildCardSources(): CardSources {
  return buildWorks().map(({ code, datasets }) => ({ code, datasets: datasets.map(({ dataUrl, syncedAt }) => ({ dataUrl, syncedAt })) }));
}
