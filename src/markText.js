// 盤面の見やすさ（2026-12-24・案3〜5）の計算：使える回数・時間・曜日の印と、「かわりに」の知らせ。表示は PlayMarks.jsx と SoloPlay.jsx の帯
import { nightNow } from "./fx/daytext.js";

// ② 回数・時間・曜日
const norm = (s) => String(s || "").normalize("NFKC");
const ONCE = /各ターン(?:に|、)?(?:1|一)(?:度|回)|(?:自分の|相手の)?ターンに(?:1|一)(?:度|回)/;
export const hasOnce = (c) => !!c && [c, ...(c.b || [])].some((f) => ONCE.test(norm(f && f.e)));
// 使ったか：各処理が付ける記録の形がそろっていないので、カードの番号とターン（m＝自分・o＝相手の番）が入っている記録があるかで見る
export function onceUsed(id, st, onceSet, side) {
  const t = String(st.turn);
  const mine = (k) => { const a = String(k).split(":"); return a[0] === String(id) || a[1] === String(id); };
  for (const k of onceSet || []) {
    if (!mine(k)) continue;
    const a = String(k).split(":");
    if (!a.slice(1).includes(t)) continue;
    if ((a.includes("m") || a.includes("o")) && !a.includes(side)) continue;
    return true;
  }
  return Object.entries(st.zsOnce || {}).some(([k, v]) => v === st.turn && mine(k)) || Object.entries(st.redOnce || {}).some(([k, v]) => v === st.turn && String(k).startsWith(`b${id}_`));
}
const hour = (h) => `午${h < 12 ? "前" : "後"}${h % 12}時`;
export function markOf(id, st, onceSet, side, now = new Date()) {
  const x = st.cards[id];
  if (!x || !x.c || x.up === false || (x.seal || []).length) return null;
  const fs = [x.c, ...(x.c.b || [])];
  const nw = (fs.find((f) => f && f._night) || {})._night;
  if (nw) return nightNow(nw, now) ? { k: "on", s: "いま有効", t: `時間で働く能力：いま有効（${hour(nw[1])}まで）` } : { k: "off", s: `${hour(nw[0])}から`, t: `時間で働く能力：いまは働かない（${hour(nw[0])}から）` };
  const day = (fs.find((f) => f && f._day) || {})._day;
  if (day) return { k: "on", s: `${day}曜の能力`, t: `曜日で変わる能力：今日は${day}曜日の能力` };
  if (hasOnce(x.c)) return onceUsed(id, st, onceSet, side) ? { k: "off", s: "使用済み", t: "各ターンに1度の能力：このターンは使った" } : { k: "on", s: "ターン1回", t: "各ターンに1度の能力：このターンはまだ使っていない" };
  return null;
}
// ③ 「かわりに」の文から知らせを作る。opp＝相手のログの文（相手から見た言い方なので言いかえる）。→ { n: 絵を出すカード, ls: [文], opp } か null
export function replOf(text, opp = false) {
  const ls = String(text || "")
    .split(opp ? /[（）・]/ : "／")
    .map((l) => l.replace(/（置換効果）/g, "").trim())
    .filter((l) => /かわりに/.test(l) && /《[^》]+》/.test(l) && !/選んでください|しますか|手で処理|手で直/.test(l))
    .map((l) => (opp ? l.replace(/相手の/g, "あなたの") : l));
  if (!ls.length) return null;
  const m = ls[0].match(/《([^》]+)》(?:の効果で|の能力)/) || ls[0].match(/（《([^》]+)》）/) || ls[0].match(/《([^》]+)》/);
  return { n: m[1], ls, opp, key: `${Date.now()}` };
}
