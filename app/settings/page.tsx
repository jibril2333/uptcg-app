import type { Metadata } from "next";
import { buildWorks } from "../card-data";
import { SettingsPanel } from "./SettingsPanel";

export const metadata: Metadata = {
  title: "設定",
  description: "管理卡表更新、通知与资料备份。",
};

export default function SettingsPage() {
  const works = buildWorks();
  const datasets = works.flatMap((work) => work.datasets);
  const syncedAt = datasets
    .map((dataset) => dataset.syncedAt)
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a))[0] ?? "";

  return (
    <main className="main main--reading">
      <header className="page-header"><h1>設定</h1></header>

      <SettingsPanel
        cardCount={datasets.reduce((total, dataset) => total + dataset.cardCount, 0)}
        productCount={datasets.length}
        seriesCodes={works.map((work) => work.code)}
        syncedAt={syncedAt}
        version={process.env.UPTCG_VERSION || "development"}
        workCount={works.length}
      />
    </main>
  );
}
