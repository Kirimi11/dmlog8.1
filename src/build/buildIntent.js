// デッキの構築意図（2026-12-20〜）：どの型で、何で勝ち、切り札を何ターン目にどう出し、どのカードを温存するか。
// CPUと構築するで組んだデッキはデッキに intent として保存する（BuildScreen の saveDeck）。ふつうのデッキからは deckIntent で同じ形を読む。
// CPU のプレイ側（別のスレッド）は intentOf(deck, lookup) を読むだけで使う。形は docs/features/cobuild.md の「構築意図の形」。
import { cardInfo, landTurn, short } from "./buildCards.js";
import { soloStats } from "./buildSolo.js";

export const INTENT_V = 1;
const TYPE_OF_KIND = { aggro: "速攻", control: "コントロール", ramp: "ランプ", cheat: "踏み倒し", meta: "メタビート", novel: "", core: "", sample: "" };

// rows：[{ n, q }]、lookup(n)：カード（効果文つき）、opt：{ kind（型の id）, fins（切り札の名前）, aim, src, solo }
export function deckIntent(rows, lookup, opt = {}) {
  const list = (rows || []).map((r) => ({ n: r.n, q: +r.q || 1, c: lookup(r.n) })).filter((x) => x.c);
  const infos = list.map((x) => ({ ...x, i: cardInfo(x.c) })).filter((x) => x.i && x.i.main);
  if (!infos.length) return null;
  const cnt = (r) => infos.reduce((a, x) => a + (x.i.roles.has(r) ? x.q : 0), 0);
  const deckInfos = infos.map((x) => x.i);
  const boost = cnt("boost");
  // 切り札：指定があればそれ、なければ役わり fin のうちコストと枚数の大きいもの（3種類まで）
  const finNames = opt.fins && opt.fins.length ? opt.fins : infos.filter((x) => x.i.roles.has("fin")).sort((a, b) => b.q - a.q || b.i.cost - a.i.cost).slice(0, 3).map((x) => x.n);
  const fins = finNames
    .map((n) => infos.find((x) => x.n === n))
    .filter(Boolean)
    .map((x) => {
      const lt = landTurn(x.i, deckInfos, boost);
      return { n: x.n, turn: lt.t, how: lt.how, q: x.q };
    });
  const solo = opt.solo || soloStats(rows, lookup, { runs: 200, fins: finNames });
  // 出し方の元・踏み倒し・軽減などは温存（マナに置かない・早く使いすぎない）
  const enablers = infos
    .filter((x) => x.i.enablers.some((e) => ["meclaid", "cheatHand", "cheatDeck", "reanim", "reduce"].includes(e.k)) || fins.some((f) => /侵略|革命チェンジ|メクレイド|踏み倒し|墓地から|軽減/.test(f.how) && f.how.includes(short(x.n))))
    .map((x) => ({ n: x.n, k: (x.i.enablers.find((e) => e.k !== "mill") || { k: "source" }).k }));
  const keep = [...new Set([...fins.map((f) => f.n), ...enablers.map((e) => e.n)])];
  const defense = cnt("trigger") + cnt("blocker");
  const low = cnt("low");
  const avgFin = solo && solo.finAvg != null ? solo.finAvg : fins.length ? Math.min(...fins.map((f) => f.turn)) : null;
  let type = TYPE_OF_KIND[opt.kind] || "";
  if (!type) {
    if (enablers.length >= 2 && fins.some((f) => f.how !== "手札から")) type = "踏み倒し";
    else if (boost >= 8) type = "ランプ";
    else if (low >= 18 && (avgFin == null || avgFin <= 4.5)) type = "速攻";
    else if (defense >= 14) type = "コントロール";
    else type = "中速";
  }
  const roles = {};
  infos.forEach((x) => (roles[x.n] = [...x.i.roles].filter((r) => r !== "low")));
  const main = fins[0];
  const plan = main ? `${short(main.n)}を${avgFin ? Math.round(avgFin) : main.turn}ターン目ごろに${main.how === "手札から" ? "出して" : main.how + "で出して"}勝つ` : "クリーチャーで押し切る";
  return {
    v: INTENT_V,
    src: opt.src || "auto",
    at: Date.now(),
    type,
    kind: opt.kind || "",
    plan,
    aim: opt.aim || "",
    fins,
    finTurn: avgFin,
    keep,
    enablers,
    defense,
    low,
    boost,
    roles,
    // 守るか攻めるかの目安：速攻・メタビートは先に攻める、コントロール・ランプ・踏み倒しは切り札まで受ける
    stance: type === "速攻" || type === "メタビート" ? "attack" : type === "中速" ? "balanced" : "defend",
    stable: solo ? { firstPlay: solo.firstPlay, accident: solo.accident, finBy5: solo.finBy && solo.finBy[5] } : null,
  };
}
// CPUと構築するの案 → 構築意図
export function intentOfCand(c, lookup, axisNames = []) {
  const fins = axisNames.filter((n) => c.cards.some((x) => x.n === n));
  return { ...deckIntent(c.cards, lookup, { kind: c.kind, fins: fins.length ? fins : (c.solo && c.solo.fins) || [], aim: c.aim, src: "cobuild", solo: c.solo }), axisWhy: c.axisWhy || "" };
}
// デッキ（deck_lists の1つ）→ 構築意図。保存されていればそれ（中身が同じとき）、なければ読み取る
export function intentOf(deck, lookup) {
  if (!deck) return null;
  const sig = (deck.cards || []).map((x) => `${x.n}×${x.q}`).sort().join("|");
  if (deck.intent && deck.intent.v === INTENT_V && deck.intent.sig === sig) return deck.intent;
  const it = deckIntent(deck.cards, lookup);
  return it ? { ...it, sig } : null;
}
export const intentSig = (cards) => (cards || []).map((x) => `${x.n}×${x.q}`).sort().join("|");
