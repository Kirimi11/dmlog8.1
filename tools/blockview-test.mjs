// ブロックの画面（12-27）：選んだカードの文の窓の置き場所（src/blockPlace.js）と、SoloPlay のつなぎ
import fs from "node:fs";
import { blockPlace } from "../src/blockPlace.js";
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? "OK " : "NG ", m); };
const R = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h }), hit = (p, h, r) => Math.max(0, Math.min(p.left + p.width, r.right) - Math.max(p.left, r.left)) * Math.max(0, Math.min(p.top + h, r.bottom) - Math.max(p.top, r.top));
const s = { t: 8, r: 8, b: 8, l: 8 };
{ const own = R(12, 364, 416, 222), p = blockPlace({ tall: true, W: 440, H: 956, s, card: R(20, 410, 90, 130), own, bar: 816, nat: 180 }); ok(p.top >= own.bottom && p.top + p.maxHeight <= 816 && p.left >= 8 && p.left + p.width <= 432, "縦：自分の場の下、ボタンの上に収まる"); }
{ const p = blockPlace({ tall: true, W: 390, H: 600, s, card: R(20, 300, 60, 84), own: R(12, 260, 366, 150), bar: 460, nat: 400 }); ok(p.maxHeight >= 110 && p.top >= 8 && p.top + p.maxHeight <= 460, "低い縦：それでも読める高さを残す"); }
{ const bl = Array.from({ length: 13 }, (_, i) => R(114 + i * 52, 236, 46, 64)), foe = R(112, 72, 118, 84), btn = [R(246, 382, 452, 50), R(852, 236, 96, 194)];
  let bad = 0; for (const c of bl) { const p = blockPlace({ tall: false, W: 956, H: 440, s, card: c, own: R(98, 195, 748, 148), nat: 143, keep: [{ r: c, w: 9 }, ...bl.filter((x) => x !== c).map((r) => ({ r, w: 6 })), { r: foe, w: 5 }, ...btn.map((r) => ({ r, w: 9 }))] }); for (const r of [...bl, foe, ...btn]) if (hit(p, p.maxHeight, r) > 0) bad++; if (p.left < 8 || p.top < 8 || p.left + p.width > 948 || p.top + p.maxHeight > 432) bad++; }
  ok(!bad, "横：ブロックできるカードが13枚でも、どのカード・攻撃しているカード・ボタンにも重ならない"); }
const S = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/if \(blkDark\) pickHi = \{[^\n]*toggle: blkTap/.test(S) && !/if \(blkDark\) pickHi = \{[^\n]*block\(id\)/.test(S), "カードを押すと選ぶだけ（ブロックは「ブロックする」で決める）");
ok(/no=\{\{[^\n]*must \|\| !cmp\.skip/.test(S), "「可能ならブロックする」時は「ブロックしない」を押せない");
ok(/cmp\.ex \? \[\{ l: "ほかの能力を使う"/.test(S) && /ブロックの画面へ/.test(S), "ガードマンなどがある時も暗い画面にし、そこから使えて戻れる");
if (ng) { console.log("NG", ng); process.exit(1); }
