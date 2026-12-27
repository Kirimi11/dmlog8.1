// 12-27（ユーザーの依頼）：ツインパクトがS・トリガーになる時は、いまS・トリガーを持つ面（書かれている・与えられている）だけを使える。1つだけなら面は聞かない
//   番号の小さい物（1〜）は Q&A ではなく、この依頼の確かめ
import { F } from "./lib.mjs";
const K = "メヂカラ・コバルト・カイザー／アイド・ワイズ・シャッター", LI = { n: "「俺」の頂 ライオネル", tap: 1 }, D = "/宣言する/";
const has = (l, n) => l.some((x) => (x.n || x).includes(n)), ASK = /どちらの面で使うか|どちら側を唱えるか|（クリーチャー）を出す|（タマシード）を出す|（呪文）を唱える/;
const LA = "予言者ラメール／マスター・スパーク", SU = "アクア・サーファー／ボイル・チャージャー", CL = "クリスタの輝影／シディアン・ニーラム", EN = "超次元エナジー・ホール／超次元サプライズ・ホール", SH = "ボルシャック・スーパーヒーロー／超英雄タイム";
const atk = { go: ["atk 予言者"], v: 1 }, spell = (n) => (a, b, x) => has(b.g, n) && !has(b.b, n) && !ASK.test(x.log), cre = (n) => (a, b, x) => has(b.b, n) && !ASK.test(x.log), both = (x) => ASK.test(x.log);
export default [
  { q: 1, t: "コバルト・カイザー：付与なし＝呪文だけ。面を聞かない", A: { battle: [F] }, B: { shield: [K, F] }, b: [D], end: spell("コバルト"), ...atk },
  { q: 2, t: "コバルト・カイザー：ライオネルあり＝上面も選べる", A: { battle: [F] }, B: { battle: [LI], shield: [K, F] }, b: [D, "（クリーチャー）を出す"], end: (a, b, x) => has(b.b, "コバルト") && both(x), ...atk },
  { q: 3, t: "ライオネルあり：呪文の面も選べる", A: { battle: [F] }, B: { battle: [LI], shield: [K, F] }, b: [D, "（呪文）を唱える"], end: (a, b, x) => has(b.g, "コバルト") && both(x), ...atk },
  { q: 4, t: "使わない事も選べる（手札に残る）", A: { battle: [F] }, B: { shield: [K, F] }, b: ["/^使わない$/"], end: (a, b, x) => has(b.h, "コバルト") && !ASK.test(x.log), ...atk },
  { q: 5, t: "上面だけがS・トリガー：呪文の面は出ない", A: { battle: [F] }, B: { shield: [SU, F] }, b: [D], end: cre("アクア・サーファー"), ...atk },
  { q: 6, t: "上面だけがS・トリガー＋エリザベス（呪文に付与）＝両方", A: { battle: [F] }, B: { battle: ["天雷龍姫エリザベス"], shield: [SU, F] }, b: [D, "（呪文）を唱える"], end: (a, b, x) => has(b.m, "アクア・サーファー") && both(x), ...atk },
  { q: 7, t: "下面だけがS・トリガー＋エリザベス（呪文に付与）＝呪文だけ", A: { battle: [F] }, B: { battle: ["天雷龍姫エリザベス"], shield: [K, F] }, b: [D], end: spell("コバルト"), ...atk },
  { q: 8, t: "光速の星騎士（光のコスト4以下のクリーチャー）：条件に合う上面が加わる", A: { battle: [F] }, B: { battle: ["「光速の星騎士」"], shield: [LA, F] }, b: [D, "（クリーチャー）を出す"], end: (a, b, x) => has(b.b, "ラメール") && both(x), ...atk },
  { q: 9, t: "光速の星騎士：コスト7の上面には付かない", A: { battle: [F] }, B: { battle: ["「光速の星騎士」"], shield: [K, F] }, b: [D], end: spell("コバルト"), ...atk },
  { q: 10, t: "タマシードと呪文：付与なし＝呪文だけ", A: { battle: [F] }, B: { shield: [CL, F] }, b: [D, "予言者"], end: spell("クリスタ"), ...atk },
  { q: 11, t: "タマシードと呪文：ライオネルあり＝タマシードも出せる", A: { battle: [F] }, B: { battle: [LI], shield: [CL, F] }, b: [D, "（タマシード）を出す"], end: (a, b, x) => has(b.b, "クリスタ") && both(x), ...atk },
  { q: 12, t: "両面とも呪文：S・トリガーのある下面だけ", A: { battle: [F] }, B: { shield: [EN, F] }, b: [D], end: (a, b, x) => has(b.g, "エナジー") && b.h.length === 0 && !/ホール》を唱える/.test(x.log), ...atk },
  { q: 13, t: "両面とも呪文：ライオネルあり＝上面も唱えられる（1枚引く）", A: { battle: [F] }, B: { battle: [LI], shield: [EN, F] }, b: [D, "エナジー・ホール》を唱える"], end: (a, b, x) => has(b.g, "エナジー") && b.h.length === 1 && /サプライズ・ホール》を唱える/.test(x.log), ...atk },
  { q: 14, t: "2枚いっしょに宣言：どちらも自分の持つ面だけ", A: { battle: ["ボルシャック・ドラゴン"] }, B: { shield: [K, SU, F] }, go: ["atk ボルシャック"], b: [D, "コバルト", "no", "no"], end: (a, b, x) => has(b.g, "コバルト") && has(b.b, "アクア・サーファー") && !ASK.test(x.log), v: 1 },
  { q: 15, t: "宣言のあとでライオネルが離れても、与えられた面は使える", A: { battle: ["ボルシャック・ドラゴン"] }, B: { battle: [LI], shield: ["スパイラル・ゲート", K, F] }, go: ["atk ボルシャック"], b: [D, "スパイラル", "ライオネル", "（クリーチャー）を出す"], end: (a, b, x) => has(b.b, "コバルト") && !has(b.b, "ライオネル") && both(x), v: 1 },
  { q: 16, t: "サグラダ・ファミリア（タップ中、呪文のS・トリガーを使えない）：呪文の面だけのカードは宣言できない", A: { battle: ["瞬封の使徒サグラダ・ファミリア"] }, B: { shield: [K, F] }, go: ["atk サグラダ"], end: (a, b, x) => has(b.h, "コバルト") && !/宣言する/.test(x.log), v: 1 },
  { q: 17, t: "サグラダ・ファミリア＋ライオネル：クリーチャーの面だけ使える（聞かない）", A: { battle: ["瞬封の使徒サグラダ・ファミリア"] }, B: { battle: [LI], shield: [K, F] }, go: ["atk サグラダ"], b: [D], end: cre("コバルト"), v: 1 },
  { q: 18, t: "式神シシマイ（クリーチャーのS・トリガーを使えない）：呪文の面は使える", A: { battle: ["式神シシマイ"] }, B: { shield: [K, F] }, go: ["atk シシマイ"], b: [D], end: spell("コバルト"), v: 1 },
  { q: 19, t: "効果でシールドを手札に加えた時も同じ", A: { battle: [F], hand: ["テンマ・ジャオー／モメッティ・アサーチ"], shield: [K] }, B: {}, go: ["put テンマ"], a: ["/宣言する/"], b: ["/シールド/"], end: (a, b, x) => has(a.g, "コバルト") && !ASK.test(x.log), v: 1 },
  { q: 20, t: "CPUが受ける時も、持たない上面では出さない", cpu: true, A: { battle: [F] }, B: { shield: [K, F] }, end: (a, b, x) => !has(b.b, "コバルト") && !ASK.test(x.log), ...atk },
  { q: 21, t: "CPU＋ライオネル：面を選んで使う（止まらない）", cpu: true, A: { battle: [F] }, B: { battle: [LI], shield: [K, F] }, end: (a, b) => has(b.b, "コバルト") || has(b.g, "コバルト"), ...atk },
  { q: 46251, t: "レインボー・ドラゴン：条件に合うドラゴンの面だけ", A: { battle: [F] }, B: { battle: ["ボルメテウス・レインボー・ドラゴン"], shield: [SH, F] }, b: [D], end: cre("スーパーヒーロー"), ...atk },
  { q: 33716, t: "ジェイラ：コスト3以下の面だけ", A: { battle: [F] }, B: { battle: ["審絆 ジェイラ／フレイム・ジェイル"], shield: [LA, F] }, b: [D, "（クリーチャー）を出す"], end: (a, b, x) => has(b.b, "ラメール") && both(x), ...atk },
  { q: 46518, t: "真気楼：墓地からも、S・トリガーを持つ面だけ", A: { hand: ["真気楼と誠偽感の決断"], grave: [K] }, B: { battle: [F] }, go: ["spell 真気楼"], a: ["＋2", "＋1", "コバルト"], end: (a, b, x) => !has(a.g, "コバルト") && !has(a.b, "コバルト") && !ASK.test(x.log), v: 1 },
  { q: 22, t: "ウルフェウス「S・トリガー」付き呪文：クリーチャーの面だけが持つカードは選べない", A: { hand: ["龍聖霊ウルフェウス", SU], grave: ["ボルシャック・ドラゴン"] }, B: { battle: [F] }, go: ["put ウルフェウス"], a: ["アクア", "/^(する|はい)$/"], end: (a) => has(a.h, "アクア・サーファー"), v: 1 },
  { q: 23, t: "ウルフェウス：呪文の面が持つカードは唱えられる", A: { hand: ["龍聖霊ウルフェウス", K], grave: ["ボルシャック・ドラゴン"] }, B: { battle: [F] }, go: ["put ウルフェウス"], a: ["コバルト"], end: (a, b, x) => has(a.g, "コバルト") && !ASK.test(x.log), v: 1 },
];
