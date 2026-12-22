"use client";

import { startTransition, useCallback, useState, type ReactNode } from "react";
import { cardImageUrl } from "../card-image";
import type { UaCard } from "./CardCatalog";

const BATCH = 48;

/** Fades an image in when it arrives; images the browser already has appear at once. */
function reveal(image: HTMLImageElement | null) {
  if (!image || image.complete) return;
  image.dataset.loading = "true";
  const show = () => { delete image.dataset.loading; };
  image.addEventListener("load", show, { once: true });
  image.addEventListener("error", show, { once: true });
}

export function CardImage({ card }: { card: UaCard }) {
  return <img ref={reveal} src={cardImageUrl(card)} alt={`${card.cardNo} ${card.name}`} loading="lazy" decoding="async" />;
}

/**
 * Renders a long list in batches, well ahead of the scroll position. A new
 * `listKey` (another work or filter) starts again from the first batch.
 */
export function CardGrid({ cards, children, listKey }: { cards: UaCard[]; children: (card: UaCard) => ReactNode; listKey: string }) {
  const [shown, setShown] = useState({ count: BATCH, listKey });
  const count = shown.listKey === listKey ? shown.count : BATCH;
  const more = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      startTransition(() => setShown({ count: count + BATCH, listKey }));
    }, { rootMargin: "1800px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [count, listKey]);

  return (
    <>
      <div className="card-grid">{cards.slice(0, count).map(children)}</div>
      {count < cards.length && <div ref={more} key={count} aria-hidden="true" />}
    </>
  );
}
