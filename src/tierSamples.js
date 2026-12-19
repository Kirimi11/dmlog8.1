// 今週の Tier1〜2 のサンプルデッキ（実験機能を開いた端末だけ）
// public/tier-lists.json（週に1回 GitHub Actions の tools/tierlists/update.py が DUEL HUB の CS 結果から作る）を読み、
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
        memo: `${d.archetype}（CS入賞率 ${d.rate}%・Tier${d.tier}）。${[f.place, f.tournament, f.date].filter(Boolean).join(" ")} のリスト`,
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
  return { value: { week: (data && data.week) || "", source: (data && data.source) || null, decks }, added, updated, removed };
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
  if (!force && data && data.week && prev.week && data.week <= prev.week) return { ok: true, changed: false, count: prev.decks.length, week: prev.week };
  const r = buildTier(data, prev);
  if (!r.value.decks.length) return { ok: false, reason: "サンプルが入っていません" };
  if (!saveTier(r.value)) return { ok: false, reason: "保存できませんでした（端末の保存容量がいっぱいかもしれません）" };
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
