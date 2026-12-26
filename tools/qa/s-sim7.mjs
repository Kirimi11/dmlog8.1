// 複雑な処理・環境：同時の誘発の順番（7）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", OK = "/^する$/", AP = "アポカリプス・デイ";
const all = (P, f = {}) => (x) => x.fx(x[P], [{ k: "all", from: "battle", to: "grave", f, cond: "カード" }]);
const kn = (P, n) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
export default [
  { q: 45790, t: "ハッター・ルピア：ドギラゴンは何もできず、下のゾージアは直前のパワーを見て破壊する", A: { battle: [{ n: "ハッター・ルピア", hy: 1 }, J], deck: X(8, F) }, B: { shield: 0, mana: X(6, F), hand: ["ボルシャック・ドギラゴン"], deck: ["頂上連結 ロッド・ゾージア5th", ...X(6, F)] }, go: ["atk ハッター"], b: ["/革命0|ドギラゴン/", J], end: (a, b) => some(b.g, "ドギラゴン") && has(a.g, J), v: 1 },
  { q: 49858, t: "ジャオウガ：パワー0からエスケープで残ると、Zラッシュが先でパワー4000", A: { battle: ["鬼核アトム・ジャオウガ", "剣轟の団長 ドギラゴン王道"], shield: 2 }, B: { hand: ["絶望と反魂と滅殺の決断"], battle: [] }, go: ["end", "wait 1", "b:spell 絶望と反魂"], b: ["＋3", "＋2", "/^決定/", "ジャオウガ"], a: ["効果 1"], end: (a) => has(a.b, "ジャオウガ") && a.s.length === 1, v: 1 },
  { q: 37641, t: "仁義：同時に2体離れたら、2回ずつ働く", A: { battle: ["カンフー・ピッグ", "心霊の化身", F, J] }, B: {}, go: [kn("A", 2)], a: ["予言者+ジェニー", OK, OK], end: (a, b, x) => a.b.length === 2, v: 1 },
  { q: 37642, t: "仁義：いっしょに離れたカンフー・ピッグは働かない", A: { battle: ["カンフー・ピッグ", F] }, B: {}, go: [all("A")], end: (a, b, x) => !/3000/.test(x.all), v: 1 },
  { q: 47932, t: "大邪眼：1枚引いてから、3枚まで指定して好きな順に実行する", A: { battle: ["～大邪眼は称えすぎる～", DR], hand: [J, DH, F], deck: 8 }, B: { battle: [DR, F], shield: 5 }, go: ["atk ボルシャック", "atk 大邪眼", "end"], a: ["ジェニー+デーモン"], end: (a, b, x) => has(a.g, "デーモン"), v: 1 },
  { q: 44097, t: "ボアロアックス：ザ＝デッドマンで途中まで裏返っても、待機中の龍解でボアロパゴスになる", A: { battle: [DR, DR, DR, "邪帝斧 デッドアックス", "邪帝斧 ボアロアックス", ...X(4, "覇闘将龍剣 ガイオウバーン")] }, B: {}, go: [(x) => x.A.S().change("点検", (s) => { const [a, b, , p, q] = s.z.battle; s.cards[p] = { ...s.cards[p], on: a }; s.cards[q] = { ...s.cards[q], on: b }; }), "end"], a: ["デッドアックス", OK, "ザ＝デッドマン", OK, OK], end: (a, b, x) => some(a.b, "ボアロパゴス"), v: 1 },
  { q: 35098, t: "アブリンとワイバーン：先にアブリンを解決すれば、墓地に置かなくてよい", A: { battle: ["戦慄の剛将アブリン", "エグゼズ・ワイバーン"] }, B: {}, go: ["end"], a: ["アブリン", "ワイバーン"], end: (a) => has(a.b, "アブリン") && has(a.h, "ワイバーン"), v: 1 },
  { q: 35040, t: "魔流毒：ジャックバイパーで手札に戻っても、効果は実行する", A: { battle: ["絶望の魔黒ジャックバイパー", J], hand: ["魔流毒"], mana: [DR] }, B: {}, go: ["spell 魔流毒"], a: [J, OK, DR], end: (a) => has(a.h, DR) || has(a.h, J), v: 1 },
  { q: 35021, t: "ギガスタンド：いっしょに戻ったアクア・ソルジャーを捨てて、手札に戻せる", A: { hand: ["妖姫シルフィ"] }, B: { battle: ["アクア・ソルジャー", "ギガスタンド"], hand: [] }, go: ["put 妖姫"], b: ["効果 1", "アクア・ソルジャー"], end: (a, b) => b.h.length + b.g.length === 2, v: 1 },
  { q: 34916, t: "ダーク・マゼラン：後から出せば破壊されない", A: { battle: [], hand: ["巨骸の剣王ダーク・マゼラン", F] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 2, upTo: false, may: false, to: "battle", f: {} }])], a: ["予言者+マゼラン"], end: (a) => has(a.b, "マゼラン"), v: 1 },
  { q: 34852, t: "バズラデューダとインフィニティ・ドラゴン：どちらを使うか選べる", A: { hand: [DH] }, B: { battle: ["黒神龍バズラデューダ", "インフィニティ・ドラゴン"], hand: [DR], deck: X(5, F) }, go: ["spell デーモン"], a: ["バズラデューダ"], b: ["効果 1", DR], end: (a, b) => has(b.b, "バズラデューダ"), v: 1 },
];
