// 読んだだけだった質問を動かす（4）：選び方（その3）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
export default [
  { q: 33585, t: "驚愕の鉄人：相手がいなければ自分のを戻さなければならない", A: { battle: [J], hand: ["「驚愕の鉄人」"], mana: [] }, go: ["put 「驚愕の鉄人」"], a: ["ジェニー"], end: (a) => (console.log(a.b, a.h), has(a.h, "ジェニー") || has(a.h, "鉄人")), v: 1 },
  { q: 33525, t: "剛力の火砲：同じ物をもう一度選べる", A: { battle: ["「剛力の火砲」"], hand: ["エメラル"], deck: 10 }, B: { battle: [BS, J] }, go: [fx("A", [{ k: "top", to: "shield", n: 1 }]), fx("A", [{ k: "top", to: "shield", n: 1 }])], a: ["ボルシャック", "ボルシャック"], end: (a, b) => (console.log(a.s.length, b.b), a.s.length === 7), v: 1 },
  { q: 33524, t: "巡巡-スター：タップしている物も選べる", A: { hand: ["巡巡-スター"] }, B: { battle: [{ n: BS, tap: 1 }] }, go: ["put 巡巡"], a: ["/タップ/", "相:ボルシャック"], end: (a, b) => (console.log(b.b), has(b.b, "ボルシャック")), v: 1 },
  { q: 33521, t: "バクゲットー：手札0枚でも2枚引ける", A: { hand: ["トツゲキ戦車 バクゲットー"] }, go: ["put トツゲキ"], a: [YES], end: (a) => a.h.length === 2, v: 1 },
  { q: 33276, t: "お清めシャラップ：1枚も選ばなければシャッフルしない", A: { hand: [N("お清めシャラップ")], deck: [J, AH, BS, F, F, F] }, go: ["spell 闘争類"], a: ["no"], end: (a, b) => (console.log(a.d, a.b, a.m), a.d.length >= 4), v: 1 },
  { q: 32928, t: "死神アトミック・デストロイヤー：付いたオーラも1枚", A: { battle: ["アネモIII"], hand: ["*／零幻チュパカル／*", "死神アトミック・デストロイヤー"] }, B: { battle: [J, AH, BS] }, go: ["put */零幻", "spell 死神アトミック"], a: ["アネモ"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 32491, t: "“轟轟轟”：同じ物は2回選べない", A: { hand: ["“轟轟轟”ブランド", F, F], mana: [BS], deck: 10 }, B: { battle: [J, BS] }, go: ["put “轟轟轟”"], a: ["クルト+クルト", "ジェニー"], end: (a, b) => (console.log(b.b, a.h), b.b.length === 0), v: 1 },
  { q: 32469, t: "アルティマキャノン：タップしている物では増えない", A: { battle: [N("アルティマキャノン"), { n: J, tap: 1 }, AH] }, go: ["atk 龍装砲"], a: ["ジェニー+ハルカス"], end: (a, b) => (console.log(b.s.length), b.s.length === 3), v: 1 },
  { q: 32336, t: "ジョリー・ザ・ジョルネード2枚：1枚だけ", A: { battle: [] }, B: { hand: ["ジョリー・ザ・ジョルネード", "ジョリー・ザ・ジョルネード"], battle: [N("アイアン・マンハッタン"), N("ジョット・ガン・ジョラゴン"), N("アイアン・マンハッタン"), N("ジョット・ガン・ジョラゴン")] }, go: ["end"], b: ["ジョリー", "マンハッタン+ジョラゴン", YES], end: (a, b) => (console.log(b.b, b.h), b.b.filter((n) => n.includes("ジョリー")).length === 1), v: 1 },
  { q: 31934, t: "ウォズレック：自分の墓地から2枚でもよい", A: { hand: [N("サイバー・K・ウォズレック")], grave: [LF, LF], deck: 10 }, go: ["put サイバー・K"], a: ["フェアリー+フェアリー"], end: (a) => a.m.length === 2, v: 1 },
  { q: 31769, t: "セーブ・ザ・デイト：どの文明のブロッカーでもよい", A: { hand: ["「創世」の頂 セーブ・ザ・デイト", N("サファイア・ウィズダム"), "アクア・ガード", N("光輪の精霊 ピカリエ")] }, go: ["sum 「創世」"], a: ["ガード+ピカリエ"], end: (a) => (console.log(a.b), a.b.length === 3), v: 1 },
  { q: 31768, t: "オーエン・ザ・ロード：エターナル・Ωの物も、どちらかの置き換え", A: { battle: ["「終焉」の頂 オーエン・ザ・ロード", N("「呪」の頂")] }, go: [die], a: ["「呪」", "/シールド|オーエン/"], end: (a) => (console.log(a.b, a.h, a.s.length), a.s.length === 3 && has(a.b, "「呪」")), v: 1 },
  { q: 31685, t: "ドゥポイズ：自身だけ破壊して、相手も1体", A: { hand: ["堕魔 ドゥポイズ"] }, B: { battle: [J] }, go: ["put 堕魔"], end: (a, b) => !a.b.length && !b.b.length, v: 1 },
  { q: 31682, t: "あたりポンの助：実在する名前だけ・場にない物も", A: { hand: ["あたりポンの助"] }, B: { hand: [N("天災 デドダム")] }, go: ["put あたり", "end", "wait 1", "b:put 天災"], a: ["探:天災 デドダム"], end: (a, b) => has(b.b, "デドダム") && !b.h.length && !b.m.length, v: 1 },
  { q: 31657, t: "“BNG”ドンゴ：手札すべて", A: { hand: [N("“BNG”ドンゴ"), J, AH, F], deck: 10 }, go: ["put バング"], a: ["ドンゴ"], end: (a) => a.g.length === 3 && a.h.length === 3, v: 1 },
  { q: 31609, t: "参角：タップしていなければラビリンスは使えない", A: { battle: [BS] }, B: { battle: ["鬼の轟き 参角"], shield: 6 }, go: ["atk ボルシャック"], b: [YES, "参角"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 31609, t: "参角：タップしていれば使えて、攻撃先が変わる", A: { battle: [BS] }, B: { battle: [{ n: "鬼の轟き 参角", tap: 1 }], shield: 6 }, go: ["atk ボルシャック"], b: ["/攻撃先を変える/", "参角", YES], end: (a, b) => (console.log(b.b, b.s.length, a.b), b.s.length === 6 && !has(a.b, "ボルシャック")), v: 1 },
  { q: 31589, t: "ワルド・ブラッキオ：バイケンの「そうしたら」は使える", A: { battle: [N("ワルド・ブラッキオ")], hand: ["特攻人形ジェニー"] }, B: { hand: ["斬隠蒼頭龍バイケン"] }, go: ["put 特攻人形"], a: [YES], b: [YES, "相:ワルド"], end: (a, b) => has(b.b, "バイケン") && has(a.h, "ワルド"), v: 1 },
  { q: 31575, t: "スパシーバしかいなければ選べない", A: { hand: ["凍結のカルマ フラペチーノ"] }, B: { battle: ["青守銀 スパシーバ"] }, go: ["put 凍結"], end: (a, b) => no(b.b, "↷") && has(a.b, "フラペ"), v: 1 },
  { q: 31545, t: "スパイク7K：どちらかを選び、全部が同じ能力", A: { battle: [J, AH], hand: [N("スパイク7K")] }, go: ["sum ガンザン"], a: ["/重ねずに/", "ジェニー"], end: (a, b, x) => pw(x.A, "ジェニー") === 6000 && pw(x.A, "ハルカス") === 4000, v: 1 },
  { q: 35848, t: "ヤミノイッカク：自身も対象", A: { hand: [DH] }, B: { battle: ["死神獣ヤミノイッカク"] }, go: ["spell デーモン"], a: ["ヤミノ"], end: (a, b) => has(b.b, "ヤミノ"), v: 1 },
  { q: 35137, t: "カチュア＋バザガジール：終わりにどちらか", A: { battle: ["幻想妖精カチュア"], deck: [N("バザガジール・ドラゴン"), F, F, F, F] }, go: [(x) => { const s = x.A.st(); x.A.S().useTT(s.z.battle[0]); }, "wait 1", "end"], a: ["バザガジール"], end: (a) => (console.log(a.b, a.g, a.h), has(a.g, "バザ") || has(a.h, "バザ")), v: 1 },
  { q: 35112, t: "ロンドビル：自身も選べる", A: { battle: ["宣凶師ロンドビル"] }, go: [(x) => { const s = x.A.st(); x.A.S().useTT(s.z.battle[0]); }, "wait 1"], a: ["ロンドビル"], end: (a) => a.s.length === 6 && !a.b.length, v: 1 },
  { q: 35094, t: "リバース・ソウル：墓地に闇がなくても使える", A: { battle: ["幽鬼の影リバース・ソウル"] }, go: [(x) => { const s = x.A.st(); x.A.S().useTT(s.z.battle[0]); }, "wait 1"], end: (a) => has(a.b, "↷"), v: 1 },
  { q: 35072, t: "シュノーク・ラー：相手のボマーザウルスで落ちるマナは…", A: { battle: ["神魂の守護者シュノーク・ラー"], mana: [LF, BS, F] }, B: { battle: ["ボマーザウルス"], mana: X(3, F) }, go: ["kill ボマー"], end: (a, b) => (console.log(a.m, a.g, b.m, a.h), b.m.length === 1), v: 1 },
  { q: 35064, t: "メガ・ブラスター：捨てた数より少なければ効果なし", A: { battle: [J], hand: ["メガ・ブラスター", F, F, AH] }, go: ["spell メガ・ブラスター", "atk 解体人形"], a: ["クルト+クルト"], end: (a, b) => (console.log(b.s.length, a.g.length), b.s.length === 4), v: 1 },
  { q: 35015, t: "ピーポ：各プレイヤー1枚ずつ", A: { battle: ["技師ピーポ"], mana: [LF, BS] }, B: { mana: [LF, BS] }, go: [die], a: ["ピーポ", "ボルシャック"], b: ["ボルシャック"], end: (a, b) => has(a.g, "ボルシャック") && has(b.g, "ボルシャック") && a.m.length === 1 && b.m.length === 1, v: 1 },
  { q: 34997, t: "ユーカーン：召喚に使ったマナも選べる", A: { hand: ["爆勇士ユーカーン"], mana: X(5, BS) }, go: ["use 爆勇士"], opt: { payMana: true }, end: (a) => a.m.length === 3 && has(a.b, "ユーカーン"), v: 1 },
  { q: 34907, t: "アトミック・ゲイナー：重なっている枚数分", A: { battle: [{ n: N("青守銀 スパシーバ"), under: [F, F] }], hand: ["白騎士アトミック・ゲイナー"] }, go: ["spell 白騎士"], end: (a) => a.s.length === 8, v: 1 },
  { q: 34896, t: "レーザー・ネット：唱えた時に選ぶ", A: { battle: [{ n: J, tap: 1 }, { n: AH, tap: 1 }, { n: BS, tap: 1 }], hand: ["爆進レーザー・ネット"] }, go: ["spell 爆進", "end"], a: ["効果 2", "ジェニー+ハルカス"], end: (a) => (console.log(a.b), a.b.filter((n) => n.includes("↷")).length === 1), v: 1 },
  { q: 34893, t: "エボリュート・クロック：終わりにアンタップ", A: { battle: [{ n: J, tap: 1 }, { n: AH, tap: 1 }], hand: ["エボリュート・クロック"] }, go: ["spell エボ", "end"], a: ["ジェニー"], end: (a) => (console.log(a.b), a.b.filter((n) => n.includes("↷")).length === 1), v: 1 },
  { q: 35929, t: "アクア・バースター：破壊を選んだあとはセイバーで残っても戻せる", A: { battle: [BS], hand: ["アクア・バースター"] }, B: { battle: [J] }, go: ["put アクア・バースター"], a: [YES, "相:ジェニー"], end: (a, b) => has(b.h, "ジェニー") && has(a.g, "バースター"), v: 1 },
  { q: 31786, t: "アクア・ベララー：相手の山札も見られる", A: { battle: ["アクア・ベララー", { n: N("Q.Q.QX.") }], hand: [J] }, B: { deck: [BS, F, F] }, go: ["put 解体人形"], a: ["/相手/", YES], end: (a, b) => (console.log(b.d), true), v: 1 },
  { q: 1, t: "“轟轟轟”・シャークウガ：捨てた手札1枚につき、が働く", A: { hand: ["深海の覇王 シャークウガ", F, F], deck: 10 }, B: { battle: [J, J] }, go: ["put 深海の覇王"], a: ["クルト+クルト"], end: (a, b) => !b.b.length, v: 1 },
  { q: 2, t: "蒼神龍チェンジ・ザ・ワールド：捨てた手札の数だけシールドに", A: { hand: ["蒼神龍チェンジ・ザ・ワールド", F, F], deck: 10 }, go: ["put 蒼神龍"], end: (a) => a.s.length === 2 && a.h.length === 5, v: 1 },
];
