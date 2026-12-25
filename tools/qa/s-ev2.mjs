// 複雑な処理：進化・下のカード（2）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", SG = "スパイラル・ゲート", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", LIFE = "フェアリー・ライフ", RAKU = "龍脈術 落城の計", DMC = "DARK MATERIAL COMPLEX", DAM = "天災 デドダム", FUMI = "超楽識 フミビロム", ABIS = "至高の魂 アビスベル＝ジャシン帝", VERY = "魔誕の穿将ベリュガデス", NEXT = (x) => x.B.S().nextTurn();
const YES = "/^する$/";
export default [
  { q: 46839, t: "A・フェックス：進化元として墓地に置かれた時も使える", A: { battle: [{ n: "轟速 ジャ・ターボ3", under: ["A・フェックス"] }] }, B: { hand: [DH] }, go: ["b:kill ジャ・ターボ"], a: [YES], end: (a) => a.s.length === 6, v: 1 },
  { q: 46837, t: "甘くなき和を輪をもって：構成カードはまとめて上か下", A: { battle: [{ n: "轟速 ジャ・ターボ3", under: [J] }] }, B: { hand: ["♪甘くなき 和を輪をもって 甘くする"] }, go: ["b:spell ♪甘くなき"], a: ["下"], end: (a) => a.d.length === 22 && new Set([a.d[20], a.d[21]].map((x) => x)).size === 2, v: 1 },
  { q: 46835, t: "片翼の魂：NEO進化クリーチャーとして出ても、1回だけ", A: { battle: ["片翼の魂 アビスベル", J], hand: ["轟速 ジャ・ターボ3"], deck: X(10, J) }, go: ["put ジャ・ターボ"], a: ["ジェニー", YES], end: (a) => a.d.length === 8, v: 1 },
  { q: 46828, t: "タイムチェンジャー：下にカードがないNEOは選べない", A: { battle: ["轟速 ジャ・ターボ3"], hand: ["時空工兵タイムチェンジャー"], deck: [J, F, F] }, go: ["put タイムチェンジャー"], a: ["ジャ・ターボ"], end: (a) => a.d.length === 3 },
  { q: 46807, t: "DMC：下の裏向きのカードを墓地に置いて、クリーチャーなら出せる", A: { battle: [{ n: DMC, under: X(8, F).concat([{ n: DR, up: 0 }]) }] }, go: ["atk DARK"], a: [YES, "ボルシャック"], end: () => true, v: 1 },
  { q: 46531, t: "超魂X：ベリュガデスが下に2枚なら、2枚捨てさせる", A: { battle: [{ n: "轟速 ジャ・ターボ3", under: [VERY, VERY] }] }, B: { hand: 4 }, go: ["atk ジャ・ターボ"], end: (a, b) => b.g.length === 2, v: 1 },
  { q: 46529, t: "歴史ある王騎士の超魂X：使えるのは、アビスベル自身の「出た時」だけ", A: { battle: [{ n: ABIS, under: ["～歴史ある王騎士～"] }], hand: 2 }, go: ["atk 至高の魂"], a: ["/使う|^する$/"], end: (a) => a.d.length === 18 && a.g.length === 2, v: 1 },
  { q: 46528, t: "テブルカッケの上に進化したら、超魂Xでもう一度墓地から召喚できる", A: { battle: [{ n: ABIS, under: ["貴布人 テブルカッケ＝エディ"] }], grave: ["アクア・ガード"], mana: X(6, "エナジー・ライト") }, go: ["zuse アクア・ガード"], end: (a) => has(a.b, "アクア・ガード"), v: 1 },
  { q: 46521, t: "ルドルフ：墓地から、上に重ねられるG-NEOを置ける", A: { hand: ["魔光神官ルドルフ・アルカディア"], grave: ["～邪眼帝～"], deck: X(8, F) }, go: ["put ルドルフ"], a: [YES, "邪眼帝"], end: (a) => a.b.some((x) => /邪眼帝～\{魔光神官/.test(x)), v: 1 },
  { q: 46510, t: "SHIDEN-410：表向きにしたら、必ず下に置く", A: { battle: ["暴覇斬空SHIDEN-410"], deck: [J, DR, F, F] }, go: ["atk 暴覇斬空"], a: [YES], end: (a) => a.b.some((x) => /SHIDEN-410\{.*,/.test(x)), v: 1 },
  { q: 46505, t: "シャルロット：鉄装の氷騎士（NEO進化で8000）は、タップして出る", A: { hand: ["～鉄装の氷騎士～"].concat(X(7, F)), battle: ["アクア・ガード"] }, B: { battle: ["トートロット＝シャルロット"] }, go: ["put 鉄装"], a: ["アクア・ガード"], end: (a) => a.b.length === 1 && a.b[0].startsWith("↷"), v: 1 },
  { q: 46494, t: "W・ブレイカーとパワード・ブレイカーは、どちらか1つ", A: { battle: [{ n: "轟速 ジャ・ターボ3", under: ["魔誕邪脚ブレイズ・イヤリング"] }] }, go: ["atk ジャ・ターボ"], end: () => true, v: 1 },
  { q: 46492, t: "ジャストダイバーは進化しても続く", A: { hand: ["シャワ＝アガール", ABIS], battle: [] }, B: { hand: [DH, DH] }, go: ["put シャワ", "put 至高の魂", "b:kill 至高の魂"], a: ["シャワ"], end: (a) => a.b.some((x) => x.includes("至高の魂")), v: 1 },
  { q: 46491, t: "ポンポン・ルピアのマッハファイターは引き継がない", A: { hand: ["ポンポン・ルピア", "轟速 ジャ・ターボ3"] }, B: { battle: [J] }, go: ["put ポンポン", "put ジャ・ターボ", "atk ジャ・ターボ > ジェニー"], a: ["ポンポン"], end: (a, b) => has(b.b, "ジェニー"), v: 1 },
  { q: 46065, t: "立ち上がる悪魔に天使：選んだ数字のコストの物は、後から出ても、出た時は使えない", A: { battle: ["アクア・ガード"], hand: ["アクア・ハルカス"] }, B: { hand: ["♪立ち上がる 悪魔に天使 堕ちるかな"] }, go: ["b:spell ♪立ち上がる", "put アクア・ハルカス"], b: ["数:3"], end: (a) => a.d.length === 20, v: 1 },
  { q: 45789, t: "デッドダムド：タマシードの上に進化しても「クリーチャーの上に重ねた時」はトリガーしない", A: { battle: ["キリューの虹勲章"], hand: ["SSS級天災 デッドダムド"] }, B: { battle: [J] }, go: ["put デッドダムド"], a: ["キリュー"], end: (a, b) => a.b.some((x) => /デッドダムド\{キリュー/.test(x)) && has(b.b, "ジェニー"), v: 1 },
  { q: 45598, t: "ナイトメア・キリコがいる時、同名を召喚しようとできない", A: { battle: ["神歌の悪夢 ナイトメア・キリコ"], hand: ["神歌の悪夢 ナイトメア・キリコ"], mana: X(12, "エナジー・ライト") }, go: ["use ナイトメア・キリコ"], end: (a) => a.b.length === 1 && a.h.length === 1, v: 1 },
  { q: 45564, t: "フミビロム：下に置いた物の向きは引き継がない", A: { hand: [FUMI] }, B: { battle: ["同期の妖精／ド浮きの動悸", { n: J, tap: 1 }] }, go: ["put フミビロム"], a: ["同期", "ジェニー"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 45128, t: "フミビロム：下に置かれても「離れた時」はトリガーしない", A: { hand: [FUMI] }, B: { battle: ["熱愛妖精バニタス", J] }, go: ["put フミビロム"], a: ["バニタス", "ジェニー"], end: (a, b) => b.b.length === 1 && b.g.length === 0, v: 1 },
  { q: 45124, t: "進化ではないクリーチャーの下のカードは、上が離れたら墓地へ", A: { battle: [{ n: DAM, under: [J] }], hand: [RAKU] }, go: ["spell 龍脈術"], a: ["デドダム"], end: (a) => a.b.length === 0 && has(a.h, "デドダム") && has(a.g, "ジェニー") },
  { q: 45116, t: "DMC：進化元のカードが手札に戻っても、クリーチャーが離れたことにはならない", A: { battle: [DMC, { n: "SSS級天災 デッドダムド", under: [DAM] }], hand: [RAKU] }, go: ["spell 龍脈術"], a: ["デドダム"], end: (a) => has(a.h, "天災 デドダム") && a.d.length === 20 && has(a.b, "デッドダムド"), v: 1 },
  { q: 44835, t: "ハイパーモードの情報は進化しても残る。戻ったら解放のまま", A: { battle: [{ n: "蒼き王道 ドギラゴン超", hy: 1 }], hand: ["ボルシャック・モモキングNEX", RAKU], deck: X(6, F) }, go: ["put モモキングNEX", "tomana モモキングNEX"], a: ["ドギラゴン超", "モモキングNEX"], end: (a) => a.b.some((x) => x.includes("ドギラゴン超")), v: 1 },
  { q: 44316, t: "エアヴォで、DMCの下のカードを手札に戻せる", A: { battle: [{ n: DMC, under: [J, J, J] }], hand: ["堕呪 エアヴォ"] }, go: ["spell 堕呪"], a: ["ジェニー"], end: (a) => has(a.h, "ジェニー"), v: 1 },
  { q: 44118, t: "進化クリーチャーをマナに置く時、下の多色カードはタップして置く", A: { battle: [{ n: "轟速 ジャ・ターボ3", under: [DAM, J] }] }, B: { hand: ["ナチュラル・トラップ"] }, go: ["b:tomana ジャ・ターボ"], end: (a) => a.m.length === 3 && a.m.filter((x) => x[0] === "↷").length === 1 && a.m.find((x) => x[0] === "↷").includes("デドダム"), v: 1 },
  { q: 43585, t: "ヒャクメ-4を進化元に選んで、ササゲールで破壊したら、アルキングは出せない", A: { battle: ["霊宝 ヒャクメ-4"], hand: ["不敬合成王 ロマティックダム・アルキング"], grave: [J], mana: X(12, J) }, go: ["use アルキング"], end: () => true, v: 1 },
  { q: 43464, t: "クロスギアは進化しても外れない", A: { battle: [J, { n: "クイック・ディフェンス" }], hand: ["轟速 ジャ・ターボ3"] }, go: [(x) => x.A.S().change("x", (s) => { const g = s.z.battle.find((i) => s.cards[i].n.includes("クイック")), j = s.z.battle.find((i) => s.cards[i].n.includes("ジェニー")); s.cards[g] = { ...s.cards[g], cross: j }; }), "put ジャ・ターボ"], a: ["ジェニー"], end: (a, b, x) => { const s = x.A.st(), g = s.z.battle.find((i) => s.cards[i].n.includes("クイック")), t = s.z.battle.find((i) => s.cards[i].n.includes("ターボ")); return s.cards[g].cross === t; } },
  { q: 43360, t: "イザベラ：墓地が13枚ない時、選べるが相手は何もしない", A: { hand: ["深淵の襲傘 アンブレラ＝イザベラ"], grave: X(5, F) }, B: { battle: [J], hand: 3 }, go: ["put アンブレラ"], a: ["自分の墓地にあるカードを13枚"], end: (a, b) => b.b.length === 1 && b.h.length === 3 && a.g.length === 5, v: 1 },
  { q: 43338, t: "進化元のEXライフのシールドが離れた時も、アルキングはトリガーする", A: { battle: [{ n: "祝え！冥帝王 ダイジュ・ディダノス" }], hand: ["祝え！冥帝王 ダイジュ・ディダノス"] }, go: [], end: () => true },
];
