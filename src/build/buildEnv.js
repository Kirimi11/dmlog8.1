// CPUと構築する（試作）：環境のデッキと重み。
// 相手の重み＝使用率 × 強さ。使用率は DUEL HUB の CS 結果（public/tier-lists.json の rate＝入賞の中の割合）と、
// 取りこんだ週間の使用率（externalMetaShares。4週以内のものだけ）を合わせる。
// 入賞率（出た数のうち入賞した割合）は公開されている数がないので、かわりに「入賞のうち優勝した割合」（wins/entries。
// 4人に1人が優勝なら 25%）を強さに使う。数が少ないと強く出すぎるので、25% に寄せてから使う。
import { linkTier } from "../deckNames.js"; // DUEL HUB の名前と使用率の名前をつなぐ（リースバイク＝レッドゾーンなど）
export const STRENGTH_BASE = 0.25;

const norm = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･＝=ー\-‐―~〜]/g, "");
// 名前が同じ・片方がもう片方を含む
export const sameDeck = (a, b) => {
  const x = norm(a);
  const y = norm(b);
  return !!x && !!y && (x === y || (x.length >= 3 && y.includes(x)) || (y.length >= 3 && x.includes(y)));
};

const weekMs = 7 * 864e5;
// 週の使用率（いちばん新しい週。4週より古ければ使わない）
export function recentShares(metaShares, now = Date.now()) {
  const list = (metaShares || []).filter((e) => e && e.weekKey && e.deckType && Number.isFinite(+e.percentage));
  if (!list.length) return { week: "", rows: [] };
  const week = list.map((e) => e.weekKey).sort().pop();
  if (now - new Date(week).getTime() > 4 * weekMs + 6 * 864e5) return { week, rows: [], stale: true };
  return { week, rows: list.filter((e) => e.weekKey === week).map((e) => ({ name: e.deckType, pct: +e.percentage })) };
}

// tier：public/tier-lists.json の形、metaShares：externalMetaShares、discard：捨ててよい対面の名前（archetype か key）
// → { decks: [{ key, name, cards, share, strength, weight, dropped, why }], note, week }
export function envDecks(tier, metaShares = [], discard = [], opt = {}) {
  const ds = ((tier && tier.decks) || []).filter((d) => d && Array.isArray(d.cards) && d.cards.length);
  const rec = recentShares(metaShares, opt.now);
  const link = linkTier(ds, rec.rows);
  const out = ds.map((d) => {
    const share0 = Number.isFinite(+d.rate) ? +d.rate : 0;
    const hit = rec.rows.find((r) => (link.has(d.archetype || d.key) ? r.name === link.get(d.archetype || d.key) : false));
    const share = hit ? (share0 + hit.pct) / 2 : share0;
    const e = +d.entries || 0;
    const w = +d.wins || 0;
    // 25% に寄せる（入賞8件ぶんの重み）
    const sr = (w + STRENGTH_BASE * 8) / (e + 8);
    const strength = Math.max(0.5, Math.min(1.8, sr / STRENGTH_BASE));
    const drop = (discard || []).some((x) => x && (x === d.key || sameDeck(x, d.archetype)));
    return {
      key: d.key,
      name: d.archetype,
      tier: d.tier,
      cards: d.cards,
      share: Math.round(share * 10) / 10,
      strength: Math.round(strength * 100) / 100,
      entries: e,
      wins: w,
      weight: drop ? 0 : share * strength,
      dropped: drop,
      why: `使用率${Math.round(share * 10) / 10}%${hit ? "（DUEL HUB と取りこんだ使用率の平均）" : ""}・優勝${w}/入賞${e}`,
    };
  });
  const sum = out.reduce((a, x) => a + x.weight, 0) || 1;
  out.forEach((x) => (x.weight = Math.round((x.weight / sum) * 1000) / 1000));
  out.sort((a, b) => b.weight - a.weight || b.share - a.share);
  return {
    decks: out,
    week: (tier && tier.week) || "",
    period: (tier && tier.source && tier.source.period) || "",
    format: (tier && tier.format) || "",
    shareWeek: rec.week,
    shareStale: !!rec.stale,
    note: "入賞率は公開されている数がないため、入賞のうち優勝した割合を強さに使っています",
  };
}
// 重みの低い対面（合計の下から minShare まで）を「捨ててよい候補」として返す
export function lowWeight(env, minShare = 0.06) {
  const live = env.decks.filter((d) => !d.dropped).sort((a, b) => a.weight - b.weight);
  const out = [];
  let acc = 0;
  for (const d of live) {
    if (acc + d.weight > minShare) break;
    acc += d.weight;
    out.push(d.name);
  }
  return out;
}
