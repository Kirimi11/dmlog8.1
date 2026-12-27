// 自己対戦のデッキ選び（2026-12-27 ユーザー「バックグラウンドの対戦は環境デッキを中心に動かすようにして」）
// 環境デッキ＝今週の Tier のサンプル（tierSamples.js。週ごとに新しい一覧に自動で入れかわる）。使用率（CS入賞率 rate）の高いデッキほど多く選ぶ
import { loadTier } from "./tierSamples.js";
const tot = (cs) => (cs || []).reduce((a, c) => a + (+c.q || 0), 0);
const pickW = (l, rnd) => {
  const w = l.map((d) => Math.max(1, +d.rate || 0));
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < l.length; i++) if ((r -= w[i]) < 0) return l[i];
  return l[l.length - 1];
};
// 環境デッキどうしの組（使用率の積に比例。同じデッキどうしは選ばない）
export function envPair(env, rnd = Math.random) {
  const a = pickW(env, rnd), rest = env.filter((d) => d !== a);
  return [a, rest.length ? pickW(rest, rnd) : a];
}
export const MINE = 0.2; // 本人のデッキ 対 環境デッキ の割合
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
