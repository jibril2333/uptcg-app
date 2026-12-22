"use client";

import { useEffect, useState } from "react";
import { Rarity } from "../components/energy";
import { Icon } from "../components/Icon";
import { workPalette } from "../components/work-theme";
import type { ProductKind, UpcomingProduct } from "./official-products";

const KINDS: Record<ProductKind, string> = { boosters: "補充包", decks: "起始牌組", other: "特別商品" };
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function ReleaseDate({ date, daysLeft }: { date: string; daysLeft: number | null }) {
  const [year, month, day] = date.split("-").map(Number);
  if (!date) return <h2><strong>未定</strong></h2>;
  return (
    <h2>
      <strong>{day ? `${month}.${day}` : `${month} 月`}</strong>
      <span>{day ? `${year} · ${WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]}` : year}</span>
      {daysLeft !== null && <b>{daysLeft} 天后</b>}
    </h2>
  );
}

function Product({ product }: { product: UpcomingProduct }) {
  const facts = [
    ["价格", product.price && `${product.price} 日元`],
    ["每包", product.cardsPerPack && `${product.cardsPerPack} 张`],
    ["每盒", product.packsPerBox && `${product.packsPerBox} 包`],
    ["牌组", product.deckCards && `${product.deckCards} 张`],
  ].filter(([, value]) => value);
  return (
    <a className="release-product" href={`https://www.unionarena-tcg.com/jp/products/${product.path}.php`} target="_blank" rel="noreferrer">
      <img src={`/api/product-cover?path=${product.path}&size=small`} alt="" width="1600" height="567" decoding="async" />
      <div>
        <p className="release-product__kind">{KINDS[product.kind]}{product.setCode && <b>{product.setCode}</b>}</p>
        <h3>{product.name}<Icon name="external" /></h3>
        {product.originalName !== product.name && <p className="release-product__original">{product.originalName}</p>}
        <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {product.rarities.length > 0 && (
          <ul aria-label="种类">{product.rarities.map(({ count, name }) => <li key={name}><Rarity value={name} />{count}</li>)}</ul>
        )}
      </div>
    </a>
  );
}

/** Announced products by release date. A product leaves the list on its release day. */
export function ReleaseCalendar() {
  const [products, setProducts] = useState<UpcomingProduct[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/upcoming").then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as { products: UpcomingProduct[] };
      if (!cancelled) setProducts(data.products);
    }).catch(() => { if (!cancelled) setHasFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const releases = new Map<string, UpcomingProduct[]>();
  for (const product of products ?? []) releases.set(product.date, [...(releases.get(product.date) ?? []), product]);

  return (
    <>
      <header className="page-header">
        <h1>發售預定</h1>
        <p className="stat-line"><span><strong>{products?.length ?? "—"}</strong> 个产品</span></p>
      </header>
      {hasFailed ? (
        <div className="placeholder"><h2>发售资料读取失败</h2><p>暂时无法连接 UNION ARENA 官方网站。</p></div>
      ) : !products ? (
        <div className="placeholder" role="status"><span className="spinner" /><p>正在读取发售资料</p></div>
      ) : products.length ? (
        [...releases].map(([date, items]) => (
          <section className="release" key={date} style={workPalette(items[0].workCode)}>
            <ReleaseDate date={date} daysLeft={items[0].daysLeft} />
            <div>{items.map((product) => <Product key={product.path} product={product} />)}</div>
          </section>
        ))
      ) : (
        <div className="placeholder"><h2>暂无未发售的产品</h2></div>
      )}
    </>
  );
}
