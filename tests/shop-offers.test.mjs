import assert from "node:assert/strict";
import test from "node:test";
import { parsePaoCategories, parsePaoListings, parsePaoPageCount, withoutSharedNumbers } from "../app/prices/pao.ts";
import { bestOffer, createPriceFinder, formatStock, formatYen, shops, totalPrice } from "../app/prices/shop-offers.ts";
import { joinOffers, parseListings, parseShopPages } from "../app/prices/yuyutei.ts";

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

const paoItem = ({ id = "000000000001", name, price, regular, stock }) => `<li class="itemList__unit">
  <a href="/view/item/${id}?category_page_id=EVA" class="itemWrap"><span class="itemImg"><img src="1.jpg" alt="${name}"></span>
    <p class="itemName">${name}</p></a>
  <div class="price-stock-wrap">${regular ? `<p class="itemPrice itemPrice--regular">通常価格：${regular}円<small>(税込)</small></p>
      <p class="itemPrice itemPrice--sale">特価価格：${price}円<small>(税込)</small></p>` : `<p class="itemPrice">${price}円<small>(税込)</small></p>`}
      <p class="itemstock"><small>残りあと${stock}個</small></p></div>
  <p class="itemcartbtn">${stock ? "カートに入れる" : "売り切れ"}</p></li>`;

test("the categories of PAO are those of this game, with or without its mark", () => {
  const link = (category) => `<li><a href="/view/category/${category}" class="tsc_cat">x</a>`;
  const categories = parsePaoCategories(`${link("DGM")}<ul data-listname="ユニオンアリーナ > タイトル別">${link("EVA")}
    <ul data-listname="ユニオンアリーナ > タイトル別 > ヱヴァンゲリヲン"><a href="/view/category/UA44BT">x</a></ul>
    ${link("UADGM")}${link("UAPR")}</ul><ul data-listname="遊戯王">${link("PSE")}</ul>`);
  assert.deepEqual([...categories], [["EVA", "EVA"], ["DGM", "UADGM"]]);
  assert.equal(parsePaoPageCount('<li class="pager-list pager-selected">1</li><li class="pager-list"><a href="/view/category/EVA?page=2">2</a></li><li class="pager-list pager-btn"> <a href="/view/category/EVA?page=8">＞</a></li>'), 8);
  assert.equal(parsePaoPageCount("<ul></ul>"), 1);
});

test("listings of PAO are read from their one line of text", () => {
  const read = (name, values) => parsePaoListings(paoItem({ name, price: "80", stock: 3, ...values })).map(({ number, rarity }) => [number, rarity].join("|"))[0];
  assert.deepEqual(parsePaoListings(paoItem({ id: "000000163723", name: "式波・アスカ・ラングレー SR★★ EVA-1-1132", price: "17,600", regular: "20,000", stock: 0 })), [{
    buy: null, name: "式波・アスカ・ラングレー SR★★ EVA-1-1132", number: "EVA-1-113", path: "/view/item/000000163723", rarity: "SR★★", sell: 17600, stock: "×",
  }]);
  assert.equal(parsePaoListings(paoItem({ name: "綾波 レイ C EVA-1-069", price: "20", stock: 34 }))[0].stock, "34");
  assert.equal(read("綾波 レイ C EVA-1-069 ST"), "ST/EVA-1-069|C");
  assert.equal(read("カナタ R★ SYN-1-077"), "SYN-1-077|R★");
  assert.equal(read("ジンの写真　R（ノーマル仕様） HTR-1-109N ST"), "ST/HTR-1-109|R");
  assert.equal(read("月島 蛍 U UAPR/HIQ-1-083"), "UAPR/HIQ-1-083|U");
  assert.equal(read("石神 千空　UAPR DST-P-003"), "UAPR/DST-P-003|PR");
  assert.equal(read("アリス：ワンダーランドバニー PcSR★ NIK-2-0401"), "NIK-2-040|PcSR★");
  assert.equal(read("ACTION POINT（綾波 レイ） AP EVA-1-AP02"), "EVA-1-AP02|");
  assert.equal(read("ACTION POINT（綾波 レイ） AP★ EVA-1-AP021"), "EVA-1-AP02|★");
  assert.equal(read("ACTION POINT（キリトST）  SAO-1-AP01"), "ST/SAO-1-AP01|");
  assert.equal(read("ACTION POINT（牛島若利）  HIQ-1-A06"), "HIQ-1-AP06|");
  for (const name of ["【プレイ用】綾波 レイ C EVA-1-069", "【初期キズあり】綾波 レイ C EVA-1-069", "SAO 青色コモンまとめ売り（２枚セット）"]) assert.equal(read(name), undefined);
});

