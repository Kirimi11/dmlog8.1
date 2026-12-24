// 自己対戦（担当 cpureal。2026-12-24 ユーザー「自己対戦もそれを適応させてほしい」）：簡単な対戦ではなく、
// 対戦の画面と同じ本物のカード処理（build/buildReal.js の realGame）で、「今のCPU」と「試す考え方を足したCPU」を戦わせる。
// 試す考え方は、改善の提案（cpuOfflineProps.js）のうち、まだ入れていない物を1つずつ。同じ2つのデッキで席を入れかえる。
// 勝ち越したと言えるか・差がないかは、試合ごとに確かめて（逐次検定）早めに決める。CPU には自動で入れない。
import { OFFLINE_PROPS } from "./cpuOfflineProps.js";

export const SELF_KEY = "dmlog_cpu_selfreal"; // { rec: { 提案の key: { w, l, n } }, odd: [{ a, b, why, at }] }
export function loadSelf() {
  try {
    const j = JSON.parse(localStorage.getItem(SELF_KEY) || "null");
    return j && typeof j === "object" ? { rec: j.rec || {}, odd: j.odd || [] } : { rec: {}, odd: [] };
  } catch {
    return { rec: {}, odd: [] };
  }
}
export function saveSelf(s) {
  try {
    localStorage.setItem(SELF_KEY, JSON.stringify({ rec: s.rec, odd: (s.odd || []).slice(-30) }));
  } catch {
    // ignore
  }
  return s;
}
export const flagsOf = (p) => [p && p.data && p.data.flag, ...((p && p.data && p.data.flags) || [])].filter(Boolean);
// 表示だけの提案（CPUの手が変わらない）は戦わせない
export const candidates = (on = {}, props = OFFLINE_PROPS) => props.filter((p) => p.kind === "flag" && !p.noPlay && flagsOf(p).some((f) => !on[f]));
// 逐次検定：勝率57%とみるか50%とみるか。strong＝勝ち越し、none＝差なし、""＝まだ
const P1 = 0.57;
export function verdict(r) {
  const { w = 0, l = 0 } = r || {};
  const s = w * Math.log(P1 / 0.5) + l * Math.log((1 - P1) / 0.5);
  return s > Math.log(0.9 / 0.05) ? "strong" : s < Math.log(0.1 / 0.95) || ((r && r.n) || 0) >= 600 ? "none" : ""; // 600試合で決まらなければ差なし
}
// 次に試す考え方：答えの出ていない物を上から
export const nextCand = (st, list) => list.find((p) => !verdict(st.rec[p.key])) || null;
// 次の1組（同じ2つのデッキで席を入れかえて2試合）
export function nextPair(decks, rnd = Math.random) {
  const a = decks[Math.floor(rnd() * decks.length)];
  const rest = decks.filter((d) => d !== a);
  const b = rest.length ? rest[Math.floor(rnd() * rest.length)] : a;
  return [a, b];
}
// まわす。play(a, b, { flagsA, flagsB }) → { win: "a"|"b"|null, why }。say＝表示、stop()＝止めるか
export async function runSelf({ decks, flags, play, say = () => {}, stop = () => false, onEnd = () => {}, props, rnd }) {
  for (;;) {
    if (stop()) return "stop";
    const st = loadSelf();
    const on = flags();
    const c = nextCand(st, candidates(on, props));
    if (!c) return "nocand";
    const plus = { ...on, ...Object.fromEntries(flagsOf(c).map((f) => [f, 1])) };
    const [A, B] = nextPair(decks, rnd);
    for (const side of ["a", "b"]) {
      if (stop()) return "stop";
      const r0 = loadSelf().rec[c.key] || {};
      const tag = (d, me) => `${me ? "試すCPU" : "今のCPU"}（${d.name}）`;
      say({ phase: `試している考え方：${c.title}`, game: (r0.n || 0) + 1, a: tag(A, side === "a"), b: tag(B, side === "b"), w: r0.w || 0, l: r0.l || 0, wl: "試すCPUの勝ち負け" });
      const r = await play(A, B, side === "a" ? { flagsA: plus, flagsB: on } : { flagsA: on, flagsB: plus });
      if (stop()) return "stop"; // 途中で止めた試合は数えない
      const s = loadSelf();
      const x = (s.rec[c.key] = { w: 0, l: 0, n: 0, ...s.rec[c.key] });
      x.n++;
      if (r && r.win) x[r.win === side ? "w" : "l"]++;
      else s.odd.push({ a: A.name, b: B.name, why: (r && r.why) || "エラー", at: Date.now() }); // 決着しなかった試合（処理の直しの手がかり）
      x.at = Date.now();
      saveSelf(s);
      say({ w: x.w, l: x.l, last: r && r.win ? `${(r.win === "a" ? A : B).name}の勝ち` : "決着しませんでした", ended: true });
      const v = verdict(x);
      if (v) { onEnd(c, x, v); break; }
    }
  }
}
export const selfLine = (r) => (r && r.n ? `この端末の自己対戦（本物の処理）：${r.w}勝${r.l}敗${verdict(r) === "strong" ? "。勝ち越し" : verdict(r) === "none" ? "。差は出ませんでした" : "（まだ途中）"}` : "");
