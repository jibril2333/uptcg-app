import assert from "node:assert/strict";
import test from "node:test";

const syncedAt = "2026-07-15T17:47:14.525Z";
const catalog = {
  syncedAt,
  series: [
    {
      cardCount: 27,
      colors: ["赤", "黄", "紫"],
      dataUrl: "/cards/ua44st/data.json",
      officialListUrl: "https://www.unionarena-tcg.com/jp/cardlist/?search=true&series=570044",
      productKey: "ua44st",
      productName: "ヱヴァンゲリヲン新劇場版【UA44ST】",
      seriesId: "570044",
      setCode: "UA44ST",
      syncedAt,
      workCode: "EVA",
    },
    {
      cardCount: 136,
      colors: ["赤", "黄", "紫"],
      dataUrl: "/cards/ua44bt/data.json",
      officialListUrl: "https://www.unionarena-tcg.com/jp/cardlist/?search=true&series=570144",
      productKey: "ua44bt",
      productName: "ヱヴァンゲリヲン新劇場版【UA44BT】",
      seriesId: "570144",
      setCode: "UA44BT",
      syncedAt,
      workCode: "EVA",
    },
    {
      cardCount: 120,
      colors: ["青", "緑"],
      dataUrl: "/cards/ua54bt/data.json",
      officialListUrl: "https://www.unionarena-tcg.com/jp/cardlist/?search=true&series=570154",
      productKey: "ua54bt",
      productName: "無職転生 ～異世界行ったら本気だす～【UA54BT】",
      seriesId: "570154",
      setCode: "UA54BT",
      syncedAt,
      workCode: "MST",
    },
    {
      cardCount: 10,
      colors: ["赤", "黄"],
      dataUrl: "/cards/promo-eva/data.json",
      officialListUrl: "https://www.unionarena-tcg.com/jp/cardlist/?search=true&series=570901",
      productKey: "promo-eva",
      productName: "プロモーションカード",
      seriesId: "570901-EVA",
      setCode: "PR",
      sourceSeriesId: "570901",
      syncedAt,
      workCode: "EVA",
    },
    {
      cardCount: 2,
      colors: ["青", "緑"],
      dataUrl: "/cards/promo-mst/data.json",
      officialListUrl: "https://www.unionarena-tcg.com/jp/cardlist/?search=true&series=570901",
      productKey: "promo-mst",
      productName: "プロモーションカード",
      seriesId: "570901-MST",
      setCode: "PR",
      sourceSeriesId: "570901",
      syncedAt,
      workCode: "MST",
    },
    {
      cardCount: 1,
      colors: ["緑"],
      coverImage: "https://www.unionarena-tcg.com/jp/images/cardlist/card/UA60BT_NEW-1-001.png",
      dataUrl: "/cards/ua60bt/data.json",
      officialListUrl: "https://www.unionarena-tcg.com/jp/cardlist/?search=true&series=570160",
      productKey: "ua60bt",
      productName: "新規作品タイトル【UA60BT】",
      seriesId: "570160",
      setCode: "UA60BT",
      syncedAt,
      workCode: "NEW",
    },
  ],
};

async function render(pathname = "/", cards = catalog) {
  globalThis.__UPTCG_CARD_CATALOG__ = cards;
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the homepage without the banner carousel", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>UA Deck Builder<\/title>/);
  assert.match(html, /我的置頂/);
  assert.match(html, /所有系列/);
  assert.match(html, /65<!-- --> 個/);
  assert.match(html, /置顶 無職轉生/);
  assert.match(html, /href="\/cards\?series=MST"/);
  assert.match(html, /href="\/cards\?series=EVA"/);
  assert.match(html, /href="\/cards\?series=NEW"/);
  assert.match(html, /新規作品タイトル/);
  assert.match(html, /href="\/collection"/);
  assert.match(html, /href="\/rules"/);
  assert.match(html, /href="\/settings"/);
  assert.match(html, /296<small>張<\/small>/);
  assert.match(html, /class="work-theme-root"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /我的收集/);
  assert.match(html, /規則與禁卡/);
  assert.match(html, /設定/);
  assert.doesNotMatch(html, /最強大的中文組牌神器|即時翻譯|登入 Google/);
  assert.doesNotMatch(html, /UPTCG 由熱愛|UPTCG 資料庫|關於我們|免責聲明|隱私政策|服務條款/);
  assert.doesNotMatch(html, /Tier 表|上位卡表|模擬器|玩家社群/);
  assert.doesNotMatch(html, /WHY UPTCG|為什麼選擇 UPTCG|全系列中文翻譯|智慧組牌系統/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|火焰樹|貓貓TCG/);
});

