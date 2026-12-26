// 残り：その他（4）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true };
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const AG = "アクア・ガード", PT = "DG-パルテノン ～龍の創り出される地～", DV = "ドラグ変怪", BR = "ブラキオ龍樹", GN = "極悪！獄鬼夜城", QX = "Q.Q.QX.／終葬 5.S.D.", HV = "ヘブンズ・ゲート", LF = "フェアリー・ライフ", DE = "天災 デドダム", JS = "希望のジョー星";
const mv = (from, to, o = {}) => (x) => x.fx(x.A, [{ k: "pick", from, n: 1, may: false, to, f: {}, ...o }]);
export default [
  { q: 49430, t: "アイングダン：追加ターンが次のターンなら、その追加ターンだけ", opt: PM, A: { battle: ["鉄禍逆夢 アイングダン・オウマ武斗ン"], hand: [F] }, B: { hand: [LF, LF, LF], mana: X(8, "フェアリー・ライフ") }, go: [(x) => x.A.S().change("点検：追加ターン", (s) => void (s.xturn = 1)), "end", "end", "b:use フェアリー", "b:use フェアリー"], a: [F], end: (a, b) => has(b.g, LF, 2), v: 1 },
  { q: 47350, t: "カオスマントラ：次の相手のターンのはじめまで破壊されない", A: { hand: ["魔法カオスマントラ"], battle: [F] }, go: ["put 魔法", "end", "b:end", "b:kill 予言者"], a: ["重ねずに出す"], end: (a) => no(a.b, F) , v: 1 },
  { q: 47350.1, t: "カオスマントラ：出したターンの間は破壊されない", A: { hand: ["魔法カオスマントラ"], battle: [F] }, go: ["put 魔法", "b:kill 予言者"], a: ["重ねずに出す"], end: (a) => has(a.b, F), v: 1 },
  { q: 45579, t: "ブラックXENARCH：アガルームの能力で墓地に置かれても、そのターンの終わりには出せない", A: { battle: [{ n: "霊淵 アガルーム＝プルーフ", hy: 1, tap: 1 }, { n: F, tap: 1 }, { n: J, tap: 1 }], mana: [DH], deck: ["死神覇王 ブラックXENARCH", F, F, F, F] }, go: ["end"], a: ["/3枚置く/", YES], end: (a) => no(a.b, "XENARCH") && has(a.g, "XENARCH"), v: 1 },
  { q: 45218, t: "ジェニー＆ガ：ナテハ：2枚捨てさせてもメクレイドは1回", A: { hand: ["ジェニー＆ガ：ナテハ"], deck: X(12, J) }, B: { hand: [F, F] }, go: ["put ジェニー"], a: [J, J], end: (a, b) => a.b.length === 2 && b.h.length === 0, v: 1 },
  { q: 41160, t: "パラディソ・サイクリカ：タップで出ても「タップした時」は使えない", A: { battle: [AG], hand: ["パラディソ ＜サイクリカ.Star＞"], grave: [CB] }, B: { battle: ["アルカディアス・モモキング"] }, go: ["put パラディソ"], a: ["パラディソ", AG, CB], end: (a) => has(a.g, CB) && has(a.b, "↷パラディソ"), v: 1 },
  { q: 40605, t: "絶対の楯騎士：上に重ねた裁きの紋章は、シールドに残る", A: { shield: [{ n: "剣参ノ裁キ", up: 1, under: [{ n: "「敬虔なる警官」", up: 1 }] }, F] }, go: ["end", "b:end"], end: (a) => has(a.b, "警官") && has(a.s, "剣参") && a.s.length === 2, v: 1 },
  { q: 39977, t: "ヘブンズ・ゲートでウィズダム2体：8体タップできる", A: { hand: [HV, "白騎士の精霊ホワイト・ウィズダム", "白騎士の精霊ホワイト・ウィズダム"] }, B: { battle: X(8, J) }, go: ["spell ヘブンズ"], a: ["ウィズダム+ウィズダム", YES, YES], end: (a, b, x) => x.B.S().hist.entries.filter((e) => /をタップ/.test(e.label)).length === 8, v: 1 },
  { q: 39791, t: "ダラク：山札を見られないなら何も起こらない", A: { hand: ["ダラク 丙-二式"] }, B: { battle: [QX] }, go: ["put ダラク"], a: [YES], end: (a) => a.g.length === 0 && a.d.length === 20, v: 1 },
  { q: 39670, t: "輝羅がいても、新世壊の下に魔導具呪文を置ける", A: { battle: ["検問の守り 輝羅", "卍 新世壊 卍"], hand: ["堕呪 バレッドゥ"] }, go: ["spell 堕呪"], a: [YES, YES], end: () => true, v: 1 },
  { q: 39615, t: "ザハ・エルハ：ギャラクシールドは、シールドから出られない", A: { battle: ["極幻空 ザハ・エルハ"], shield: [{ n: "「蒼刀の輝将」", up: 1 }, F] }, go: ["end", "b:end"], end: (a) => a.s.length === 2 && no(a.b, "蒼刀") && a.h.length === 1, v: 1 },
  { q: 39142, t: "イドコロガワリ：ターンのはじめにタップしていれば、アンタップした後に破壊される", A: { battle: [{ n: "球遊者 イドコロガワリ", tap: 1 }] }, go: ["end", "b:end"], end: (a) => no(a.b, "イドコロ") && a.h.length === 3, v: 1 },
  { q: 39098, t: "獄鬼夜城の鬼タイム：絶十は表向きにして戻す", A: { battle: [GN], hand: ["煌メク聖戦 絶十"], shield: 2 }, B: { shield: 2 }, go: ["put 煌メク"], end: (a) => a.d.length === 20 && a.s.length === 2, v: 1 },
  { q: 38752, t: "ザンボロン：ムゲンクライムのクリーチャーが出た後で引く", opt: PM, A: { battle: ["戯具 ザンボロン", F, F, F], hand: ["無量大龍 ヌンラーン"], mana: X(3, DH) }, go: ["use 無量"], a: ["/ムゲンクライム/", "ザンボロン+予言者クルト+予言者クルト"], end: (a, b, x) => has(a.b, "ヌンラーン") && a.h.length === 1 && x.A.S().hist.entries.findIndex((e) => /カードを1枚引く/.test(e.label)) > x.A.S().hist.entries.findIndex((e) => /ヌンラーン》をムゲンクライム/.test(e.label)), v: 1 },
  { q: 38670, t: "ガルザ：墓地に4体いなければ、破壊を置き換えられない", A: { battle: ["歓楽龍 ガルザ・ガルザ・ガルザ"], grave: X(3, "悪魔 フッシ-1") }, B: {}, go: ["b:kill 歓楽"], a: [YES], end: (a) => has(a.g, "ガルザ"), v: 1 },
  { q: 38665, t: "パルテノン：2体召喚した後のヘブンズ・ゲートは1体だけ", A: { battle: [PT], hand: [F, J, HV, AG, "予言者リク"] }, go: ["sum 予言者クルト", "sum 解体", "spell ヘブンズ"], a: ["リク"], end: (a) => a.b.length <= 4, v: 1 },
  { q: 38645, t: "パルテノン：出る前の3体も数える", A: { hand: [F, F, F, F, PT] }, go: ["put 予言者", "put 予言者", "put 予言者", "put DG", "put 予言者"], end: (a) => has(a.b, F, 3), v: 1 },
  { q: 38646, t: "パルテノン：4体出した後に出しても、何も起こらない", A: { hand: [F, F, F, F, PT] }, go: ["put 予言者", "put 予言者", "put 予言者", "put 予言者", "put DG"], end: (a) => has(a.b, F, 4), v: 1 },
  { q: 38630, t: "バジリスク：自身が出た時も使える", A: { hand: ["裏斬隠蒼頭龍 バジリスク"] }, B: { battle: [J] }, go: ["put 裏斬隠"], a: ["相:" + J], end: (a, b, x) => /バジリスク/.test(x.A.S().hist.entries.map((e) => e.label).slice(1).join() + x.B.S().hist.entries.map((e) => e.label).join()), v: 1 },
  { q: 38611, t: "テンセル：次のクリーチャーが1体目", A: { hand: ["錦糸王子 テンセル", F] }, B: { battle: [J] }, go: ["put 錦糸", "put 予言者"], a: ["相:" + J, J], end: (a, b) => has(b.b, "↷"), v: 1 },
  { q: 38604, t: "ジョー星：フューチャーは光にならない", A: { battle: [JS], hand: ["セブ・コアクマン"], deck: X(4, "紺碧術者 フューチャー") }, go: ["put セブ"], a: [YES], end: (a) => a.h.length === 0 && a.g.length === 3, v: 1 },
  { q: 38601, t: "マリブ・リッキー：自身が出た時も引ける", A: { hand: ["マリブ・リッキー"] }, go: ["put マリブ"], a: [YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 38599, t: "フォース・アゲイン：ソプラノ裁徒のラスト・バーストは使えない", A: { battle: ["ソプラノ裁徒／メロディアス・メロディ"], hand: ["フォース・アゲイン"] }, B: { battle: [J, F] }, go: ["spell フォース"], a: ["ソプラノ", YES, J, F], end: (a, b) => no(b.b, "↷") && has(a.b, "ソプラノ"), v: 1 },
];
