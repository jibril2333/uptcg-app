import { requestOfficial } from "../official-site";
import { isUpcoming, parseProductList, parseProductPage, tokyoDate, type ReleaseProduct } from "./official-products";

const FRESH_FOR = 6 * 3_600_000;
const USABLE_FOR = 24 * 3_600_000;

let known: { products: ReleaseProduct[]; time: number } | null = null;
let pending: Promise<ReleaseProduct[]> | null = null;

async function readPage(path: string) {
  const response = await requestOfficial(path, "text/html", 20_000);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function readProducts() {
  // The Japanese list is complete and decides; the Chinese one only lends its names.
  const [official, chinese] = await Promise.all([
    readPage("/jp/products/").then(parseProductList),
    readPage("/tc/products/").then(parseProductList).catch(() => []),
  ]);
  if (!official.length) throw new Error("empty_product_list");
  const names = new Map(chinese.map((product) => [product.path, product.name]));
  const today = tokyoDate();
  return Promise.all(official.filter((product) => isUpcoming(product, today)).map(async (product) => ({
    ...product,
    ...parseProductPage(await readPage(`/jp/products/${product.path}.php`).catch(() => "")),
    name: names.get(product.path) || product.name,
    originalName: product.name,
  })));
}

function refresh() {
  pending ??= readProducts()
    .then((products) => { known = { products, time: Date.now() }; return products; })
    .finally(() => { pending = null; });
  return pending;
}

/**
 * Upcoming products, kept in memory only. Within a day they are answered at once
 * and renewed in the background; older ones are shown only while the official
 * site does not answer.
 */
export async function loadOfficialProducts() {
  if (!known) return refresh();
  const { products, time } = known;
  const age = Date.now() - time;
  if (age > USABLE_FOR) return refresh().catch(() => products);
  if (age > FRESH_FOR) void refresh().catch(() => {});
  return products;
}