test("the page may use the whole screen of a phone", async () => {
  const html = await (await render()).text();
  const tags = html.match(/<meta name="viewport"[^>]*>/g);
  assert.deepEqual(tags, ['<meta name="viewport" content="width=device-width, viewport-fit=cover, initial-scale=1"/>']);
  // The browser writes the tag again from the data of the page.
  assert.ok(!html.includes("width=device-width, initial-scale"));
});

test("every page belongs to the app on the home screen", async () => {
  const html = await (await render("/decks")).text();
  // A browser takes the first link, and one without cookies fails behind a login page.
  const links = html.match(/<link[^>]*rel="manifest"[^>]*>/g);
  assert.equal(links?.length, 1);
  assert.match(links[0], /href="\/manifest\.webmanifest"/);
  assert.match(links[0], /crossorigin="use-credentials"/i);
  const response = await render("/manifest.webmanifest");
  assert.match(response.headers.get("content-type") ?? "", /^application\/manifest\+json/);
  const manifest = await response.json();
  assert.equal(manifest.name, "UA Deck Builder");
  assert.equal(manifest.short_name, "UA Deck");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, undefined);
});

test("health endpoint verifies the database and loaded card catalog", async (t) => {
  const previousDatabase = globalThis.__UPTCG_DB__;
  globalThis.__UPTCG_DB__ = {
    prepare(sql) {
      assert.match(sql, /sqlite_master/);
      return { first: async () => null };
    },
  };
  t.after(() => { globalThis.__UPTCG_DB__ = previousDatabase; });

  const response = await render("/api/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    productCount: 6,
    release: "development",
    version: "development",
  });
});

test("server-renders the locally cached official card catalog", async () => {
  const response = await render("/cards");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /系列卡表/);
  assert.match(html, /新世紀福音戰士/);
  assert.match(html, /無職轉生/);
  assert.match(html, /<strong>3<\/strong> 个作品/);
  assert.match(html, /<strong>296<\/strong> 张卡牌/);
  assert.match(html, /3 个产品 · 173 张/);
  assert.match(html, /2 个产品 · 122 张/);
  assert.match(html, /\/assets\/series\/small\/EVA\.webp/);
  assert.match(html, /src="\/api\/series-cover\?code=NEW&amp;size=small"/, "a new work shows its cover, not a card");
  assert.doesNotMatch(html, /src="[^"]*UA60BT_NEW-1-001/);
  assert.match(html, /新規作品タイトル/);
  assert.match(html, /UNION ARENA 官方卡表/);
});

test("a work that only has promotion cards goes by its own name", async () => {
  const promotion = catalog.series.find((item) => item.productKey === "promo-eva");
  const works = ["MKR", "NEW"].map((workCode) => ({
    ...promotion,
    productKey: `promo-${workCode.toLowerCase()}`,
    seriesId: `570901-${workCode}`,
    workCode,
    workTitle: workCode === "MKR" ? "魔法科高校の劣等生" : "新作",
  }));
  const html = await (await render("/cards", { series: works })).text();
  assert.match(html, /<strong>魔法科高中的劣等生<\/strong>/);
  assert.match(html, /<strong>新作<\/strong>/);
  assert.doesNotMatch(html, /<strong>プロモーションカード<\/strong>/);
});

