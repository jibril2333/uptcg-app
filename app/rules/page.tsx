import type { Metadata } from "next";
import { buildWorks } from "../card-data";
import { officialCardImage, thumbnail } from "../card-image";
import { Icon } from "../components/Icon";
import { ENERGY_HUES, palette } from "../components/palette";
import { tokyoDate } from "../upcoming/official-products";
import { loadRestrictions } from "./restriction-source";
import { liftedRestrictions } from "./rules-data";

export const metadata: Metadata = {
  title: "規則與禁卡表｜UPTCG",
  description: "UNION ARENA 基本规则、赛事牌组规范及日文版现行禁限卡表。",
};

const officialRulesUrl = "https://www.unionarena-tcg.com/jp/rules/";
const officialRestrictionsUrl = "https://www.unionarena-tcg.com/jp/rules/limited.php";
const officialFaqUrl = "https://www.unionarena-tcg.com/jp/faq/list.php?type=0";
const championshipRegulationUrl = "https://www.unionarena-tcg.com/jp/pdf/cs2026-27_regulation.pdf";

const deckRules = [
  { value: "50", unit: "张", label: "主牌组" },
  { value: "3", unit: "张", label: "AP 卡" },
  { value: "4", unit: "张", label: "同一卡号上限" },
  { value: "1", unit: "个", label: "作品代码" },
];

/** From forbidden to limited to two copies. */
const limitHues = [ENERGY_HUES.赤, 50, ENERGY_HUES.黄];

const ruleNotes = [
  { title: "作品统一", detail: "以卡号斜线后的作品代码为准，50 张卡必须相同。" },
  { title: "颜色", detail: "没有限制，一副牌组可以混用多种颜色。" },
  { title: "同一卡号", detail: "以斜线后的编号为准，普通版、平行版与再录版合并计算，最多 4 张。" },
  { title: "触发卡", detail: "特殊（スペシャル）、颜色（カラー）、最终（ファイナル）触发各自合计最多 4 张。" },
  { title: "胜利条件", detail: "对手生命区为 0；或对手牌库为 0，且在开始阶段无法抽牌。" },
  { title: "赛事", detail: "通常为 30 分钟一局。对规则有疑问时暂停游戏并呼叫裁判，以现场裁定为准。" },
];

const officialLinks = [
  { label: "官方规则中心", href: officialRulesUrl },
  { label: "规则 Q&A", href: officialFaqUrl },
  { label: "禁限卡公告", href: officialRestrictionsUrl },
  { label: "CHAMPIONSHIP 26-27 赛事规章", href: championshipRegulationUrl },
];

function displayDate(value: string) {
  return value.replaceAll("-", ".");
}

function officialCardUrl(cardNo: string) {
  return `https://www.unionarena-tcg.com/jp/cardlist/detail.php?card_no=${encodeURIComponent(cardNo)}`;
}

export default async function RulesPage() {
  const restrictedCards = await loadRestrictions();
  const today = tokyoDate();
  const inForceSince = restrictedCards.map((card) => card.effectiveDate).filter((date) => date <= today).sort().at(-1);
  const workNames = new Map(buildWorks().map((work) => [work.code, work.name]));
  const limits = [0, 1, 2].map((limit) => ({
    count: restrictedCards.filter((card) => card.limit === limit).length,
    label: limit ? `限制 ${limit} 张` : "禁止",
  }));

  return (
    <main className="main main--reading">
      <header className="page-header">
        <h1>規則與禁卡表</h1>
        <p className="stat-line"><span>禁限卡生效 <strong>{inForceSince ? displayDate(inForceSince) : "-"}</strong></span></p>
      </header>

      <div className="groups">
        <section aria-labelledby="deck-rules-title">
          <header><h2 id="deck-rules-title">牌组构筑</h2></header>
          <div className="tiles">
            {deckRules.map((rule) => <div key={rule.label}><span>{rule.label}</span><strong>{rule.value}<small>{rule.unit}</small></strong></div>)}
          </div>
          <dl className="group">
            {ruleNotes.map((rule) => <div className="row row--note" key={rule.title}><dt>{rule.title}</dt><dd>{rule.detail}</dd></div>)}
          </dl>
        </section>

        <section aria-labelledby="restriction-title">
          <header><h2 id="restriction-title">禁限卡表</h2></header>
          <div className="tiles tiles--three">
            {limits.map((limit, index) => <div key={limit.label} style={palette(limitHues[index])}><span>{limit.label}</span><strong>{limit.count}<small>种</small></strong></div>)}
          </div>
          <div className="group">
            {restrictedCards.map((card) => (
              <a className="row row--card" href={officialCardUrl(`${card.set}/${card.number}`)} key={card.number} target="_blank" rel="noreferrer">
                <img src={thumbnail(officialCardImage(`${card.set}_${card.number}.png`))} alt="" loading="lazy" decoding="async" />
                <span>{card.name}<small>{[card.number, workNames.get(card.number.split("-")[0]) ?? card.workName, displayDate(card.effectiveDate)].filter(Boolean).join(" · ")}</small></span>
                <output className="chip" style={palette(limitHues[card.limit] ?? limitHues[2])}>{card.limit ? `限制 ${card.limit} 张` : "禁止"}</output>
              </a>
            ))}
            {liftedRestrictions.map((card) => (
              <div className="row" key={card.cardNo}>
                <span>{card.name}<small>{card.cardNo} · {card.seriesName} · {displayDate(card.effectiveDate)}</small></span>
                <output>限制解除</output>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="official-links-title">
          <header><h2 id="official-links-title">官方规则</h2></header>
          <div className="group">
            {officialLinks.map((link) => <a className="row" href={link.href} key={link.href} target="_blank" rel="noreferrer"><span>{link.label}</span><Icon name="external" /></a>)}
          </div>
          <p className="notice">本页为中文摘要，适用于日文版赛事，以官方页面与现场裁定为准。</p>
        </section>
      </div>
    </main>
  );
}
