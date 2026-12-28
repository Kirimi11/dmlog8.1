// 環境デッキどうしのCPU対戦（2026-12-21 ユーザー指示「ツールを開いている間に環境デッキ同士をぶつけて勝率を出して結論として出たものも反映させて」）。
// DUEL HUB のCS入賞リスト（public/tier-lists.json の decks）を総当たりで、アプリを開いている間に1試合ずつCPU本体どうしで戦わせ（buildReal.js の realGame）、
// 結果を端末に貯める（localStorage dmlog_env_bench。同期しない）。結果は src/predict.js の相性の見込みに入る（試合が貯まるほど重くなる）。
// ここは貯め方・次の組の選び方・まとめ方だけ（純粋な関数＋保存）。回すのは BattleRecord.jsx。

import { benchFresh } from "./cpuFlags.js"; // CPUの強化を入れたら相性を測り直す
export const ENV_KEY = "dmlog_env_bench";
export const ENV_OFF_KEY = "dmlog_env_league_off";
export const ENV_MAX_PER_PAIR = 10; // 1組あたり最大の試合数
const STALL_SKIP = 3; // 3回止まった組は回さない

export function loadLeague() {
  try {
    benchFresh(ENV_KEY);
    const j = JSON.parse(localStorage.getItem(ENV_KEY) || "{}");
    return j && typeof j === "object" ? { sigs: j.sigs || {}, pairs: j.pairs || {} } : { sigs: {}, pairs: {} };
  } catch {
    return { sigs: {}, pairs: {} };
  }
}
export function saveLeague(lg) {
  try {
    localStorage.setItem(ENV_KEY, JSON.stringify(lg));
  } catch {
    /* 容量いっぱい */
  }
  return lg;
}
export function leagueOff() {
  try {
    return localStorage.getItem(ENV_OFF_KEY) === "1";
  } catch {
    return false;
  }
}
export function setLeagueOff(off) {
  try {
    if (off) localStorage.setItem(ENV_OFF_KEY, "1");
    else localStorage.removeItem(ENV_OFF_KEY);
  } catch {
    /* ignore */
  }
}

// 自己対戦（cpuSelfBg.js）が動いている間は、BattleRecord.jsx の代わりに、自己対戦の合間（1組に1試合）で進める。同時に2試合を回さないので、重さも電池も増えない（12-29）。
// hook：{ next(), done(job, win), now(job) }。BattleRecord.jsx が、回してよい間だけ置く
let hook = null;
export const setLeagueHook = (h) => { hook = h; };
export async function selfLeagueGame({ play, say = () => {}, stop = () => false, flags }) {
  const h = hook, job = h && !leagueOff() && h.next();
  if (!job) return null;
  const { a, b } = job, d = (x) => ({ name: x.archetype || x.key, cards: x.cards });
  say({ phase: "環境デッキどうしの相性を測る対戦中", a: `CPU（${d(a).name}）`, b: `CPU（${d(b).name}）` });
  h.now(job);
  let r = null;
  try {
    r = await play(d(a), d(b), { flagsA: flags, flagsB: flags });
  } finally {
    h.now(null);
  }
  if (stop() || !r || r.why === "エラー") return null; // 途中で止めた試合は数えない
  h.done(job, r.win);
  say({ last: r.win ? `${d(r.win === "a" ? a : b).name}の勝ち` : "決着しませんでした", ended: true });
  return r;
}

const pk = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// デッキの中身が変わった（新しい週のリストになった）デッキの組を消す。decks：[{ key, cards }]、sigOf：中身 → 署名
export function refreshLeague(lg, decks, sigOf) {
  const out = { sigs: { ...lg.sigs }, pairs: { ...lg.pairs } };
  const changed = new Set();
  (decks || []).forEach((d) => {
    const s = sigOf(d.cards);
    if (out.sigs[d.key] && out.sigs[d.key] !== s) changed.add(d.key);
    out.sigs[d.key] = s;
  });
  if (changed.size) {
    Object.keys(out.pairs).forEach((k) => {
      const [a, b] = k.split("|");
      if (changed.has(a) || changed.has(b)) delete out.pairs[k];
    });
  }
  return out;
}

