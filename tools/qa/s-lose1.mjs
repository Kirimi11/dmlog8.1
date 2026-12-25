// 複雑な処理：敗北・山札切れ（1）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", LF = "フェアリー・ライフ", ARE = "光霊姫アレフティナ", SHA = "水上第九院 シャコガイル", ICHI = "一王二命三眼槍", GOR = "轟䡛合体 ゴルギーオージャー", BADO = "極凰呪文「バドフレア」";
const YES = "/^する$/", USE = "/^(する|使う|表向き)/", NEXT = ["end", "b:end", "wait 3"], BACK = ["b:end", "wait 3"];
const r1 = (P) => { const r = P.S().vsResultRef.current; return !r ? "-" : r.win ? "win" : "lose"; }, R = (x) => `${r1(x.A)}/${r1(x.B)}`;
const WIN = (a, b, x) => R(x) === "win/lose", LOSE = (a, b, x) => R(x) === "lose/win", NONE = (a, b, x) => R(x) === "-/-";
export default [
  { q: 49415, t: "輪廻虹災：山札5枚を全部実行に指定したら、山札切れで負け", A: { hand: ["天地命動 バラギアラ／輪廻虹災"], mana: X(12, "天災 デドダム"), deck: [LF, J, F, AG, DR] }, go: ["use バラギアラ"], a: ["/輪廻虹災/", [LF, J, F, AG, DR].join("+")], end: LOSE },
  { q: 49071, t: "ゴルギーオージャーの勝ちを三眼槍で防いだら、攻撃は続く", A: { battle: [{ n: GOR, under: X(9, F) }] }, B: { hand: [ICHI], mana: [J, DR] }, go: ["atk ゴルギー"], b: [USE], end: (a, b, x) => NONE(a, b, x) && b.s.length < 5 && b.h.length >= 1, v: 1 },
  { q: 46952, t: "ヴァルハラの天宝：ゴルギーオージャーの能力では負けない", A: { battle: [{ n: GOR, under: X(9, F) }] }, B: { battle: ["ヴァルハラの天宝"] }, go: ["atk ゴルギー"], end: NONE, v: 1 },
  { q: 46951, t: "ヴァルハラの天宝：シャコガイルの「かわりに勝つ」は使えず、山札切れで負ける", A: { battle: [SHA], deck: X(3, F) }, B: { battle: ["ヴァルハラの天宝"] }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3"], end: LOSE, v: 1 },
  { q: 44091, t: "シャコガイル：山札3枚でも5枚引いて勝つ", A: { battle: [SHA], deck: X(3, F) }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3"], end: WIN },
  { q: 44090, t: "ドリップがいれば山札切れで負けないので、シャコガイルでも勝てない", A: { battle: [SHA, "ファビュラス一番ドリップ"], deck: X(3, F) }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3"], a: [F, F, F], end: NONE, v: 1 },
  { q: 44089, t: "シャコガイル×アモデゴラス：最後の1枚を引いていないので負け", A: { battle: [SHA], deck: X(5, F) }, B: { battle: ["魔素縫合 アモデゴラス"] }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 3"], end: LOSE },
  { q: 44088, t: "シャコガイル×ヴェール・バビロニア：2枚引いて山札が0になったら勝ち", A: { battle: [SHA, "蒼神龍ヴェール・バビロニア"], deck: X(2, F), hand: ["エナジー・ライト"] }, go: ["spell エナジー"], a: [YES, YES], end: WIN, v: 1 },
  { q: 41567, t: "ミカドレオ×シャコガイル：ターンのプレイヤーが先に勝つ", A: { battle: ["終末縫合王 ミカドレオ", ...X(3, "永遠の悪魔龍 デッド・リュウセイ")] }, B: { battle: [SHA], deck: X(5, F) }, go: NEXT, end: WIN, v: 1 },
  { q: 47354, t: "ヴォゲンム×デンジャラシス：山札が0になったら、残りの枚数は墓地に置かない", A: { battle: ["堕∞魔 ヴォゲンム", "邪闘 デンジャラシス"], deck: X(10, F) }, go: ["end"], a: [USE], end: (a, b, x) => NONE(a, b, x) && a.d.length === 5, v: 1 },
  { q: 46957, t: "運命の決闘：フェニックスがいなくなったら負けない効果もなくなる", A: { battle: ["ボルシャック・栄光・ルピア", "超神星アポロヌス・ドラゲリオン"], hand: ["運命の決闘"] }, B: { battle: [{ n: DR, st: {} }], hand: [J] }, go: ["spell 運命"], end: NONE, v: 1 },
  { q: 47921, t: "バクスザク：ガイLEGENDの直接攻撃を防いだら、ブレイクはされない", A: { battle: [DR] }, B: { battle: ["永炎の竜凰 ボルシャック・バクスザク"] }, go: [(x) => x.A.S().change("点検", (s) => { const id = s.z.battle[0], w = "wpn1", c = x.card("伝説龍剣 ガイLEGEND"); s.cards[w] = { id: w, n: c.n, c, up: true, cross: id, under: [] }; s.z.battle.push(w); }), "atk ボルシャック"], end: (a, b, x) => NONE(a, b, x) && b.s.length === 5 && has(b.m, "バクスザク"), v: 1 },
  { q: 45584, t: "ゴルドラン・ゴルギーニ：盾の中にほかのクリーチャーがなければ、アレフティナを出して勝つ", A: { battle: ["超天使 ゴルドラン・ゴルギーニ"], shield: [ARE, ...X(9, LF)], deck: X(20, LF) }, go: ["atk ゴルドラン"], a: [YES, "アレフティナ"], end: WIN, v: 1 },
  { q: 44106, t: "じーさんで山札が0になっても、アレフティナがいれば勝ち", A: { battle: [ARE], hand: ["20thSP じーさん"], deck: X(20, F) }, go: ["put じーさん"], end: WIN },
  { q: 44105, t: "相手のアレフティナ：三眼槍で置き換えても、相手が勝つ", A: { battle: [ARE], hand: ["20thSP じーさん"], deck: X(20, F) }, B: { hand: [ICHI], mana: [J, DR] }, go: ["put じーさん"], b: [USE], end: WIN, v: 1 },
  { q: 44104, t: "相手のアレフティナ（盾10）：三眼槍では防げない", A: { shield: X(10, F), hand: [ARE] }, B: { hand: [ICHI], mana: [J, DR] }, go: ["put アレフティナ"], b: [USE, USE], end: WIN, v: 1 },
  { q: 43078, t: "スペルブルー：山札の最後の1枚を唱えたら、解決の前に負け", A: { hand: ["アクア・スペルブルー／インビンシブル・オーラ"], deck: ["der'Zen Mondo／♪必殺で つわものどもが 夢の跡"], grave: X(10, F) }, go: ["put スペルブルー"], a: ["Mondo", YES], end: LOSE, v: 1 },
  { q: 43054, t: "バドフレア：山札切れは、一度置き換えても負ける", A: { battle: [DR, DR] }, B: { shield: [BADO, F, F, F, F], deck: [F], hand: [] }, go: ["atk ドラゴン", "end"], end: () => true, v: 1 },
  { q: 43043, t: "G・ブレイカー：三眼槍で負けなかった時も、攻撃の後に自分の盾をすべてブレイクする", A: { battle: ["20thSP じーさん"] }, B: { shield: 0, hand: [ICHI], mana: [J, DR] }, go: ["atk じーさん"], end: (a, b, x) => NONE(a, b, x) && a.s.length === 0, v: 1 },
  { q: 42375, t: "ℵHEAVEN：表向きのカードを含むシールドが合わせて10あれば、ターンの終わりに勝つ", A: { battle: ["白騎士の聖霊王 ℵHEAVEN"], shield: X(5, { n: F, up: 1 }) }, B: { shield: X(5, { n: F, up: 1 }) }, go: ["end"], end: WIN },
  { q: 42372, t: "シャオ・ハン：お互いの山札が2枚なら、引き分け", A: { hand: ["特級チューシ・シャオ・ハン"], deck: [F, F] }, B: { deck: [F, F] }, go: ["put シャオ・ハン"], end: () => true, v: 1 },
  { q: 42075, t: "闇王ゼーロ：最後の1枚がEXライフになっても、ブラック・ビッグバンがいるので負けない", A: { hand: ["闇王ゼーロ"], deck: X(5, F), grave: ["不死鳥縫合 ブラック・ビッグバン"] }, go: ["spell ゼーロ"], a: ["ビッグバン"], end: NONE, v: 1 },
  { q: 41756, t: "ジ・エンド・オブ・ユニバース：進化元にドルマゲドンXがあれば負ける", A: { battle: [{ n: "無限銀河ジ・エンド・オブ・ユニバース", under: [...X(9, DR), "終焉の禁断 ドルマゲドンX"] }] }, go: ["atk ユニバース"], a: [[...X(9, "ボルシャック"), "ドルマゲ"].join("+")], end: LOSE, v: 1 },
  { q: 41667, t: "アダムスキー：山札が0になるのと同時に手札に入った三眼槍で防げる", A: { battle: [{ n: "S級宇宙 アダムスキー", under: [AG] }] }, B: { shield: X(5, ICHI), deck: [F, F], mana: [J, DR] }, go: ["atk アダムスキー"], a: ["/山札|墓地/"], b: [USE], end: (a, b, x) => NONE(a, b, x) && b.d.length === 1 && b.s.length === 4, v: 1 },
  { q: 43055, t: "ドキンダムXが離れたら、アゲブロムで置き換えても負ける（44823）", A: { battle: [{ n: "炎怒の夜 アゲブロム", hy: 1 }, { n: "伝説の禁断 ドキンダムX" }], hand: ["スパイラル・ゲート"] }, go: ["spell スパイラル"], a: ["ドキンダム", YES], end: LOSE, v: 1 },
];
