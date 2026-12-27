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
// q.mat：プレイマットの絵（自分で描いた物。light 明るい・dark 暗い・fine 細かい）。自分の画像として端末に入れてから描く（12-26）
if (q.mat) {
  const F = { light: ["#f7e7c6", "#8fd3f2", "#ffd76b", "#f49ab4"], dark: ["#0c0f1e", "#24305c", "#7a2d8f", "#d06a2a"], fine: ["#e9efe2", "#2f6b4a", "#c2513f", "#2c4a8a"] }[q.mat], w = 1200, h = 800, r = ((n) => () => ((n = (n * 16807) % 2147483647) / 2147483647))(7);
  const big = `<circle cx="600" cy="390" r="250" fill="${F[1]}"/><path d="M600 170 L700 380 L920 400 L740 530 L800 740 L600 620 L400 740 L460 530 L280 400 L500 380Z" fill="${F[2]}"/><circle cx="600" cy="450" r="95" fill="${F[3]}"/><path d="M0 640 Q300 520 600 660 T1200 620 V800 H0Z" fill="${F[3]}" opacity=".7"/>`;
  const fine = Array.from({ length: 900 }, () => `<circle cx="${(r() * w) | 0}" cy="${(r() * h) | 0}" r="${(4 + r() * 16) | 0}" fill="${F[1 + ((r() * 3) | 0)]}" opacity=".85"/>`).join("");
  const src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${F[0]}"/>${q.mat === "fine" ? fine : big}</svg>`);
  await new Promise((ok) => { const o = indexedDB.open("dmlog_playmat", 1); o.onupgradeneeded = () => o.result.createObjectStore("img"); o.onsuccess = () => { const t = o.result.transaction("img", "readwrite"); t.objectStore("img").put(src, "mat"); t.oncomplete = () => (o.result.close(), ok()); }; });
  localStorage.setItem("dmlog_solo_opt", JSON.stringify({ ...JSON.parse(localStorage.getItem("dmlog_solo_opt") || "{}"), simple: true, mat: "img" }));
}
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
if (q.stay) for (const id of z.battle.slice(0, q.stay)) tmp.push({ id, text: "相手のカードの効果では離れない", oppStay: true, until: "mystart", kws: [], power: 0, bplus: 0, srcName: "烈しき切札 ドギラゴン逆", n: 1 }); // q.stay：「離れない」を付ける数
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
// q.olog：相手の操作の記録。q.lostN：番を渡した時にはいた自分のクリーチャーの数（12-26：相手のターンのまとめ）
const before = [{ label: "場面", turn: 5, st }];
if (q.olog) {
  const s0 = { ...st, turn: 4, cards: { ...cards }, z: Object.fromEntries(Object.entries(z).map(([k, v]) => [k, v.slice()])) }, gone = [];
  for (let i = 0; i < (q.lostN || 0); i++) { const id = "g" + i, c = card(NM[i + 1]); s0.cards[id] = { id, n: NM[i + 1], c, up: true, under: [] }; cards[id] = { ...s0.cards[id] }; s0.z.battle.push(id); z.grave.push(id); gone.push(NM[i + 1]); }
  for (let i = 0; i < (q.brk || 0); i++) { const id = "s" + i; s0.cards[id] = { id, n: NM[0], c: card(NM[0]), up: false, under: [] }; cards[id] = { ...s0.cards[id], up: true }; s0.z.shield.push(id); z.hand.push(id); }
  before.splice(0, 1, { label: "4ターン目を終了", turn: 4, st: s0 }, { label: gone.map((n) => `《${n}》は破壊された`).join(""), turn: 4, st }, { label: "5ターン目へ", turn: 5, st });
}
const vals = NM.map((n) => card(n));
const opp = q.opp == null ? null : { turn: 4, deck: 22, hand: 4, grave: [NM[1]], mana: NM.slice(0, 6).map((n) => ({ n, tap: false })), shield: Array.from({ length: q.osh || 5 }, (_, i) => (i >= (q.osh || 5) - (q.shup || 0) ? NM[i] : null)), sb: Array(q.osh || 5).fill(0), sx: Array(q.osh || 5).fill(0), battle: Array.from({ length: q.opp }, (_, i) => { const m = q.omk || 0; const n = NM[(i + 4) % NM.length]; return { n, tap: !!q.tap && i % q.tap === q.tap - 1, p: 6000 + 500 * i, b: i % 3 === 0 ? 2 : 1, ...(m >= 1 ? { hy: 1 } : {}), ...(m >= 2 ? { u: 2, un: [NM[0], NM[1]] } : {}), ...(m >= 3 ? { sl: 2 } : {}), ...(m >= 4 ? { ex: 1 } : {}), ...(m >= 5 ? { nk: 1 } : {}) }; }) };
if (opp && q.osh2) Object.assign(opp, q.osh2); // q.osh2：相手の盤面に足すもの（sb・su・sc など）
if (opp && q.oba) opp.battle.push(...q.oba);
globalThis.__shot = opp ? { lab: !!q.lab, vs: { room: q.lab ? "cpu-shot" : "cpu:shot", seat: 1, first: true }, turn: q.oppTurn ? "opp" : "me" } : null;
createRoot(document.getElementById("root")).render(
  <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: q.duel ? "#0b1226" : "#f4efe4", fontFamily: "sans-serif" }}>
    <div style={{ height: q.head ?? 41, flexShrink: 0, borderBottom: "1px solid #d9cfb8" }} />
    <div id="sc" style={{ flex: 1, overflowY: "auto", "--dmSL": `${q.sl || 0}px`, "--dmSR": `${q.sr || 0}px`, "--dmSB": `${q.sb || 0}px` }}>
    <SoloPlay rows={rows} deckName="t" onZoom={(o) => { window.__zoom = o; }} boot={{ entries: before, opp, oppLog: q.olog ? q.olog.map((l, i) => ({ i, l, t: 4, at: i })) : [] }} />
    </div>
  </div>
);
