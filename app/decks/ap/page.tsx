import type { Metadata } from "next";
import { buildWorks } from "../../card-data";
import { ActionPointPicker } from "./ActionPointPicker";

export const metadata: Metadata = {
  title: "添加 AP｜UPTCG",
  description: "从全部作品中选择拥有的 AP 卡。",
};

export default function ActionPointPage() {
  return (
    <main className="main">
      <ActionPointPicker works={buildWorks().map(({ code, name }) => ({ code, name }))} />
    </main>
  );
}
