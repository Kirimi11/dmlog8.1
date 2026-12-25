// 「コスト5以下の、クリーチャーの能力と呪文の効果を無視する」（ゲンムエンペラー）・「多色ではない〜を無視する」（モモムゲン）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const G = "∞龍 ゲンムエンペラー", M = "切札電融 モモムゲン";
const alts = (x, P, n, z) => x.alt = P.S().altOptions(x.find(P, n, [z])).map((o) => `${o.key}:${o.title}`);
export default [
  { q: 34187, t: "常在：ブロッカー・一音の妖精の制限も働かない", A: { battle: [G], hand: X(2, "S・S・S") }, B: { battle: ["一音の妖精", "A・フェックス"], deck: 10 }, go: ["atk ゲンム"], b: ["フェックス", "/ブロック/"], end: (a, b) => b.s.length === 0 && b.b.length === 2 },
  { q: 34187, t: "常在：呪文を2枚唱えられる", A: { battle: [G], hand: X(2, "S・S・S") }, B: { battle: ["一音の妖精", ...X(6, F)] }, go: ["spell S・S・S", "spell S・S・S"], b: [F, "一音", F, F], end: (a, b) => has(a.g, "S・S・S", 2) && b.b.length === 3 },
  { q: 34187, t: "コスト5以下のW・ブレイカーは1枚だけブレイク", A: { battle: ["ブンブン万太郎"] }, B: { battle: [G] }, go: ["atk ブンブン"], b: ["no"], end: (a, b) => b.s.length === 4 },
  { q: 49023, t: "蛮触礼亞のB・A・D・Sは使えない", A: { battle: [G], hand: ["“必駆”蛮触礼亞"], mana: 8 }, go: [(x) => alts(x, x.A, "必駆", "hand")], end: (a, b, x) => !x.alt.some((t) => /B・A・D/.test(t)) },
  { q: 49022, t: "夢罪放免のムゲンクライムは使えない", A: { battle: [G, F, F], hand: ["夢罪放免"], mana: 8 }, go: [(x) => alts(x, x.A, "夢罪", "hand")], end: (a, b, x) => !x.alt.some((t) => /ムゲンクライム/.test(t)) },
  { q: 49024, t: "シンクロ・スパイラルの代わりのコストは使えない", A: { battle: [G, "アクア・ハルカス", "アクア・ハルカス"], hand: ["シンクロ・スパイラル"], mana: 8 }, go: [(x) => alts(x, x.A, "シンクロ", "hand")], end: (a, b, x) => x.alt.length === 0 },
  { q: 49021, t: "墓地から唱えられない（絶望と反魂と滅殺の決断）", A: { battle: [G], grave: ["絶望と反魂と滅殺の決断"], mana: 8 }, go: [(x) => alts(x, x.A, "絶望", "grave")], end: (a, b, x) => x.alt.length === 0 },
  { q: 49020, t: "魔流毒：クリーチャーは破壊されない", A: { battle: [G, "追憶人形ラビリピト"], hand: ["魔流毒"], mana: [F, F, F] }, go: ["spell 魔流毒"], end: (a) => a.b.length === 2 && a.h.length === 0 && a.m.length === 3 },
  { q: 46838, t: "A・フェックス：墓地に置かれた時は使える", A: { battle: [G], hand: [] }, B: { battle: ["A・フェックス"] }, go: ["kill フェックス"].map(() => (x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "battle", n: 1, to: "grave", f: {}, cond: "クリーチャー" }])), a: ["フェックス"], b: ["/^する/"], end: (a, b) => has(b.g, "フェックス") && b.s.length === 6 },
  { q: 46069, t: "ヨビニオン・マルル：2体目がゲンムエンペラーなら誘発しない", A: { battle: ["ヨビニオン・マルル"], hand: [F, G] }, go: ["sum 予言者", "sum ゲンム"], end: (a) => a.h.length === 0 && a.m.length === 0 },
  { q: 45898, t: "ラビリピト：召喚した時は、ゲンムエンペラーでも誘発する", A: { battle: ["追憶人形ラビリピト"], hand: [G] }, B: { hand: 3 }, go: ["sum ゲンム"], end: (a, b) => b.h.length === 0 },
  { q: 45079, t: "氷柱と炎弧の決断：もらうS・トリガーも無視される", A: { battle: [G] }, B: { shield: ["氷柱と炎弧の決断"], grave: X(2, "S・S・S") }, go: ["atk ゲンム"], b: ["/^宣言する/"], end: (a, b) => has(b.h, "氷柱") },
  { q: 49547, t: "コスト5以下の呪文のS・トリガーは唱えられず、手札に残る", A: { battle: [G] }, B: { shield: ["アポカリプス・デイ", "ドラゴンズ・サイン"], hand: ["龍風混成 ザーディクリカ"] }, go: ["atk ゲンム"], b: ["/^宣言する/", "/^宣言する/"], end: (a, b) => has(b.h, "ドラゴンズ・サイン") && b.b.length === 0 },
  { q: 49546, t: "クロック：S・トリガーで出せるが、出た時は無視される", A: { battle: [G, "闘門の精霊ウェルキウス"] }, B: { shield: ["終末の時計 ザ・クロック", F] }, go: ["atk ウェルキウス", "atk ゲンム"], b: ["/^宣言する/"], end: (a, b) => has(b.b, "クロック") && has(a.b, "↷∞龍") },
  { q: 44656, t: "ボン・キゴマイム：ウェルキウスの分だけ引く", A: { hand: ["ヘブンズ・ゲート", "闘門の精霊ウェルキウス", G] }, B: { battle: ["ボン・キゴマイム／♪やせ蛙 ラッキーナンバー ここにあり"] }, go: ["spell ヘブンズ"], a: ["ウェルキウス", "ゲンム"], b: ["/^する/", "/^する/"], end: (a, b) => has(a.b, "ゲンム") && b.h.length === 1 },
  { q: 44585, t: "ゲンムエンペラーが破壊された時、COMPLEXの「離れた時」は誘発しない", A: { battle: ["DARK MATERIAL COMPLEX", G] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {}, cond: "クリーチャー" }])], a: ["ゲンム", "/^する/"], end: (a) => has(a.g, "ゲンム") && has(a.b, "COMPLEX") && !a.b.some((n) => /\{/.test(n)) },
  { q: 44586, t: "エモーショナルが負けて離れる直前まで、ウェルキウスは無視（勝った時は誘発しない）", A: { battle: [G, "闘門の精霊ウェルキウス"] }, B: { battle: [{ n: "神聖龍 エモーショナル・ハードコア", st: { declN: "闘門の精霊ウェルキウス" } }] }, go: ["atk ゲンム"], b: ["エモーショナル", "/ブロック/"], end: (a, b) => has(b.g, "エモーショナル") && a.h.length === 0 },
  { q: 44188, t: "バンキシーの魔盤から出たゲンムエンペラーは、すぐ攻撃できず、手札にも戻らない", A: { hand: ["バンキシーの魔盤"], deck: X(12, G) }, go: ["spell バンキシー", "atk ゲンム", "end"], end: (a, b) => has(a.b, "ゲンム") && b.s.length === 5 },
  { q: 45095, t: "ドラゴンズ・サインのブロッカーは、ゲンムエンペラーがいると働かない", A: { hand: [G] }, B: { battle: [], hand: ["ドラゴンズ・サイン", "真実の名 バウライオン"], }, go: [(x) => x.B.S().change("点検", (s) => { s.tmp = [{ id: s.z.battle[0], text: "点検", kws: ["ブロッカー"], power: 0, until: "mystart", srcName: "ドラゴンズ・サイン" }]; }), "put ゲンム"], end: () => true },
  { q: 49541, t: "モモムゲン：キリモミ・ヤマアラシのスピードアタッカーは無視される", A: { hand: ["キリモミ・ヤマアラシ", M], mana: 12 }, go: ["spell キリモミ", "sum モモムゲン", "atk モモムゲン"], end: (a, b) => has(a.b, "モモムゲン") && b.s.length === 5 },
  { q: 49540, t: "モモムゲンの封印が外れる前に誘発した「出た時」は使える", A: { battle: [{ n: M, seal: [F] }], hand: ["偽りの希望 鬼丸「終斗」"] }, B: { battle: [F] }, go: ["sum 鬼丸"], a: [F], end: (a, b) => has(b.g, F) },
  { q: 44820, t: "ヤバーダン＝ロウ：ハイパーモードのパワーは残る", A: { hand: [G] }, B: { battle: [{ n: "超霊淵 ヤバーダン＝ロウ", st: { hyper: true, hy: true } }] }, go: ["put ゲンム"], end: () => true },
  { q: 43298, t: "ゲンムエンペラーがいても、手札のニンジャ・ストライクは使える", A: { battle: [G] }, B: { hand: ["光牙忍ハヤブサマル"], mana: 5 }, go: ["atk ゲンム"], b: ["/ニンジャ|召喚/"], end: (a, b) => has(b.b, "ハヤブサマル") && b.s.length === 0 },
];
