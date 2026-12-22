import assert from "node:assert/strict";
import test from "node:test";
import {
  isProductPath, parseProductList, parseProductPage, parseReleaseDate, tokyoDate, upcomingProducts,
} from "../app/upcoming/official-products.ts";

const entry = ({ date = "", href, price = "", title }) => `
  <li class="productsDetail" data-tags="boosters,ICG">
    <a href="${href}"><div class="productsDetailInner"><dl>
      <dd class="productsCategory"><object><a href='./?tags=boosters'>ブースターパック</a></object></dd>
      <dt class="productsTit"><span class="js_productsTit">${title}</span></dt>
      ${date && `<dd class="productsDate"><span class="productsHeadTit">発売日</span><br>${date}</dd>`}
      ${price && `<dd class="productsPrice"><span class="productsHeadTit">メーカー希望小売価格</span><br>${price}</dd>`}
    </dl></div></a>
  </li>`;

test("the official list yields products that contain cards", () => {
  const products = parseProductList([
    entry({ date: "2027.01.15", href: "./boosters/icg-1.php", price: "385円(税込)", title: "ブースターパック <br>いちご100%" }),
    entry({ date: "2027.02.12", href: "/jp/products/decks/jba-1.php", price: "1,650円(税込)", title: "スタートデッキ <br>A &amp; B" }),
    entry({ date: "2026.12.11", href: "./other/new_card_selection/mha.php", title: "NEW CARD SELECTION <br>MHA" }),
    entry({ href: "./other/sleeve/ua.php", title: "スリーブ" }),
    entry({ href: "https://example.com/x.php", title: "外部" }),
  ].join(""));
  assert.deepEqual(products, [
    { date: "2027-01-15", kind: "boosters", name: "いちご100%", path: "boosters/icg-1", price: "385", workCode: "ICG" },
    { date: "2027-02-12", kind: "decks", name: "A & B", path: "decks/jba-1", price: "1,650", workCode: "ICG" },
    { date: "2026-12-11", kind: "other", name: "MHA", path: "other/new_card_selection/mha", price: "", workCode: "ICG" },
  ]);
});

test("the product page yields its code and contents", () => {
  const booster = parseProductPage(`<title>UNION ARENA ブースターパック いちご100%【UA60BT】 − 商品情報</title>
    <ul><li>・カード：8枚</li><li>・1ボックス：16パック入</li></ul>
    <ul><li>・SR(スーパーレア)：12種</li><li>・AP(アクションポイント)：9種</li></ul>`);
  assert.deepEqual(booster, {
    cardsPerPack: "8", deckCards: "", packsPerBox: "16",
    rarities: [{ count: "12", name: "SR" }, { count: "9", name: "AP" }], setCode: "UA60BT",
  });
  const deck = parseProductPage("<title>スタートデッキ【UA62ST】</title><li>・構築済みデッキ：50枚</li><li>・アクションポイントカード：3枚</li>");
  assert.equal(deck.deckCards, "50");
  assert.equal(deck.cardsPerPack, "");
  assert.deepEqual(parseProductPage(""), { cardsPerPack: "", deckCards: "", packsPerBox: "", rarities: [], setCode: "" });
});

test("release dates are read in every form the site uses", () => {
  assert.equal(parseReleaseDate("2027.02.12"), "2027-02-12");
  assert.equal(parseReleaseDate("2027年2月5日(金)"), "2027-02-05");
  assert.equal(parseReleaseDate("2027年4月発売予定"), "2027-04");
  assert.equal(parseReleaseDate("2026.10.01～10.23"), "2026-10-01");
  assert.equal(parseReleaseDate("未定"), "");
});

test("products leave the calendar on their release day in Japan", () => {
  assert.equal(tokyoDate(new Date("2027-01-14T14:59:00Z")), "2027-01-14");
  assert.equal(tokyoDate(new Date("2027-01-14T15:00:00Z")), "2027-01-15");
  const product = (path, date) => ({ date, kind: path.split("/")[0], path });
  const products = [
    product("boosters/none", ""), product("boosters/month", "2027-01"), product("decks/late", "2027-01-29"),
    product("boosters/late", "2027-01-29"), product("boosters/today", "2027-01-15"), product("boosters/next", "2027-01-16"),
    product("boosters/past-month", "2026-12"),
  ];
  assert.deepEqual(upcomingProducts(products, "2027-01-15").map(({ daysLeft, path }) => [path, daysLeft]), [
    ["boosters/next", 1], ["boosters/late", 14], ["decks/late", 14], ["boosters/month", null], ["boosters/none", null],
  ]);
});

test("only addresses below the product directory are accepted", () => {
  for (const path of ["boosters/icg-1", "decks/jba-1", "other/new_card_selection/mha"]) assert.ok(isProductPath(path), path);
  for (const path of ["", "boosters", "boosters/", "boosters/../x", "/boosters/a", "cards/a", "boosters/a.php"]) assert.ok(!isProductPath(path), path);
});
