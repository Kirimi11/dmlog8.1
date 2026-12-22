// 続き20：「このターン」の1回きりの文を常在に入れない・「このクリーチャーのパワーがN以上なら」（s6PowGate）・パワーで破壊（powDieAt）・スーパー・S・バック
import { staticBuffs, altAbilities, effectsOf, enterWatchers } from "../src/effects.js";
import { s6PowGate } from "../src/fx/s6.js";
import { powDieAt } from "../src/fx/c20.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const sb = (n) => staticBuffs(findCard(n));
for (const n of ["カンフー・ピッグ", "キング・アクエリアス", "鋼の緑爪ギル・ルイテン", "The チュルチュルズ", "悪魔世界の業焔", "インビンシブル・タワー"]) ok(!sb(n).some((b) => b.unknown && /このターン/.test(b.condText)), `${n}：「このターン」の文は常在にしない`);
for (const [n, k, p] of [["フーセンの寅さん", "W・ブレイカー", 6000], ["ドルツヴァイ・アステリオ", "T・ブレイカー", 12000]]) {
  const b = sb(n).find((x) => x.pmin != null);
  ok(b && b.s6 && b.pmin === p && b.kws[0] === k, `${n}：パワー${p}以上で${k}`);
  const r = { power: p - 1, kws: new Set(), fx: [{ b, on: null }] };
  s6PowGate({ a: r });
  ok(!r.kws.has(k), `${n}：足りなければ得ない`);
  r.power = p; s6PowGate({ a: r });
  ok(r.kws.has(k), `${n}：届けば得る`);
}
ok(powDieAt(findCard("フーセンの寅さん")) === 12000 && powDieAt(findCard("カンフー・ピッグ")) == null, "フーセンの寅さん：12000以上で破壊");
const sbk = altAbilities(findCard("界王類邪龍目 ザ＝デッドブラッキオ")).find((a) => a.k === "sback");
ok(sbk && sbk.superMana === 5 && sbk.f.loose, "ザ＝デッドブラッキオ：スーパー・S・バック（どのカードでも・マナ5枚以上で全文明）");
ok(!sb("界王類邪龍目 ザ＝デッドブラッキオ").some((b) => b.unknown), "ザ＝デッドブラッキオ：読めない常在が残らない");
const hz = (effectsOf(findCard("幽忍 ハンゾウ"), "start") || {}).steps || [];
ok(hz[0] && hz[0].k === "pick" && hz[0].from === "mana" && hz[0].to === "tap" && hz[0].f.civ[0] === "闇" && hz[1].k === "pick" && hz[1].n === 1 && hz[1].ifPrev && hz[2].k === "self" && hz[2].ifPrev, "幽忍 ハンゾウ：[闇(2)]をマナをタップして支払ってから捨てる");
const pp = enterWatchers(findCard("ドラゴニック・ピッピーP'S"));
ok(pp.some((w) => w.f && w.f.name === "ガイアール・カイザーP'S" && w.steps[0].k === "awlink"), "ピッピーP'S：《ガイアール・カイザーP'S》が出た時も覚醒リンク");
ok(((effectsOf(findCard("ドラゴニック・ピッピーP'S"), "start") || {}).steps || []).some((y) => y.k === "awlink"), "ピッピーP'S：ターンのはじめの覚醒リンクも残る");
const dz = (await import("../src/fx/s1.js")).s1Watchers(findCard("大獄の封殺ディアス Z"));
ok(dz.some((w) => w.steps.some((y) => y.k === "flipself" && y.etb && y.name === "破獄の殲滅者ディアボロス Z")), "ディアス Z：進化は召喚として扱う（裏返した面の出た時を使う）");
console.log(ng ? `c20 NG ${ng}` : "c20 OK");
process.exit(ng ? 1 : 0);
