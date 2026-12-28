// 12-24 対戦中の不具合（node tools/p1224c-test.mjs）：堕魔 ヴァイプシュ・サケビ・ポエムシャウターの呪文側
import fs from "node:fs";
import { effectsOf } from "../src/effects.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
{
  const st = effectsOf({ n: "堕魔 ヴァイプシュ", t: "クリーチャー", e: "自分が呪文を唱えた時、このクリーチャーを自分の墓地から手札に戻してもよい。" }, "castme").steps;
  ok(st[0] && st[0].k === "if" && st[0].c.selfIn === "grave" && st[1].k === "self" && st[1].to === "hand" && st[1].may, "ヴァイプシュ：墓地にある時に手札へ戻してもよい");
  ok(/const castWatch = \(sid, graveAt = null\)/.test(src) && /\(graveAt \|\| s0\.z\.grave\)\.filter/.test(src), "唱えた時に墓地にあったカードだけ見る（呪文の処理中に墓地に置かれたカードは見ない）");
  ok(/const g0 = \[\.\.\.live\.current\.z\.grave\]; late\(\(\) => castWatch\(id, g0\)\); \} \/\/ 12-24：ステイ・バースト/.test(src), "ステイ・バーストで捨てたカードは唱える前の墓地に入る");
  ok(/const g0 = \[\.\.\.live\.current\.z\.grave\];[^\n]*\n[^\n]*queue\(\[\.\.\.extra, \.\.\.mainEffs/.test(src), "ふつうに唱えた時も、効果の前の墓地を覚える");
}
{
  const st = effectsOf({ n: "x", t: "呪文", e: "自分のクリーチャーを1体アンタップする。\nシールドを1つブレイクする。" }, "spell").steps;
  const md = st.find((x) => x.k === "modes");
  ok(md && md.options.length === 2, "サケビ・ポエムシャウター：自分か相手のシールドを選ぶ");
  const mine = md && md.options.map((o) => o.steps[0]).find((y) => y.k === "pick");
  ok(mine && mine.from === "shield" && mine.to === "hand" && mine.brk, "自分のシールドを選んだ時はブレイク（手札に加え、S・トリガーを使える）");
  const th = md && md.options.map((o) => o.steps[0]).find((y) => y.k === "oact");
  ok(th && th.k === "oact" && th.zone === "shield" && th.brk, "相手のシールドを選んだ時もブレイク");
}
{
  // ド：スモンマー：「出た時」が「次のうちいずれか1つ」で始まると、面の選択と取り違えて、その場と待機の2回処理していた
  const st = effectsOf({ n: "ド：スモンマー", t: "クリーチャー", e: "ブロッカー\nこのクリーチャーが出た時、次のうちいずれか1つ選ぶ。\n►山札の上から4枚を墓地に置く。\n►カードを1枚引く。" }, "creature").steps;
  ok(st[0] && st[0].k === "modes" && !st[0].face, "スモンマー：出た時の選択は面の選択ではない");
  ok((src.match(/k: "modes", face: true/g) || []).length === 2, "面を選ぶ選択だけに face の印");
  ok(/r\[0\]\.k === "modes" && r\[0\]\.face\) \|\| \(r\[0\]\.k === "self"/.test(src) && !/\(r\[0\] && \(r\[0\]\.k === "modes" \|\|/.test(src), "メクレイドなどで使ったクリーチャーの出た時は待機だけ（1回）");
  ok(/効果の途中で出したクリーチャーは、出るまでが処理/.test(src), "効果で出したクリーチャーの出た時は割り込まない");
  ok(/x\.stay && ncmRepl\(id\)/.test(src) && /const ncmRepl = /.test(src), "うららかもも：バトルゾーンから唱える時もクリーチャーごとマナへ");
  ok(/x\.stay && !x\.sb\) \{ const g0/.test(src), "輪廻∞で唱えた時も「呪文を唱えた時」");
  ok(/もうバトルゾーンにない"}ので、下に置けない/.test(src), "創世竜：対象がもうバトルゾーンにいなければ下に置かない");
  ok(/const mk = `mub:\$\{b\}:\$\{bc\.entK \|\| 0\}:\$\{wi\}`/.test(src) && /onceKey: `mub:/.test(src), "創世竜：マナから実行は1体ごとにそのターン1回");
}
{
  ok(/Object\.values\(WHEN\)\.some\(\(r\) => r\.test\(a\.when\)\)/.test(src), "Dr.富士山ッピング：ターンの終わりの能力はふつうの使い方に出さない");
  ok(/強制の軽減なので、外せません/.test(src), "強制の軽減は外せない");
  ok(/そのまま攻撃を受ける", \(\) => \{\}\)/.test(src), "ブロックも使える能力もなければ、そのまま攻撃を受ける");
  ok(/title: "G・ストライク", sub: `相手の/.test(src) && /"攻撃不可"/.test(src), "相手のG・ストライクを中央に出し、止められたクリーチャーに印");
  ok(/fxB: fxRef\.current, pdB: \[\.\.\.pendRef\.current\]/.test(src) && /fxRef\.current = e\.fxB/.test(src), "一手戻すで処理の途中にも戻る");
  ok(/insY: \[\{ k: "self", to: "battle", src: got/.test(src), "ヨビニオン：進化元を選んで出す");
}
{
  ok(/const ub = \{ fxB: fxRef\.current, pdB: \[\.\.\.pendRef\.current\] \/\*[^\n]*?\*\/, taB: trigAskRef\.current, sn: vsSendNRef\.current, onB: \[\.\.\.onceRef\.current\], onM: [^\n]*? \}/.test(src) && /\.\.\.ub \}, histMax\(\)/.test(src), "一手戻す用に、操作の前の処理の途中と各ターン1度の記録を覚える");
  ok(/vsTurn === "me" && e\.sn === vsSendNRef\.current/.test(src), "対戦では、その操作のあと相手に何も送っていない時だけ処理の途中まで戻す");
  ok(/onceRef\.current = new Set\(e\.onB\)/.test(src), "一手戻すで各ターン1度の記録も戻る");
  ok(/startsWith\(`\$\{id\}:`\) && onceRef\.current\.delete\(k\)/.test(src), "バトルゾーンを離れたら各ターン1度を数え直す");
}
{
  ok(/const zoneNg = \(o, id\) =>/.test(src) && /強制の軽減（「してもよい」がない）を引いた後のコストで、使えるかを見る/.test(src), "強制の軽減を引いたコストで使えるかを見る");
  ok(/相手のクリーチャーが攻撃する時\/\.test\(a\.when \|\| ""\)\)\.map/.test(src) && /au\.a\.incl/.test(src), "サッヴァーク-MAX：攻撃を受ける画面で出せる（光のタマシードを含む）");
}
console.log(ng ? `NG ${ng}` : "OK");
process.exit(ng ? 1 : 0);
