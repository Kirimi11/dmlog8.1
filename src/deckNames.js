// 同じデッキの、ちがう呼び名をつなぐ（12-29）。数字のもとが3つあり、呼び名がそれぞれちがう：
//   週間使用率（田園補完計画。週で名前が変わる：アビス → クローシスアビス）・DUEL HUB のサンプル（アビス・レッドゾーン）・自分の記録
// 決まり：
//   1. 週ごとの名前のつなぎ方は、使用率の予想（metaForecast.js の buildGraphs）と同じ物を使う。図鑑の別名・「統合しない」も同じ
//   2. DUEL HUB の名前は、いちばん新しい週の名前へ1対1でつなぐ（下の linkTier）。DUEL HUB の名前だけに使い、自分の記録の名前には使わない
//   3. 数える時・出す時につなぐだけで、保存した記録や使用率は書きかえない
// 純粋な関数のみ。テスト：tools/decknames-test.mjs
import { buildGraphs } from "./metaForecast.js";
import { normName } from "./metaPaste.js";

const TRI = { クローシス: "水闇火", リース: "光火自然", トリーヴァ: "光水自然", ドロマー: "光水闇", デアリガズ: "闇火自然", デアリ: "闇火自然", デイガ: "光闇火", ネクラ: "光闇自然", アナカラー: "水闇自然", シータ: "水火自然", ラッカ: "光水火" };
const ONE = { 白: "光", 光: "光", 青: "水", 水: "水", 黒: "闇", 闇: "闇", 赤: "火", 火: "火", 緑: "自然", 自然: "自然" };
const CIVS = ["光", "水", "闇", "火", "自然"];
const civKey = (l) => CIVS.filter((c) => l.includes(c)).join("");
// 名前の頭の色。→ { civ："水闇火" のような形（書いていなければ ""）, rest：残り }
export function splitColor(name) {
  const s = String(name || "").normalize("NFKC").trim();
  const t = Object.keys(TRI).find((k) => s.startsWith(k));
  if (t && s.length - t.length >= 2) return { civ: civKey(TRI[t]), rest: s.slice(t.length).replace(/^系/, "") };
  const m = s.match(/^(?:[白光青水黒闇赤火緑]|自然)+/);
  if (m && s.length - m[0].length >= 2) return { civ: civKey((m[0].match(/自然|./g) || []).map((c) => ONE[c]).join("")), rest: s.slice(m[0].length).replace(/^[単系t]+/, "") };
  return { civ: "", rest: s };
}
// 色と、後ろの「組・系・型・ループ」を外した名前
export const coreOf = (name) => normName(splitColor(name).rest).replace(/(組|系|型|ループ)$/, "");
// 名前の字では分からない、同じデッキの呼び名（左が週間使用率、右が DUEL HUB）
export const KIN = [["ウィリデ", "白緑ドギラゴン逆"], ["ザゼゼーン", "白緑ドギラゴン逆"], ["バイク", "レッドゾーン"]];

const like = (week, tier) => {
  const a = splitColor(week), b = splitColor(tier), x = coreOf(week), y = coreOf(tier);
  if (KIN.some(([p, q]) => normName(week).includes(normName(p)) && normName(tier) === normName(q))) return true;
  if (a.civ && b.civ && a.civ !== b.civ) return false; // 「白青黒緑ドギラゴン逆」と「白緑ドギラゴン逆」は別のデッキ
  return x.length >= 2 && y.length >= 2 && (x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x))));
};

// tierDecks：[{ archetype, rate }]、weekRows：[{ name, pct }]（1週分）
// → Map(tier の archetype → 週の名前)。1対1。候補が2つ以上ある時は、色が合う物 → 割合の大きい物
export function linkTier(tierDecks, weekRows) {
  const out = new Map(), used = new Set();
  [...(tierDecks || [])].filter((d) => d && (d.archetype || d.key)).sort((a, b) => (+b.rate || 0) - (+a.rate || 0)).forEach((d) => {
    const t = d.archetype || d.key;
    const hit = (weekRows || []).filter((r) => r && r.name && !used.has(r.name) && like(r.name, t)).sort((a, b) => (normName(b.name) === normName(t)) - (normName(a.name) === normName(t)) || (+b.pct || 0) - (+a.pct || 0))[0];
    if (hit) (used.add(hit.name), out.set(t, hit.name));
  });
  return out;
}

const DAY = 864e5;
// meta：取りこんだ使用率、profiles：図鑑、tier：tier-lists.json
// → { keyOf(名前), nameOf(名前)＝今の呼び名, tierName(DUEL HUB の名前)＝今の呼び名か null, tierKey, inMeta(名前), renamed(名前)＝呼び名が変わっていれば今の名前 }
export function deckNames({ meta = [], profiles = [], tier = null } = {}) {
  const g = buildGraphs(meta, profiles), last = g.weeks[g.weeks.length - 1];
  const inG = new Set(g.weeks.flatMap((w) => Object.keys(w.share)));
  const nameOf = (n) => { const k = g.keyOf(n); return inG.has(k) ? g.nameOf(k) : String(n || "").trim(); }; // 使用率にない名前は、そのまま
  let link = new Map();
  if (tier && Array.isArray(tier.decks) && last) {
    const gap = tier.week ? (new Date(tier.week) - new Date(last.weekKey)) / DAY : 0;
    if (!(gap > 28)) link = linkTier(tier.decks, Object.entries(last.share).map(([k, v]) => ({ name: g.nameOf(k), pct: v })));
  }
  const tierName = (a) => link.get(a) || null;
  return {
    keyOf: g.keyOf, nameOf, tierName, tierKey: (a) => g.keyOf(tierName(a) || a), inMeta: (n) => inG.has(g.keyOf(n)),
    renamed: (n) => { const s = nameOf(n); return n && normName(s) !== normName(n) ? s : ""; },
  };
}
