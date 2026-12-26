// 盤面の見た目を写す道具（node tools/ui/shot.mjs）：決めた場面の盤面をそのまま描く。?q=JSON で場面を渡す
import React from "react";
import { createRoot } from "react-dom/client";
import SoloPlay from "../../src/SoloPlay.jsx";
import { setCardTheme, setGameTheme } from "../../src/cards.jsx";
const q = JSON.parse(new URLSearchParams(location.search).get("q") || "{}");
// q.duel：「デュエル」配色（いまの標準）に近い色で写す
const DK = { "#f4efe4": "#0b1226", "#fdfaf4": "#141d3a", "#d9cfb8": "#33416e", "#2b2620": "#eef2ff", "#ece3cf": "#202c50", "#8a7a5c": "#9fb0dc", "#b5432e": "#5b8cff" };
if (q.duel) { setCardTheme((h) => DK[String(h).toLowerCase()] || h); setGameTheme(true); }
if (q.pay) localStorage.setItem("dmlog_solo_opt", JSON.stringify({ payMana: true, simple: true })); // q.pay：マナを払う設定
for (const [k, v] of Object.entries(q.ls || {})) localStorage.setItem(k, JSON.stringify(v)); // q.ls：端末に残っているもの（保存したループなど）
const load = async (f) => (await fetch(f)).json();
const [cs, tx] = await Promise.all([load("/cards.json"), load("/cards-text.json")]);
const list = Array.isArray(cs) ? cs : cs.list || Object.values(cs);
const NM = ["ボルシャック・マントラ", "邪具 ガンマ＝ガンマ", "ボルシャック・メカ・ドラゴン", "霊騎ガルテオ", "ボルシャック・ロマネスク", "龍素記号wD サイクルペディア", "ボルシャック・ローレン・ドラゴン", "邪忍 シキガミ＝コブラ", "ボルシャック・ヴォルジャアク", "邪幽 ジャガイスト"];
const card = (n) => { const c = { ...list.find((x) => x.n === n) }; const t = tx[n] || []; c.e = t[0] || ""; if (c.b) c.b = c.b.map((f, i) => ({ ...f, e: t[i + 1] || "" })); return c; };
const rows = NM.map((n) => ({ n, q: 6, c: card(n) }));
const cards = {}, z = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [], use: [], abyss: [] };
let k = 0;
const mk = (zone, i, o = {}) => { const id = `c${k++}`, r = rows[i % rows.length]; cards[id] = { id, n: r.n, c: r.c, tap: false, up: zone !== "deck" && zone !== "shield", under: [], ...o }; if (zone) z[zone].push(id); return id; };
const tmp = [], KW = ["スピードアタッカー", "ブロッカー", "スレイヤー"];
for (let i = 0; i < (q.me || 0); i++) {
  const m = (q.marks || {})[i] ?? (q.mk || 0); // 印の数
  const id = mk("battle", i + (q.ms || 0), { tap: !!q.tap && i % q.tap === q.tap - 1, bt: 1 });
  const c = cards[id];
  if (q.evo && i % q.evo === 0) c.under = [mk(null, i + 1), mk(null, i + 2)];
  if (m >= 1) c.noAtkT = 5;
  if (m >= 2) c.hy = true;
  if (m >= 3) { tmp.push({ id, text: "場面", turn: 5, until: "turn", kws: KW, power: 3000 }); }
  if (m >= 4) c.under = [mk(null, i + 1), mk(null, i + 2)];
  if (m >= 5) c.seal = [mk(null, 3), mk(null, 4)];
  if (m >= 6) { const s = mk("shield", 0); cards[s].exl = id; c.exl = [s]; }
}
for (const [n, tap, bt, ex] of q.bn || []) { rows.push({ n, q: 1, c: card(n) }); mk("battle", rows.length - 1, { tap: !!tap, bt: bt ?? 1, ...(ex || {}) }); } // q.bn：場に足すカード [名前, タップ, 出たターン, 足す印]
for (let i = 0; i < (q.mana || 6); i++) mk("mana", i, { tap: i < (q.manaTap ?? 2) }); // q.mana：マナの枚数
for (const n of q.hn || []) { rows.push({ n, q: 1, c: card(n) }); mk("hand", rows.length - 1); } // q.hn：手札の先頭に足すカードの名前
for (let i = 0; i < (q.hand ?? 5); i++) mk("hand", i + (q.hs ?? 3));
for (let i = 0; i < 5; i++) { const s = mk("shield", i); cards[s].sh0 = true; if (i >= 5 - (q.shup || 0)) cards[s].up = true; }
if (q.field) { const c = list.find((x) => /フィールド/.test(x.t || "")); const id = mk("battle", 0, { bt: 1 }); cards[id].n = c.n; cards[id].c = c; z.battle.unshift(z.battle.pop()); rows.push({ n: c.n, q: 1, c }); }
for (const n of q.dn || []) { rows.push({ n, q: 1, c: card(n) }); mk("deck", rows.length - 1); } // q.dn：山札の上から並べるカードの名前
for (let i = 0; i < 20; i++) mk("deck", i);
mk("grave", 2);
for (const n of q.gvn || []) { rows.push({ n, q: 1, c: card(n) }); mk("grave", rows.length - 1); } // q.gvn：墓地に足すカードの名前
for (let i = 0; i < (q.look || 0); i++) mk("look", i);
for (const n of q.hyn || []) { rows.push({ n, q: 1, c: card(n) }); mk("hyper", rows.length - 1); }
for (let i = 0; i < (q.hyper || 0); i++) { mk("hyper", i); mk("gr", i); }
// q.sh：自分のシールドの重なり { 番号: { top:[名前,表] , under:[[名前,表]…], seen, castle:名前 } }
const xc = (n, up) => { rows.push({ n, q: 1, c: card(n) }); return mk(null, rows.length - 1, { up: !!up }); };
for (const [i, v] of Object.entries(q.sh || {})) {
  let id = z.shield[+i];
  if (v.top) { const t = xc(...v.top); cards[t].under = [id]; cards[t].sh0 = cards[id].sh0; z.shield[+i] = id = t; }
  if (v.under) cards[id].under = [...(cards[id].under || []), ...v.under.map((u) => xc(...u))];
  if (v.seen) cards[id].peekd = 1;
  if (v.castle) { const c = xc(v.castle, true); cards[c].fort = id; cards[c].bt = 1; z.battle.push(c); }
}
if (q.mono) z.mana.forEach((m) => (cards[m].c = { ...cards[m].c, c: [q.mono] })); // q.mono：自分のマナを1文明だけに
tmp.push(...(q.tmp || [])); // q.tmp：このターンの効果などを足す（12-26）
const st = { cards, z, turn: 5, first: true, opp: 5, ended: false, win: 0, tmp, ...(q.cast ? { castT: { t: 5, n: q.cast }, castK: "5:me" } : {}), ...(q.draw ? { drawT: q.draw } : {}), ...(q.oppAtk ? { oppAtk: { vs: true, by: NM[4], target: "player", breaks: 1 } } : {}) };
const vals = NM.map((n) => card(n));
const opp = q.opp == null ? null : { turn: 4, deck: 22, hand: 4, grave: [NM[1]], mana: NM.slice(0, 6).map((n) => ({ n, tap: false })), shield: Array.from({ length: q.osh || 5 }, (_, i) => (i >= (q.osh || 5) - (q.shup || 0) ? NM[i] : null)), sb: Array(q.osh || 5).fill(0), sx: Array(q.osh || 5).fill(0), battle: Array.from({ length: q.opp }, (_, i) => { const m = q.omk || 0; const n = NM[(i + 4) % NM.length]; return { n, tap: !!q.tap && i % q.tap === q.tap - 1, p: 6000 + 500 * i, b: i % 3 === 0 ? 2 : 1, ...(m >= 1 ? { hy: 1 } : {}), ...(m >= 2 ? { u: 2, un: [NM[0], NM[1]] } : {}), ...(m >= 3 ? { sl: 2 } : {}), ...(m >= 4 ? { ex: 1 } : {}), ...(m >= 5 ? { nk: 1 } : {}) }; }) };
if (opp && q.osh2) Object.assign(opp, q.osh2); // q.osh2：相手の盤面に足すもの（sb・su・sc など）
if (opp && q.oba) opp.battle.push(...q.oba);
globalThis.__shot = opp ? { lab: !!q.lab, vs: { room: q.lab ? "cpu-shot" : "cpu:shot", seat: 1, first: true }, turn: q.oppTurn ? "opp" : "me" } : null;
createRoot(document.getElementById("root")).render(
  <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: q.duel ? "#0b1226" : "#f4efe4", fontFamily: "sans-serif" }}>
    <div style={{ height: q.head ?? 41, flexShrink: 0, borderBottom: "1px solid #d9cfb8" }} />
    <div id="sc" style={{ flex: 1, overflowY: "auto", "--dmSL": `${q.sl || 0}px`, "--dmSR": `${q.sr || 0}px`, "--dmSB": `${q.sb || 0}px` }}>
    <SoloPlay rows={rows} deckName="t" onZoom={(o) => { window.__zoom = o; }} boot={{ entries: [{ label: "場面", turn: 5, st }], opp }} />
    </div>
  </div>
);