// 1試合の結果を足す。win：a が勝ち "a"・b が勝ち "b"・止まり null
export function addLeagueGame(lg, aKey, bKey, win) {
  const k = pk(aKey, bKey);
  const o = { ...(lg.pairs[k] || { w: 0, l: 0, n: 0 }) };
  const aFirst = aKey < bKey; // 記録は名前順で前のデッキから見た勝ち負け
  if (win === "a") aFirst ? o.w++ : o.l++;
  else if (win === "b") aFirst ? o.l++ : o.w++;
  else o.n++;
  o.at = Date.now();
  return { ...lg, pairs: { ...lg.pairs, [k]: o } };
}

// 次に回す組：試合のいちばん少ない組から（同じなら使用率の重みの大きい組）。先後のかたよりを消すため、試合ごとに左右を入れかえる
export function nextLeagueJob(lg, decks, maxPer = ENV_MAX_PER_PAIR) {
  const ds = (decks || []).filter((d) => d && d.key && Array.isArray(d.cards) && d.cards.length);
  let best = null;
  for (let i = 0; i < ds.length; i++)
    for (let j = i + 1; j < ds.length; j++) {
      const r = lg.pairs[pk(ds[i].key, ds[j].key)] || { w: 0, l: 0, n: 0 };
      if (r.n >= STALL_SKIP) continue;
      const g = r.w + r.l;
      if (g >= maxPer) continue;
      const pri = (+ds[i].rate || 0) * (+ds[j].rate || 0);
      if (!best || g < best.g || (g === best.g && pri > best.pri)) best = { a: ds[i], b: ds[j], g, pri };
    }
  if (!best) return null;
  return best.g % 2 === 0 ? { a: best.a, b: best.b, g: best.g } : { a: best.b, b: best.a, g: best.g };
}

// 相性の見込み（src/predict.js の cpu）に渡す形：1組1件（逆の向きは predict.js が足す）。nameOf(key) → 名前
export function leagueToCpu(lg, nameOf) {
  const out = [];
  Object.entries(lg.pairs || {}).forEach(([k, r]) => {
    const [a, b] = k.split("|");
    const na = nameOf(a);
    const nb = nameOf(b);
    const w = +r.w || 0;
    const l = +r.l || 0;
    if (!na || !nb || w + l === 0) return;
    out.push({ my: na, opp: nb, w, l });
  });
  return out;
}

// まとめ：デッキごとの勝ち・負けと勝率（多く勝った順）、全体の試合数・まだ回せる試合数
export function leagueSummary(lg, decks, maxPer = ENV_MAX_PER_PAIR) {
  const ds = (decks || []).filter((d) => d && d.key && Array.isArray(d.cards) && d.cards.length);
  const keys = new Set(ds.map((d) => d.key));
  const per = {};
  ds.forEach((d) => (per[d.key] = { key: d.key, name: d.archetype || d.key, w: 0, l: 0 }));
  let games = 0;
  Object.entries(lg.pairs || {}).forEach(([k, r]) => {
    const [a, b] = k.split("|");
    if (!keys.has(a) || !keys.has(b)) return;
    per[a].w += r.w || 0;
    per[a].l += r.l || 0;
    per[b].w += r.l || 0;
    per[b].l += r.w || 0;
    games += (r.w || 0) + (r.l || 0);
  });
  let left = 0;
  for (let i = 0; i < ds.length; i++)
    for (let j = i + 1; j < ds.length; j++) {
      const r = lg.pairs[pk(ds[i].key, ds[j].key)] || { w: 0, l: 0, n: 0 };
      if (r.n >= STALL_SKIP) continue;
      left += Math.max(0, maxPer - (r.w || 0) - (r.l || 0));
    }
  const rows = Object.values(per)
    .map((x) => ({ ...x, g: x.w + x.l, rate: x.w + x.l ? (x.w / (x.w + x.l)) * 100 : null }))
    .sort((a, b) => (b.rate == null ? -1 : (b.w + 1) / (b.g + 2)) - (a.rate == null ? -1 : (a.w + 1) / (a.g + 2)));
  return { games, left, rows };
}