test("a work opens with the cards of all its products", async () => {
  const tabs = async (code) => {
    const html = await (await render(`/cards?series=${code}`)).text();
    return [...html.matchAll(/role="tab" aria-selected="(\w+)">(.*?)<\/button>/g)].map(([, isSelected, label]) => [label.replace(/<[^>]+>/g, " ").trim(), isSelected === "true"]);
  };
  assert.deepEqual(await tabs("EVA"), [["全部 173", true], ["UA44BT 136", false], ["UA44ST 27", false], ["PR 10", false]]);
  assert.deepEqual(await tabs("NEW"), [], "a single product leaves nothing to choose");
});

test("server-renders the official rules and current restriction table", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  // Without the official site the list that ships with the app is shown.
  globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
  const { cards } = await (await render("/api/restrictions")).json();
  assert.equal(cards.find((card) => card.number === "EVA-1-105")?.limit, 2);
  const response = await render("/rules");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /<title>規則與禁卡表｜UA Deck<\/title>/);
  assert.match(html, /牌组构筑/);
  assert.match(html, /主牌组/);
  assert.match(html, /禁限卡表/);
  assert.match(html, /EVA-1-051/);
  assert.match(html, /EVA-1-004/);
  assert.match(html, /CGH-1-083/);
  assert.match(html, /CGD-1-070/);
  assert.match(html, /限制 (?:<!-- -->)?2(?:<!-- -->)? 张/);
  assert.match(html, /SAO-2-029/);
  assert.match(html, /2026\.04\.01/);
  assert.match(html, /2026\.10\.01/);
  assert.match(html, /禁限卡公告/);
  assert.match(html, /src="\/api\/card-image\?url=https%3A%2F%2Fwww\.unionarena-tcg\.com%2Fjp%2Fimages%2Fcardlist%2Fcard%2FUA44BT_EVA-1-051\.png&amp;size=small"/);
  assert.doesNotMatch(html, /src="\/cards\/ua44bt\/UA44BT_EVA-1-051\.png"/);
});

test("card image proxy streams official images and lets browsers keep them", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (input) => {
    assert.equal(String(input), "https://www.unionarena-tcg.com/jp/images/cardlist/card/UA44BT_EVA-1-051.png");
    return new Response(new Uint8Array([137, 80, 78, 71]), {
      headers: {
        "content-length": "4",
        "content-type": "image/png",
      },
    });
  };

  const source = encodeURIComponent("https://www.unionarena-tcg.com/jp/images/cardlist/card/UA44BT_EVA-1-051.png");
  const response = await render(`/api/card-image?url=${source}`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /^public, max-age=\d+$/);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [137, 80, 78, 71]);
});

test("card image proxy tries once more when the connection fails", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let failures = 1;
  let requests = 0;
  globalThis.fetch = async () => {
    requests += 1;
    if (failures-- > 0) throw new TypeError("fetch failed");
    return new Response(new Uint8Array([137]), { headers: { "content-type": "image/png" } });
  };
  const path = `/api/card-image?url=${encodeURIComponent("https://www.unionarena-tcg.com/jp/images/cardlist/card/A.png")}`;
  assert.equal((await render(path)).status, 200);
  failures = 5;
  assert.equal((await render(path)).status, 502);
  assert.equal(requests, 4);
});

test("card image proxy rejects non-official URLs", async () => {
  const source = encodeURIComponent("https://example.com/card.png");
  const response = await render(`/api/card-image?url=${source}`);
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "invalid_image_url" });
});

test("covers of new works come from the official product pages", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const requested = [];
  let published = "";
  globalThis.fetch = async (input) => {
    requested.push(String(input).replace("https://www.unionarena-tcg.com", ""));
    return String(input).endsWith(published) && published
      ? new Response(new Uint8Array([255, 216]), { headers: { "content-type": "image/jpeg" } })
      : new Response("missing", { status: 404, headers: { "content-type": "text/html" } });
  };

  published = "/jp/images/products/boosters/new-1/img_mv.jpg";
  const cover = await render("/api/series-cover?code=NEW");
  assert.equal(cover.status, 200);
  assert.equal(cover.headers.get("content-type"), "image/jpeg");
  assert.deepEqual(requested, ["/tc/images/products/boosters/new-1/img_mv.jpg", published]);

  published = "";
  const missing = await render("/api/series-cover?code=NEW");
  assert.equal(missing.status, 302);
  assert.equal(missing.headers.get("location"), "/assets/no-cover.webp");

  requested.length = 0;
  for (const code of ["", "../x", "a/b"]) {
    assert.equal((await render(`/api/series-cover?code=${encodeURIComponent(code)}`)).status, 400);
  }
  assert.deepEqual(requested, [], "invalid codes never reach the official site");
});

