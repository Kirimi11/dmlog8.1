// CPUのAIが迷ったときだけ Gemini に聞く（担当 cpurl）。端末の Gemini キー（src/gemini.js。無料枠の回数はデッキの読み取りと共通）。
// ・「迷ったときは Gemini に聞く」をオンにした端末だけ（cpuRL.js の rlOpt().gem）。キーがなければ聞かない
// ・聞くのは：マナ・使うカード（AIの自信が低い時）、とどめを狙うか（打点は足りそうだがブロッカーがいる時）、自動で処理できない自分の効果（引く・マナに置く・何もしない）
// ・1回の対戦で GEM_PER_GAME 回まで。無料枠の残りが GEM_KEEP 回以下なら聞かない（デッキの読み取りのために残す）
// ・GEM_TIMEOUT ミリ秒で答えがなければ、AI（学習したモデル）の判断のまま進める
import { readGeminiKey, callGemini, readGeminiUsage, GEMINI_DAILY_LIMIT } from "./gemini.js";

export const GEM_PER_GAME = 3; // マナ・使うカード・とどめの確認・手で処理の効果をあわせて
export const GEM_KEEP = 5;
export const GEM_TIMEOUT = 6000;
export const GEM_CONF = 45; // AIの自信がこれより低いとき「迷った」とする

// 迷った場面か：候補が2つ以上で、AI の自信（いちばん点の高いものの割合）が低く、序盤のマナではない
export function hardSpot(last, turn) {
  return !!(last && last.conf != null && last.conf < GEM_CONF && (last.k === "use" || turn >= 3));
}
// あと何回聞けるか（キーがなければ 0。目安の回数から GEM_KEEP を残す）
export async function gemLeft() {
  const key = await readGeminiKey();
  if (!key) return { key: false, left: 0, free: 0 };
  const u = await readGeminiUsage();
  const free = u.exhausted ? 0 : Math.max(0, GEMINI_DAILY_LIMIT - u.count);
  return { key: true, free, left: Math.max(0, free - GEM_KEEP) };
}
// 聞く文（日本語）。cands：[{ n, cost, t（効果文の先頭） }]、sit：盤面の数字
export function gemPrompt(kind, cands, sit) {
  const what = kind === "charge" ? "マナゾーンに置くカード" : "先に使うカード";
  const lines = cands.map((c, i) => `${i + 1}. 《${c.n}》コスト${c.cost}${c.t ? "：" + String(c.t).replace(/\s+/g, " ").slice(0, 90) : ""}`);
  return [
    "あなたはデュエル・マスターズの上級者です。次の場面で、" + what + "を1つ選んでください。",
    `場面：${sit.turn}ターン目、自分のマナ${sit.mana}枚・手札${sit.hand}枚・シールド${sit.shield}枚・クリーチャー${sit.board}体、相手のシールド${sit.oshield}枚・クリーチャー${sit.oboard}体${sit.otype ? `、相手のデッキは「${sit.otype}」らしい` : ""}。`,
    "候補：",
    ...lines,
    "答えは番号だけを1つ書いてください（例：2）。",
  ].join("\n");
}
export function parseGemAnswer(text, n) {
  const m = String(text || "").normalize("NFKC").match(/\d+/);
  const i = m ? +m[0] - 1 : -1;
  return i >= 0 && i < n ? i : null;
}
// 聞く（共通）：答えの文か null（キーなし・回数切れ・時間切れ）
async function ask(text, opt = {}) {
  try {
    const st = await gemLeft();
    if (!st.key || st.left <= 0) return null;
    const key = await readGeminiKey();
    const call = (opt.call || callGemini)(key, [{ text }], 60, {}, { budgetMs: opt.timeout || GEM_TIMEOUT });
    const to = new Promise((res) => setTimeout(() => res(null), opt.timeout || GEM_TIMEOUT));
    return await Promise.race([call.catch(() => null), to]);
  } catch {
    return null;
  }
}
// マナ・使うカード：番号（0 から）か null
export async function consultGemini(kind, cands, sit, opt = {}) {
  const ans = await ask(gemPrompt(kind, cands, sit), opt);
  return ans == null ? null : parseGemAnswer(ans, cands.length);
}
const sitText = (sit) => `${sit.turn}ターン目、自分のシールド${sit.shield}枚・手札${sit.hand}枚、相手のシールド${sit.oshield}枚・手札${sit.ohand == null ? "?" : sit.ohand}枚`;
// とどめを狙う場面か：打点は足りる（ブロッカーを考えなければ）が、相手にブロッカーがいてふつうの計算では足りない
export function hardLethal(ctx, brks) {
  const sum = (brks || []).reduce((a, b) => a + b, 0);
  return !!ctx && !ctx.lethal && (ctx.oblk || 0) > 0 && (brks || []).length > (ctx.oblk || 0) && sum >= (ctx.oshield || 0) + 1;
}
export function lethalPrompt(me, opp, sit) {
  return [
    "あなたはデュエル・マスターズの上級者です。このターンに全員で攻撃してとどめを狙うべきか答えてください。",
    `場面：${sitText(sit)}。`,
    `自分の攻撃できるクリーチャー：${me.map((x) => `《${x.n}》パワー${x.p}${x.b > 1 ? `・${x.b}枚ブレイク` : ""}`).join("、")}`,
    `相手のクリーチャー：${opp.length ? opp.map((x) => `《${x.n}》パワー${x.p}${x.blk ? "・ブロッカー" : ""}${x.tap ? "・タップ" : ""}`).join("、") : "なし"}`,
    "答えは「はい」か「いいえ」だけを書いてください。",
  ].join("\n");
}
export const parseYes = (t) => (/はい|yes/i.test(String(t || "")) ? true : /いいえ|no/i.test(String(t || "")) ? false : null);
export async function consultLethal(me, opp, sit, opt = {}) {
  const ans = await ask(lethalPrompt(me, opp, sit), opt);
  return ans == null ? null : parseYes(ans);
}
// 自動で処理できない自分の効果：アプリで動かせる簡単な手順（自分の山札から引く・山札の上をマナへ・何もしない）のどれかを選んでもらう
export const MANUAL_ACTS = [
  { k: "draw", label: "自分の山札からカードを引く" },
  { k: "mana", label: "自分の山札の上のカードをマナゾーンに置く" },
  { k: "none", label: "このどちらでもない（何もしない）" },
];
export function manualPrompt(name, text, sit) {
  return [
    "あなたはデュエル・マスターズの上級者です。次の効果を、下の手順のどれか1つにすると何になりますか。",
    `カード：《${name}》`,
    `効果：${String(text).replace(/\s+/g, " ").slice(0, 200)}`,
    `場面：${sitText(sit)}。`,
    ...MANUAL_ACTS.map((a, i) => `${i + 1}. ${a.label}`),
    "答えは「番号 枚数」の形で書いてください（例：1 2）。3 のときは 3 だけ。",
  ].join("\n");
}
export function parseManual(t) {
  const m = String(t || "").normalize("NFKC").match(/(\d+)(?:\D+(\d+))?/);
  if (!m) return null;
  const a = MANUAL_ACTS[+m[1] - 1];
  if (!a) return null;
  return { k: a.k, n: a.k === "none" ? 0 : Math.max(1, Math.min(3, +(m[2] || 1))) };
}
export async function consultManual(name, text, sit, opt = {}) {
  const ans = await ask(manualPrompt(name, text, sit), opt);
  return ans == null ? null : parseManual(ans);
}
