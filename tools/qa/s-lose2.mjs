// 複雑な処理：敗北・山札切れ（2）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", LF = "フェアリー・ライフ", ARE = "光霊姫アレフティナ", SHA = "水上第九院 シャコガイル", ICHI = "一王二命三眼槍", GOR = "轟䡛合体 ゴルギーオージャー", BADO = "極凰呪文「バドフレア」";
const YES = "/^する$/", USE = "/^(する|使う|表向き)/", NEXT = ["end", "b:end", "wait 3"], BACK = ["b:end", "wait 3"];
const r1 = (P) => { const r = P.S().vsResultRef.current; return !r ? "-" : r.win ? "win" : "lose"; }, R = (x) => `${r1(x.A)}/${r1(x.B)}`;
const WIN = (a, b, x) => R(x) === "win/lose", LOSE = (a, b, x) => R(x) === "lose/win", NONE = (a, b, x) => R(x) === "-/-";
const MINO = "始虹帝 ミノガミ", EQ = (P, w, n) => (x) => x[P].S().change("点検", (s) => { const id = s.z.battle.find((b) => s.cards[b].n.includes(n)), c = x.card(w), k = "wp" + n; s.cards[k] = { id: k, n: c.n, c, up: true, cross: id, under: [] }; s.z.battle.push(k); });
export default [
  { q: 39317, t: "アレフティナ：天啓がシールドに入って10枚になった瞬間に勝つ", A: { battle: [ARE, "天啓 CX-20"], shield: X(9, F), hand: ["魂と記憶の盾"] }, go: ["spell 魂と"], a: ["天啓"], end: WIN, v: 1 },
  { q: 34413, t: "ジ・エンド・オブ・ユニバース：下がGRクリーチャー10体でも勝つ", A: { battle: [{ n: "無限銀河ジ・エンド・オブ・ユニバース", under: X(10, "天啓 CX-20") }] }, go: ["atk ユニバース"], a: [X(10, "天啓").join("+")], end: WIN, v: 1 },
  { q: 34227, t: "邪王門：3枚で山札が0になったら、ウラギリダムスで山札が戻っても4枚目は置かない", A: { battle: [{ n: "大魔王 ウラギリダムス", under: X(5, F) }], hand: ["百鬼の邪王門"], deck: [J, J, J] }, go: ["spell 邪王門"], a: [J], end: (a, b, x) => NONE(a, b, x) && a.d.length === 5 && has(a.b, J), v: 1 },
  { q: 33717, t: "鬼羅丸：ガチンコで山札が0になり無敵虹帝で戻ったら、残りのガチンコもする", A: { battle: [MINO], hand: ["超絶奇跡 鬼羅丸"], deck: [DR, DR], mana: X(12, "天災 デドダム") }, B: { deck: X(10, F) }, go: ["sum 鬼羅丸"], end: (a, b, x) => NONE(a, b, x), v: 1 },
  { q: 33615, t: "ドリップがいても、ドキンダムXが離れたら負け", A: { battle: ["ファビュラス一番ドリップ", "伝説の禁断 ドキンダムX"], hand: ["スパイラル・ゲート"], deck: [] }, go: ["spell スパイラル"], a: ["ドキンダム"], end: LOSE },
  { q: 33286, t: "封印されたケンゲキオージャが墓地に置かれても勝てない", A: { battle: [{ n: "ケンゲキオージャ 〜究極火焔〜", seal: [F] }] }, B: { hand: ["デーモン・ハンド"] }, go: ["end", "wait 2", "b:spell デーモン"], end: NONE },
  { q: 33063, t: "ティーゾリス×クラッシュ覇道：追加ターンを2回", A: { battle: ["帝神龍装 ティーゾリス", { n: "勝利龍装 クラッシュ“覇道”", tap: 1 }], hand: ["デーモン・ハンド"] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {}, only: [x.find(x.A, "覇道", ["battle"])], cond: "破壊" }])], a: ["覇道"], end: () => true, v: 1 },
  { q: 37990, t: "ミステリー・キューブ：最後の1枚のミノガミが出たら、無敵虹帝が使える", A: { hand: ["ミステリー・キューブ"], deck: [MINO], mana: X(9, F) }, go: ["spell キューブ"], a: ["ミノガミ"], end: (a, b, x) => NONE(a, b, x) && has(a.b, "ミノガミ") && a.d.length >= 7, v: 1 },
  { q: 37874, t: "グランドダイス：負ける時に偶数なら負け", A: { battle: [DR] }, B: { battle: ["奇天烈X グランドダイス", "奇天烈X グランドダイス"], shield: 0, deck: X(10, "青銅の鎧／青銅の鎧").map(() => LF) }, go: ["atk ドラゴン"], end: WIN },
  { q: 37875, t: "グランドダイス：奇数なら5枚引いて負けない（2体いても1回だけ）", A: { battle: [DR] }, B: { battle: ["奇天烈X グランドダイス", "奇天烈X グランドダイス"], shield: 0, deck: X(12, J).map(() => F) }, go: ["atk ドラゴン"], end: (a, b, x) => NONE(a, b, x) && b.h.length === 5 },
  { q: 37173, t: "ヴァルハラ・グランデ：マナ武装9で、盾が0でも負けない", A: { battle: [DR] }, B: { battle: ["不敗英雄 ヴァルハラ・グランデ"], shield: 0, mana: X(9, F) }, go: ["atk ドラゴン"], end: NONE },
  { q: 37174, t: "ヴァルハラ・グランデが離れたら、山札0枚で負け", A: { battle: ["不敗英雄 ヴァルハラ・グランデ"], mana: X(9, F), deck: [], hand: ["スパイラル・ゲート"] }, go: ["spell スパイラル"], a: ["ヴァルハラ"], end: LOSE },
  { q: 37068, t: "スペルビア：相手の山札が0でも勝たず、離れたら勝つ", A: { battle: ["傲慢の悪魔龍 スペルビア"], hand: ["スパイラル・ゲート"] }, B: { deck: [F] }, go: [(x) => x.B.S().change("点検", (s) => { s.z.grave.push(...s.z.deck.splice(0)); }), "wait 2", (x) => (x.r0 = R(x)), "spell スパイラル"], a: ["スペルビア"], end: (a, b, x) => WIN(a, b, x) && x.r0 === "-/-", v: 1 },
  { q: 37067, t: "スペルビア：盾が0の相手への攻撃は何も起きない", A: { battle: ["傲慢の悪魔龍 スペルビア", DR] }, B: { shield: 0 }, go: ["atk ドラゴン"], end: NONE },
  { q: 36994, t: "ヴォスラディッシュ：山札3枚以下でも、見せるだけなら負けない", A: { hand: ["提督のマントラ ヴォスラディッシュ"], deck: [F, F] }, go: ["put ヴォスラ"], end: (a, b, x) => NONE(a, b, x) && a.d.length === 2 },
  { q: 36638, t: "iFormula X：手札10枚でターンを終えたら勝つ", A: { battle: [{ n: "偽りの名 iFormula X", tap: 1 }], hand: X(10, F) }, go: ["end"], end: WIN },
  { q: 36541, t: "ベラ：相手の山札が1枚なら、それを墓地に置かせて勝ち", A: { hand: ["腐敗麗姫ベラ"] }, B: { deck: [F] }, go: ["put ベラ"], a: [F], end: WIN, v: 1 },
  { q: 36030, t: "ブラッディ・クロス：お互い山札2枚なら、唱えた側が先に負け", A: { hand: ["ブラッディ・クロス"], deck: [F, F] }, B: { deck: [F, F] }, go: ["spell ブラッディ"], end: LOSE },
  { q: 37016, t: "ジャバジャック：山札4枚で4枚引いたら負け", A: { battle: [AG], hand: ["超閃機 ジャバジャック"], deck: X(4, F) }, go: ["put ジャバジャック"], a: ["アクア", YES], end: LOSE, v: 1 },
  { q: 36725, t: "ナムロック：山札の最後の1枚を引いたら、戻す前に負け", A: { hand: ["SL機装パワフル・ナムロック"], deck: [F] }, go: ["put ナムロック"], a: [YES, F], end: LOSE, v: 1 },
  { q: 36172, t: "サイバー・J・イレブン：水のクリーチャー11体で勝つ", A: { battle: X(10, AG), hand: ["サイバー・J・イレブン"] }, go: ["put サイバー"], a: ["サイバー"], end: WIN },
  { q: 35985, t: "ケンゲキオージャ：バトルで負けても勝てない", A: { battle: [{ n: "ケンゲキオージャ 〜究極火焔〜", tap: 1 }] }, B: { battle: ["超天使 ゴルドラン・ゴルギーニ"] }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2", "b:atk ゴルドラン > ケンゲキ"], end: NONE, v: 1 },
  { q: 35986, t: "ケンゲキオージャ：相手のクリーチャーの能力で離れたら勝つ", A: { battle: ["ケンゲキオージャ 〜究極火焔〜"] }, B: { hand: [J, "アクア・サーファー"] }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2", "b:put サーファー"], b: ["相:ケンゲキ"], end: WIN, v: 1 },
  { q: 47681, t: "ガイLEGEND：ウエポンが先に離れたら、ふつうにブレイク", A: { battle: [DR] }, B: { hand: [F], shield: 5 }, go: [EQ("A", "伝説龍剣 ガイLEGEND", "ボルシャック"), "atk ドラゴン"], end: WIN },
  { q: 47683, t: "ガイLEGEND：クリーチャーを攻撃してもふつうのバトル", A: { battle: [DR] }, B: { battle: [{ n: J, tap: 1 }] }, go: [EQ("A", "伝説龍剣 ガイLEGEND", "ボルシャック"), "atk ドラゴン > ジェニー"], end: (a, b, x) => NONE(a, b, x) && has(b.g, J) },
  { q: 33303, t: "MSLバウンサー：山札0でも自分のターン中は負けず、終わったら負け", A: { battle: ["グッド“MSL”バウンサー"], deck: [] }, go: ["wait 2", (x) => (x.r0 = R(x)), "end", "wait 3"], end: (a, b, x) => LOSE(a, b, x) && x.r0 === "-/-", v: 1 },
  { q: 39304, t: "ミノガミ：輪廻∞の途中で山札が0になったら、残りはマナに置かない", A: { battle: [MINO, "天地命動 バラギアラ／輪廻暴冥", "天地命動 バラギアラ／輪廻暴冥", "天地命動 バラギアラ／輪廻暴冥", "天地命動 バラギアラ／輪廻暴冥"], mana: X(12, "天災 デドダム"), deck: X(3, LF) }, B: { battle: [J] }, go: [(x) => x.A.S().rinneCast(x.find(x.A, "バラギアラ", ["battle"]))], a: ["A+B"], end: (a, b, x) => NONE(a, b, x) && a.d.length === 8, v: 1 },
];
