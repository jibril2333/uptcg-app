import assert from "node:assert/strict";
import test from "node:test";
import { cardNumber, exceededLimits, limitReached } from "../app/decks/deck-rules.ts";
import { chanceToSee, drawCard, keepHand, redraw, startGame } from "../app/decks/play/draw.ts";
import { groupPrintings, neededCards, ownedCopies } from "../app/decks/shortage.ts";
import { limitsOn, parseRestrictions } from "../app/rules/restrictions.ts";

const card = (cardNo, { image = cardNo, rarity = "C", trigger = "-" } = {}) => ({
  cardNo, detailOfficialUrl: "", image, imageFileName: `${image.replace("/", "_")}.png`, name: `卡 ${cardNo}`, rarity, trigger,
});
const copies = (count, ...rest) => ({ card: card(...rest), count });

const officialPage = `
<section id="limitedCard270401" class="x"><h2 class="largeTit"><span>2027年4月1日(木)施行<br>カードの使用制限について</span></h2>
  <h3 class="mediumTit">制限カード(1枚)</h3><p>デッキに1枚しか入れることができないカードです。</p>
  <h4>作品 A</h4><h5 class="xSmallTit">AAA-1-010 <br class="sp">先の カード</h5><img src="/jp/images/cardlist/card/UA90BT_AAA-1-010.png">
  <h3>制限解除</h3><h4>作品 A</h4><h5>AAA-1-011 <br>解除カード</h5></section>
<section id="limitedCardlist"><h2><span>現在施行中の<br>カードの使用制限について</span></h2>
  <h3>禁止カード</h3><h4>作品 B</h4><h5>BBB-1-001 <br>禁止カード</h5><img src="/jp/images/rules/limited/UA91BT_BBB-1-001_R.png">
  <h3>制限カード(2枚)</h3><h4>作品 B</h4><h5>BBB-1-002 <br>二枚 &amp; カード</h5><h5>AAA-1-010 <br>先のカード</h5><img src="/jp/images/cardlist/card/UA91ST_BBB-1-002_p1.png"></section>`;

test("reads the official limits, announced changes first", () => {
  assert.deepEqual(parseRestrictions(officialPage), [
    { effectiveDate: "2027-04-01", limit: 1, name: "先の カード", number: "AAA-1-010", set: "UA90BT", workName: "作品 A" },
    { effectiveDate: "", limit: 0, name: "禁止カード", number: "BBB-1-001", set: "UA91BT", workName: "作品 B" },
    { effectiveDate: "", limit: 2, name: "二枚 & カード", number: "BBB-1-002", set: "UA91ST", workName: "作品 B" },
  ]);
  assert.deepEqual(parseRestrictions("<html>maintenance</html>"), []);
});

test("announced limits apply from their day on", () => {
  const cards = parseRestrictions(officialPage);
  assert.equal(limitsOn(cards, "2027-03-31").get("AAA-1-010"), undefined);
  assert.equal(limitsOn(cards, "2027-04-01").get("AAA-1-010"), 1);
  assert.equal(limitsOn(cards, "2027-03-31").get("BBB-1-001"), 0);
});

test("all printings of a number share one limit", () => {
  assert.equal(cardNumber({ cardNo: "UA44BT/EVA-1-005" }), "EVA-1-005");
  assert.equal(cardNumber({ cardNo: "UA44BT/EVA-1-AP01★" }), "EVA-1-AP01");
  const deck = [copies(2, "UA44BT/EVA-1-005"), copies(1, "UA44BT/EVA-1-005", { image: "UA44BT/EVA-1-005_p1", rarity: "C★" }), copies(1, "UAPR/EVA-1-005")];
  assert.deepEqual(limitReached(deck, card("UA44BT/EVA-1-005"), new Map()), { label: "EVA-1-005", limit: 4 });
  assert.equal(limitReached(deck, card("UA44BT/EVA-1-006"), new Map()), null);
  assert.deepEqual(limitReached([copies(2, "UA44ST/EVA-1-105")], card("UA44ST/EVA-1-105"), new Map([["EVA-1-105", 2]])), { label: "EVA-1-105", limit: 2 });
  assert.deepEqual(limitReached([], card("UA01BT/ABC-1-001"), new Map([["ABC-1-001", 0]])), { label: "ABC-1-001", limit: 0 });
});

