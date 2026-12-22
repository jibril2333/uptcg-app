import type { Metadata } from "next";
import { thumbnail } from "../card-image";
import { Icon } from "../components/Icon";
import { ENERGY_HUES, fillOf } from "../components/palette";
import {
  liftedRestrictions,
  restrictedCards,
  restrictionEffectiveDate,
  restrictionUpdatedAt,
} from "./rules-data";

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

const tileHues = [ENERGY_HUES.赤, ENERGY_HUES.青, ENERGY_HUES.黄, ENERGY_HUES.紫];
/** From forbidden to limited to two copies. */
const limitHues = [ENERGY_HUES.赤, 50, ENERGY_HUES.黄];

const ruleNotes = [
  { title: "作品统一", detail: "以卡号斜线后的作品代码为准，50 张卡必须相同。" },
  { title: "同一卡号", detail: "普通版、平行版与其他异图合并计算，最多 4 张。" },
  { title: "触发卡", detail: "特殊触发、颜色触发、最终触发各自合计最多 4 张。" },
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

export default function RulesPage() {
  const limits = [0, 1, 2].map((limit) => ({
    count: restrictedCards.filter((card) => Number(card.limit) === limit).length,
    label: limit ? `限制 ${limit} 张` : "禁止",
  }));

  return (
    <main className="main main--reading">
      <header className="page-header">
        <h1>規則與禁卡表</h1>
        <p className="stat-line"><span>官方更新 <strong>{displayDate(restrictionUpdatedAt)}</strong></span><span>生效 <strong>{displayDate(restrictionEffectiveDate)}</strong></span></p>
      </header>

      <div className="groups">
        <section aria-labelledby="deck-rules-title">
          <header><h2 id="deck-rules-title">牌组构筑</h2></header>
          <div className="tiles">
            {deckRules.map((rule, index) => <div key={rule.label} style={fillOf(tileHues[index])}><span>{rule.label}</span><strong>{rule.value}<small>{rule.unit}</small></strong></div>)}
          </div>
          <dl className="group">
            {ruleNotes.map((rule) => <div className="row row--note" key={rule.title}><dt>{rule.title}</dt><dd>{rule.detail}</dd></div>)}
          </dl>
        </section>

        <section aria-labelledby="restriction-title">
          <header><h2 id="restriction-title">禁限卡表</h2></header>
          <div className="tiles tiles--three">
            {limits.map((limit, index) => <div key={limit.label} style={fillOf(limitHues[index])}><span>{limit.label}</span><strong>{limit.count}<small>种</small></strong></div>)}
          </div>
          <div className="group">
            {restrictedCards.map((card) => (
              <a className="row row--card" href={officialCardUrl(card.fullCardNo)} key={card.fullCardNo} target="_blank" rel="noreferrer">
                <img src={thumbnail(card.image)} alt="" loading="lazy" decoding="async" />
                <span>{card.name}<small>{card.shortCardNo} · {card.seriesName} · {displayDate(card.effectiveDate)}</small></span>
                <output className="chip" style={fillOf(limitHues[Number(card.limit)])}>限制 {card.limit} 张</output>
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
