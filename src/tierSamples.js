// 今週の Tier1〜2 のサンプルデッキ（デッキ機能を開いた端末ぜんぶ。2026-12-25〜。前は実験機能の端末だけ）
// みんな同じ public/tier-lists.json を読むだけ。Gemini で回し方を学ぶのと、改善の提案・相手デッキ図鑑へ入れるのは、今までどおり実験機能の端末だけ
import { labOn } from "./cpuLock.js";
// public/tier-lists.json（週に1回、使用率のグラフが入った夜に GitHub Actions の tools/tierlists/update.py が DUEL HUB の CS 結果から作る）を読み、
// 端末の localStorage「dmlog_tier_samples」に置く。自分のデッキ（deck_lists）とは別に置き、自分のデッキは変えない。
// - 同じデッキタイプ（key）は同じ id「tier_<key>」のまま中身だけ新しくする（置きかえ）。Tier1〜2 から外れたタイプは消す。
// - サンプルを直して保存すると、自分のデッキとしてコピーを作る（sampleToDeck。サンプル自体は次の週も更新される）。
// - 一人回し・対戦・CPU対戦のデッキ選びで選べる（cards.jsx の DeckBuilder・SoloPlay.jsx の cpuSel）。
export const TIER_KEY = "dmlog_tier_samples";
export const TIER_EVENT = "dmlog-tier-samples";
export const TIER_URL = "/tier-lists.json";

export function loadTier() {
  try {
    const v = JSON.parse(localStorage.getItem(TIER_KEY) || "null");
    return v && Array.isArray(v.decks) ? v : { week: "", decks: [] };
  } catch {
    return { week: "", decks: [] };
  }
}

export function saveTier(v) {
  try {
    localStorage.setItem(TIER_KEY, JSON.stringify(v));
  } catch {
    return false;
  }
  try {
    window.dispatchEvent(new Event(TIER_EVENT));
  } catch {
    /* 画面がないとき（テスト）は何もしない */
  }
  return true;
}

// サンプルデッキ（デッキの一覧と同じ形＋sample の印）
export function sampleName(d) {
  return `【サンプル】Tier${d.tier} ${d.archetype}`;
}

function sameCards(a, b) {
  const k = (cs) => (cs || []).map((x) => `${x.n}\u0000${x.q}`).sort().join("\u0001");
  return k(a) === k(b);
}

// 取り込み：data（tier-lists.json）と前のサンプル prev から、新しいサンプルの一覧を作る（純粋な関数。テストあり）
export function buildTier(data, prev, now = new Date().toISOString()) {
  const old = new Map(((prev && prev.decks) || []).map((d) => [d.id, d]));
  const added = [];
  const updated = [];
  const decks = ((data && data.decks) || [])
    .filter((d) => d && d.key && Array.isArray(d.cards) && d.cards.length)
    .map((d) => {
      const id = `tier_${d.key}`;
      const p = old.get(id);
      const cards = d.cards.map((x) => ({ n: x.n, q: x.q }));
      const same = p && sameCards(p.cards, cards);
      if (!p) added.push(id);
      else if (!same) updated.push(id);
      const f = d.from || {};
      return {
        id,
        name: sampleName(d),
        cards,
        format: (data && data.format) || "original",
        // 中身が同じなら、自分で並べた順（order）は残す
        ...(same && p.order && p.order.length ? { order: p.order } : {}),
        memo: `${d.archetype}（CS入賞率 ${d.rate}%・Tier${d.tier}）。${[f.place, f.tournament, f.date].filter(Boolean).join(" ")} のリスト${data && data.statsPeriod && f.inWeek === false ? "（この週に合うリストがないので、その前後のもの）" : ""}`,
        sample: true,
        tier: d.tier,
        archetype: d.archetype,
        rate: d.rate,
        week: (data && data.week) || "",
        src: f.url || ((data && data.source && data.source.url) || ""),
        updatedAt: same && p.updatedAt ? p.updatedAt : now,
      };
    })
    .sort((a, b) => a.tier - b.tier || b.rate - a.rate);
  const keep = new Set(decks.map((d) => d.id));
  const removed = [...old.keys()].filter((id) => !keep.has(id));
  return { value: { week: (data && data.week) || "", statsWeek: (data && data.statsWeek) || "", statsPeriod: (data && data.statsPeriod) || "", source: (data && data.source) || null, decks }, added, updated, removed };
}

