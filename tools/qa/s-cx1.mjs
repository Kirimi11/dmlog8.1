// 複雑な処理：置き換え（1）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const YES = "/^(する|出す|唱える|はい|召喚する|召喚|引く)$/";
const REV = { n: "切札竜 ボルメテウス・リバース・ドラゴン", hy: 1 }, ZORO = "「業流」の頂 ゾロ・ア・スタート", AMO = "魔素縫合 アモデゴラス", HIK = "世界竜皇 ボルシャック・ヒカリスマ", GARD = "アビスガルド＝ジャシン帝", MEL = "メルニアの虹勲章", ART = "アーテル・ゴルギーニ", GS = "獣音類武士目 グローバル・ステージ";
const hyz = (P) => P.st.z.hyper.map((i) => P.st.cards[i].n);
export default [
  { q: 49944, t: "キャロルを捨ててステイ・バーストは使えない（墓地に置かれないので）", A: { battle: ["邪忍 シキガミ＝ゼーシキ"], hand: ["夜露死苦 キャロル"], mana: X(6, "邪忍 シキガミ＝ゼーシキ").concat(["夜露死苦 キャロル"]) }, go: ["act シキガミ > ステイ"], a: ["=/ステイ・バースト/", "=キャロル"], end: (a) => has(a.h, "キャロル") && a.g.length === 0 },
  { q: 49913, t: "アビスガルド同士のバトル：ターンのプレイヤーの方だけ働く", A: { battle: [GARD] }, B: { battle: [{ n: GARD, tap: 1 }] }, go: ["atk アビスガルド > アビスガルド"], end: (a, b) => has(a.b, "アビスガルド") && b.b.length === 0 && b.g.length === 0 },
  { q: 49860, t: "エスケープでフェルザークのEXライフを取ったら、フェルザークは破壊される", A: { battle: ["創世竜 ゴルギーネクスト"], hand: ["切札電融 デス・フェルザーク"], deck: ["フェアリー・ライフ", F, F, F, F] }, go: ["put フェルザーク"], a: ["フェルザーク+ゴルギーネクスト", "「EXライフ」シールド"], end: (a) => a.s.length === 5 && has(a.g, "フェルザーク") && has(a.b, "ゴルギーネクスト"), v: 1 },
  { q: 49528, t: "フェルザーク：EXライフで残ったら「破壊された時」は使えない", A: { battle: [F], hand: ["切札電融 デス・フェルザーク"] }, go: ["put フェルザーク"], a: ["フェルザーク+予言者"], end: (a, b, x) => has(a.b, "フェルザーク") && a.s.length === 5 && !/ターンを追加/.test(x.all) },
  { q: 49849, t: "シデンズ・ソウルを外して残る。シデンズは手札へ", A: { hand: ["テック団の波壊Go！"] }, B: { battle: [ART], hand: ["聖竜鎧 シデンズ・ソウル"], mana: X(9, "聖竜鎧 シデンズ・ソウル") }, go: [(x) => x.fx(x.B, [])], end: () => true },
  { q: 49553, t: "オラマッハ：DREAMの逆転撃も効果を失う", A: { battle: ["オラマッハ・ザ・ジョニー", F], hand: ["ジョット・ガン・ジョラゴン"] }, B: { hand: ["DREAMの逆転撃"] }, go: ["atk 予言者"], a: ["=" + YES, "=ジョラゴン"], b: ["=" + YES], end: (a, b) => has(a.g, "ジョラゴン") && has(b.g, "逆転撃") && has(a.b, "予言者") },
  { q: 49552, t: "ヒカリスマ：DREAMの逆転撃には使えない", A: { battle: [HIK, F], shield: [{ n: F, up: 1 }, F] }, B: { hand: ["DREAMの逆転撃"] }, go: ["atk 予言者"], a: [], b: ["=" + YES], end: (a) => a.s.filter((s) => s.startsWith("表")).length === 1 },
  { q: 49075, t: "ヒカリスマ：墓地から唱える呪文にも使える。墓地にとどまる", A: { battle: ["超兄弟！アクア・アッセンブル"], grave: ["エナジー・ライト"], mana: X(3, "エナジー・ライト") }, B: { battle: [HIK], shield: [{ n: F, up: 1 }, F] }, go: ["zuse エナジー"], b: ["=" + YES], end: (a, b) => a.h.length === 0 && no(b.s, "表") },
  { q: 48931, t: "パワー・ガチンコ・ジャッジで見えた修羅丸のクリーチャーを出せる", A: { battle: ["熱血の名 修羅丸"], deck: ["綺羅王女プリン / ハンター☆エイリアン仲良しビーム", F, F, F] }, B: { deck: [F, F, F, F] }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2", "b:end", "wait 3"], a: ["/ジャッジする/", YES], end: (a) => has(a.b, "プリン") && has(a.h, "修羅丸") },
  { q: 48919, t: "スーパーガードマンに負けたアーテル：ほかのクリーチャーを破壊して残る", A: { battle: [ART, F] }, B: { battle: [GS, { n: F, tap: 1 }] }, go: ["atk アーテル > 予言者"], b: ["/かわりにバトル/"], a: ["=" + YES, "=予言者"], end: (a, b) => has(a.b, "アーテル") && has(a.g, "予言者") && has(b.b, "予言者") },
  { q: 48914, t: "ゾロ：次の自分のターンのはじめに出る時、とこしえの超人でマナへ", A: { hand: ["天災 デドダム"], mana: 3 }, B: { battle: [ZORO, "とこしえの超人"] }, go: ["put デドダム", (x) => (x.hz = x.A.z().hyper.length), "end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2", "b:end", "wait 3"], end: (a, b, x) => x.hz === 1 && has(a.m, "デドダム") && no(a.b, "デドダム") },
  { q: 48913, t: "ゾロ：ゾロが離れていても、次の自分のターンのはじめに出る", A: { hand: ["天災 デドダム"], mana: 3 }, B: { battle: [ZORO] }, go: ["put デドダム", (x) => (x.hz = x.A.z().hyper.length), "bounce 相:ゾロ", "end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2", "b:end", "wait 3"], end: (a, b, x) => x.hz === 1 && has(a.b, "デドダム") && has(b.h, "ゾロ") },
  { q: 48497, t: "メタルカオスクラッパー：ニバイケンを出したら、捨てていないので破壊しない", A: { battle: [F] }, B: { hand: ["メタルカオスクラッパー・ドラゴン", "斬隠将撃龍ニバイケン"] }, go: ["b:put メタルカオス"], b: ["=ニバイケン", "=" + YES], end: (a, b) => has(b.b, "ニバイケン") && has(a.b, "予言者") },
  { q: 48481, t: "シールド・セイバー2体で2つのブレイクを置きかえる", A: { battle: ["ボルシャック・ドラゴン"] }, B: { battle: ["森仙のJ ロマネスク", F] }, go: ["atk ボルシャック"], b: ["=/" + "する|セイバー" + "/"], end: () => true, v: 1 },
  { q: 48480, t: "リバース・ドラゴン（ハイパー）のブレイクは、シールド・セイバーで守れない", A: { battle: [REV] }, B: { battle: ["森仙のJ ロマネスク", F], deck: 20 }, go: ["atk リバース"], end: (a, b) => b.b.length === 2 && b.s.length === 2 && b.h.length === 3 && b.d.length === 20 && a.h.length === 3 },
  { q: 48470, t: "リバース・ドラゴンで引くカードは、アモデゴラスでマナに置かれない", A: { battle: [REV] }, B: { battle: [AMO] }, go: ["atk リバース"], end: (a, b) => a.h.length === 3 && b.h.length === 3 && a.m.length === 0 },
  { q: 48469, t: "リバース・ドラゴン：自分の山札が1枚なら負ける", A: { battle: [REV], deck: 1 }, go: ["atk リバース"], end: (a, b, x) => a.d.length === 0 && !!x.A.S().vsResultRef.current },
  { q: 48468, t: "リバース・ドラゴン：相手の山札が1枚でも、置いてから引くので負けない", A: { battle: [REV] }, B: { deck: 1 }, go: ["atk リバース"], end: (a, b, x) => b.d.length === 1 && b.h.length === 3 && b.s.length === 2 && !x.A.S().vsResultRef.current },
  { q: 48467, t: "リバース・ドラゴン：ハイパーになる前のブレイクは手札へ", A: { battle: [{ ...REV, hy: 0 }] }, go: ["atk リバース"], a: ["=" + YES], end: (a, b) => b.s.length === 3 && b.h.length === 2 },
  { q: 48286, t: "マティーニ：メンデルスゾーンのドラゴン2枚はどちらもマナへ", A: { hand: ["メンデルスゾーン"], deck: ["ボルシャック・ドラゴン", "ボルシャック・ドラゴン", F, F] }, B: { battle: ["時空のネビュラ マティーニ"] }, go: ["spell メンデル"], end: (a) => has(a.m, "ボルシャック", 2) },
  { q: 48126, t: "アッセンブル：墓地から唱えた呪文も超次元へ", A: { battle: ["超兄弟！アクア・アッセンブル"], grave: ["エナジー・ライト"], mana: X(3, "エナジー・ライト") }, go: ["zuse エナジー"], a: ["=" + YES], end: (a) => a.h.length === 2 && a.g.length === 0 && hyz(a).includes("エナジー・ライト") },
  { q: 47908, t: "虹勲章＋バビロニア：10枚引いて9枚捨てる（バビロニアの分も捨てる）", A: { battle: ["蒼神龍ヴェール・バビロニア"], hand: [MEL] }, B: { hand: 5 }, go: ["put メルニア"], a: X(5, YES), end: (a) => a.d.length === 10, v: 1 },
  { q: 47907, t: "虹勲章＋アモデゴラス：2枚目からはマナへ。引いていないので捨てない", A: { hand: [MEL] }, B: { battle: [AMO], hand: 5 }, go: ["draw", "put メルニア"].slice(1), end: (a) => a.m.length === 4 && a.h.length === 1 && a.g.length === 0 },
  { q: 47906, t: "虹勲章＋ビッグバン：1枚だけ引いて、あとは墓地から出す。捨てない", A: { battle: ["不死鳥縫合 ブラック・ビッグバン"], hand: [MEL], deck: 1, grave: X(5, "天災 デドダム").slice(0, 1).concat([F, F]) }, B: { hand: 5 }, go: ["put メルニア"], a: [YES, F, YES, F], end: (a) => a.h.length >= 1 && no(a.g, "予言者", 0) },
  { q: 47925, t: "K-9+9+9でもテスタ・ロッサは止められない（墓地へ）", A: { battle: ["「K」-9+9+9"], mana: ["天災 デドダム"] }, B: { battle: ["赤い稲妻 テスタ・ロッサ"] }, go: ["put デドダム"], end: () => true },
];
