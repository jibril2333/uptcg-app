import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

test("card sync keeps official images remote", async () => {
  const source = await readFile(new URL("../scripts/sync-ua-cards.mjs", import.meta.url), "utf8");

  assert.match(source, /imageOfficialUrl/);
  assert.match(source, /image: `\/cards\/\$\{productKey\}\/\$\{card\.imageFileName\}`/);
  assert.doesNotMatch(source, /fetchWithRetry\(card\.imageOfficialUrl/);
  assert.doesNotMatch(source, /writeFile\([^\n]*card\.imageFileName/);
  assert.doesNotMatch(source, /Images\s+\$\{/);
});

test("general cards form one work whichever way their numbers are written", async (t) => {
  const cards = [
    ["UAPR/2025-AP01", "UNION ARENA"],
    ["UAPR/UAR2627-001", "UNION ARENA"],
    ["UAPR/IMS_AP01", "アイドルマスター"],
    ["UAPR/NEW-1-001", "新作"],
  ];
  const image = (cardNo) => `/jp/images/cardlist/card/${cardNo.replace("/", "_")}.png`;
  const list = `<select name="series"><option value="570901">プロモーションカード</option></select>
    <span class="searchCount">${cards.length}</span>${cards.map(([cardNo]) => `<a class="modalCardDataOpen"
      href="./detail_iframe.php?card_no=${encodeURIComponent(cardNo)}"><img data-src="${image(cardNo)}" alt="${cardNo} カード"></a>`).join("")}`;
  let details = 0;
  const official = createServer((request, response) => {
    const cardNo = new URL(request.url, "http://localhost").searchParams.get("card_no");
    if (cardNo) details += 1;
    const title = cards.find(([number]) => number === cardNo)?.[1];
    response.end(cardNo ? `<span class="cardNumData">${cardNo}</span><dd class="cardDataTitleCol"><img alt="${title}"></dd>` : list);
  });
  await new Promise((resolve) => official.listen(0, "127.0.0.1", resolve));
  const folder = await mkdtemp(path.join(os.tmpdir(), "uptcg-sync-"));
  t.after(async () => {
    official.close();
    await rm(folder, { force: true, recursive: true });
  });

  // An earlier version took the year of the general cards for a work of its own.
  const [data, assets] = [path.join(folder, "data"), path.join(folder, "assets")];
  const series = [["UNI", 0], ["UAR2627", 1], ["IMS", 2], ["NEW", 3]].map(([workCode, index]) => {
    const productKey = `promo-${workCode.toLowerCase()}`;
    const [cardNo, title] = cards[index];
    return {
      cardCount: 1,
      cards: [{ cardNo, imageFileName: image(cardNo).split("/").pop(), title, workCode }],
      dataFile: `${productKey}.json`,
      productKey,
      productName: "プロモーションカード",
      seriesId: `570901-${workCode}`,
      sourceSeriesId: "570901",
      workCode,
    };
  });
  await mkdir(data);
  await writeFile(path.join(data, "catalog.json"), JSON.stringify({ series }));
  for (const item of series) {
    await mkdir(path.join(assets, item.productKey), { recursive: true });
    await writeFile(path.join(data, item.dataFile), JSON.stringify(item));
    await writeFile(path.join(assets, item.productKey, "data.json"), JSON.stringify(item));
  }

  const sync = async () => {
    await promisify(execFile)(process.execPath, [fileURLToPath(new URL("../scripts/sync-ua-cards.mjs", import.meta.url)), "--all", "--refresh"], {
      env: {
        ...process.env,
        UPTCG_CARD_ASSET_DIR: assets,
        UPTCG_CARD_DATA_DIR: data,
        UPTCG_OFFICIAL_ORIGIN: `http://127.0.0.1:${official.address().port}`,
      },
    });
    const catalog = JSON.parse(await readFile(path.join(data, "catalog.json"), "utf8"));
    return catalog.series.map(({ cardCount, workCode, workTitle }) => [workCode, cardCount, workTitle]);
  };
  const expected = [["IMS", 1, "アイドルマスター"], ["NEW", 1, "新作"], ["UNI", 2, "UNION ARENA"]];
  assert.deepEqual(await sync(), expected);
  assert.equal(details, cards.length);
  assert.deepEqual(await sync(), expected);
  assert.equal(details, cards.length, "an unchanged list is not read card by card again");
});
