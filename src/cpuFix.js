// 自己対戦の振り返りで見つけた「直し」（2026-12-27 ユーザー「一戦ごとに対戦を振り返って修正できるところを自己修正して改善した手で試合をする」）。
// 直し1つ＝「このデッキで、この場面の時は、over ではなく to を選ぶ」：{ id, d:[デッキのカード名], k: c（マナに置く）|u（使う）|a（攻撃）, who（攻撃するカード）, to, over, s:{ t, os, ms, ob } }
//   to・over：c・u はカード名（使わないは "-"）。a は "pl"（プレイヤー）・"cr"（クリーチャー）・"-"（攻撃しない）
//   場面 s：t＝何ターン目（5〜6・7以上はまとめる）・os＝相手のシールドが2つ以下・ms＝自分のシールドが2つ以下・ob＝相手の場にクリーチャーがいる
// 使う所：SoloPlay.jsx の lookPick（候補を比べる3か所の共通の入口）。教えた事が「絶対」の時・とどめの時はここを通らないので、教えのほうが先。
// 自己対戦では席ごとに job.fixes（window.__dmlogFix）、普段のCPUは「改善の提案」で入れた物（FIX_KEY）だけを使う。見つけ方・ためし方は cpuSelfReview.js
export const FIX_KEY = "dmlog_cpu_fix"; // { list:[直し], at }
const n1 = (n) => String(n || "").split("／")[0];
export const turnBox = (t) => (t >= 7 ? 7 : t >= 5 ? 5 : Math.max(1, +t || 1));
export const sitKey = ({ turn, oshield, shield, oboard }) => ({ t: turnBox(turn), os: oshield <= 2 ? 1 : 0, ms: shield <= 2 ? 1 : 0, ob: oboard > 0 ? 1 : 0 });
const sameSit = (a, b) => a.t === b.t && a.os === b.os && a.ms === b.ms && a.ob === b.ob;
// 候補の印 → どの対戦でも同じ言葉
export const tokOf = (k, id, name) => (id === -1 ? "-" : k === "a" ? (id === "pl" ? "pl" : "cr") : name || "");
// names のデッキに合う直しか（種類の8割が同じ）
export function fitDeck(d, names) {
  const a = new Set(d || []), b = new Set(names || []);
  if (!a.size || !b.size) return false;
  let k = 0;
  a.forEach((n) => b.has(n) && k++);
  return k / Math.max(a.size, b.size) >= 0.8;
}
let raw = null, cur = [];
export function savedFixes() {
  try {
    const t = localStorage.getItem(FIX_KEY);
    if (t !== raw) (raw = t), (cur = t ? JSON.parse(t).list || [] : []);
    return Array.isArray(cur) ? cur : [];
  } catch {
    return [];
  }
}
export function adoptFixes(list, now = Date.now()) {
  const out = new Map([...savedFixes(), ...(list || [])].map((f) => [f.id, f]));
  try {
    localStorage.setItem(FIX_KEY, JSON.stringify({ list: [...out.values()].slice(-120).map(({ id, d, k, who, to, over, s }) => ({ id, d, k, ...(who ? { who } : {}), to, over, s })), at: now }));
  } catch {
    return false;
  }
  return true;
}
// 選んだ手（toks[pick]）を直すか。→ { j：かわりの候補, id } か null
export function fixPick(fixes, { k, who = "", toks, pick, s }) {
  for (const f of fixes || []) {
    if (f.k !== k || (k === "a" && f.who !== who) || f.over !== toks[pick] || !sameSit(f.s, s)) continue;
    const j = toks.indexOf(f.to);
    if (j >= 0 && j !== pick) return { j, id: f.id };
  }
  return null;
}
const act = (k, t, who) => (k === "c" ? `《${n1(t)}》をマナに置く` : k === "u" ? (t === "-" ? "カードを使わずに待つ" : `《${n1(t)}》を使う`) : `《${n1(who)}》${t === "pl" ? "でプレイヤーを攻撃する" : t === "cr" ? "でクリーチャーを攻撃する" : "では攻撃しない"}`);
export const sitText = (s) => [`${s.t}${s.t === 5 ? "〜6" : ""}ターン目${s.t === 7 ? "から後" : ""}`, s.os ? "相手のシールドが2つ以下" : "", s.ms ? "自分のシールドが2つ以下" : "", s.ob ? "相手の場にクリーチャーあり" : "相手の場が空"].filter(Boolean).join("・");
// 直しを普通の言葉で
export const fixText = (f) => `${sitText(f.s)}の場面で、${act(f.k, f.over, f.who)}より、${act(f.k, f.to, f.who)}`;
export const actText = act;
// 記録用の短い形（1〜2行）
const mini = (k, t, who) => (t === "-" ? (k === "a" ? `《${n1(who)}》は攻撃しない` : "待つ") : k === "a" ? `《${n1(who)}》で${t === "pl" ? "シールドへ" : "クリーチャーへ"}` : `《${n1(t)}》`);
export const fixMini = (f) => `${f.s.t}${f.s.t === 5 ? "〜6" : ""}ターン目${f.s.t === 7 ? "から" : ""}${f.k === "c" ? "のマナ" : f.k === "u" ? "に使う物" : "の攻撃"}：${mini(f.k, f.over, f.who)} → ${mini(f.k, f.to, f.who)}`;
