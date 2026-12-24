// 「田園補完計画」の週間使用率を、貼り付けなしで毎週入れる（2026-12-24〜）。貼り付けの読み取りは metaPaste.js。
// - 数字のもと：毎週 Claude が記事を読み、件数の合計を確かめて、枝 meta-data の meta-shares.json に1週ぶん足す（手順は docs/features/app-data.md）。
//   アプリはその枝のファイルを直に読むので、毎週の更新で公開し直さなくてよい。読めない時は一緒に公開してある public/meta-shares.json を使う
// - 端末にまだない週だけを足す。手で入れた・直した週、一度足したあとに消した週には触らない
// - 母数1のデッキは入れない。名前は guessDeckName で自分の名前に寄せる。純粋な関数はテスト（tools/metaauto-test.mjs）
import { toMetaRows, mondayOf } from "./metaPaste.js";

export const META_AUTO_URLS = ["https://raw.githubusercontent.com/Kirimi11/dmlog8.1/meta-data/meta-shares.json", "/meta-shares.json"];
export const META_AUTO_KEY = "dmlog_meta_auto"; // 一度足した週（この端末だけ）
const SITE = /^https:\/\/supersolenoid\.jp\/blog-entry-\d+\.html$/;

// 1週ぶんの形と中身を確かめる → { week（使える形）, errors, warnings }
export function checkWeek(w) {
  const errors = [];
  const warnings = [];
  const o = w && typeof w === "object" ? w : {};
  const k = String(o.weekKey || "");
  const m = k.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m || mondayOf(+m[1], +m[2], +m[3]) !== k) errors.push("weekKey が月曜の日付ではありません");
  const total = Number(o.total);
  if (!Number.isInteger(total) || total < 20 || total > 5000) errors.push("母数がおかしいです");
  if (!SITE.test(String(o.url || ""))) errors.push("記事のURLがおかしいです");
  const singles = Number(o.singles || 0);
  const rows = (Array.isArray(o.rows) ? o.rows : []).map((r) => [String((r && r[0]) || "").trim(), Number(r && r[1]), ...(r && r[2] ? [String(r[2]).slice(0, 120)] : [])]);
  if (rows.length < 5 || rows.length > 100) errors.push("デッキの数がおかしいです");
  if (rows.some(([n, c]) => !n || n.length > 40 || /[<>]|https?:/.test(n) || !Number.isInteger(c) || c < 1)) errors.push("デッキ名か件数がおかしい行があります");
  if (new Set(rows.map((r) => r[0])).size !== rows.length) errors.push("同じデッキ名が2回あります");
  if (rows.some((r, i) => i && r[1] > rows[i - 1][1])) errors.push("件数の多い順に並んでいません");
  const sum = rows.reduce((a, r) => a + r[1], 0) + singles;
  // 合計が母数と合わないのは読みちがいのしるし。記事の側のずれと確かめた時だけ、わけを note に書けば 1% まで通す
  if (!errors.length && sum !== total) {
    const t = `件数の合計${sum}が母数${total}と合いません`;
    if (o.note && Math.abs(sum - total) <= total * 0.01) warnings.push(t);
    else errors.push(t);
  }
  return { week: errors.length ? null : { weekKey: k, period: String(o.period || "").slice(0, 20), total, src: "田園補完計画", url: String(o.url), rows, singles, ...(o.note ? { note: String(o.note).slice(0, 200) } : {}) }, errors, warnings };
}

// 読んだファイル → 使える週だけ（古い順）
export function cleanWeeks(data) {
  return ((data && Array.isArray(data.weeks) && data.weeks) || [])
    .map((w) => checkWeek(w).week)
    .filter(Boolean)
    .sort((a, b) => (a.weekKey < b.weekKey ? -1 : 1));
}

// まだない週の行を作る。ctx：{ profiles, meta, done（一度足した週） } → { entries, added:[weekKey] }
export function newWeekEntries(weeks, ctx) {
  const have = new Set([...(ctx.meta || []).map((e) => e && e.weekKey), ...(ctx.done || [])]);
  const entries = [];
  const added = [];
  weeks.forEach((w) => {
    if (have.has(w.weekKey)) return;
    const rows = toMetaRows(
      { rows: w.rows.filter((r) => r[1] >= 2).map(([name, count, detail]) => ({ name, detail, percentage: Math.round((count / w.total) * 1000) / 10 })) },
      { profiles: ctx.profiles || [], meta: [...(ctx.meta || []), ...entries] }
    );
    // id は端末がちがっても同じ（クラウドでまとめても二重にならない）
    rows.forEach((r, i) => entries.push({ id: `em_auto_${w.weekKey}_${i}`, weekKey: w.weekKey, deckType: r.deckType, percentage: r.percentage, src: r.src }));
    added.push(w.weekKey);
  });
  return { entries, added };
}

export function loadDone() {
  try {
    const v = JSON.parse(localStorage.getItem(META_AUTO_KEY) || "null");
    return v && Array.isArray(v.done) ? v.done : [];
  } catch {
    return [];
  }
}
export function saveDone(done) {
  try {
    localStorage.setItem(META_AUTO_KEY, JSON.stringify({ done: [...new Set(done)].sort().slice(-60) }));
  } catch {
    /* 容量いっぱい */
  }
}

// ファイルを読む（だめなら null）
export async function loadMetaWeeks(fetchFn = fetch) {
  for (const url of META_AUTO_URLS) {
    try {
      const r = await fetchFn(url, { credentials: "omit" });
      const weeks = r.ok ? cleanWeeks(await r.json()) : [];
      if (weeks.length) return weeks;
    } catch {
      /* 次の場所へ */
    }
  }
  return null;
}
