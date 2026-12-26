// 残り：その他（2）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const KN = "終末縫合王 ザ＝キラー・キーナリー", OG = "魔誕の斬将オルゲイト", HC = "環嵐！ホールインワン・ヘラクレス", QX = "Q.Q.QX.／終葬 5.S.D.", ME = "秘王邪伏 メモッタ", QED = "龍V王 Q.E.D.", LF = "フェアリー・ライフ", DE = "天災 デドダム", VE = "虹速 ザ・ヴェルデ", ON = "オニカマス";
export default [
  { q: 49931, t: "メモッタ：2枚目のメモッタの「出す時」は適用されない", A: { hand: [ME], deck: [ME, F, F, F] }, go: ["put 秘王邪伏"], end: (a) => a.s.length === 6 && a.d.length === 3, v: 1 },
  { q: 49928, t: "メモッタ：Q.E.D.になっていたら、手札に戻る時にQ.E.D.の「離れた時」が使える", A: { hand: [ME, LF], deck: [QED, F, F, F, F, F, F], shield: 0 }, go: ["put 秘王邪伏", (x) => x.fx(x.A, [{ k: "pick", from: "shield", n: 1, may: false, to: "grave", f: {} }])], a: ["no", F, YES, LF], end: (a) => has(a.g, LF) && has(a.h, ME), v: 1 },
  { q: 49923, t: "メモッタ：相手にフウジン天がいたら、シールド化できずメモッタのまま", A: { hand: [ME], deck: [QED, F, F] }, B: { battle: ["鬼星の絆 フウジン天＆ライジン天"] }, go: ["put 秘王邪伏"], end: (a, b) => a.s.length === 5 && a.d.length === 3, v: 1 },
  { q: 47073, t: "キーナリーがいても、ドリーム・ドラゴンの「自分のドラゴンが出た時」は使える", A: { battle: ["ボルシャック・ドリーム・ドラゴン"], hand: ["ボルシャック・ドラゴン"] }, B: { battle: [KN, F] }, go: ["put ボルシャック・ドラゴン"], a: [F], end: (a, b) => has(b.b, "↷"), v: 1 },
  { q: 47071, t: "オルゲイト：ヘラクレスがタマシード/クリーチャーとして出たら、「出た時」を使える", A: { battle: X(4, "桜風妖精ステップル"), hand: [HC] }, B: { battle: [OG], grave: [F, F] }, go: ["put 環嵐"], a: ["/自分/"], b: [YES, "/自分/"], end: (a, b, x) => /オルゲイト/.test(x.log), v: 1 },
  { q: 47071.1, t: "オルゲイト：自然が4つなくてタマシードとして出たら、使えない", A: { hand: [HC] }, B: { battle: [OG], grave: [F, F] }, go: ["put 環嵐"], a: ["/自分/"], b: [YES, "/自分/"], end: (a, b) => b.g.length === 2, v: 1 },
  { q: 46068, t: "オルゲイト：マルル自身が2体目として出た時は使える", A: { battle: [], hand: [F, "ヨビニオン・マルル"] }, B: { battle: [OG] }, go: ["put 予言者", "put ヨビニオン"], b: [YES, "タップして"], end: (a, b) => b.h.length === 0 && b.m.length === 1, v: 1 },
  { q: 46068.1, t: "オルゲイト：マルルがいて、2体目が別なら使えない", A: { battle: ["ヨビニオン・マルル"], hand: [F, J] }, B: { battle: [OG] }, go: ["put 予言者", "put 解体"], b: [YES], end: (a, b) => b.h.length + b.m.length === 0, v: 1 },
  { q: 45566, t: "H・アルカディアス：1枚ずつ見ながら、好きなところで止められる", A: { hand: ["聖霊超王 H・アルカディアス"] }, go: ["put 聖霊超王"], a: ["/1枚引く/", "/1枚引く/", "/引かない|ここまで|やめる|終わる/"], end: (a) => a.h.length === 2, v: 1 },
  { q: 40412, t: "ネロ・グリフィス：ファンキー・ナイトメアが破壊されてもトリガー", A: { battle: ["魔光大帝ネロ・グリフィスII世", "悪魔 フッシ-1"], hand: ["デーモン・ハンド"] }, B: { battle: [J] }, go: ["b:kill 悪魔"], a: [YES, "デーモン"], end: (a) => has(a.g, "デーモン"), v: 1 },
  { q: 40411, t: "ネロ・グリフィス：アラゴナイトではトリガーしない", A: { battle: ["魔光大帝ネロ・グリフィスII世", "居合のアラゴナイト"], hand: ["デーモン・ハンド"] }, B: { battle: [J] }, go: ["b:kill 居合"], a: [YES, "デーモン"], end: (a) => has(a.h, "デーモン"), v: 1 },
  { q: 40236, t: "うしおこまる：シールドがなくても1枚引く", A: { hand: ["うしおこまる"], shield: 0 }, go: ["put うしお"], end: (a) => a.h.length === 1, v: 1 },
  { q: 40222, t: "ウルボランス：手札0枚なら1枚引く", A: { hand: ["戦霊混成 ウルボランス"] }, go: ["put 戦霊"], end: (a) => a.h.length === 1, v: 1 },
  { q: 40171, t: "エヴォ・ルピア：デドダムといっしょに愛の無限オーケストラの元にできる", A: { battle: [DE], hand: ["エヴォ・ルピア", "愛の無限オーケストラ"] }, go: ["put エヴォ"], a: ["愛の無限", "デドダム"], end: (a) => a.b.length === 1 && has(a.b, "愛の無限"), v: 1 },
  { q: 40024, t: "ゲンムエンペラーがいても、破壊されたイワシンは引ける", A: { battle: ["一なる部隊 イワシン"] }, B: { battle: ["∞龍 ゲンムエンペラー"] }, go: ["b:kill 一なる"], a: [YES], end: (a) => a.d.length === 19 && a.g.length === 2, v: 1 },
  { q: 39966, t: "ナム＝デッドマン：無色は数えず1枚", A: { battle: ["ヤッタレマン"], hand: ["邪悪の面 ナム＝デッドマン"] }, go: ["put 邪悪の面"], end: (a) => a.m.length === 1, v: 1 },
  { q: 39961, t: "銀河の伝説：リボルバーがいても、多色を見せればアンタップ", A: { hand: ["銀河の伝説", DE] }, B: { battle: ["弾丸のリュウセイ・リボルバー"] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {} }])], a: ["銀河", YES, "デドダム"], end: (a) => a.m.length === 1 && no(a.m, "↷"), v: 1 },
  { q: 39939, t: "ザブンプルがいても、G・G・Gで得るS-駆はアンタップで出る", A: { battle: ["波乗りザブンプル"], hand: ["グレイト“S-駆”", F] }, go: ["put グレイト"], end: (a) => no(a.b, "↷"), v: 1 },
  { q: 39854, t: "フッシ-1：ターンの終わりにビムナムで破壊されたら、もう出ない", A: { battle: ["悪魔 フッシ-1"], hand: [] }, B: { battle: ["凶鬼77号 ビムナム"] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {} }]), "end"], a: ["悪魔"], end: (a) => has(a.g, "フッシ") && no(a.b, "フッシ"), v: 1 },
  { q: 39792, t: "絶十：QXがいて見られないなら、裏向きのまま置く", A: { hand: ["煌メク聖戦 絶十"] }, B: { battle: [QX] }, go: ["put 煌メク"], end: (a) => a.d.length === 19 && a.s.length === 5, v: 1 },
  { q: 39767, t: "寄成ギョウがいても、ジョラゴン・ビッグ1は使える", A: { hand: ["ジョット・ガン・ジョラゴン", "ヤッタレマン"], battle: [{ n: "ジョット・ガン・ジョラゴン" }] }, B: { battle: ["The邪悪 寄成ギョウ", F] }, go: ["atk ジョット"], a: ["ヤッタレマン"], end: () => true, v: 1 },
  { q: 39743, t: "ブータン転生：破壊しないなら山札を見られない", A: { battle: [F], hand: ["ブータン転生"] }, go: ["spell ブータン"], a: ["no"], end: (a) => a.b.length === 1 && a.h.length === 0, v: 1 },
  { q: 39537, t: "バロディアス：シトで入れ替えたら、もうEXライフシールドではない", A: { hand: ["聖魔連結王 バロディアス", "夜に吹くシト"], shield: 0 }, B: { battle: [F, F, F, F] }, go: ["put 聖魔", "put 夜に吹く", "bounce 聖魔"], a: [YES], end: (a) => no(a.b, "バロディアス"), v: 1 },
  { q: 39437, t: "ジョウ骨キ：多色クリーチャー自身が破壊されたら、引けない", A: { battle: ["毘盛伽 ジョウ骨キ", DE] }, B: { battle: [F] }, go: ["b:kill 天災"], a: [YES], end: (a) => a.h.length === 0, v: 1 },
  { q: 39433, t: "暴蹴の栗鼠：ザ・ヴェルデでトリガーする", A: { battle: ["暴蹴の栗鼠"], hand: [VE] }, go: ["put 虹速"], a: [YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 39418, t: "暴歌の妖精＋コスメ：単色を置いても引ける", A: { battle: ["暴歌の妖精", "配信妖精コスメ"], hand: [F] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {} }])], a: [F], end: (a) => a.h.length === 1 && a.d.length === 19, v: 1 },
  { q: 39407, t: "黒歴史の白詩集：墓地に置いたシールドのクリーチャーを戻せる", A: { battle: [DE], hand: ["黒歴史の白詩集"], shield: [J] }, B: { battle: [F] }, go: ["spell 黒歴史"], a: ["相:クルト", J], end: (a) => has(a.h, J), v: 1 },
  { q: 39401, t: "NNYAA：手札0枚なら引けない", A: { hand: ["U・S・A・NNYAA"] }, go: ["put U・S・A"], a: [YES], end: (a) => a.h.length === 0, v: 1 },
  { q: 39337, t: "イマムーグ＋琉瑠：タップした光は、破壊されても離れてもとどまる", A: { battle: ["大審絆官 イマムーグ", "太陽の使い 琉瑠", { n: F, tap: 1 }, F, F, F] }, B: { battle: [J] }, go: ["b:kill 予言者"], end: (a) => a.b.length === 6, v: 1 },
  { q: 39323, t: "ワルスラ：オファニスで手札に戻しても「そうしたら」を解決する", A: { battle: ["ワルスラ・プリンスS", VE], hand: ["五連の精霊オファニス"], deck: [F, F, F] }, go: ["sum 五連"], a: ["五連"], end: (a) => has(a.h, "オファニス") && a.d.length === 2, v: 1 },
  { q: 39323.1, t: "ワルスラ：破壊したクリーチャーと同じ文明のクリーチャーなら、必ず出す", A: { battle: ["ワルスラ・プリンスS"], hand: ["アクア・ハルカス"], deck: ["アクア・ハルカス", F, F, F] }, go: ["sum アクア"], a: ["ワルスラ", "アクア"], end: (a) => a.b.length === 2 && a.g.length === 1, v: 1 },
  { q: 39302, t: "ドッカンデイヤー：手札に残ったキャロルではGR召喚しない", A: { hand: ["MEGATOON・ドッカンデイヤー", "夜露死苦 キャロル"], mana: ["予言者クルト", "アクア・ハルカス", "ボルシャック・ドラゴン"] }, go: ["put MEGATOON"], end: (a) => has(a.h, "キャロル"), v: 1 },
  { q: 39109, t: "わらしべドリームメイカー：自身の召喚ではトリガーしない", A: { hand: ["わらしべドリームメイカー"] }, go: ["sum わらしべ"], end: (a, b, x) => !/\+5000し/.test(x.A.S().hist.entries.map((e) => e.label || "").join()), v: 1 },
  { q: 39100, t: "獄鬼夜城の鬼タイム中のシト：見るだけ", A: { battle: ["極悪！獄鬼夜城"], hand: ["夜に吹くシト"], shield: [J] , deck: [CB, F] }, B: { shield: 2 }, go: ["put 夜に吹く"], a: [J, "入れ替える"], end: (a) => a.s.length === 1 && a.d.length === 2 && no(a.d, J), v: 1 },
  { q: 39096, t: "羊駱駝：シールドを置かなくても、マナから1枚置ける", A: { hand: ["暴座の羊駱駝"], mana: [J] }, go: ["put 暴座"], a: ["no", J], end: (a) => a.s.length === 6 && a.m.length === 0, v: 1 },
  { q: 38768, t: "ライト・ブーメラン：処理中、自身はマナにある（自身を戻せる）", A: { hand: ["ライト・ブーメラン"] }, go: ["spell ライト"], a: ["ライト"], end: (a) => has(a.h, "ライト"), v: 1 },
  { q: 38701, t: "ジョー星：ザ・ヴェルデは文明を失う", A: { battle: ["希望のジョー星", "暴蹴の栗鼠"], hand: [VE] }, go: ["put 虹速"], a: [YES], end: (a) => a.h.length === 0, v: 1 },
  { q: 38699, t: "ジョー星：多色カードはアンタップでマナに置く", A: { battle: ["希望のジョー星"], hand: [DE] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {} }])], a: [DE], end: (a) => no(a.m, "↷") && a.m.length === 1, v: 1 },
  { q: 38692, t: "黒豆だんしゃく：ウマキン（バズレンダ）では発動しない", A: { hand: ["ウマキン☆プロジェクト"], mana: 5 }, B: { battle: ["黒豆だんしゃく／白米男しゃく"] }, go: ["put ウマキン"], end: (a) => has(a.b, "ウマキン"), v: 1 },
  { q: 38674, t: "モアイランドがいても、フィオナはフィールドを出せる", A: { hand: ["森夢龍 フィオナ・フォレスト"], mana: ["希望のジョー星"] }, B: { battle: ["古代楽園モアイランド"] }, go: ["put 森夢龍"], a: ["希望"], end: (a) => has(a.b, "希望"), v: 1 },
];
