// シーザー：本物の処理で、1つの番に呪文を続けて使い、相手の場を空にできるか（スイッチ cz）
import { readFileSync } from "node:fs";
import { playMatch } from "./headless/match.mjs";
import { put } from "../src/headless/stage.js";
import { N } from "../src/cpuCaesar.js";
const L = (t) => [...t].map((c) => N[c]), DECK = [..."ECBSAZRKPXLJWD"].map((c) => ({ n: N[c], q: c === "R" || c === "X" ? 1 : c === "E" || c === "S" ? 4 : 3 }));
const FOE = JSON.parse(readFileSync(new URL("./headless/bench-decks.json", import.meta.url), "utf8")).decks[0];
const CASES = [
  ["クロウラーが手札（8マナ）", { battle: L("E"), hand: L("CSSBKL"), grave: L("B"), mana: L("ASPZDSBE"), shield: 3 }],
  ["ブレイン・スラッシュからクロウラーを出す（6マナ）", { battle: L("E"), hand: L("BCSSKL"), grave: L("B"), mana: L("ASPZDS"), shield: 3 }],
];
let ng = 0;
for (const [nm, me] of CASES) {
  let staged = 0, foe = null;
  const TURN = 7, res = await playMatch({ id: "cz", seed: 11, first: "a", a: { name: "試し", cards: DECK, flags: { cz: 1 } }, b: FOE, maxWall: 120, async onStep({ S, C }) {
    const A = S.a.w.__dmlogCpuNow, X = S.b.w.__dmlogCpuNow;
    if (!A || !X) return false;
    const a = A();
    if (!staged) {
      if (a.me && a.st.turn === 1 && !a.busy && a.st.z.hand.length) {
        for (const k of ["b", "a"]) { const m = S[k].e, f = (n) => m.findCard(m.cardsNow(), n); S[k].w.__dmlogCpuSet("場面を並べた", (s) => put(s, f, { turn: k === "a" ? TURN : TURN - 1, ...(k === "a" ? me : { shield: 5, handN: 3, manaN: 6, battle: ["カンゴク入道", "カンゴク入道"] }) })); }
        staged = C.now + 1;
      }
      return false;
    }
    foe = X().st.z.battle.length;
    return a.st.turn >= TURN && !a.me && C.now > staged + 4000 && !a.busy;
  } });
  const l = res.lab.a.filter((x) => x.startsWith("7:")), n = l.filter((x) => /S・トリガー：/.test(x)).length;
  const good = n >= 5 && (res.win === "a" || foe === 0) && res.win !== "b" && !res.errs.length;
  if (!good) ng++;
  console.log(good ? "OK" : "NG", `${nm}：S・トリガー${n}回・相手のクリーチャー${foe}体${res.win ? `・${res.win === "a" ? "勝ち" : "負け"}` : ""}${res.errs.slice(0, 1).join("")}`);
}
console.log(ng ? `NG ${ng}` : "全部OK");
process.exit(ng ? 1 : 0);