// 付け方を変えたら上げる（前の版で付けたサンプルも付け直す）
export const LOOP_V = 2;
// サンプルにループを付ける（純粋な関数。テストあり）：loopOf(カード名の配列) → { loop, src } か null。
// 付いたループは画面に出し、CPU の回し方（cpuGuide.js）にも使う。loopAt：付け直した時刻
export function attachLoops(value, loopOf, now = Date.now()) {
  const decks = ((value && value.decks) || []).map((d) => {
    const l = loopOf ? loopOf((d.cards || []).map((x) => x.n)) : null;
    const { loop, loopSrc, loopSteps, loopFin, loopKind, loopCpu, ...rest } = d;
    void loop;
    void loopSrc;
    void loopSteps;
    void loopFin;
    void loopKind;
    void loopCpu;
    if (!(l && l.loop && l.loop.length >= 2)) return rest;
    // 担当 looprec：手順のわかったループ（loopRecipes.js）は、手順・勝ち方・種類も残す。loopCpu:false は見せるだけ（CPU に入れない）
    const ex = Array.isArray(l.steps) && l.steps.length ? { loopSteps: l.steps.slice(0, 8), loopFin: l.fin || "", loopKind: l.kind || "", ...(l.cpu === false ? { loopCpu: false } : {}) } : {};
    return { ...rest, loop: l.loop, loopSrc: l.src || "", ...ex };
  });
  return { ...value, decks, loopAt: now, loopV: LOOP_V };
}
// 担当 looprec：サンプルに付ける「手順のわかったループ」（loopRecipes.js。見せるだけのものも含む）→ attachLoops の loopOf の形
const SURE = { proof: "確かめた手順", wiki: "解説ページの手順", card: "カードの文から", parts: "部品だけ・手順は未確認" };
export function recipeLoop(g, names) {
  const r = g && g.recipeFor ? g.recipeFor(names) : null;
  return r ? { loop: r.loop, src: `ループの手順（${SURE[r.sure] || r.sure}）`, steps: r.steps, fin: r.fin, kind: r.kind, cpu: r.cpu } : null;
}
// ループを学んでサンプルに保存する：①TopTier のまとめ・学んだ要約から付ける ②まだ回し方を学んでいないサンプルは解説記事から学ぶ
// （Gemini。無料枠を残す決まりは cpuGuide.js の learnGuide のとおり）→ もう一度付ける。ループのあるサンプルがあれば、
// 「リストがちがってもループを狙う」を改善の提案に出す（入れるかは持ち主が決める）
// learn=false（デッキ機能だけの端末）：Gemini には聞かず、提案も出さない。手元のデータ（loopRecipes.js など）で分かるループだけ付け、
// noLearn の印を残す（あとで実験機能を開いたら importTier が学び直す）
export async function learnTierLoops({ learn = labOn() } = {}) {
  let g;
  try {
    g = await import("./cpuGuide.js");
  } catch {
    return 0;
  }
  const own = (names) => recipeLoop(g, names) || g.loopFor(names, g.knownLoops(undefined, undefined, []));
  const { noLearn, ...cur } = loadTier();
  void noLearn;
  let v = attachLoops(cur, own);
  if (!learn) v.noLearn = true;
  saveTier(v);
  if (learn) {
    for (const d of v.decks) {
      if (d.loop) continue;
      try {
        await g.learnGuide(d);
      } catch {
        /* 学べなくても次へ */
      }
    }
    v = attachLoops(loadTier(), own);
    saveTier(v);
  }
  const n = v.decks.filter((d) => d.loop).length;
  if (n && learn) {
    try {
      const { propose } = await import("./cpuPropose.js");
      propose({ ...g.LOOP_PROPOSAL, ev: v.decks.filter((d) => d.loop).map((d) => `${d.archetype}：${d.loop.map((x) => x.split("／")[0]).join("→")}`).join("／") });
    } catch {
      /* 提案に出せなくても続ける */
    }
  }
  return n;
}

// サーバーの tier-lists.json を読み、週が新しければ（force なら同じでも）取り込む
// 返り値：{ ok, changed, count, added, updated, removed, week, reason }
export async function importTier({ force = false, fetchFn = typeof fetch === "function" ? fetch : null } = {}) {
  if (!fetchFn) return { ok: false, reason: "読み込めません" };
  let data;
  try {
    const r = await fetchFn(TIER_URL, { cache: "no-cache" });
    if (!r.ok) return { ok: false, reason: "サンプルのファイルがありません" };
    data = await r.json();
  } catch {
    return { ok: false, reason: "通信できませんでした" };
  }
  const prev = loadTier();
  if (!force && data && data.week && prev.week && data.week <= prev.week) {
    // ループをまだ付けていないサンプル（前の版で取り込んだもの）は付ける
    // デッキ機能だけの時に取り込んだもの（noLearn）は、実験機能を開いたら学ぶ
    if (!prev.loopAt || prev.loopV !== LOOP_V || (prev.noLearn && labOn())) learnTierLoops().catch(() => {});
    return { ok: true, changed: false, count: prev.decks.length, week: prev.week };
  }
  const r = buildTier(data, prev);
  if (!r.value.decks.length) return { ok: false, reason: "サンプルが入っていません" };
  if (!saveTier(r.value)) return { ok: false, reason: "保存できませんでした（端末の保存容量がいっぱいかもしれません）" };
  learnTierLoops().catch(() => {}); // 裏でループを学んで付ける
  return { ok: true, changed: true, count: r.value.decks.length, added: r.added, updated: r.updated, removed: r.removed, week: r.value.week };
}

