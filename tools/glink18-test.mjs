// 続き18：3枚・4枚のG・リンク（「黒幕」・破壊神デス・神王マクベス・龍神メタル）
import { glinkOf, parseBody, cleanText } from "../src/effects.js";
import { linkGrp, glinkCands, glinkGroupFx, glinkBodySteps, metalRelink } from "../src/fx/glink.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const hasKw = (c, k) => cleanText((c && c.e) || "").split("\n").some((l) => l.trim().startsWith(k));
const mk = (names) => { const s = { z: { battle: [] }, cards: {} }; names.forEach((n, i) => { const c = findCard(n); s.cards[i] = { n: c.n, c, up: true }; s.z.battle.push(i); }); return s; };
const link = (s, a, b) => { const solo = linkGrp(s, b).size < 2; s.cards[a] = { ...s.cards[a], link: b }; if (solo) s.cards[b] = { ...s.cards[b], link: a }; };
const cands = (s, id) => glinkCands(s, id, glinkOf(s.cards[id].c), hasKw);
// 破壊神デス：ヘヴィとメタルの間に入る
{
  const s = mk(["龍神ヘヴィ", "龍神メタル", "破壊神デス"]);
  ok(cands(s, 2).length === 2, "デスはヘヴィ・メタルの両方にリンクできる");
  const pre1 = [linkGrp(s, 2), linkGrp(s, 0)]; link(s, 2, 0);
  ok(glinkGroupFx(s, pre1, 2).length === 0, "1体目では2体とリンクした時は起きない");
  ok(cands(s, 2).length === 1, "2体目のメタルが残る");
  const pre2 = [linkGrp(s, 2), linkGrp(s, 1)]; link(s, 2, 1);
  ok(linkGrp(s, 0).size === 3, "3体でまとまる");
  const fx = glinkGroupFx(s, pre2, 2);
  ok(fx.length === 1 && fx[0].id === 2 && JSON.stringify(glinkBodySteps(fx[0].body, parseBody)).includes("ゴッド"), "デス：ゴッド以外をすべて破壊");
  const rl = metalRelink(s, 2);
  ok(rl.length === 1 && rl[0].metal === 1 && rl[0].heavy === 0, "デスが離れたらメタルはヘヴィとリンクし直せる");
}
// ヘヴィとメタルだけでは3枚目にならない
{ const s = mk(["龍神ヘヴィ", "龍神メタル"]); link(s, 1, 0); ok(linkGrp(s, 0).size === 2, "2枚のリンク"); }
// 「黒幕」：中央に3枚
{
  const s = mk(["「黒幕」", "光器左神サマソニア", "封魔右神グラストンベリー"]);
  const l1 = glinkOf(s.cards[1].c);
  ok(l1 && (l1.kws || []).length, "左のゴッドは「中央G・リンク」を読む");
  const c0 = cands(s, 0);
  ok(c0.length >= 1, "黒幕は左右のゴッドにリンクできる");
  const pre1 = [linkGrp(s, 0), linkGrp(s, c0[0])]; link(s, 0, c0[0]);
  ok(glinkGroupFx(s, pre1, 0).length === 0, "2枚ではまだ");
  const rest = [1, 2].find((x) => x !== c0[0]);
  ok(cands(s, rest).includes(0) || cands(s, rest).includes(c0[0]), "3枚目がリンクできる");
  const tgt = cands(s, rest)[0];
  const pre2 = [linkGrp(s, rest), linkGrp(s, tgt)]; link(s, rest, tgt);
  const fx = glinkGroupFx(s, pre2, rest);
  const steps = fx.length ? glinkBodySteps(fx[0].body, parseBody) : [];
  ok(fx.length === 1 && steps.length === 2 && steps.every((y) => y.k !== "manual"), "黒幕：各プレイヤーのシールドをすべてブレイク（相手と自分）");
}
// 神王：4体神
{
  const s = mk(["神王マクベス", "神王タイタス", "神王オセロー", "神王リア"]);
  link(s, 1, 0); link(s, 2, 0);
  ok(cands(s, 3).length >= 1, "リアは3体のまとまりにリンクできる");
  const t = cands(s, 3)[0]; const pre = [linkGrp(s, 3), linkGrp(s, t)]; link(s, 3, t);
  const fx = glinkGroupFx(s, pre, 3);
  ok(linkGrp(s, 0).size === 4 && fx.some((h) => h.id === 0), "マクベス：4体神になった時");
}
console.log(ng ? `glink18: NG ${ng}` : "glink18: OK");
process.exit(ng ? 1 : 0);
