import assert from "node:assert/strict";
import test from "node:test";
import { createPriceFinder, formatStock, formatYen, joinOffers, parseListings, parseShopPages, totalPrice } from "../app/prices/shop-offers.ts";

const listing = ({ id = "eva1/1", kind = "sell", name, number, old, price, rarity, stock }) => `<div
class="col-md"><div
class="card-product position-relative mt-4 "><img
src="star.svg" alt="Star" class="star"/>
<a
href="https://yuyu-tei.jp/${kind}/ua/card/${id}"><img
src="1.jpg" alt="${number} ${rarity} ${name}" class="card img-fluid"/></a>
<strong
class="d-block text-end ">
${price} 円
</strong>${stock ? `<label
class="cart_sell_zaiko">
在庫 :
${stock}
</label>` : ""}${old ? `<small><del>${old} 円</del></small>` : ""}</div></div>`;

const card = (cardNo, rarity, imageFileName = "x.png") => ({ cardNo, imageFileName, rarity });

test("the pages of a work are found by its code", () => {
  const pages = parseShopPages(`<a href="https://yuyu-tei.jp/sell/ua/s/gim1">1</a><option value="gim2">2</option>
    <a href="/sell/ua/s/gim1">1</a><a href="/sell/ua/s/kj81">8</a><a href="/sell/ua/s/search">x</a><input value="1">`);
  assert.deepEqual([...pages], [["GIM", ["gim1", "gim2"]], ["KJ8", ["kj81"]]]);
});

test("listings carry the current price, the stock and what the shop pays", () => {
  const selling = parseListings([
    listing({ id: "eva1/10", name: "A &amp; B", number: "UA44BT/EVA-1-005", price: "12,800", rarity: "SR★★", stock: "2" }),
    listing({ id: "eva1/11", name: "C", number: "UA44BT/EVA-1-006 ", old: "120", price: "80", rarity: "C", stock: "◯" }),
    '<div class="card-product">no card</div>',
  ].join(""));
  const buying = parseListings(listing({ id: "eva1/10", kind: "buy", name: "A &amp; B", number: "UA44BT/EVA-1-005", old: "4,000", price: "6,000", rarity: "SR★★" }));
  assert.deepEqual(joinOffers(selling, buying), [
    { buy: 6000, name: "A & B", number: "UA44BT/EVA-1-005", path: "/sell/ua/card/eva1/10", rarity: "SR★★", sell: 12800, stock: "2" },
    { buy: null, name: "C", number: "UA44BT/EVA-1-006", path: "/sell/ua/card/eva1/11", rarity: "C", sell: 80, stock: "◯" },
  ]);
});

test("a card only takes the price of its own printing", () => {
  const offer = (number, rarity, name, sell) => ({ buy: null, name, number, path: "", rarity, sell, stock: "" });
  const find = createPriceFinder([
    offer("UA/X-1", "SR", "A", 100), offer("UA/X-1", "SR★", "A(パラレル)", 900),
    offer("UAPR/X-2", "UR", "B", 2000), offer("UAPR/X-2", "UR", "B(WINNERver.)", 5000),
    offer("UAPR/X-3", "PR-C", "C", 300), offer("UAPR/X-4", "PR", "D", 220),
    offer("UA/X-AP01", "-", "APカード(ノーマル仕様)", 80), offer("UA/X-AP01", "-", "APカード(キラ仕様)", 180),
  ]);
  const price = (...values) => find(card(...values))?.sell ?? null;
  assert.equal(price("UA/X-1", "SR"), 100);
  assert.equal(price("UA/X-1", "SR★", "X-1_p1.png"), 900);
  assert.equal(price("UA/X-1", "SR★★", "X-1_p2.png"), null);
  assert.equal(price("UAPR/X-2", "UR"), 2000);
  assert.equal(price("UAPR/X-2", "UR", "X-2_p1.png"), 5000);
  assert.equal(price("UAPR/X-3", "C"), 300);
  assert.equal(price("UAPR/X-3", "C", "X-3_p1.png"), null);
  assert.equal(price("UAPR/X-4", "PR"), 220);
  assert.equal(price("UA/X-AP01", ""), 80);
  assert.equal(price("UA/X-AP01", "", "X-AP01_p1.png"), null, "the numbered printing is not sold there");
  assert.equal(price("UA/X-9", "C"), null);
});

test("a total counts every copy and is left open without any price", () => {
  const find = createPriceFinder([{ buy: null, name: "A", number: "UA/X-1", path: "", rarity: "C", sell: 80, stock: "" }]);
  const priced = { card: card("UA/X-1", "C"), count: 3 };
  const unknown = { card: card("UA/X-2", "C"), count: 1 };
  assert.equal(totalPrice(find, [priced, unknown]), 240);
  assert.equal(totalPrice(find, [unknown]), null);
  assert.equal(totalPrice(find, []), 0);
});

test("prices and stock are written the same way everywhere", () => {
  assert.equal(formatYen(12800), "¥12,800");
  assert.equal(formatYen(0), "¥0");
  assert.equal(formatYen(null), "-");
  assert.deepEqual(["×", "3", "◯", ""].map(formatStock), ["0 张", "3 张", "有货", "-"]);
});