test("the release calendar reads announced products from the official site", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const entry = (path, date, name) => `<li class="productsDetail" data-tags="x"><a href="./${path}.php"><dl>
    <dt class="productsTit"><span class="js_productsTit">ブースターパック <br>${name}</span></dt>
    <dd class="productsDate"><span class="productsHeadTit">発売日</span><br>${date}</dd></dl></a></li>`;
  const pages = {
    "/jp/products/": entry("boosters/new-1", "2999.01.15", "新作") + entry("boosters/old-1", "2024.01.15", "旧作"),
    "/tc/products/": entry("boosters/new-1", "2999.01.15", "新作品"),
    "/jp/products/boosters/new-1.php": "<title>ブースターパック 新作【UA99BT】</title>",
  };
  const requested = [];
  globalThis.fetch = async (input) => {
    const path = String(input).replace("https://www.unionarena-tcg.com", "");
    requested.push(path);
    return pages[path] ? new Response(pages[path], { headers: { "content-type": "text/html" } }) : new Response("", { status: 404 });
  };

  const response = await render("/api/upcoming");
  assert.equal(response.status, 200);
  const { products } = await response.json();
  assert.deepEqual(products.map(({ name, originalName, path, setCode }) => ({ name, originalName, path, setCode })), [
    { name: "新作品", originalName: "新作", path: "boosters/new-1", setCode: "UA99BT" },
  ]);
  assert.ok(!requested.includes("/jp/products/boosters/old-1.php"), "released products are not looked up");

  globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
  assert.equal((await render("/api/upcoming")).status, 502);

  const html = await (await render("/upcoming")).text();
  assert.match(html, /發售預定/);
  assert.match(html, /href="\/upcoming"/);
});

test("product covers accept product paths only", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const requested = [];
  globalThis.fetch = async (input) => {
    requested.push(String(input));
    return new Response(new Uint8Array([255, 216]), { headers: { "content-type": "image/jpeg" } });
  };
  for (const path of ["", "../secret", "boosters/../../x", "https://example.com/a", "boosters/a?b"]) {
    assert.equal((await render(`/api/product-cover?path=${encodeURIComponent(path)}`)).status, 400, path);
  }
  assert.deepEqual(requested, []);
  assert.equal((await render("/api/product-cover?path=boosters/icg-1")).status, 200);
  assert.deepEqual(requested, ["https://www.unionarena-tcg.com/tc/images/products/boosters/icg-1/img_mv.jpg"]);
});

test("server-renders the local deck library", async () => {
  const response = await render("/decks");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>我的牌組｜UA Deck<\/title>/);
  assert.match(html, /<h1>我的牌組<\/h1>/);
  assert.match(html, /新建牌組/);
  assert.match(html, /href="\/decks\/new"/);
});

test("server-renders the local card collection tracker", async () => {
  const response = await render("/collection");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>我的收集｜UA Deck<\/title>/);
  assert.match(html, /<h1>我的收集<\/h1>/);
  assert.match(html, /新世紀福音戰士/);
  assert.match(html, /無職轉生/);
  assert.match(html, /新規作品タイトル/);
  // Counts are not known before the records are read; a zero would look like an empty collection.
  assert.match(html, /- \/ 173 种 · - 张/);
  assert.doesNotMatch(html, /¥0/);
  assert.match(html, /href="\/collection"/);
  assert.doesNotMatch(html, /只看已拥有/);
  assert.doesNotMatch(html, /aria-label="卡牌产品"/);
});

