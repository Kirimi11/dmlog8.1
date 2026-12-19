// 担当 jazzy：《邪龍 ジャジーブラッド》のテスト：node tools/jazzy-test.mjs
// ・「これが進化クリーチャーなら、自分のクリーチャーすべてに「スピードアタッカー」を与え、それらはすべてブロックされない」：G-NEO進化（下にカードがある間）だけ
// ・出た時：山札の上から3枚を墓地（してもよい）→ 墓地のクリーチャー1体を手札へ → そのクリーチャー以下のコストの相手のクリーチャーを破壊（公式Q&A 46508）
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const { evoCondNow } = await import(new URL("../src/fx/neosick.js", import.meta.url).href);
const { h2CostOk, h2SendFilter } = await import(new URL("../src/fx/handes2.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const J = {
  n: "邪龍 ジャジーブラッド", c: ["水", "闇", "火"], k: "4", t: "G-NEOクリーチャー", r: ["アビスドラゴン"], p: "6000",
  e: "G-NEO進化：水、闇、または火のクリーチャー1体の上に置いてもよい。\nW・ブレイカー\nこのクリーチャーが出た時、自分の山札の上から3枚を墓地に置いてもよい。その後、クリーチャーを1体、自分の墓地から手札に戻す。そのクリーチャー以下のコストの相手のクリーチャーを1体選び、破壊する。\nこれが進化クリーチャーなら、自分のクリーチャーすべてに「スピードアタッカー」を与え、それらはすべてブロックされない。",
};
// ① 常在の能力
const sb = E.staticBuffs(J).find((b) => /スピードアタッカー/.test(b.text));
ok(sb && sb.target === "all" && sb.side === "own", "自分のクリーチャーすべて（自分自身も）に効く");
ok(sb && sb.kws.includes("スピードアタッカー") && sb.kws.includes("ブロックされない"), "スピードアタッカーとブロックされないを与える");
ok(sb && sb.cond && sb.cond.ref === "self" && sb.cond.w === "進化クリーチャー", "条件は「これが進化クリーチャー」");
// ② 条件はいまの状態（前は種類の「G-NEOクリーチャー」に「進化」がないので、いつも満たさなかった）
const on = (under) => ({ c: J, under });
ok(evoCondNow("進化クリーチャー", on(["x"])) === true, "G-NEO進化（下にカードがある）：進化クリーチャー");
ok(evoCondNow("進化クリーチャー", on([])) === false, "下にカードがない（ふつうに召喚）：進化ではない");
ok(evoCondNow("NEO進化クリーチャー", on(["x"])) === true, "NEO進化クリーチャーなら：G-NEOも");
ok(evoCondNow("進化クリーチャー以外", on([])) === true, "進化クリーチャー以外なら：下がないとき");
ok(evoCondNow("進化クリーチャー", { c: { t: "進化クリーチャー" }, under: [] }) === true, "ふつうの進化は下がなくても進化");
ok(evoCondNow("クリーチャー", on([])) === null, "進化の言葉でなければ null");
// ③ 出た時の手順
const ef = E.effectsOf(J, "creature");
const ks = (ef.steps || []).map((y) => y.k);
ok(ks.join(",") === "top,pick,oact", "出た時：山札3枚を墓地 → 墓地から手札 → 相手を破壊（" + ks.join(",") + "）");
const kill = (ef.steps || []).find((y) => y.k === "oact");
ok(kill && kill.maxLast && kill.maxPick && kill.to === "grave" && kill.who === "me", "破壊は「選んだクリーチャー以下のコスト」を自分が選ぶ（前は相手に頼む手で処理）");
ok((ef.steps || [])[0].may && !(ef.steps || [])[1].may, "山札を墓地は「してもよい」、手札に戻すは必ず");
// ④ コストの判定（選んだカードのコストを lastCost に覚える）
const x = { k: "oact", maxLast: true, maxPick: true, f: { type: "クリーチャー" } };
ok(h2CostOk(x, { lastCost: 5 }, 5) && h2CostOk(x, { lastCost: 5 }, 3), "コスト5を戻した：コスト5以下を選べる");
ok(!h2CostOk(x, { lastCost: 5 }, 6), "コスト6は選べない");
ok(!h2CostOk(x, { lastCost: null }, 1), "戻すクリーチャーがなかった：何も選べない");
ok(h2SendFilter(x, { lastCost: 4 }).max === 4, "相手に送る条件もコスト4以下");
// ⑤ 画面のコードが使っているか
const sp = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/evoCondNow\(c\.w, rc\)/.test(sp), "ifOk の「これが進化クリーチャー」は evoCondNow（いまの状態）");
ok(/y && y\.maxPick/.test(sp), "fxDo が選んだカードのコストを覚える");
ok(/a\.ak \|\| \[\]\)\.includes\("ブロックされない"\)/.test(sp), "対戦：攻撃の ak の「ブロックされない」でブロックできない");
ok(/suicideAtk\(ctxOf\(id\), myP\)/.test(sp) && /oblk: 0, oblkP: 0/.test(sp), "CPU：「ブロックされない」クリーチャーは相手のブロッカーを気にせず攻撃する");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
