// 創世竜の下のタマシード（48038。12-26 ユーザー「公式に合わせる」）と、善悪で唱えたツインパクトのクリーチャー面（12-26 ユーザーの確認）
const F = "予言者クルト", AG = "アクア・ガード", J = "解体人形ジェニー", ZA = "～世紀末の善悪～", SO = "創世竜 Drache der'Zen", MA = "邪心タル悪魔神ノ禍魂";
const has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), CAST = "/^(する|唱える|はい)/";
const under = (x, P, n) => { const s = P.st(), id = P.z().battle.find((b) => s.cards[b].n.includes(n)); return id == null ? null : (s.cards[id].under || []).map((u) => s.cards[u].n); };
const YES = "/^する$/";
export default [
  { q: 48038, t: "創世竜の下に置かれた禍魂の分で、創世竜を善悪の下へは置けない", A: { battle: [SO, ZA], hand: ["グレートブルーの海幻"] }, go: ["put 海幻"], a: ["創世竜", "ここに置く", "/ここに置く/"], end: (a, b, x) => has(a.b, "創世竜") && has(a.b, "善悪"), v: 1 },
  { q: 48038, t: "創世竜2体：1体目の下に置いたら、2体目の分は何もしない", A: { battle: [SO, SO], hand: ["グレートブルーの海幻"] }, go: ["put 海幻"], a: ["創世竜"], end: (a) => has(a.b, "創世竜", 2) && a.L.join().includes("下に置けない"), v: 1 },
  { q: 48038, t: "1体目で置かなければ、2体目の分で置ける", A: { battle: [SO, SO], hand: ["グレートブルーの海幻"] }, go: ["put 海幻"], a: ["創世竜", "no", "創世竜"], end: (a, b, x) => has(a.b, "創世竜", 2), v: 1 },
  { q: 48038, t: "創世竜ループの1周（スコーピオン→アトランティス）：マナが2枚増えて手札に戻る", opt: { payMana: true }, A: { battle: [SO, SO], hand: ["轟廻！グランドスラム・スコーピオン", "アトランティスの海幻"], mana: [{ n: "フェアリー・ライフ" }, ...Array(6).fill({ n: AG, tap: 1 }), { n: AG }] }, go: ["use スコーピオン", "wait 3", "use アトランティス", "wait 3"], a: ["創世竜", "創世竜", "創世竜", "=創世竜", "創世竜", "創世竜", "=アトランティス", "=創世竜"], end: (a) => has(a.b, "創世竜", 2) && has(a.h, "スコーピオン") && has(a.h, "アトランティス") && a.m.filter((n) => !n.startsWith("↷")).length === 4, v: 1 },
  { q: 49667, t: "善悪：「バトルゾーンに出す」と書いていないツインパクトは、相手の墓地に置かれるだけ（ソーナンデス）", A: { hand: [ZA] }, B: { battle: [J], hand: ["電脳の女王 アリス／不埒な再侵入"] }, go: ["put 善悪"], a: [F, CAST, J, "no"], end: (a, b) => no(a.b, "アリス") && no(b.b, "アリス") && has(b.g, "アリス") && no(b.b, J), v: 1 },
  { q: 49667, t: "善悪：同じく（ウォズレックの審問）", A: { hand: [ZA] }, B: { hand: ["サイバー・K・ウォズレック／ウォズレックの審問"] }, go: ["put 善悪"], a: [F, CAST], end: (a, b) => no(a.b, "ウォズレック") && no(b.b, "ウォズレック") && has(b.g, "ウォズレック") && /ウォズレック/.test(a.L.join()), v: 1 },
  { q: 49667, t: "善悪：同じく（同期の妖精／ド浮きの動悸）", A: { hand: [ZA] }, B: { battle: [AG], hand: ["同期の妖精／ド浮きの動悸"] }, go: ["put 善悪"], a: [F, CAST, AG], end: (a, b) => no(a.b, "同期") && no(b.b, "同期") && has(b.g, "同期"), v: 1 },
  { q: 49667, t: "善悪：書いてあるカード（ボルメテウス・スクラッパー）は相手の場に出る", A: { hand: [ZA] }, B: { battle: [F], hand: ["南雀の炎 ボルメテウス・レッド／ボルメテウス・スクラッパー"] }, go: ["put 善悪"], a: [F, CAST, F], end: (a, b) => has(b.b, "南雀") && no(a.b, "南雀"), v: 1 },
];
