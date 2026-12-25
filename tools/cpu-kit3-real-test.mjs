// 逆転龍神ループ：本物の処理で、CPUが1ターンで決めきるか（スイッチ gy）。表向きのG城《ブラック・エクスプロード》の「各ターンに1度、自分のクリーチャーが出た時」（公式Q&A 48499）も見る
// デッキは大会で公開されているリスト（逆転龍神ループ）
import { readFileSync } from "node:fs";
import { playMatch } from "./headless/match.mjs";
import { put } from "../src/headless/stage.js";
import { GY } from "../src/cpuKit3.js";
const DECK = [["虚ト成リシ古ノ蛇神ノ咆哮", 4], ["月を閉じ込めたヒバナ", 4], ["宝魂剣と獄門盾の決断", 4], ["覇王の前線基地 ブラック・エクスプロード", 4], ["ハンプティ・ルピア", 3], ["逆転龍神ヘヴィ・ウィン・メタル", 3], ["忍蛇の聖沌 c0br4", 3], ["冥土人形アカイブ・ヤップップ", 2], ["南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー", 2], ["オア：ナテハ", 1], ["インフェルノ・ドラグーン", 1], ["ポッピ・冠・ラッキー", 1], ["鬼ヶ伝双 VSジャオウガ", 1], ["絶望神サガ", 1], ["創世竜 ゴルギーネクスト", 1], ["大獄の封殺ディアス Z", 1], ["魔獣星樹ギガゲドー", 1], ["支配の逆転撃", 1], ["撃髄医 スパイナー", 1], ["逆転の影ガレック", 1]];
const { hwm: W, hib: H, ken: K, be: B } = GY, U = "虚ト成リシ古ノ蛇神ノ咆哮";
const FOE = JSON.parse(readFileSync(new URL("./headless/bench-decks.json", import.meta.url), "utf8")).decks[0];
const CASES = [
  ["1体・ヒバナ2枚・宝魂剣が手札", { battle: [W, H], hand: [K], grave: [H, B], mana: [U, H, B, K] }],
  ["3マナ：ヒバナを2体出して、攻撃から", { battle: [W], hand: [K], grave: [H, H, B], mana: [U, H, B] }],
  ["出したばかりのヘヴィ・ウィン・メタル（ブラック・エクスプロードでスピードアタッカー）", { battle: [H], hand: [W, K], grave: [H, B], mana: [U, H, B, K, U, H, B, U] }, /スピードアタッカー/],
  ["相手にブロッカーがいる", { battle: [W, H], hand: [K], grave: [H, B], mana: [U, H, B, K] }, /ヘヴィ・ウィン・メタル》（39000）と(相手の)?《(?!月を)/, ["忍蛇の聖沌 c0br4"]],
];
let ng = 0;
const one = async ([nm, me, need, foe]) => {
  let staged = 0;
  const TURN = 6, res = await playMatch({ id: "k3", seed: 11, first: "a", a: { name: "試し", cards: DECK.map(([n, q]) => ({ n, q })), flags: { gy: 1 } }, b: FOE, maxWall: 120, async onStep({ S, C }) {
    const A = S.a.w.__dmlogCpuNow, X = S.b.w.__dmlogCpuNow;
    if (!A || !X) return false;
    const a = A();
    if (!staged) {
      if (a.me && a.st.turn === 1 && !a.busy && a.st.z.hand.length) {
        for (const k of ["a", "b"]) { const m = S[k].e, f = (n) => m.findCard(m.cardsNow(), n); S[k].w.__dmlogCpuSet("場面を並べた", (s) => put(s, f, { turn: k === "a" ? TURN : TURN - 1, ...(k === "a" ? { ...me, shield: 3 } : { shield: 5, handN: 3, manaN: 4, battle: foe || ["カンゴク入道"] }) })); }
        staged = C.now + 1;
      }
      return false;
    }
    return a.st.turn >= TURN && !a.me && C.now > staged + 4000 && !a.busy;
  } });
  const L = res.lab.a.filter((x) => x.startsWith("6:")), casts = L.filter((x) => /宝魂剣と獄門盾の決断》を唱える/.test(x)).length;
  const good = res.win === "a" && res.reason === "direct" && casts >= 3 && !res.errs.length && (!need || L.some((x) => need.test(x)));
  if (!good) ng++;
  console.log(good ? "OK" : "NG", `${nm}：${res.win === "a" ? "このターンに勝ち" : res.why}（宝魂剣${casts}回）${res.errs.slice(0, 1).join("")}`);
};
for (const c of CASES) await one(c);
console.log(ng ? `NG ${ng}` : "全部OK");
process.exit(ng ? 1 : 0);