// サンプルを自分のデッキとして保存する形にする（新しい id。sample の印は付けない）
export function sampleToDeck(s, patch = {}, newId = () => `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`) {
  const { sample, tier, archetype, rate, week, src, ...rest } = s;
  void sample;
  void tier;
  void rate;
  void week;
  return {
    ...rest,
    cards: (s.cards || []).map((x) => ({ ...x })),
    ...(s.order ? { order: [...s.order] } : {}),
    memo: [s.memo, src ? `元のリスト：${src}` : ""].filter(Boolean).join("\n"),
    name: archetype ? `${archetype}（サンプルから）` : s.name,
    ...patch,
    id: newId(),
    updatedAt: new Date().toISOString(),
  };
}

// サンプル（今週の Tier1〜2）を相手デッキ図鑑にも入れる（純粋な関数。テストあり：tools/tierlists-test.mjs）
// - 同じデッキの見分け方：図鑑のデッキに付けた tierKey（= サンプルの id「tier_<デッキタイプのkey>」）。
//   まだ付いていなければ、名前（デッキ名・別名）がデッキタイプと同じで、カードが空・自分のデッキリストを付けていない図鑑のデッキを使う。
//   なければ新しく作る（tierAuto の印。自分で作ったものと見分ける）。
// - 中身が変わったら新しいリストに置きかえる。
// - Tier1〜2 から外れたら tierOut の印を付け、自動で作ったもの（tierAuto）は図鑑に出さない（消さない。対戦の記録・メモ・写真は残る）。
//   次の週にまた入れば印を外して出す。取り込みは毎週（GitHub Actions が、使用率のグラフの入る火〜木の夜に tier-lists.json を作り、アプリを開いた時に週が新しければ取り込む）。
export function syncTierProfiles(profiles, tier, newId = () => `dp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`) {
  const list = Array.isArray(profiles) ? profiles : [];
  const decks = ((tier && tier.decks) || []).filter((d) => d && d.id && Array.isArray(d.cards) && d.cards.length);
  if (!decks.length) return { next: list, changed: false, added: 0, updated: 0, hidden: 0 };
  const norm = (s) => String(s || "").replace(/[\s　]/g, "").toLowerCase();
  const out = list.map((p) => p);
  const keys = new Set(decks.map((d) => d.id));
  let added = 0;
  let updated = 0;
  let hidden = 0;
  const cardsOf = (d) => d.cards.map((x) => ({ n: x.n, q: x.q }));
  decks.forEach((d) => {
    let i = out.findIndex((p) => p && p.tierKey === d.id);
    if (i < 0)
      i = out.findIndex(
        (p) => p && !p.tierKey && !p.deckListId && !(p.cards || []).length && [p.deckType, ...(p.aliases || [])].some((n) => n && norm(n) === norm(d.archetype))
      );
    if (i < 0) {
      out.push({ id: newId(), deckType: d.archetype, finish: "", icon: "", category: "", link: d.src || "", photos: [], cards: cardsOf(d), tierKey: d.id, tierWeek: d.week || (tier && tier.week) || "", tierAuto: true });
      added++;
      return;
    }
    const p = out[i];
    // 自分のデッキリストを付けた図鑑のデッキ（deckListId）は、カードを置きかえない（印だけ合わせる）
    const own = !!p.deckListId;
    if (p.tierKey === d.id && !p.tierOut && (own || sameCards(p.cards, d.cards))) return;
    const { tierOut, ...rest } = p;
    void tierOut;
    out[i] = { ...rest, cards: own ? p.cards : cardsOf(d), tierKey: d.id, tierWeek: d.week || (tier && tier.week) || "" };
    updated++;
  });
  out.forEach((p, i) => {
    if (p && p.tierKey && !keys.has(p.tierKey) && !p.tierOut) {
      out[i] = { ...p, tierOut: true };
      hidden++;
    }
  });
  return { next: out, changed: added + updated + hidden > 0, added, updated, hidden };
}
// 図鑑に出すか（自動で作ったサンプルが Tier 外に落ちたものは出さない）
export function tierHidden(p) {
  return !!(p && p.tierAuto && p.tierOut);
}
