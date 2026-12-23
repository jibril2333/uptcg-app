import type { Metadata } from "next";
import { WantedCards } from "./WantedCards";

export const metadata: Metadata = {
  title: "想要的卡｜UPTCG",
  description: "想要的 UNION ARENA 卡牌，以及最低售价与店铺。",
};

export default function WantedCardsPage() {
  return <main className="main"><WantedCards /></main>;
}