test("special triggers are limited to four of each kind", () => {
  const deck = [copies(3, "UA44BT/EVA-1-001", { trigger: "[カラー] 甲" }), copies(1, "UA44BT/EVA-1-002", { trigger: "[カラー] 乙" })];
  assert.deepEqual(limitReached(deck, card("UA44BT/EVA-1-003", { trigger: "[カラー] 丙" }), new Map()), { label: "カラー", limit: 4 });
  assert.equal(limitReached(deck, card("UA44BT/EVA-1-003", { trigger: "[スペシャル] 丙" }), new Map()), null);
  assert.equal(limitReached([copies(4, "UA44BT/EVA-1-001", { trigger: "[ドロー] 甲" })], card("UA44BT/EVA-1-003", { trigger: "[ドロー] 丙" }), new Map()), null);
  assert.deepEqual(limitReached(Array.from({ length: 13 }, (_, index) => copies(index ? 4 : 2, `UA44BT/EVA-1-1${index + 10}`)), card("UA44BT/EVA-1-003"), new Map()), { label: "牌组", limit: 50 });
});

test("saved decks show what exceeds the limits in force", () => {
  const deck = [
    copies(4, "UA44ST/EVA-1-105"),
    copies(4, "UA44BT/EVA-1-001", { trigger: "[ファイナル] 甲" }),
    copies(1, "UA44BT/EVA-1-002", { trigger: "[ファイナル] 乙" }),
  ];
  assert.deepEqual(exceededLimits(deck, new Map([["EVA-1-105", 2]])), [
    { count: 4, label: "EVA-1-105 卡 UA44ST/EVA-1-105", limit: 2 },
    { count: 5, label: "ファイナル", limit: 4 },
  ]);
  assert.deepEqual(exceededLimits(deck.slice(0, 2), new Map()), []);
});

test("missing cards count every owned printing and are bought at the best offer", () => {
  const regular = card("UA44BT/EVA-1-005", { rarity: "SR" });
  const parallel = card("UA44BT/EVA-1-005", { image: "UA44BT/EVA-1-005_p1", rarity: "SR★" });
  const other = card("UA44BT/EVA-1-001");
  const deck = (id, cards) => ({ cards, id, name: id, seriesCode: "EVA", seriesName: "新世紀福音戰士", updatedAt: "" });
  const decks = [deck("a", [{ card: parallel, count: 4 }]), deck("b", [{ card: regular, count: 2 }, { card: other, count: 1 }])];
  const offers = new Map([[parallel, { sell: 900, stock: "3" }], [regular, { sell: 50, stock: "×" }]]);
  const find = (item) => offers.get(item) ?? null;
  const owned = ownedCopies([{ card: regular, count: 1 }, { card: parallel, count: 2 }, { card: other, count: 3 }]);
  const summary = (items) => items.map((item) => [item.number, item.missing, item.card.image]);

  assert.deepEqual(summary(neededCards(decks, owned, groupPrintings([regular, parallel, other]), find)), [
    ["EVA-1-001", 0, other.image],
    ["EVA-1-005", 3, parallel.image],
  ]);
  offers.set(regular, { sell: 50, stock: "8" });
  assert.deepEqual(summary(neededCards(decks.slice(0, 1), owned, groupPrintings([regular, parallel]), find)), [["EVA-1-005", 1, regular.image]]);
  // Before the catalogue is read the printing in the deck stands.
  assert.deepEqual(summary(neededCards(decks.slice(0, 1), new Map(), new Map(), find)), [["EVA-1-005", 4, parallel.image]]);
});

test("a game follows the official preparation", () => {
  const cards = Array.from({ length: 50 }, (_, index) => index);
  const game = startGame(cards, () => 0.999999);
  assert.deepEqual([game.hand.length, game.life.length, game.deck.length], [7, 0, 43]);
  assert.equal(drawCard(game), game, "nothing is drawn before the hand is kept");

  const second = redraw(game);
  assert.deepEqual([second.hand.length, second.deck.length, second.isRedrawn], [7, 43, true]);
  assert.ok(second.hand.every((item) => !game.hand.includes(item)), "the first hand returns after the new one is drawn");
  assert.equal(redraw(second), second, "only once");

  const kept = drawCard(keepHand(second));
  assert.deepEqual([kept.hand.length, kept.life.length, kept.deck.length], [8, 7, 35]);
  assert.deepEqual([...kept.hand, ...kept.life, ...kept.deck].sort((a, b) => a - b), cards);
  assert.equal(redraw(kept), kept);
});

test("chances follow the cards seen", () => {
  assert.equal(chanceToSee(50, 0, 7), 0);
  assert.equal(chanceToSee(50, 50, 7), 1);
  assert.ok(Math.abs(chanceToSee(50, 1, 7) - 7 / 50) < 1e-12);
  assert.ok(Math.abs(chanceToSee(50, 4, 7) - (1 - (43 * 42 * 41 * 40) / (50 * 49 * 48 * 47))) < 1e-12);
  assert.equal(chanceToSee(10, 4, 10), 1);
});
