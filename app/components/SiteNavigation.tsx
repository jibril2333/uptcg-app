"use client";

import "../crypto-fallback";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GlassSurface } from "./GlassSurface";
import { Icon } from "./Icon";
import { LensNavigation } from "./LensNavigation";

const navItems = [
  { id: "home", label: "首頁", href: "/" },
  { id: "cards", label: "官方卡表", href: "/cards" },
  { id: "rules", label: "規則與禁卡", shortLabel: "規則", href: "/rules" },
  { id: "decks", label: "我的牌組", href: "/decks" },
  { id: "collection", label: "我的收集", href: "/collection" },
  { id: "settings", label: "設定", href: "/settings" },
] as const;

function activeItem(pathname: string) {
  return navItems.find((item) => item.href !== "/" && pathname.startsWith(item.href))?.id ?? "home";
}

/** Lives in the layout, so the glass stays in place while pages change beneath it. */
export function SiteNavigation() {
  const active = activeItem(usePathname() ?? "/");
  const links = (short: boolean) => navItems.map((item) => (
    <Link
      className={item.id === active ? "is-active" : undefined}
      aria-current={item.id === active ? "page" : undefined}
      draggable={false}
      href={item.href}
      key={item.id}
    >
      <Icon name={item.id} />
      <span>{short && "shortLabel" in item ? item.shortLabel : item.label}</span>
    </Link>
  ));

  return (
    <>
      <GlassSurface><aside className="sidebar">
        <Link className="brand" href="/">
          <img src="/assets/icon-small.png" alt="" width="36" height="36" />
          <strong>UPTCG</strong>
        </Link>
        <LensNavigation className="sidebar__nav" label="主要選單" activeKey={active}>{links(false)}</LensNavigation>
      </aside></GlassSurface>

      <GlassSurface><div className="tab-bar">
        <LensNavigation className="tab-bar__nav" label="行動版主要選單" activeKey={active} minimizes>{links(true)}</LensNavigation>
      </div></GlassSurface>
    </>
  );
}
