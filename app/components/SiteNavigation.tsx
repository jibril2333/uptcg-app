"use client";

import "../crypto-fallback";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { palette, SECTION_HUES, sectionOf } from "./palette";
import { SITE_ICON, SITE_SHORT_NAME } from "../site";

const navItems = [
  { id: "home", label: "首頁", href: "/" },
  { id: "cards", label: "官方卡表", href: "/cards" },
  { id: "upcoming", label: "發售預定", shortLabel: "預定", href: "/upcoming" },
  { id: "rules", label: "規則與禁卡", shortLabel: "規則", href: "/rules" },
  { id: "decks", label: "我的牌組", href: "/decks" },
  { id: "collection", label: "我的收集", href: "/collection" },
  { id: "settings", label: "設定", href: "/settings" },
] as const;

/** A sidebar on wide screens, a tab bar on narrow ones. */
export function SiteNavigation() {
  const active = sectionOf(usePathname() ?? "/");
  const links = (short: boolean) => navItems.map((item) => (
    <Link aria-current={item.id === active ? "page" : undefined} href={item.href} key={item.id} style={palette(SECTION_HUES[item.id])}>
      <Icon name={item.id} />
      <span>{short && "shortLabel" in item ? item.shortLabel : item.label}</span>
    </Link>
  ));

  return (
    <>
      <aside className="sidebar">
        <Link className="brand" href="/">
          <img src={SITE_ICON} alt="" width="34" height="34" />
          <strong>{SITE_SHORT_NAME}</strong>
        </Link>
        <nav aria-label="主要選單">{links(false)}</nav>
      </aside>
      <nav className="tab-bar" aria-label="行動版主要選單">{links(true)}</nav>
    </>
  );
}
