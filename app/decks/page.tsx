import type { Metadata } from "next";
import { DeckLibrary } from "./DeckLibrary";

export const metadata: Metadata = {
  title: "我的牌組｜UPTCG",
  description: "建立、保存与管理 UNION ARENA 牌组。",
};

export default function DecksPage() {
  return (
    <main className="main">
      <DeckLibrary />
    </main>
  );
}
