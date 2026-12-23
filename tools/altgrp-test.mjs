// 担当 idle-B：代わりのコストを種類ごとに1つずつ（src/fx/altgrp.js・effects.js の altCosts）
import { altCosts } from "../src/effects.js";
import { altGrpOk, altGrpFull, altGrpFeasible, manaTapPay, manaTapAlt } from "../src/fx/altgrp.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { console.log(`${c ? "OK" : "NG"} ${m}`); if (!c) ng++; };
const nk = altCosts(findCard("ニクジール・ブッシャー"))[0];
ok(nk && nk.act === "bottom" && nk.groups.map((g) => g.z).join() === "battle,shield,hand", "ニクジール：クリーチャー・シールド・手札を1つずつ山札の下");
const kb = altCosts(findCard("強瀾怒闘 キューブリック"))[0];
ok(kb && kb.from === "hand" && kb.act === "grave" && kb.groups.length === 2 && /4枚以上/.test(kb.cond), "キューブリック：水と火を1枚ずつ捨てる・マナ4枚以上");
const jz = altCosts(findCard("鬼ヶ邪王 ジャオウガ・ゼロ"))[0];
ok(jz && jz.from === "grave" && jz.n === 8 && jz.shuf && jz.f.civ.join() === "闇,火", "ジャオウガ・ゼロ：墓地の闇か火を8枚まぜて山札の下");
const dn = manaTapPay(findCard("DS電融 ザ＝デッドNEXT"));
ok(dn && dn.civs.join() === "水,火,自然" && dn.n === 2 && dn.kinds === "any", "デッドNEXT：水・火・自然を2枚ずつ");
const dm = manaTapPay(findCard("龍覇 ザ＝デッドマン"));
ok(dm && dm.civs.length === 5 && dm.n === 1 && dm.kinds === "cs", "デッドマン：5文明を1枚ずつ（クリーチャーか呪文）");
// 割り当て：多色のカードはどちらにも入れるが、1枚で2つにはならない
const civ = { a: ["水", "火"], b: ["水"], c: ["火"], d: ["自然"] };
const gs = [{ f: { civ: ["水"] } }, { f: { civ: ["火"] } }];
const fits = (x, gi) => civ[x].some((v) => gs[gi].f.civ.includes(v));
ok(altGrpFull(["a", "b"], gs, fits), "水火の多色＋水 → 水と火をうめられる");
ok(!altGrpOk(["b", "b2"].map((x) => (x === "b2" ? "b" : x)), gs, fits), "水2枚では水と火にならない");
ok(!altGrpFull(["a"], gs, fits) && altGrpOk(["a"], gs, fits), "多色1枚だけでは足りない");
ok(!altGrpFeasible(["a", "d"], gs, fits) && altGrpFeasible(["a", "c", "d"], gs, fits), "払えるか");
const al = manaTapAlt(dn, false, "x");
ok(al.groups.length === 6 && al.untapped && al.act === "tap", "デッドNEXT：6枚のアンタップのマナをタップ");
if (ng) process.exit(1);
