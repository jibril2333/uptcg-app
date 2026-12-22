import type { Metadata } from "next";
import { buildCardSources } from "../card-sources";
import { MissingCards } from "./MissingCards";

export const metadata: Metadata = {
  title: "缺卡｜UPTCG",
  description: "对照收集，列出牌组缺少的卡牌与补齐的费用。",
};

export default function MissingCardsPage() {
  return <main className="main"><MissingCards sources={buildCardSources()} /></main>;
}
