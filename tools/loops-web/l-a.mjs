import { LS, LE, LS1, LE1 } from "./lib.mjs";
const tt = (n) => (x) => x.A.S().useTT(x.find(x.A, n, ["battle"]));
const zo = ["自分のほかのクリーチャー", "ジェームズ"];
const F = "予言者クルト", SO = "創世竜 Drache der'Zen";
export default [
  { id: "zorge", t: "《ゾルゲ》×《ジェームズ》×《ザルバ》", A: { battle: ["偽りの名 ゾルゲ", "偽りの名 ジェームズ"], hand: ["黒神龍ザルバ"], mana: Array(5).fill("凶戦士ブレイズ・クロー").concat("黒神龍ザルバ"), deck: 10 }, B: { deck: 12, hand: 2 },
    go: ["sum 黒神龍ザルバ"], a: ["ゾルゲ", ...zo, "ザルバ", ...zo, LS1, "ザルバ", ...zo, LE1], run: 10, after: (R) => R.a1.stk >= R.a0.stk + 8 },
  { id: "dokkoi", t: "《ドッコイ》×《ティーチャー》×《ポンの助》", A: { battle: ["空神のD ドッコイ", "アクア・ティーチャー"], hand: ["ゾンビポンの助"], deck: 12 },
    go: [LS, "sum ゾンビポンの助", LE], a: ["手札に戻す", "/^する$/"], run: "mac", want: { left: 10 }, after: (R) => R.a1.deck === 0 || R.a1.deck === 1 },
  { id: "rubin", t: "《ボルシャック・デンジャラス・ドラゴン》×《ポップ・ルビン》", A: { battle: ["ボルシャック・デンジャラス・ドラゴン", "ポップ・ルビン"] }, B: { shield: 5, hand: 2 },
    go: [LS, "atk ボルシャック・デンジャラス・ドラゴン", tt("ポップ・ルビン"), LE], a: ["アンタップする", "ポップ・ルビン", "デンジャラス"], run: "mac", after: (R) => R.over },
];