test("a card is looked up the way PAO writes it", () => {
  const { printing } = shops.find((shop) => shop.id === "pao");
  const find = createPriceFinder(parsePaoListings([
    paoItem({ name: "A C HTR-1-030", price: "10", stock: 1 }), paoItem({ name: "A C★ HTR-1-0301", price: "300", stock: 1 }),
    paoItem({ name: "A C UAPR/HTR-1-030", price: "50", stock: 1 }), paoItem({ name: "A C HTR-1-030 ST", price: "20", stock: 1 }),
    paoItem({ name: "ACTION POINT AP HTR-1-AP01", price: "90", stock: 1 }), paoItem({ name: "ACTION POINT AP★ HTR-1-AP011", price: "9,000", stock: 0 }),
    paoItem({ name: "B UR UAPR/HTR-1-040", price: "2,000", stock: 1 }), paoItem({ name: "B UR(WINNER) UAPR/HTR-1-040W", price: "5,000", stock: 1 }),
  ].join("")));
  const price = (...values) => find(printing(card(...values)))?.sell ?? null;
  assert.equal(price("UA03BT/HTR-1-030", "C"), 10);
  assert.equal(price("EX01BT/HTR-1-030", "C★", "x_p1.png"), 300);
  assert.equal(price("UAPR/HTR-1-030", "C"), 50);
  assert.equal(price("UA03ST/HTR-1-030", "C"), 20);
  assert.equal(price("UA01DC/HTR-1-030", "C"), null, "a reprint is not told apart there");
  assert.equal(price("UA03BT/HTR-1-AP01", ""), 90);
  assert.equal(price("UA03BT/HTR-1-AP01", "", "x_p1.png"), 9000);
  assert.equal(price("UA03BT/HTR-1-AP01★", "", "x_s.png"), 9000);
  assert.equal(price("UAPR/HTR-1-040", "UR"), 2000);
  assert.equal(price("UAPR/HTR-1-040", "UR", "x_p1.png"), 5000);
});

test("an action point number shared by different cards has no price at PAO", () => {
  const offers = parsePaoListings([
    paoItem({ name: "ACTION POINT（一護、ルキア） AP BLC-4-AP01", price: "190", stock: 1 }), paoItem({ name: "ACTION POINT（黒崎 一護） AP BLC-4-AP01", price: "11,400", stock: 0 }),
    paoItem({ name: "☆特価中☆ACTION POINT （アスタ） AP BCV-1-AP01", price: "4,250", stock: 1 }), paoItem({ name: "ACTION POINT （アスタ） AP BCV-1-AP01", price: "4,750", stock: 1 }),
    paoItem({ name: "ACTION POINT AP★ BCV-1-AP011", price: "90,000", stock: 0 }),
  ].join(""));
  assert.deepEqual(withoutSharedNumbers(offers).map((offer) => offer.sell), [4250, 4750, 90000]);
});

test("the best offer is the cheapest one in stock", () => {
  const offer = (sell, stock) => ({ buy: null, name: "", number: "", path: "", rarity: "", sell, stock });
  assert.equal(bestOffer([offer(80, "◯"), offer(47, "×")]).sell, 80);
  assert.equal(bestOffer([offer(80, "◯"), offer(76, "42")]).sell, 76);
  assert.equal(bestOffer([offer(80, "×"), null, offer(47, "×")]).sell, 47);
  assert.equal(bestOffer([null, null]), null);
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
