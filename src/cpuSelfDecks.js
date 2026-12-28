// 自己対戦のデッキ選び（2026-12-27 ユーザー「バックグラウンドの対戦は環境デッキを中心に動かすようにして」）
// 環境デッキ＝今週の Tier のサンプル（tierSamples.js。週ごとに新しい一覧に自動で入れかわる）。使用率（CS入賞率 rate）の高いデッキほど多く選ぶ
import { loadTier, importTier } from "./tierSamples.js";
const tot = (cs) => (cs || []).reduce((a, c) => a + (+c.q || 0), 0);
// 選ぶ重み：使用率。少ないデッキも練習から外れないように、平均の LOW 倍までは持ち上げる（使用率のない本人のデッキどうしは、みな同じ）
export const LOW = 0.4;
export const weights = (l) => {
  const r = l.map((d) => Math.max(0, +d.rate || 0)), lo = Math.max(1, (LOW * r.reduce((a, b) => a + b, 0)) / (l.length || 1));
  return r.map((x) => Math.max(x, lo));
};
export const pickW = (l, rnd) => {
  const w = weights(l);
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < l.length; i++) if ((r -= w[i]) < 0) return l[i];
  return l[l.length - 1];
};
// 環境デッキどうしの組（使用率の積に比例。同じデッキどうしは選ばない）
export function envPair(env, rnd = Math.random) {
  const a = pickW(env, rnd), rest = env.filter((d) => d !== a);
  return [a, rest.length ? pickW(rest, rnd) : a];
}
export const MINE = 0.2; // 本人のデッキ 対 環境デッキ の割合（振り返りの対戦も、定石の対戦〔cpuJosekiBg.js〕も。12-28 までは定石がずっと本人のデッキで、全部の6割になっていた）
// 次の組：8割は環境デッキどうし、2割は本人のデッキ 対 環境デッキ。環境デッキがまだない端末では本人のデッキどうし
export function selfPair(env, mine, rnd = Math.random) {
  if (!env.length) return envPair(mine, rnd);
  if (mine.length && (env.length < 2 || rnd() < MINE)) {
    const m = mine[Math.floor(rnd() * mine.length)];
    return [m, pickW(env, rnd)];
  }
  return envPair(env, rnd);
}
// 今の環境デッキ（1戦ごとに読むので、週の途中で入れかわっても次の試合から新しい一覧になる）
export const envDecks = () => loadTier().decks.filter((d) => tot(d.cards) >= 40).map((d) => ({ name: d.archetype || d.name, rate: +d.rate || 0, env: 1, cards: d.cards.map(({ n, q }) => ({ n, q })) }));
// 週の一覧を新しくする：自己対戦を始めた時と、続けている間は6時間ごと。まだ一覧のない端末では、読めるまで1組ごとに試す（一覧がないと、本人のデッキどうしになってしまう）
export const FRESH_MS = 6 * 3600e3;
let freshAt = 0;
export async function freshEnv({ load = importTier, now = Date.now(), wait = 8000 } = {}) {
  if (envDecks().length > 1 && now - freshAt < FRESH_MS) return false;
  freshAt = now;
  let t = null;
  await Promise.race([Promise.resolve().then(() => load()).catch(() => {}), new Promise((ok) => (t = setTimeout(ok, wait)))]); // つながりにくい時は待たずに始める
  clearTimeout(t);
  return true;
}
