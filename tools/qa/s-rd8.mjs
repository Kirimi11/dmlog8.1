// 読んだだけだった質問を動かす（8）：コストと使い方（その2）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM = { opt: { payMana: true } }, G4 = X(4, "ヤッタレロボ"), tp = (a) => a.m.filter((n) => n.includes("↷")).length;
export default [
  { q: 34411, t: "魚籠びっくん：自身といっしょに戻ったら、誘発は1回", A: { battle: ["魚籠びっくん"], hand: [N("瞬閃と疾駆"), "パラディソ・シエル", "アクア・ガード"], gr: G4 }, go: ["spell 瞬閃"], a: ["＋1", "＋1", "/^決定$/", "アクア・ガード", "パラディソ", "/重ねずに出す/", "びっくん+アクア・ガード"], end: (a) => (console.log(a.b, a.h), a.b.length === 2), v: 1 },
  { q: 33476, t: "ザロスト：出せないコストの時も、シールドは墓地に置ける", A: { grave: ["暗黒鎧 ザロスト"] }, go: NX, a: ["クルト"], end: (a) => a.s.length === 4 && has(a.b, "ザロスト"), v: 1 },
  { q: 34193, t: "ゲンムエンペラーがいても、墓地のザロストは出せる", A: { grave: ["暗黒鎧 ザロスト"] }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: NX, a: ["クルト"], end: (a) => a.s.length === 4 && has(a.b, "ザロスト"), v: 1 },
  { q: 33628, t: "メダロス：手札から光が置かれて5枚になっても、同時なので離れる", A: { hand: ["ライマー・サーベラ"] }, B: { battle: ["純潔の翼 メダロス"], hand: [F], mana: X(4, F) }, go: ["put ライマー"], b: ["メダロス", "クルト"], end: (a, b) => !b.b.length && b.m.length === 6, v: 1 },
  { q: 33605, t: "護天！銀河MAX：光水の1体だけでも両方使える", A: { battle: [N("「正義帝」")], hand: [N("銀河MAX"), F] }, B: { battle: [J] }, go: ["spell 銀河MAX"], a: ["効果 1+効果 2", "クルト", "ジェニー"], end: (a, b) => (console.log(a.s.length, b.b), a.s.length === 6 && !b.b.length), v: 1 },
  { q: 33605, t: "護天！銀河MAX：光だけなら1つ", A: { battle: [F], hand: [N("銀河MAX"), F] }, B: { battle: [J] }, go: ["spell 銀河MAX"], a: ["効果 2", "ジェニー"], end: (a, b) => a.s.length === 5 && !b.b.length, v: 1 },
  { q: 33271, t: "ウォズレック：2枚目を唱えている間、1枚目は墓地にある", A: { hand: ["サイバー・K・ウォズレック／ウォズレックの審問"], grave: [LF, "フェアリー・ライフ", ST] }, B: { battle: [J] }, go: ["put サイバー・K"], a: ["効果 1", "フェアリー+スパイラル", "相:ジェニー"], end: (a, b) => !b.b.length && a.m.length === 1, v: 1 },
  { q: 33218, t: "駱駝の御輿：獣側に能力がないツインパクトのコストも下げられる", A: { battle: ["駱駝の御輿"], hand: [N("激竜王／")], mana: X(8, BS) }, ...PM, go: ["use 激竜王"], a: ["/召喚/"], end: (a) => has(a.b, "激竜王") && tp(a) === 5, v: 1 },
  { q: 33074, t: "大罪十二宮：あとから墓地に置かれたオーラは使えない", A: { hand: ["大罪十二宮"], deck: [N("*／零幻チュパカル／*"), F, F, F], gr: G4, mana: X(4, AH) }, go: ["spell 大罪"], end: (a) => a.g.length === 3, v: 1 },
  { q: 32487, t: "マスターG・G・G：手札が1枚だけの時に使える", A: { hand: ["“轟轟轟”ブランド"], mana: [] }, ...PM, go: ["use 轟轟轟"], end: (a) => has(a.b, "轟轟轟"), v: 1 },
  { q: 32487, t: "マナにある“轟轟轟”は、手札0でも使えない", A: { hand: [], mana: ["“轟轟轟”ブランド"] }, go: ["zuse 轟轟轟"], end: (a) => !a.b.length, v: 1 },
  { q: 31943, t: "接続 CS-20：軽減を使わなければ、元のコスト2", A: { battle: ["接続 CS-20", "接続 CS-20"], hand: [N("*／零幻チュパカル／*")], mana: X(4, AH) }, ...PM, go: ["use チュパカル"], a: ["/CS-20/"], end: (a) => (console.log(a.b, tp(a)), tp(a) === 2), v: 1 },
  { q: 31938, t: "もう一本!!：場に出したクリーチャーの能力だけ2度", A: { hand: ["凶鬼90号 ゾレーゴ／「大当たり!もう一本!!」", "アクア・ハルカス"] }, go: ["spell 凶鬼90号", "put アクア・ハルカス"], a: [YES, YES], end: (a) => a.h.length === 2, v: 1 },
  { q: 31887, t: "ゴクガ・ロイザー：手札と墓地から唱えたら2回", A: { battle: ["龍装艦 ゴクガ・ロイザー"], hand: [LF] }, go: ["spell フェアリー"], a: [YES], end: (a) => a.m.length === 2 && has(a.g, "フェアリー"), v: 1 },
  { q: 32415, t: "魔天降臨＋インテリエイル：手札に加わった呪文を唱えられる", A: { battle: ["最高学府 インテリエイル"], hand: ["魔天降臨", J], mana: [LF, F] }, go: ["spell 魔天"], a: ["フェアリー"], end: (a) => has(a.g, "フェアリー") && a.m.length === 2, v: 1 },
  { q: 33395, t: "メスタポ：山札は見られない", A: { battle: ["巡霊者メスタポ"], hand: ["クリスタル・メモリー"] }, go: ["spell クリスタル"], end: (a) => !a.h.length, v: 1 },
  { q: 33400, t: "一番隊クリスタ：ギャラク盾のコストは下がらない", A: { battle: ["一番隊 クリスタ"], hand: ["「蒼刀の輝将」"], mana: X(3, AH) }, ...PM, go: ["use 蒼刀"], a: ["/ギャラク/"], end: (a) => (console.log(a.s, tp(a)), tp(a) === 3 && has(a.s, "蒼刀")), v: 1 },
  { q: 33409, t: "フシギバース：置いたクリーチャーのコストだけ減る", A: { battle: [BS], grave: ["ライマー・サーベラ"], mana: [LF, J, LF, J, LF, J] }, B: { battle: [J], hand: [F] }, ...PM, go: ["zuse ライマー"], a: ["ボルシャック"], end: (a, b) => (console.log(a.b, a.m, tp(a), b.m), has(a.b, "ライマー") && has(a.m, "ボルシャック")), v: 1 },
  { q: 32999, t: "りんご娘：獣側のコストだけを見る", A: { hand: ["スゴ腕プロジューサー／りんご娘はさんにんっ娘"] }, go: ["spell スゴ腕"], end: (a) => has(a.b, "スゴ腕"), v: 1 },
  { q: 38566, t: "チュパカル：自分のオーラのコストを1少なく", A: { battle: [], hand: [N("*／零幻チュパカル／*"), N("*／零幻チュパカル／*")], gr: G4, mana: X(5, AH) }, ...PM, go: ["use チュパカル", "use チュパカル"], a: ["/GR召喚して/", "/GR召喚して/"], end: (a) => (console.log(a.b, tp(a)), tp(a) === 3), v: 1 },
  { q: 43298, t: "ゲンムエンペラー：手札から捨てられた時の能力は無視されない（世露詞駆 キャロル）", A: { hand: ["世露詞駆 キャロル"], mana: [AH, BS] }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: [fx("A", [P("hand", "grave", {}, { cond: "カード" })])], a: ["キャロル", YES], end: (a) => has(a.b, "キャロル"), v: 1 },
];
