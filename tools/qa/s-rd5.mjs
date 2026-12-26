// 読んだだけだった質問を動かす（5）：その他（その1）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const GR = "Mt.富士山ックス", UD = (P, k) => { const s = P.st(); return s.z[k].filter((i) => s.cards[i].up === false).length; };
export default [
  { q: 44617, t: "シャングリラ・クリスタル：裏向きのまま・相手には見えない", A: { hand: ["シャングリラ・クリスタル"], deck: [BS, F, F] }, go: ["spell シャングリラ"], end: (a, b, x) => { const o = x.B.S().oppSnap; console.log(JSON.stringify(o && o.mana)); return UD(x.A, "mana") === 1 && !JSON.stringify((o || {}).mana || []).includes("ボルシャック"); }, v: 1 },
  { q: 43288, t: "ジョーカーズの心絵：1つも選ばないこともできる", A: { battle: [J], hand: ["ジョーカーズの心絵"], deck: 10 }, go: ["put ジョーカーズの心絵"], a: ["no", "no"], end: (a, b) => (console.log(a.b, b.b, a.d.length), no(a.b, "ジェニー")), v: 1 },
  { q: 40883, t: "紅蓮の流派テスタ・ロッサ：自身の破壊では何も起きない", A: { battle: ["紅蓮の流派 テスタ・ロッサ"] }, go: [die], end: (a) => a.d.length === 20 && a.g.length === 1, v: 1 },
  { q: 40589, t: "超ファイナルウォーズ：キング・セルは手札に加えられない", A: { hand: [N("超ファイナルウォーズ")], deck: [N("新世界王の権威"), N("新世界王の闘気"), F, F, F, F, F, F] }, go: ["spell 弩闘"], a: ["権威+闘気"], end: (a) => (console.log(a.h, a.g, a.b), no(a.h, "新世界王")), v: 1 },
  { q: 40389, t: "イビルアイ・アドバンテージ：重なったシールドも1つ", A: { hand: ["イビルアイ・アドバンテージ"], shield: [{ n: F, under: [F] }, F, F] }, B: { hand: X(5, J) }, go: ["spell イビルアイ"], a: ["シールド2"], end: (a, b) => (console.log(a.s.length, b.h.length), b.h.length === 2), v: 1 },
  { q: 39657, t: "オロチリュウセイ：クリスタル・メモリーの後はシャッフルした一番上", A: { battle: [N("斬龍電融")], hand: ["クリスタル・メモリー"], deck: [J, BS, AH, F] }, go: ["spell クリスタル"], a: ["ボルシャック"], end: (a) => has(a.h, "ボルシャック") && a.d.length === 3, v: 1 },
  { q: 33623, t: "ドラグ変怪がいてもガチンコ・ジャッジできる", A: { hand: ["コボルン"], deck: [BS, BS, BS] }, B: { battle: ["ドラグ変怪"], deck: [F, F, F] }, go: ["put コボルン"], a: ["相:ドラグ"], end: (a, b) => has(b.h, "ドラグ変怪"), v: 1 },
  { q: 33222, t: "ひみつのフィナーレ：ツインパクトならクリーチャーと呪文の両方", A: { hand: ["ひみつのフィナーレ!"] }, B: { battle: [J], deck: [N("同期の妖精"), F, F] }, go: ["spell ひみつ"], a: ["ジェニー", YES, "相:ジェニー"], end: (a, b) => (console.log(b.b, b.g, a.h), has(b.g, "ジェニー")), v: 1 },
  { q: 32921, t: "ミラダゲンム：離れた時に付けたら、場に出たことになる", A: { battle: [GR, GR], hand: ["時卍龍 ミラダゲンム"] }, go: ["put 時卍龍", die], a: ["/富士山/", "富士山", "富士山"], end: (a) => (console.log(a.b, a.h, a.g), has(a.b, "ミラダゲンム")), v: 1 },
  { q: 32428, t: "多色のチャージャーはタップして置く", A: { hand: ["パイレーツ・チャージャー"] }, B: { battle: [J] }, go: ["spell パイレーツ"], end: (a) => (console.log(a.m), a.m.length === 1 && a.m[0].includes("↷")), v: 1 },
  { q: 32351, t: "“BRL”ウッキー：アンタップで破壊されたら出る", A: { battle: ["バック“BRL”ウッキー"] }, go: [die], end: (a) => has(a.b, "ウッキー") && has(a.b, "↷"), v: 1 },
  { q: 32351, t: "“BRL”ウッキー：タップで破壊されたら出ない", A: { battle: [{ n: "バック“BRL”ウッキー", tap: 1 }] }, go: [die], end: (a) => has(a.g, "ウッキー"), v: 1 },
  { q: 32321, t: "Jトルネード：手札に戻らなくても効果を得る", A: { battle: [N("せんすいカンちゃん"), N("ジョリー・ザ・ジョニー")] }, B: { battle: [] }, go: ["atk せんすい"], a: [YES, "ジョリー"], end: (a, b) => (console.log(a.b, a.h), a.h.length === 1), v: 1 },
  { q: 31998, t: "ハーシル：次の相手のターンのはじめに出る", A: { battle: ["凶鬼51号 ハーシル"] }, go: [die, "end", "wait 1"], end: (a) => has(a.b, "ハーシル"), v: 1 },
  { q: 31950, t: "ストロンガ：スマッシュ・バーストで自身を破壊できる", A: { battle: [N("“B-暴”砲台")] }, go: ["atk “B-暴”"], a: [YES, "/絶対無敵/", "ストロンガ", YES], end: (a, b) => (console.log(a.b, a.g, b.s.length), has(a.g, "ストロンガ")), v: 1 },
  { q: 31921, t: "オーラ：付いたクリーチャーと同じゾーンへ、GRは超GRの下", A: { battle: [GR], hand: ["*／零幻チュパカル／*"] }, go: ["put */零幻", fx("A", [P("battle", "hand", CR, { cond: "クリーチャー" })])], a: ["/富士山/", "富士山"], end: (a, b, x) => (console.log(a.h, x.A.st().z.gr.length), has(a.h, "チュパカル") && x.A.st().z.gr.length === 1), v: 1 },
  { q: 31919, t: "オーラは2枚付けられる", A: { battle: [GR], hand: ["*／零幻チュパカル／*", "時卍龍 ミラダゲンム"] }, go: ["put */零幻", "put 時卍龍"], a: ["/富士山/", "/富士山/"], end: (a, b, x) => { const s = x.A.st(), l = s.z.battle.filter((i) => s.cards[i].aura); return l.length === 2 && pw(x.A, "富士山") >= 4000; }, v: 1 },
  { q: 31818, t: "ヴォジャワ：呪文の魔導具も戻せる", A: { hand: ["堕魔 ヴォジャワ"], grave: [N("堕呪 ゴンパドゥ")], deck: 10 }, go: ["put 堕魔"], a: ["ゴンパドゥ"], end: (a) => has(a.h, "ゴンパドゥ"), v: 1 },
  { q: 31766, t: "灰瞳：5つの新しいシールド", A: { hand: ["煌メク聖壁 灰瞳"], shield: [J, J] }, go: ["put 煌メク聖壁"], end: (a) => a.s.length === 5 && a.h.length === 2, v: 1 },
  { q: 31759, t: "ドゥリケン：ターンの終わりに破壊されたら出ない", A: { battle: ["堕魔 ドゥリケン"] }, go: ["end"], end: (a) => a.b.length === 1, v: 1 },
  { q: 31758, t: "ジョラゴンJoeでもワイルド・シールド・クライマックスを捨てられる", A: { battle: [N("ジョット・ガン・ジョラゴン Joe")], hand: ["ワイルド・シールド・クライマックス"] }, go: [die], a: ["ジョラゴン", YES], end: (a) => (console.log(a.b, a.g), has(a.b, "ジョラゴン") && has(a.g, "クライマックス")), v: 1 },
  { q: 31715, t: "黒豆だんしゃく：「場に出した時」の表現も同じ", A: { hand: ["アクア・ナルトサーファー", BS] }, B: { battle: [N("黒豆だんしゃく")] }, go: ["put アクア・ナルト", "put ボルシャック"], end: (a) => has(a.m, "ナルト") && has(a.b, "ボルシャック"), v: 1 },
  { q: 31688, t: "グングン☆マグネットマン：自身がマナに置かれただけでは働かない", A: { hand: [LF], deck: ["グングン☆マグネットマン", F, F], mana: [BS] }, go: ["spell フェアリー"], end: (a) => a.m.length === 2, v: 1 },
  { q: 31551, t: "ブスート：完全に同じ名前だけ", A: { hand: ["凶鬼33号 ブスート"], battle: [N("ジョリー・ザ・ジョニー")], grave: [N("ジョリー・ザ・ジョニー Joe")] }, go: [fx("A", [P("hand", "battle", CR, { cond: "クリーチャー" })])], a: ["ブスート", "ジョニー"], end: (a) => (console.log(a.b, a.g), a.g.length === 1), v: 1 },
  { q: 31550, t: "ジミーシ：墓地にある時に使える", A: { battle: [N("異端流し オニカマス")], grave: ["貝獣 ジミーシ"] }, go: ["end"], a: [YES], end: (a) => has(a.h, "ジミーシ"), v: 1 },
  { q: 31599, t: "メラビート・ザ・ジョニー：先に出した物も数える", A: { battle: X(3, N("ヤッタレマン")), hand: ["メラビート・ザ・ジョニー", "どうだいジンセー", "カメライフ"] }, B: { battle: [J, BS] }, go: ["sum メラビート"], a: ["ジンセー+カメライフ"], end: (a, b) => (console.log(a.b, b.b), !b.b.length), v: 1 },
  { q: 32400, t: "ラグマール＋オニカマス：自分のラグマールをマナ、相手はオニカマスをマナ", A: { hand: ["インフェルノ・サイン"], grave: ["霊騎ラグマール"] }, B: { battle: ["異端流し オニカマス"] }, go: ["spell インフェルノ"], a: ["ラグマール", "ラグマール"], b: [YES], end: (a, b) => (console.log(a.b, a.m, a.h, b.b, b.m), has(a.m, "ラグマール") && has(b.m, "オニカマス")), v: 1 },
  { q: 32402, t: "ラグマール＋オニカマスともう1体：手札に戻す能力も使えるか", A: { hand: ["インフェルノ・サイン"], grave: ["霊騎ラグマール"], battle: [J] }, B: { battle: ["異端流し オニカマス", F] }, go: ["spell インフェルノ"], a: ["ラグマール", "ラグマール"], b: [YES, "クルト"], end: (a, b) => (console.log(a.b, a.m, a.h, b.b, b.m), has(a.m, "ラグマール") && has(b.m, "クルト")), v: 1 },
  { q: 44622, t: "相手の裏向きのマナは、名前を見ずに選べる", A: {}, B: { mana: [{ n: BS, up: 0 }, { n: DD, up: 0 }] }, go: [fx("A", [{ k: "oact", who: "me", zone: "mana", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "カード", text: "相手のマナゾーンからカードを1枚選び、墓地に置く" }])], end: (a, b) => b.m.length === 1 && b.g.length === 1, v: 1 },
];
