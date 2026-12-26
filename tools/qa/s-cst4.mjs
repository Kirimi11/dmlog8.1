// 残り：コストと使い方（4）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", CB = "サイバー・ブレイン", LF = "フェアリー・ライフ", ET = "エマージェンシー・タイフーン";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length, KL = "Kl'avia Tune", RD = "レディゴ・カリゾミダーマ", UM = "ウマキン☆プロジェクト", OB = "♪面白き こともなき墓地を 面白く";
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const paid = (x, n) => (x.A.paid || [])[0] === n;
export default [
  { q: 43364, t: "レディゴ：相手のKl'aviaがいても、コスト4以下のタマシードを2で使える", opt: PM, A: { battle: [RD], hand: ["電脳の海を彷徨うエレキギター"], mana: X(8, F).concat([AG]) }, B: { battle: [KL] }, go: ["use 電脳の海"], a: ["/\\(2\\)|（2）|コスト2/"], end: (a, b, x) => paid(x, 2), v: 1 },
  { q: 43363, t: "Kl'avia：バズレンダ1回追加は8＋2＝10", opt: PM, A: { hand: ["【マニフェスト】チームウェイブを救いたい【聞け】"], mana: X(11, LF) }, B: { battle: [KL] }, go: ["use 【マニ"], a: ["/バズレンダ 1回/"], end: (a, b, x) => paid(x, 10), v: 1 },
  { q: 43362, t: "Kl'avia：フランツの軽減があっても8", opt: PM, A: { battle: ["氷牙フランツI世"], hand: [DH], mana: X(9, DH) }, B: { battle: [KL] }, go: ["use デーモン"], end: (a, b, x) => paid(x, 8), v: 1 },
  { q: 43357, t: "父なるタッチダウン：効果でも、コスト5以下の呪文は使えない", A: { hand: [LF, AG] }, B: { battle: [], hand: ["超球の超人／父なるタッチダウン"] }, go: ["b:put 超球", "spell フェアリー"], end: () => true, v: 1 },
  { q: 43077, t: "夢の跡：山札5枚でメクレイドから唱えて、追加ターンを得る", A: { battle: ["drAm'n rAsh"], hand: [F, F], deck: ["der'Zen Mondo／♪必殺で つわものどもが 夢の跡", F, F, F, F] }, go: ["end", "wait 4"], a: [F + "+" + F, "Mondo", "効果 2"], end: (a, b, x) => x.A.S().vsTurn === "me", v: 1 },
  { q: 43076, t: "SC龍飛：場から唱えたチャージャーは、マナに行かない", A: { battle: ["SC龍飛→SC風流"], hand: ["ハリケーン・クロウラー／ブレイン・チャージャー"] }, go: ["sum ハリケーン"], a: ["ハリケーン", "=" + YES], end: (a) => has(a.b, "ハリケーン"), v: 1 },
  { q: 43072, t: "アプル：マナからの召喚が出せなくても、「そうしたら」のマナは増える", opt: PM, A: { battle: ["チアスカーレット アカネ"], mana: ["西南の超人／断断打つべしナウ", ...X(5, LF)] }, B: { battle: ["若き大長老 アプル"] }, go: [opt("西南", "mana"), "zuse 西南"], end: () => true, v: 1 },
  { q: 43065, t: "荒廃と豊穣：手札から唱える時は、その呪文は墓地に数えない（マナ4＋墓地4＝8）", opt: PM, A: { hand: ["荒廃と豊穣の決断"], mana: [DH, LF, LF, LF], grave: X(4, F) }, go: ["use 荒廃"], a: ["＋1", "＋1", "/^決定/"], end: (a, b, x) => paid(x, 3), v: 1 },
  { q: 43052, t: "お出ましだッチ：残り3枚を上1枚・下2枚に分けられる", A: { hand: ["レーホウ・衛・デカッチ／「暴竜爵様のお出ましだッチ!」"], deck: [DR, AG, J, BR, ...X(6, F)] }, go: ["spell レーホウ"], a: ["ボルシャック"], end: () => true, v: 1 },
  { q: 43051, t: "タクヤ：メンデルスゾーンの2枚で1回だけ", A: { hand: ["メンデルスゾーン"], deck: [DR, DR, ...X(8, F)], mana: [LF, LF] }, B: { battle: ["破壊兵タクヤ"] }, go: ["spell メンデル"], a: ["マナゾーン", LF], end: (a) => a.m.length === 3, v: 1 },
  { q: 43048, t: "直撃の極意：後でマナに置かれたクリーチャーは召喚できない", A: { hand: ["十柱の超人／直撃の極意", LF], deck: [BR, ...X(9, F)], mana: [AG] }, go: ["spell 十柱", "spell フェアリー", opt("青銅", "mana")], end: (a, b, x) => x.alt.length === 0, v: 1 },
  { q: 43048, t: "直撃の極意：その時マナにいたクリーチャーは召喚できる", A: { hand: ["十柱の超人／直撃の極意"], mana: [AG] }, go: ["spell 十柱", opt("アクア", "mana")], end: (a, b, x) => x.alt.length === 1, v: 1 },
  { q: 42992, t: "レイド・エントリー：決闘者・チャージャー（種族なし）は唱えられない", A: { hand: ["強襲竜 ボルシャック・レイダー／レイド・エントリー"], deck: X(8, "ボルシャック・ドラゴン／決闘者・チャージャー") }, go: ["spell 強襲竜"], a: ["ボルシャック・ドラゴン", "/決闘者/"], end: (a) => a.b.some((n) => n.includes("ボルシャック")), v: 1 },
  { q: 42652, t: "魂の再動：繁茂のコイン2枚は1つずつ出て、合計3枚マナへ", A: { hand: ["魂の再動"], grave: ["繁茂のコイン", "繁茂のコイン"] }, go: ["spell 魂の再動"], end: (a) => a.m.length === 3, v: 1 },
  { q: 42651, t: "アガサ：シールドから唱えた呪文は、シールドから墓地に置かれる（パーフェクト・ワールド）", A: { battle: [{ n: "星魂接続 パーフェクト・ワールド" }, "偽りの羅刹 アガサ・エルキュール"], shield: [LF, F, F] }, B: { hand: [LF], battle: [] }, go: ["b:spell フェアリー"], a: [LF], end: (a) => a.m.length === 1 && a.h.includes(LF), v: 1 },
  { q: 42648, t: "ヒャクメ：自身のササゲール4と、与えられたササゲール2で6少なく", opt: PM, A: { battle: ["星魂接続 パーフェクト・ワールド", "霊宝 ヒャクメ-4"], hand: ["頂上混成 BAKUONSOOO8th"], mana: X(9, DR).concat([F, AG]) }, go: ["use 頂上混成"], a: ["ササゲール+ササゲール"], end: (a, b, x) => paid(x, 3), v: 1 },
  { q: 42646, t: "トリノ・アトム：お清めシャラップ（呪文側）だけ使える", A: { battle: ["完全神核トリノ・アトム"], deck: ["闘争類拳嘩目 ステゴロ・カイザー／お清めシャラップ", ...X(9, F)], mana: X(6, LF) }, go: ["end", "wait 2", (x) => x.A.S().nextTurn(), "wait 3"], a: ["=" + YES, "/ステゴロ/"], end: (a) => no(a.b, "ステゴロ"), v: 1 },
  { q: 42640, t: "ジュラ＝デッドマン：グレイトフル・ベンは3文明で3少なく", opt: PM, A: { battle: ["原始龍覇 ジュラ＝デッドマン"], hand: ["砕慄接続 グレイトフル・ベン"], mana: [F, DH, LF, LF, LF, LF, LF, LF] }, go: ["use 砕慄"], end: (a, b, x) => paid(x, 5), v: 1 },
  { q: 42639, t: "有象夢造：先に出したドゥゲンダの上に、ジャリを進化できる", A: { hand: ["有象夢造", F, F], grave: ["戯具 ドゥゲンダ", "ジャリ ＜デスマ.Star＞"] }, go: ["spell 有象"], a: [F + "+" + F, "ドゥゲンダ+ジャリ", "進:ドゥゲンダ"], end: (a) => a.b.some((n) => n.startsWith("ジャリ") && n.includes("ドゥゲンダ")), v: 1 },
  { q: 42531, t: "エレキギター：山札0枚でも、引こうとして手札を捨てられる", A: { battle: ["電脳の海を彷徨うエレキギター"], hand: [LF, J] }, go: [(x) => 0, "spell フェアリー"], a: [YES, J], end: (a) => has(a.g, J), v: 1 },
  { q: 42518, t: "レディゴ：自身は2コストで召喚できない", opt: PM, A: { hand: [RD], mana: X(6, F) }, go: [opt(RD, "hand")], end: (a, b, x) => !x.alt.some((t) => /2/.test(t)), v: 1 },
  { q: 42517, t: "レディゴ：フィーバー・ナッツがいても、2のまま", opt: PM, A: { battle: [RD, "フィーバー・ナッツ"], hand: [F], mana: X(4, F) }, go: ["use 予言者"], a: ["/\\(2\\)|（2）|コスト2/"], end: (a, b, x) => paid(x, 2), v: 1 },
  { q: 42516, t: "レディゴ：バズレンダ1回追加は2＋2＝4", opt: PM, A: { battle: [RD], hand: [UM], mana: X(8, F).concat([AG, LF]) }, go: [opt(UM, "hand")], end: () => true, v: 1 },
  { q: 42508, t: "アカシック・ヴィジョン：山札の上のツインパクトは、呪文側だけ", A: { battle: ["アカシック・ヴィジョン"], deck: ["レーホウ・衛・デカッチ／「暴竜爵様のお出ましだッチ!」", ...X(9, F)] }, go: [(x) => { x.log.push("K top"); }], end: () => true, v: 1 },
  { q: 42505, t: "XENARCH：自分自身を捨てた時は戻せない", A: { hand: [ET, "死神覇王 XENARCH"] }, go: ["spell エマージェンシー"], a: ["/まとめて引く/", "XENARCH", "=" + YES], end: (a) => has(a.g, "XENARCH"), v: 1 },
  { q: 42505, t: "XENARCH：もう墓地にあれば戻せる", A: { hand: [ET, J], grave: ["死神覇王 XENARCH"] }, go: ["spell エマージェンシー"], a: ["/まとめて引く/", J, "=" + YES], end: (a) => has(a.h, "XENARCH"), v: 1 },
  { q: 42501, t: "チゼンテーナ：タマシード／クリーチャーのコストは増えない", opt: PM, A: { hand: ["邪龍 ジャブラッド"], mana: X(9, DH) }, B: { battle: ["チゼンテーナ-R10"] }, go: ["use 邪龍"], end: (a, b, x) => paid(x, 5) || paid(x, 4) || paid(x, 3), v: 1 },
  { q: 42147, t: "面白き：選んだツインパクトを、クリーチャーとしては召喚できない", A: { hand: [OB], grave: ["レーホウ・衛・デカッチ／「暴竜爵様のお出ましだッチ!」"] }, go: ["spell ♪面白き", opt("レーホウ", "grave")], a: ["レーホウ"], end: (a, b, x) => x.alt.length === 1 && /唱え/.test(x.alt[0]), v: 1 },
  { q: 42146, t: "面白き：一度唱えた呪文は、もう墓地から唱えられない", A: { hand: [OB], grave: [LF] }, go: ["spell ♪面白き", "zuse フェアリー", opt(LF, "grave")], a: [LF], end: (a, b, x) => a.m.length === 1 && x.alt.length === 0, v: 1 },
  { q: 42364, t: "サイクルペディア2体：1つの呪文には1体分だけ（唱えた後は山札の下）", A: { battle: ["龍素記号wD サイクルペディア", "龍素記号wD サイクルペディア"], hand: [LF] }, go: ["spell フェアリー"], a: ["=" + LF, "=" + LF], end: (a) => a.m.length === 2, v: 1 },
  { q: 42134, t: "ゲンム：ウマキンは能力が無視されて、パワー0で墓地へ", opt: PM, A: { hand: [UM], mana: X(8, AG).concat([LF]) }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: ["use ウマキン"], a: ["/バズレンダ 1回/"], end: (a) => has(a.g, "ウマキン"), v: 1 },
  { q: 42509, t: "氷駆の妖精：コスト3のクリーチャーは、マナ2枚で召喚できる", opt: PM, A: { battle: ["氷駆の妖精", BR, BR, BR, BR], hand: [BR], mana: X(2, LF) }, go: ["use 青銅"], end: (a) => has(a.b, BR, 5) && tp(a) >= 2, v: 1 },
];
