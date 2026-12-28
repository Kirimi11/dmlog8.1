// アプリを閉じていても進む自己対戦（担当 cpureal。2026-12-24 ユーザー「自己対戦をバックグラウンドで動かせるようにできない？」）。
// GitHub Actions（.github/workflows/self-play.yml → tools/selfplay/run.mjs）が、環境デッキどうしを画面なしの本物の処理で戦わせ、
// 勝ち負けの数だけを枝 self-data の self-play.json に置く。アプリは自己対戦の画面を開いた時だけそれを読む（起動やほかの画面では読まない）。
// 本人のデッキ・記録・入れた提案は外に出さない。CPU には自動で入れない。読めない・壊れている時は、何もなかったのと同じ。
import { KNOBS } from "./cpuTune.js";
import { cleanJo } from "./cpuJosekiLearn.js";
import { cleanGoods } from "./cpuBookLearn.js";

export const CLOUD_URL = "https://raw.githubusercontent.com/Kirimi11/dmlog8.1/self-data/self-play.json";
const int = (x, max = 1e8) => (Number.isInteger(x) && x >= 0 && x <= max ? x : null);
const okKey = (k) => /^flag:\w{1,20}$/.test(k) || !!knobOf(k);
// 判断の点の強さの調整（knob:名前+ / knob:名前-）
export function knobOf(key) {
  const m = /^knob:(\w{1,20})([+-])$/.exec(String(key || ""));
  return m && Object.prototype.hasOwnProperty.call(KNOBS, m[1]) ? { k: m[1], v: m[2] === "+" ? KNOBS[m[1]] : -KNOBS[m[1]] } : null;
}
export const knobKeys = () => Object.keys(KNOBS).flatMap((k) => [`knob:${k}+`, `knob:${k}-`]);

// 1戦ごとの振り返り（tools/selfplay/review.mjs）で勝ち越した直し。形の合う物だけ
const str = (x, n = 60) => typeof x === "string" && x.length > 0 && x.length <= n;
const okFix = (f) => f && /^f\w{1,20}$/.test(f.id) && ["c", "u", "a"].includes(f.k) && str(f.to) && str(f.over) && (f.who == null || str(f.who)) && Array.isArray(f.d) && f.d.length > 0 && f.d.length <= 60 && f.d.every((n) => str(n)) && int(f.t, 9) > 0;
function cleanWon(r) {
  const w = r && r.won;
  if (!w || int(w.w) == null || int(w.l) == null || !Array.isArray(w.fixes)) return null;
  const fixes = w.fixes.slice(0, 80).filter(okFix).map(({ id, d, k, who, to, over, t }) => ({ id, d, k, ...(who ? { who } : {}), to, over, t }));
  return fixes.length ? { w: w.w, l: w.l, fixes } : null;
}
// 読んだファイル → 使える形だけ（おかしければ null）。文はファイルから取らない
export function cleanCloud(j) {
  if (!j || typeof j !== "object" || j.v !== 1 || !j.rec || typeof j.rec !== "object") return null;
  const rec = {};
  Object.entries(j.rec).slice(0, 300).forEach(([k, r]) => {
    if (!okKey(k) || !r) return;
    const w = int(r.w), l = int(r.l), n = int(r.n);
    if (w == null || l == null || n == null || w + l > n) return;
    rec[k] = { w, l, n, st: ["run", "check", "good", "none"].includes(r.st) ? r.st : "run" };
  });
  return { at: int(j.at, 1e14) || 0, games: int(j.games) || 0, odd: Array.isArray(j.odd) ? Math.min(j.odd.length, 99) : 0, rec, rev: cleanWon(j.rev), jo: cleanJo(j.joWon), book: cleanGoods(j.bookWon) };
}
let memo = null;
export async function loadCloud(fetchFn = typeof fetch === "function" ? fetch : null, now = Date.now()) {
  if (memo && now - memo.t < 10 * 60000) return memo.d;
  let d = null;
  try {
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const t = ac && setTimeout(() => ac.abort(), 8000);
    try {
      const r = await fetchFn(CLOUD_URL, { cache: "no-cache", credentials: "omit", ...(ac ? { signal: ac.signal } : {}) });
      const s = r && r.ok ? await r.text() : "";
      d = s && s.length < 400000 ? cleanCloud(JSON.parse(s)) : null;
    } finally {
      if (t) clearTimeout(t);
    }
  } catch {
    d = null; // 圏外・まだ1回も回っていない・壊れている
  }
  if (d) memo = { t: now, d };
  return d;
}
const ST = { run: "まだ途中", check: "強そうなので、別の試合で確かめ中", good: "勝ち越し", none: "差は出ませんでした" };
export const cloudLine = (r) => (r && r.n ? `${r.w}勝${r.l}敗。${ST[r.st]}` : "");
// 自己対戦で見つかった調整 → 改善の提案（文と中身はアプリの側で作る）
const AREA = { c: "マナに置くカード", u: "使うカード", g: "攻撃とブロック", n: "使うか待つか", p: "数ターン先の計画" };
export function knobProp(key, r) {
  const o = knobOf(key);
  if (!o || !r || r.st !== "good") return null;
  return {
    key, kind: "knob", title: `${AREA[key[5]] || "手"}の選び方を少し変える（自己対戦で見つけた調整）`,
    why: "判断に使う点の強さを1つだけ変えて戦わせたら、今より勝てたため",
    ev: `アプリを閉じている間の自己対戦（環境デッキ・本物の処理・同じ配りで席を入れかえ）：上の提案を入れたCPUに足して${r.w}勝${r.l}敗。強く見えた後、別の試合でも確かめた（調整の名前 ${o.k}${o.v > 0 ? "+" : "−"}）`,
    data: { knob: { [o.k]: o.v } },
  };
}

// ---- 勝ち越しの決め方（tools/selfplay/run.mjs）。同じ配りの2試合を1組として見る ----
// p：組の数、s：組ごとの差（勝ち数−1。-1・0・+1）の合計、s2：その2乗の合計。50% か 52% かの逐次検定
export function llr({ p = 0, s = 0, s2 = 0 }, h1 = 0.04) {
  if (p < 100) return 0;
  const m = s / p, v = Math.max(s2 / p - m * m, 0.02);
  return (p * h1 * (2 * m - h1)) / (2 * v);
}
export const judge = (r) => { const x = llr(r); return x > Math.log(0.9 / 0.01) ? "strong" : x < Math.log(0.1 / 0.99) || (r.p || 0) >= 6000 ? "none" : ""; };
// 強そうに見えた物は、新しい 1000 組だけで確かめる（たくさん試すと、まぐれで強く見える物が出るため）
export const CHECK = 1000;
export function confirmed({ p = 0, s = 0, s2 = 0 }) {
  if (p < CHECK) return "";
  const m = s / p, se = Math.sqrt(Math.max(s2 / p - m * m, 1e-6) / p);
  return m > 2 * se ? "good" : "none";
}
