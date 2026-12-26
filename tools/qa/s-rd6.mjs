// 読んだだけだった質問を動かす（6）：その他（その2・日付のない古い質問）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const TT = (n) => (x) => { const s = x.A.st(); return x.A.S().useTT(s.z.battle.find((i) => s.cards[i].n.includes(n))); }, sum = (n) => "sum " + n;
const P7 = "ツインキャノン・ワイバーン";
export default [
  { q: 37918, t: "夢幻：アンタップしていれば攻撃先を変えられない", A: { battle: [BS] }, B: { battle: ["月の輝き 夢幻", { n: J, tap: 1 }] }, go: ["atk ボルシャック"], b: ["/夢幻|攻撃先/", "ジェニー"], end: (a, b) => b.s.length === 3, v: 1 },
  { q: 37918, t: "夢幻：タップしていれば変えられる", A: { battle: [BS] }, B: { battle: [{ n: "月の輝き 夢幻", tap: 1 }, { n: J, tap: 1 }] }, go: ["atk ボルシャック"], b: ["/攻撃先を変える/"], end: (a, b) => (has(b.g, "ジェニー")), v: 1 },
  { q: 37853, t: "Dスイッチ：離れてまた出たら、もう一度使える", A: { battle: ["Dの天牢 ジェイルハウスロック"] }, B: { battle: [{ n: J, tap: 1 }, { n: BS, tap: 1 }] }, go: ["end"], a: [YES], end: (a, b) => (console.log(b.s.length, b.b), b.s.length === 6 && !b.b.length), v: 1 },
  { q: 37664, t: "バイオ・K：場にいても使えない", A: { battle: ["フレア・フュージョン・ドラグーン"] }, B: { battle: [J] }, go: ["atk フレア"], a: [YES], end: (a, b) => has(b.b, "ジェニー") && has(a.b, "フレア"), v: 1 },
  { q: 37658, t: "バイオ・T：手札から捨てて使う", A: { battle: ["アクア・スイッチ"], hand: ["アクア・スイッチ", F, F, F] }, B: { battle: [{ n: "青銅の鎧", tap: 1 }] }, go: ["atk アクア・スイッチ > 青銅の鎧"], a: ["/^捨てる$/"], end: (a, b) => (console.log(a.b, a.g, a.h, b.b, b.g), has(a.b, "スイッチ") && has(b.g, "青銅")), v: 1 },
  { q: 37643, t: "仁義：マナから離れたのがクリーチャーでなければ働かない", A: { battle: ["心霊の化身"], mana: [LF, J] }, go: [fx("A", [P("mana", "hand", {}, { cond: "カード" })])], a: ["フェアリー", YES], end: (a, b, x) => pw(x.A, "心霊") === 4000, v: 1 },
  { q: 37638, t: "仁義：マナのクリーチャーが離れたら使える", A: { battle: ["心霊の化身"], mana: [LF, J] }, go: [fx("A", [P("mana", "hand", {}, { cond: "カード" })])], a: ["ジェニー", YES], end: (a, b, x) => pw(x.A, "心霊") === 7000, v: 1 },
  { q: 37592, t: "コートニー：単色のカードでも多色スペース・チャージ", A: { battle: ["薫風妖精コートニー", N("ディス・アル・マーズ")], hand: ["青銅の鎧"], deck: [F, F, F] }, go: ["put 青銅の鎧"], a: [YES, "クルト", "1つ目", "/確認した/", "効果 1"], end: (a) => (console.log(a.s.length, a.d.length), a.d.length === 2), v: 1 },
  { q: 37581, t: "ロスト・プリズム：多色なら手札", A: { hand: ["天気君"], deck: [DD, F, F] }, go: ["put 天気君"], a: [YES, "デドダム"], end: (a) => has(a.h, "デドダム"), v: 1 },
  { q: 37566, t: "マーシャル・タッチ：能力が空でも手札に戻せる", A: { battle: [J], hand: ["サラマンダー・リザード"] }, go: ["put サラマンダー"], a: ["ジェニー"], end: (a) => has(a.h, "ジェニー"), v: 1 },
  { q: 37563, t: "マーシャル・タッチ：手札に戻らなくても MT は使える", A: { battle: ["光器パーフェクト・マドンナ"], hand: ["アラゴト・ムスビ"], deck: 10 }, go: ["put アラゴト"], a: ["マドンナ"], end: (a) => has(a.b, "マドンナ") && a.m.length === 1, v: 1 },
  { q: 37467, t: "メタモーフ：マナ7枚以上", A: { hand: ["キャノンボール・スリング"], mana: X(7, F) }, B: { battle: ["スパイラル・スライダー", N("鎧亜戦隊ディス・ミュージック")] }, go: ["spell キャノンボール"], a: ["ミュージック"], end: (a, b) => has(b.g, "ミュージック"), v: 1 },
  { q: 37467, t: "メタモーフ：6枚なら働かない", A: { hand: ["キャノンボール・スリング"], mana: X(6, F) }, B: { battle: [N("鎧亜戦隊ディス・ミュージック")] }, go: ["spell キャノンボール"], end: (a, b) => has(b.b, "ミュージック"), v: 1 },
  { q: 37179, t: "グレンモルト「王」：ちがう名前なら2つ装備できる", A: { hand: ["二刀龍覇 グレンモルト 「王」"], mana: X(7, BS), hyper: [N("銀河大剣 ガイハート"), N("無敵剣 プロト・ギガハート")] }, go: ["put 二刀龍覇"], a: ["ガイハート", "プロト"], end: (a) => (console.log(a.b), a.b.length === 3), v: 1 },
  { q: 37132, t: "ドミティウス：多色は好きな文明として", A: { hand: ["邪帝類五龍目 ドミティウス"], deck: [DD, J, BS, "青銅の鎧", F, F, F] }, go: ["put 邪帝類"], a: ["クルト", "デドダム", "ジェニー", "ボルシャック", "青銅"], end: (a) => (console.log(a.b), a.b.length === 6), v: 1 },
  { q: 37070, t: "オトマ＝クット：ほかの文明もアンタップできる", A: { hand: ["牙英雄 オトマ＝クット"], mana: [...X(7, LF), { n: BS, tap: 1 }, { n: J, tap: 1 }] }, go: ["put 牙英雄"], a: ["ボルシャック+ジェニー"], end: (a) => no(a.m, "↷"), v: 1 },
  { q: 37051, t: "サイクロペディア：1枚だけ引ける", A: { hand: ["龍素記号iQ サイクロペディア"] }, go: ["put 龍素記号"], a: ["/1枚引く/", "/ここでやめる/"], end: (a) => a.h.length === 1, v: 1 },
  { q: 36877, t: "シールド・ゴー：効果の破壊でもシールドに表向き", A: { battle: ["O.S.D. ジェットストーン"] }, go: [die], end: (a) => a.s.length === 6 && has(a.s, "ジェットストーン"), v: 1 },
  { q: 36834, t: "ザ・クロック：ターンの終わりの能力は働かない", A: { battle: [BS, "堕魔 ドゥリンリ"] }, B: { shield: ["終末の時計 ザ・クロック"] }, go: ["atk ボルシャック"], b: ["/宣言する/"], end: (a, b, x) => (console.log(a.g.length, x.B.st().turn, b.b), !a.g.length && has(b.b, "クロック")), v: 1 },
  { q: 36807, t: "アシッド：手札から2体出しても山札はシャッフル", A: { battle: ["神聖斬 アシッド", { n: J, tap: 1 }, { n: AH, tap: 1 }], hand: [N("バイナラドンデン"), N("バイナラドンデン")] }, go: ["end"], a: ["ジェニー+ハルカス"], end: (a) => (console.log(a.b, a.h, a.g), a.g.length >= 2), v: 1 },
  { q: 36793, t: "アクア・PTA：勝った数より少なく引いてもよい", A: { battle: ["アクア・PTA"], deck: X(10, BS) }, B: { deck: X(10, F) }, go: ["atk アクア・PTA"], a: ["/ガチンコ・ジャッジする/", "/次へ/", "/もう一度|続ける|ガチンコ・ジャッジする/", "/次へ/", "/やめる|中止/"], end: (a, b) => (console.log(a.h, a.d.length), true), v: 1 },
  { q: 36719, t: "トラマルGGG：1回だけの勝ちでは何もない", A: { battle: [{ n: "獣鬼装甲トラマルGGG", under: ["凶戦士ブレイズ・クロー"] }], deck: [BS, F, F, F, F] }, B: { deck: [F, BS, BS, F, F] }, go: ["atk 獣鬼装甲"], end: (a, b) => a.b.length === 1, v: 1 },
  { q: 36716, t: "学校男：自身も破壊できる", A: { battle: [J], hand: ["学校男"] }, B: { battle: [BS] }, go: ["put 学校男"], a: ["学校男+ジェニー"], end: (a, b) => !a.b.length && !b.b.length, v: 1 },
  { q: 36695, t: "アクア・ティーチャー：能力の書かれていないクリーチャー", A: { battle: ["アクア・ティーチャー"], hand: [N("アクア・ビークル"), J] }, go: ["sum アクア・ビークル"], a: [YES, "/1枚引く/"], end: (a) => a.h.length === 2, v: 1 },
  { q: 36642, t: "プリンセスプリン：ハンターに足しても1体は1体（バトル中 +2000）", A: { battle: ["好奇心 プリンセスプリン", N("アクア・ティーチャー")] }, B: { battle: [{ n: P7, tap: 1 }] }, go: ["atk 好奇心 > " + P7], end: (a, b) => !has(a.b, "プリン") && !b.b.length, v: 1 },
  { q: 36604, t: "メガンス・ワイバーン：マナからどこへ離れても働く", A: { battle: ["メガンス・ワイバーン"] }, B: { mana: [J, BS], hand: [] }, go: ["end", "wait 1", (x) => x.fx(x.B, [P("mana", "hand", {}, { cond: "カード" })])], b: ["ジェニー"], end: (a, b) => (console.log(b.s.length, b.h), b.s.length === 4), v: 1 },
  { q: 36596, t: "サイバー・クーン：自身も含めて3体", A: { battle: [N("アクアン"), N("アストラル・リーフ"), N("キング・シャルンホルスト")], hand: ["スーパーハッカー サイバー・クーン"], deck: [F, N("サイバー・N・ワールド"), F] }, go: ["put スーパーハッカー"], a: [], end: (a) => (console.log(a.b, a.g), true), v: 1 },
  { q: 36589, t: "ホット・スプリングス：ほかにいなければ自身だけ戻す", A: { battle: ["即効！ホット・スプリングス"] }, go: NX, end: (a) => has(a.h, "ホット"), v: 1 },
  { q: 36584, t: "アクア・ジーニアス：リキッド・ピープルは必ず手札", A: { hand: ["電脳提督アクア・ジーニアス"], deck: [AH, F, AH, F, F] }, go: ["put 電脳提督"], a: ["no"], end: (a) => a.h.length === 2 && a.d.length === 3, v: 1 },
  { q: 36575, t: "オレオレ・ライオネル：ジャッジのカードを下に置いてからめくる", A: { battle: ["偽りの名 オレオレ・ライオネル"], deck: [N("闘匠メサイヤ"), F, F, "アクア・ガード", F] }, B: { deck: [F, F, F] }, go: ["atk 偽りの名"], a: ["/ガチンコ・ジャッジする/", "/次へ/", "アクア・ガード"], end: (a) => (console.log(a.b, a.d.length), a.b.length === 2 && a.d.length === 4), v: 1 },
  { q: 36574, t: "レディオ・ローゼス：引いた数によらず5枚", A: { hand: ["「智」の頂 レディオ・ローゼス"], deck: [F, F, F] }, B: { hand: X(6, F) }, go: ["sum 「智」"], a: ["/1枚引く/", "/ここでやめる/"], end: (a, b) => a.h.length === 1 && b.h.length === 1, v: 1 },
  { q: 36555, t: "マドンナ：とどまるのは強制", A: { battle: ["光器パーフェクト・マドンナ"] }, go: [fx("A", [P("battle", "hand", CR, { cond: "クリーチャー" })])], a: ["マドンナ", "no"], end: (a) => has(a.b, "マドンナ"), v: 1 },
  { q: 36540, t: "ベラ：選ばなかった方は一番上に残る", A: { hand: ["腐敗麗姫ベラ"] }, B: { deck: [J, BS, F] }, go: ["put 腐敗"], a: ["ジェニー"], end: (a, b) => has(b.g, "ジェニー") && b.d[0] === BS, v: 1 },
  { q: 36496, t: "イーサン：6体未満でもタップだけできる", A: { battle: ["偽りの名 イーサン"] }, go: [TT("イーサン")], end: (a) => has(a.b, "↷"), v: 1 },
  { q: 36482, t: "アバレ・カイザー：S・トリガーが使える", A: { battle: ["ガイアール・アバレ・カイザー"] }, B: { battle: [{ n: J, tap: 1 }], shield: ["父なる大地"] }, go: ["atk ガイアール > ジェニー"], b: ["/宣言する/"], end: (a, b) => (console.log(a.b, a.m, b.g), has(b.g, "父なる大地")), v: 1 },
  { q: 36403, t: "シャンデリア：捨てるのは1体", A: { battle: ["光器シャンデリア"], hand: [F, F] }, go: [die], a: ["シャンデリア", "クルト"], end: (a) => has(a.b, "シャンデリア") && a.h.length === 1, v: 1 },
  { q: 36389, t: "アマネス：自身も数える", A: { battle: ["神討の精霊アマネス"] }, B: { battle: [J, BS] }, go: ["atk 神討"], a: ["ジェニー"], end: (a, b) => b.b.filter((n) => n.includes("↷")).length === 1, v: 1 },
  { q: 36387, t: "ズバット・リョウダン：自身も数える", A: { battle: ["神討兵ズバット・リョウダン", { n: J, tap: 1 }] }, go: ["atk 神討兵"], end: (a, b) => (console.log(b.s.length), b.s.length === 2), v: 1 },
  { q: 36386, t: "シンウッチ：自身も数える", A: { battle: ["シンウッチ"] }, go: ["atk シンウッチ"], a: ["/1枚引く/", YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 36300, t: "ガガ・ナオス：2枚目は見えない", A: { battle: ["一つ目鋼人ガガ・ナオス"], hand: ["青銅の鎧"], deck: [AH, F, F] }, B: { shield: [J, BS], deck: [DD, F] }, go: ["put 青銅の鎧"], a: [YES, "/2つ目|1つ目/", "/確認した/", YES], end: (a, b) => (console.log(b.s, b.d), b.s.length === 2 && b.d.length === 2), v: 1 },
  { q: 36229, t: "スクランブル・タイフーン：引くたびに決められる", A: { hand: ["スクランブル・タイフーン", J, J, J] }, go: ["spell スクランブル"], a: ["/1枚引く/", "/ここでやめる/"], end: (a) => a.h.length === 1, v: 1 },
  { q: 36126, t: "ガレラス・シドウ：自身も対象", A: { battle: ["爆裂ガレラス・シドウ"] }, go: ["atk 爆裂"], end: (a, b) => b.s.length === 3, v: 1 },
  { q: 37453, t: "1つのシールドに城を2枚付けられる", A: { shield: [F, F], hand: ["ハッスル・キャッスル", "ハッスル・キャッスル"] }, go: ["use ハッスル", "use ハッスル"], a: ["シールド0", "シールド0"], end: (a, b, x) => { const s = x.A.st(); return s.z.battle.length === 2 && s.cards[s.z.battle[0]].fort === s.cards[s.z.battle[1]].fort; }, v: 1 },
];
