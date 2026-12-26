// 残り：コストと使い方（8）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", CB = "サイバー・ブレイン", LF = "フェアリー・ライフ", ET = "エマージェンシー・タイフーン";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length, KL = "Kl'avia Tune", RD = "レディゴ・カリゾミダーマ", UM = "ウマキン☆プロジェクト", OB = "♪面白き こともなき墓地を 面白く";
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const paid = (x, n) => (x.A.paid || [])[0] === n;
const HY = "文藍月 Drache der'Zen", SK = "煌風逆夢 サヴェスヴァーク", BK = "頂上混成 BAKUONSOOO8th", KB = "天翼 クリティブ-1", SI = "試算の妖精";
const mf = (x, id) => !!x.A.S().canAttack(id);
const BC = "凶戦士ブレイズ・クロー", DL = "邪帝縫合王 ザ＝デッドルナ", BG = "天地命動 バラギアラ／輪廻暴冥", AP = "アカシック・パラレル", ZD = "龍風混成 ザーディクリカ", KB2 = "かぼちゃうちゃうちゃう", VZ = "Volzeos-Balamord", K1 = "新世界王の権威", K2 = "新世界王の思想", K3 = "新世界王の闘気", CA = "天災 デドダム", ZE = "「絶対の楯騎士」", JU = "聖霊左神ジャスティス", ZB = "邪眼の祈祷師ザビ・ミラIV世";
const BRK = "ブレイン珊瑚の仙樹", KR = "計略の手／陰謀の手", OPT0 = (x) => paid(x, 0);
export default [
  { q: 40935, t: "デッドルナ：《バラギアラ》を召喚する時は、自然の分だけ安い", opt: PM, A: { battle: [DL], hand: [BG], mana: X(12, CA) }, go: ["use 天地命動"], a: ["召喚する"], end: () => true, v: 1 },
  { q: 40934, t: "デッドルナ：輪廻∞で唱える時も、呪文側の文明の分だけ安い", opt: PM, A: { battle: [DL, BG], mana: X(12, CA) }, go: [(x) => x.A.S().useAny(x.find(x.A, "バラギアラ", ["battle"]))], end: () => true, v: 1 },
  { q: 40903, t: "パラレル→ジャバランガ：破壊された時、コスト8の闇を出せる", A: { battle: [AP], grave: ["復活の祈祷師ザビ・ミラ", "アビスベル＝ジャシン帝"] }, B: { battle: ["凶鬼07号 ジャバランガ"], hand: [DH] }, go: [(x) => x.A.S().nextTurn(), "wait 3", "b:spell デーモン"], a: ["ジャバランガ", "ザビ・ミラ"], b: ["ジャバランガ"], end: (a) => has(a.b, "ザビ・ミラ"), v: 1 },
  { q: 40888, t: "パラレル→デドダム：コロッサス・ブースターでパワー7000（7000と相打ち）", A: { battle: [AP], hand: ["コロッサス・ブースター"] }, B: { battle: [CA, { n: "始祖目 フェニクドラ", tap: 1 }] }, go: [(x) => x.A.S().nextTurn(), "wait 3", "spell コロッサス", "atk 天災 > フェニクドラ"], a: ["デドダム", "デドダム"], end: (a, b) => a.b.length === 0 && b.b.length === 1, v: 1 },
  { q: 40881, t: "フランツI世4体：キッカーのウルザの激怒は、12−4＝8", opt: PM, A: { battle: X(4, "氷牙フランツI世"), hand: ["ウルザの激怒"], mana: X(12, BC) }, B: { battle: [J] }, go: ["use ウルザ"], a: [J, "=" + X(5, "凶戦士").join("+")], end: (a) => tp(a) === 8, v: 1 },
  { q: 40880, t: "ザーディクリカから唱えるウルザの激怒：キッカーは使えない", opt: PM, A: { hand: [ZD, "ウルザの激怒"], mana: X(12, BC) }, B: { battle: [J] }, go: ["put 龍風"], a: ["ウルザ", J, "=/キッカー/"], end: (a, b) => b.s.length === 5, v: 1 },
  { q: 40879, t: "ザーディクリカから唱えるフューチャー・スクラッパー：タップは0枚", A: { hand: [ZD, "フューチャー・スクラッパー"], mana: X(6, BC) }, B: { battle: [AG] }, go: ["put 龍風"], a: ["スクラッパー"], end: (a, b) => b.b.length === 1 && tp(a) === 0, v: 1 },
  { q: 40878, t: "ザーディクリカから唱える地震：効果でマナをタップできる", A: { hand: [ZD, "地震"], mana: X(4, BC) }, B: { battle: [J] }, go: ["put 龍風"], a: ["地震", "凶戦士+凶戦士"], end: (a, b) => b.b.length === 0 && tp(a) === 2, v: 1 },
  { q: 40870, t: "オリオティス：パラレルが別のクリーチャーになっても、山札の下へ", A: { hand: ["ヘブンズ・フォース", AP], mana: 2 }, B: { battle: ["制御の翼 オリオティス"] }, go: ["spell ヘブンズ・フォース"], a: [AP, "オリオティス"], end: (a) => a.b.length === 0 && a.g.length === 1, v: 1 },
  { q: 40859, t: "偽ナンバーナインがいる時のフューチャー・ブレイン：呪文は選べず、1枚引く", A: { battle: ["偽Re：の王 ナンバーナイン"], hand: ["フューチャー・ブレイン"] }, B: { hand: [LF] }, go: ["spell フューチャー"], end: (a, b) => b.h.length === 2, v: 1 },
  { q: 40852, t: "ザーディクリカから唱える計略の手：ワンダブルはできない", A: { hand: [ZD, KR] }, B: { battle: [J], hand: 2 }, go: ["put 龍風"], a: ["計略", "=/ワンダブル/"], end: () => true, v: 1 },
  { q: 40850, t: "ワンダブル：呪文を2回唱えたことになる（パワーロビンも2回）", opt: PM, A: { battle: ["終絶電融 パワーロビン"], hand: [KR], mana: X(6, CA) }, B: { battle: [J, DR], hand: 2 }, go: ["use 計略"], a: ["/ワンダブル/", J, "引く", "引く"], end: (a) => a.h.length === 2, v: 1 },
  { q: 40846, t: "飛びかかるジャガー：アンタップした後に1マナ払う", opt: PM, A: { battle: [{ n: "飛びかかるジャガー", sick: 1 }], mana: [{ n: BR, tap: 1 }] }, go: [(x) => x.A.S().nextTurn(), "wait 2"], a: [YES], end: () => true, v: 1 },
  { q: 40834, t: "クリスド：「自分の手札」は、クリスドを出している側（5枚なら4以下が唱えられない）", A: { battle: ["海龍神クリスド"], hand: 5 }, B: { hand: [LF] }, go: [(x) => { x.r = x.B.S().blockedBy(x.card(LF), "spell"); }], end: (a, b, x) => !!x.r },
  { q: 40785, t: "キクチ＋鼓動する石版：マナは増えず、パワーも上がらない", A: { battle: [J], hand: ["鼓動する石版"], deck: X(8, DR) }, B: { battle: ["デュエマの鬼！キクチ師範代"] }, go: ["spell 鼓動"], end: (a) => a.m.length === 0, v: 1 },
  { q: 40776, t: "フェアリー・ギフト：G・ゼロで召喚した分で使い切る", opt: PM, A: { hand: ["フェアリー・ギフト", "魔光騎聖ブラッディ・シャドウ", J], mana: X(8, CA) }, go: ["use フェアリー・ギフト", "use 魔光", "use 解体"], a: ["/G・ゼロ/"], end: (a, b, x) => x.A.paid[x.A.paid.length - 1] === 4, v: 1 },
  { q: 40683, t: "ミケラトレス：タップしているクリーチャーも選べる", A: { battle: ["終刃混成 ミケラトレス"], hand: [LF] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["spell フェアリー"], a: [J], end: () => true, v: 1 },
  { q: 40670, t: "アクターシャ：まとめて捨てた呪文は、1枚だけ唱えられる", A: { battle: ["闘魂混成 エンペラー・アクターシャ"], hand: ["ストリーミング・Re：チューター", "冬の日スパイラル"] }, B: { battle: [J], hand: ["ロスト・Re：ソウル"] }, go: ["b:spell ロスト"], a: ["冬の日", "冬の日", J], end: () => true, v: 1 },
  { q: 40663, t: "オリジナルフィナーレ：マイナスは解決した時のマナの枚数で決まる", A: { hand: ["終末王秘伝オリジナルフィナーレ", LF], mana: 8, deck: X(12, F) }, B: { battle: ["海龍神クリスド"] }, go: ["spell 終末王", "spell フェアリー"], a: [F, F, "クリスド"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 40657, t: "かぼちゃうちゃうちゃう：墓地からムゲンクライムの召喚はできるが、出ない", opt: PM, A: { battle: X(4, J), grave: ["∞龍 ゲンムエンペラー"], mana: X(4, J) }, B: { battle: [KB2] }, go: [opt("ゲンム", "grave"), "zuse ∞龍"], a: ["ジェニー+ジェニー+ジェニー+ジェニー"], end: (a) => has(a.g, "ゲンム"), v: 1 },
  { q: 40656, t: "かぼちゃうちゃうちゃう：墓地から《夢幻の無》は唱えられない", opt: PM, A: { battle: X(4, J), grave: ["夢幻の無"], mana: X(4, J) }, B: { battle: [KB2] }, go: [opt("夢幻", "grave"), "zuse 夢幻"], end: (a) => tp(a) === 0 && a.b.every((n) => !n.startsWith("↷")), v: 1 },
  { q: 40648, t: "コートニー：闇のカードを置いても、火の子祭は手札に戻る", A: { battle: ["薫風妖精Re：コートニー"], hand: ["フェアリーの火の子祭"], deck: X(8, J) }, go: ["spell フェアリーの火の子祭"], a: [J], end: (a) => has(a.h, "火の子祭"), v: 1 },
  { q: 40645, t: "かぼちゃうちゃうちゃう：海龍神の魔風は手札に戻る", A: { hand: ["海龍神の魔風", F, F], deck: X(8, BR) }, B: { battle: [KB2] }, go: ["spell 海龍神"], end: () => true, v: 1 },
  { q: 40642, t: "タギャースツ＋英知と追撃：タギャースツと、ほかの1体を選ぶ", A: { hand: ["英知と追撃の宝剣"] }, B: { battle: ["歓楽のタギャースツ", J, DR] }, go: ["spell 英知"], a: ["タギャースツ+ジェニー"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 40637, t: "Disパイロン：先に2枚引いてから、1枚捨てられる", A: { hand: ["Disパイロン"], mana: X(4, CA) }, go: ["put Dis"], a: ["2枚引く"], end: () => true, v: 1 },
  { q: 40634, t: "天使と悪魔の墳墓：名前が完全に同じでなければ、破壊しない", A: { hand: ["天使と悪魔の墳墓"] }, B: { battle: ["「正義星帝」", "「正義星帝」 ＜鬼羅.Star＞"] }, go: ["spell 天使"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 40616, t: "Volzeos-Balamord：マナの3枚のキング・セルからも支払える", opt: PM, A: { hyper: [VZ], mana: [K1, K2, K3, ...X(6, CA)] }, go: [opt("Volzeos", "hyper"), "zuse Volzeos"], end: (a) => has(a.b, "Volzeos"), v: 1 },
  { q: 40615, t: "とこしえの超人：手札とマナのセルで召喚しても、3枚ともマナへ", opt: PM, A: { hyper: [VZ], hand: [K3], mana: [K1, K2, ...X(8, CA)] }, B: { battle: ["とこしえの超人"] }, go: ["zuse Volzeos"], end: (a) => no(a.b, "Volzeos") && has(a.m, "新世界王", 3), v: 1 },
  { q: 40612, t: "テック団の波壊Go！：エクストラEXライフを1つ使って、残る", A: { hand: ["テック団の波壊Go！"] }, B: { hyper: [VZ], hand: [K1, K2, K3], mana: X(9, CA) }, go: [(x) => { const id = x.B.st().z.hyper[0], o = x.B.S().zoneOpts(id, "hyper"); x.log.push("O " + o.map((y) => y.title).join("|")); o[0] && o[0].run(); }, "wait 3", "spell テック団"], a: ["コスト5以下"], end: (a, b) => has(b.b, "Volzeos") && b.s.length === 6 && b.h.length === 0, v: 1 },
  { q: 40606, t: "グレイトフル・ベン：マナの《絶対の楯騎士》を、ギャラクシールドで置ける", opt: PM, A: { battle: ["砕慄接続 グレイトフル・ベン"], mana: [ZE, ...X(8, CA), F] }, go: [opt(ZE, "mana")], end: (a, b, x) => x.alt.some((y) => /ギャラクシールド/.test(y)), v: 1 },
  { q: 40596, t: "寄成ギョウ：ブロッカー2体が出てから、「出た時」を相手が使う", A: { hand: ["ヘブンズ・ゲート", ZE, ZE] }, B: { battle: ["The邪悪 寄成ギョウ"] }, go: ["spell ヘブンズ"], a: ["楯騎士+楯騎士"], end: () => true, v: 1 },
  { q: 40592, t: "生魂転霊：《ザ・ヴェルデ》を破壊すれば5枚", A: { battle: ["虹速 ザ・ヴェルデ"], hand: ["生魂転霊"] }, go: ["spell 生魂"], a: ["ヴェルデ"], end: (a) => a.m.length === 5, v: 1 },
  { q: 40586, t: "Volzeos-Balamord：ササゲールで安くできる", opt: PM, A: { battle: ["無頼 ブロンズ-1"], hyper: [VZ], mana: [K1, K2, K3, ...X(5, CA)] }, go: ["zuse Volzeos"], a: ["/ササゲール/", "のササゲール"], end: (a) => has(a.b, "Volzeos"), v: 1 },
  { q: 40543, t: "セガーレ＋Yamata：マナ8枚からコスト8は出せない", A: { battle: ["八頭竜 ACE-Yamata／神秘の宝剣"], mana: ["神歌の歌姫 アマテラス・キリコ", ...X(7, F)] }, B: { battle: ["ベイB セガーレ", { n: J, tap: 1 }] }, go: ["atk 八頭竜 > 解体"], a: ["アマテラス"], end: (a) => no(a.b, "アマテラス"), v: 1 },
  { q: 40530, t: "ワルド・ブラッキオ：蒼龍の大地で出した《アイ・チョイス》の「出た時」は使えない", A: { hand: ["蒼龍の大地"], mana: ["Disアイ・チョイス", DH, ...X(8, F)] }, B: { battle: ["界王類絶対目 ワルド・ブラッキオ"] }, go: ["spell 蒼龍"], a: ["チョイス", "ブラッキオ"], end: (a, b) => has(a.m, DH), v: 1 },
  { q: 40499, t: "ヒラメキ・プログラム：《スペルサイクリカ》が手札に戻っても、コスト8を探せる", A: { battle: ["龍素記号Sr スペルサイクリカ"], hand: ["ヒラメキ・プログラム"], deck: [F, F, ZE, ...X(8, F)] }, go: ["spell ヒラメキ"], a: ["スペル", "楯騎士"], end: (a) => has(a.b, "楯騎士"), v: 1 },
  { q: 40498, t: "ミッツァイル：エスケープで残っても、破壊した数に入る（9−4＝5）", opt: PM, A: { battle: ["ナゾの光・リリアング", J], hand: ["BAKUOOON・ミッツァイル"], mana: X(5, BC) }, go: ["use BAKU"], a: ["リリアング+ジェニー"], end: (a, b, x) => paid(x, 5), v: 1 },
  { q: 40492, t: "ジャスティス→エナジー・Re:ライト：見ている残りではなく、6・7枚目を引く", A: { hand: [JU], deck: ["エナジー・Re：ライト", J, J, J, J, DR, DR, F, F] }, go: ["put 聖霊左神"], a: ["エナジー", "/まとめて引く/"], end: (a) => has(a.h, DR, 2), v: 1 },
  { q: 40439, t: "ジャスティス→ローリング・ストーム：6〜8枚目を墓地へ", A: { hand: [JU], deck: ["ライク・ア・ローリング・ストーム", J, J, J, J, DR, DR, DR, F] }, go: ["put 聖霊左神"], a: ["ローリング", DR], end: (a) => has(a.g, DR, 2) && has(a.h, DR), v: 1 },
  { q: 40438, t: "ジャスティス→ミステリー・キューブ：残りの4枚は混ざらない", A: { hand: [JU], deck: ["ミステリー・キューブ", J, J, J, J, DR, DR, DR] }, go: ["put 聖霊左神"], a: ["キューブ", DR], end: (a) => has(a.b, DR), v: 1 },
  { q: 40491, t: "天上天下双極∞→ネオ・ブレイン：4・5枚目を引く", A: { hand: ["天上天下双極∞"], deck: ["叡智の聖騎士 スクアーロ／エナジー・ライト", J, J, DR, DR, F, F] }, go: ["spell 天上"], a: ["スクアーロ", "/まとめて引く/"], end: (a) => has(a.h, DR, 2), v: 1 },
  { q: 40464, t: "赤い稲妻 テスタ・ロッサ＋ガチャンコ ガチロボ：3体とも置き換わる", A: { hand: ["ガチャンコ ガチロボ"], deck: X(8, J) }, B: { battle: ["赤い稲妻 テスタ・ロッサ"] }, go: ["sum ガチャンコ"], end: () => true, v: 1 },
  { q: 40464, t: "無双の縛り 達閃＋ガチャンコ ガチロボ：1体だけ出る（ガチロボ自身が1体目）", A: { hand: ["ガチャンコ ガチロボ"], deck: X(8, J) }, B: { battle: ["無双の縛り 達閃／パシフィック・スパーク"] }, go: ["sum ガチャンコ"], end: (a) => a.b.length === 1, v: 1 },
  { q: 40458, t: "ザハ・エルハ＋オールデリート：シールドは離れない", A: { battle: [J, "極幻空 ザハ・エルハ"], hand: ["オールデリート"] }, go: ["spell オールデリート"], end: (a) => a.s.length === 5 },
  { q: 40456, t: "オールデリート：パラノーマルは、墓地かシールドかを選べる", A: { battle: [J, "極幻空 ザハ・エルハ"], shield: [{ n: "凄惨なる牙 パラノーマル", up: 1 }, F] }, B: { hand: ["オールデリート"] }, go: ["b:spell オールデリート"], end: () => true, v: 1 },
  { q: 40454, t: "ザビ・ミラIV世：選択肢は先に全部選ぶ", A: { battle: [F, F, F], hand: [ZB], grave: [BR] }, B: { hand: 4 }, go: ["put 邪眼の祈祷師"], a: ["予言者+予言者+予言者", "1枚引く", "1枚引く", "コスト4", "青銅"], end: () => true, v: 1 },
  { q: 40446, t: "バイラス・カースド：サイバー・I・チョイスで《デーモン・ハンド》は使える", A: { hand: ["サイバー・I・チョイス", DH] }, B: { battle: [{ n: "超神龍バイラス・カースド", tap: 1 }] }, go: ["put サイバー"], a: ["デーモン", "バイラス"], end: (a, b) => has(a.g, DH), v: 1 },
];