test("server-renders the wanted cards under the collection", async () => {
  assert.match(await (await render("/collection")).text(), /href="\/collection\/wanted"/);
  const response = await render("/collection/wanted");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>想要的卡｜UA Deck<\/title>/);
  assert.match(html, /<h1>想要的卡<\/h1>/);
  assert.doesNotMatch(html, /¥0/);
});

test("server-renders personal settings and backup controls", async (t) => {
  t.after(() => { delete process.env.UPTCG_VERSION; });
  process.env.UPTCG_VERSION = "2026.01.02-abcdef0";
  const response = await render("/settings");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>設定｜UA Deck<\/title>/);
  assert.match(html, /数据概览/);
  assert.match(html, /导出备份/);
  assert.match(html, /恢复备份/);
  assert.match(html, /版本<\/span><output>2026\.01\.02-abcdef0<\/output>/);
  assert.match(html, /卡牌数据/);
  assert.match(html, /检查更新/);
  assert.match(html, /自动更新/);
  assert.match(html, /自动更新频率/);
  assert.match(html, /每 6 小时/);
  assert.match(html, /每 12 小时/);
  assert.match(html, /每天/);
  assert.match(html, /每 2 天/);
  assert.match(html, /每周/);
  assert.match(html, /自动更新时间（日本时间）/);
  assert.match(html, /ntfy 通知/);
  assert.match(html, /服务器/);
  assert.match(html, /Topic/);
  assert.match(html, /访问令牌/);
  assert.match(html, /测试/);
  assert.match(html, /3<!-- --> 个作品 · <!-- -->6<!-- --> 个产品 · <!-- -->296<!-- --> 张/);
  assert.doesNotMatch(html, /卡表与运行环境|Docker · SQLite|Cloudflare Tunnel|持久化储存/);
  assert.doesNotMatch(html, /管理这台 Mac 上的个人资料备份/);
});

test("server-renders the work and color setup before the deck editor", async () => {
  const response = await render("/decks/new");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>新建牌組｜UA Deck<\/title>/);
  assert.match(html, /选择作品/);
  assert.match(html, /aria-label="颜色"/);
  assert.match(html, /红色/);
  assert.match(html, /蓝色/);
  assert.match(html, /选择卡牌/);
  assert.match(html, /無職轉生/);
  assert.match(html, /新世紀福音戰士/);
  assert.match(html, /新規作品タイトル/);
  assert.doesNotMatch(html, /牌組編輯器|保存牌組|导出图片/);
});

test("the search finds works by both ways of writing and cards of all works", async () => {
  const card = (folder, cardNo, name) => ({ cardNo, effect: "", image: `/cards/${folder}/${cardNo}.png`, name, trigger: "" });
  const many = Array.from({ length: 100 }, (_, index) => ({ card: card("ua44bt", `EVA-${index}`, "綾波 レイ"), workCode: "EVA" }));
  const cards = [{ card: card("ua54bt", "MST-1", "エリス"), workCode: "MST" }, ...many, { card: card("ua60bt", "NEW-1", "綾波 レイ"), workCode: "NEW" }];
  globalThis.__UPTCG_CARDS__ = async () => cards;
  const find = async (query) => {
    const response = await render(`/api/search?${new URLSearchParams(query)}`);
    return { status: response.status, ...await response.json() };
  };

  assert.deepEqual((await find({ q: "福音战士" })).works, ["EVA"]);
  assert.deepEqual((await find({ q: "福音戰士 ua44st" })).works, ["EVA"]);
  assert.deepEqual((await find({ q: "ua54" })).works, ["MST"]);
  const first = await find({ q: "綾波" });
  assert.equal(first.total, 101);
  assert.equal(first.cards[0].workCode, "NEW", "in the order of the card list");
  const rest = await find({ offset: String(first.cards.length), q: "綾波" });
  assert.equal(first.cards.length + rest.cards.length, 101);
  assert.equal((await find({ q: "綾波 エリス" })).total, 0, "every word has to occur");
  assert.equal((await find({ q: " " })).status, 400);
});
