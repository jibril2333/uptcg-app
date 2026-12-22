import type { Metadata } from "next";
import { PlayTest } from "./PlayTest";

export const metadata: Metadata = {
  title: "试玩｜UPTCG",
  description: "模拟起手与抽牌，查看抽到各张卡的概率。",
};

export default function PlayTestPage() {
  return <main className="main"><PlayTest /></main>;
}
