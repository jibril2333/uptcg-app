import type { Metadata } from "next";
import { ReleaseCalendar } from "./ReleaseCalendar";

export const metadata: Metadata = {
  title: "發售預定｜UPTCG",
  description: "已公布但尚未发售的 UNION ARENA 补充包与起始牌组。",
};

export default function UpcomingPage() {
  return <main className="main"><ReleaseCalendar /></main>;
}
