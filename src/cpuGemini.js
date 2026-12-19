// CPUのAIが迷ったときだけ Gemini に聞く（担当 cpurl）。端末の Gemini キー（src/gemini.js。無料枠の回数はデッキの読み取りと共通）。
// ・「迷ったときは Gemini に聞く」をオンにした端末だけ（cpuRL.js の rlOpt().gem）。キーがなければ聞かない
// ・1回の対戦で GEM_PER_GAME 回まで。無料枠の残りが GEM_KEEP 回以下なら聞かない（デッキの読み取りのために残す）
// ・GEM_TIMEOUT ミリ秒で答えがなければ、AI（学習したモデル）の判断のまま進める
import { readGeminiKey, callGemini, readGeminiUsage, GEMINI_DAILY_LIMIT } from "./gemini.js";

export const GEM_PER_GAME = 2;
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
// 聞く：番号（0 から）か null（キーなし・回数切れ・時間切れ・読めない）
export async function consultGemini(kind, cands, sit, opt = {}) {
  try {
    const st = await gemLeft();
    if (!st.key || st.left <= 0) return null;
    const key = await readGeminiKey();
    const call = (opt.call || callGemini)(key, [{ text: gemPrompt(kind, cands, sit) }], 60);
    const to = new Promise((res) => setTimeout(() => res(null), opt.timeout || GEM_TIMEOUT));
    const ans = await Promise.race([call.catch(() => null), to]);
    return ans == null ? null : parseGemAnswer(ans, cands.length);
  } catch {
    return null;
  }
}
