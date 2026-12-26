// 残り：コストと使い方（10）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", CB = "サイバー・ブレイン", LF = "フェアリー・ライフ", BC = "凶戦士ブレイズ・クロー", CA = "天災 デドダム";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length, paid = (x, n, i = 0) => (x.A.paid || [])[i] === n;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const KD = "バリバリ・ケドケド", MU = "夢幻の無", LB = "ライト・ブーメラン", KV = "不夜城艦 クランヴィア", LL = "ナゾの光・リリアング", TK = "テック団の波壊Go！", DD = "氷結龍 ダイヤモンド・クレバス", GG = "銀河の伝説", KT = "劇場戦艦 カァテンコヲル", TJ = "トムのゼリー", MX = "水の魔術師マジックス";
export default [
  { q: 39403, t: "スペル・デル・フィンがいても、銀河の伝説の「置いた時」は使える", A: { hand: [BR, "龍風混成 ザーディクリカ"], deck: [GG, J] }, B: { battle: ["光神龍スペル・デル・フィン"] }, go: ["put 青銅"], a: ["ザーディクリカ"], end: (a) => a.m.includes(GG), v: 1 },
  { q: 39398, t: "ウェイブの伝説：ケドケドがいると、マナに置くことを選んで残せる", A: { hand: ["ウェイブの伝説"] }, B: { battle: [KD] }, go: ["spell ウェイブ"], a: [KD], b: ["マナ"], end: (a, b) => has(b.b, KD), v: 1 },
  { q: 39397, t: "鬼札の伝説：シールドがなくても、2体まで戻せる", A: { hand: ["鬼札の伝説"], grave: [J, J], shield: 0 }, go: ["spell 鬼札の伝説"], a: [J + "+" + J], end: (a) => has(a.h, J, 2), v: 1 },
  { q: 39390, t: "カァテンコヲル：カリヤドネ（呪文側は光）は選べない", A: { hand: [KT, "魔導管理室 カリヤドネ／ハーミット・サークル", F, F] }, go: ["put 劇場戦艦"], a: ["カリヤドネ"], end: (a) => no(a.b, "カリヤドネ"), v: 1 },
  { q: 39389, t: "カァテンコヲル：バラギアラ（呪文側コスト3の火）を、クリーチャーとして召喚できる", A: { hand: [KT, "天地命動 バラギアラ／輪廻暴炎", F, F] }, go: ["put 劇場戦艦"], a: ["バラギアラ", "（クリーチャー）を出す"], end: (a) => has(a.b, "バラギアラ"), v: 1 },
  { q: 39386, t: "ソーシャル・マニフェストII世：1枚置いて1枚唱える、を繰り返す", opt: PM, A: { hand: ["ソーシャル・マニフェストII世"], mana: X(10, CA), deck: [LF, LF, F, F, F, F] }, go: ["use ソーシャル"], a: ["/1回追加/", LF, LF], end: () => true, v: 1 },
  { q: 39340, t: "スマントガワ：2体戻しても、「離れた時」で引いた呪文は唱えられない", A: { battle: ["名探偵 スマントガワ", TJ, TJ], deck: [LF, LF, F, F, F, F] }, go: ["atk 名探偵"], a: [TJ, TJ], end: () => true, v: 1 },
  { q: 39334, t: "Code：1059 があっても、レクタ・アイニーの G・ゼロは使える", opt: PM, A: { battle: [DR, "Code：1059"], hand: ["レクタ・アイニー"], mana: X(3, CA) }, go: [opt("レクタ", "hand")], end: (a, b, x) => x.alt.some((y) => /G・ゼロ/.test(y)), v: 1 },
  { q: 39313, t: "オールデリート：Wave All ウェイボールの「唱えた時」は、解決した後に GR召喚", A: { battle: ["Wave All ウェイボール"], hand: ["オールデリート"], gr: X(3, "全能ゼンノー") }, go: ["spell オールデリート"], end: () => true, v: 1 },
  { q: 39308, t: "ミッツァイル：ラビリピトを破壊して召喚しても、捨てさせない", opt: PM, A: { battle: ["追憶人形ラビリピト", F], hand: ["BAKUOOON・ミッツァイル"], mana: X(9, BC) }, B: { hand: 3 }, go: ["use BAKU"], a: ["ラビリピト"], end: (a, b) => b.h.length === 3, v: 1 },
  { q: 39161, t: "夢幻の無：相手がとばすことを選んだら、クリーチャーは出せない", A: { hand: [MU, J] }, go: ["spell 夢幻"], b: ["/とばす$/"], a: [J], end: (a) => a.b.length === 0, v: 1 },
  { q: 39136, t: "夢罪放免：お騒がせチューザをタップしてムゲンクライムで唱えても、解決できる", opt: PM, A: { battle: ["お騒がせチューザ", F], hand: ["夢罪放免"], mana: X(3, CA) }, B: { battle: [J] }, go: ["use 夢罪"], a: ["/ムゲンクライム/", "チューザ+予言者"], end: (a) => tp(a) === 2 && a.h.length === 0 && a.g.length === 0, v: 1 },
  { q: 39102, t: "「伝説のサイバーパワー！」：手札がなくても3枚引ける", A: { hand: ["「伝説のサイバーパワー！」"] }, go: ["spell 「伝説"], end: (a) => a.h.length === 3, v: 1 },
  { q: 39095, t: "鬼暴崩：エスケープで合計6つになったら、鬼タイムでもう一度リリアングを選べる", A: { hand: ["死の鬼術 鬼暴崩"], shield: 3 }, B: { battle: [LL], shield: 4 }, go: ["spell 死の鬼術"], a: [LL, LL], b: ["/手札に加える|使う|する/", "no"], end: () => true, v: 1 },
  { q: 39092, t: "ゴリミング・トラップ：ケドケドはマナに置かれない", A: { hand: ["ゴリミング・トラップ"] }, B: { battle: [KD] }, go: ["spell ゴリミング"], a: [KD], end: (a, b) => has(b.b, KD), v: 1 },
  { q: 39089, t: "ケドケドがいても、ギガンディダノスのフシギバースは使える", opt: PM, A: { battle: [KD], grave: ["大樹王 ギガンディダノス"], mana: X(12, CA) }, go: ["zuse 大樹王"], a: [KD], end: (a) => has(a.b, "ギガンディダノス") && has(a.b, KD), v: 1 },
  { q: 39077, t: "ザハ・エルハ＋それはラグナロク：シールドは1つだけ増える", A: { battle: ["極幻空 ザハ・エルハ"], hand: ["黙示録、それはラグナロク"], shield: 3 }, go: ["spell 黙示録"], a: ["/決定|全部|すべて/"], end: (a) => a.s.length === 4, v: 1 },
  { q: 39068, t: "死刀露：破壊できなければ、墓地から出せない", A: { hand: ["終の鬼術 死刀露"], grave: [BC] }, go: ["spell 終の鬼術"], a: [BC], end: (a) => a.b.length === 0, v: 1 },
  { q: 38773, t: "クランヴィアがいても、ライト・ブーメランはマナにある", A: { battle: [KV], hand: [LB], mana: [F] }, go: ["spell ライト"], a: [F], end: (a) => has(a.m, LB) && has(a.h, F), v: 1 },
  { q: 38772, t: "目的不明の作戦で唱えたライト・ブーメランは、マナにある", A: { hand: ["目的不明の作戦"], grave: [LB], mana: [F] }, go: ["spell 目的不明"], a: [LB, F], end: (a) => has(a.m, LB) && has(a.h, F), v: 1 },
  { q: 38771, t: "リアリティ・ヴォイドの後のライト・ブーメラン：マナに置けず、墓地にある", A: { hand: [LB], mana: [F] }, B: { hand: ["リアリティ・ヴォイド"] }, go: ["b:spell リアリティ", "spell ライト"], a: [F], end: () => true, v: 1 },
  { q: 38769, t: "ライト・ブーメラン自身を手札に戻せる", A: { hand: [LB], mana: [F] }, go: ["spell ライト"], a: [LB], end: (a) => has(a.h, LB), v: 1 },
  { q: 38747, t: "コッコ・ルピア：ゲンムエンペラーのムゲンクライムも安くなる", opt: PM, A: { battle: ["コッコ・ルピア", "コッコ・ルピア", F, F], hand: ["幻龍 ゲンムエンペラー"], mana: X(4, CA) }, go: [opt("幻龍", "hand"), "use 幻龍"], a: ["/ムゲンクライム/", "コッコ+コッコ+予言者+予言者"], end: () => true, v: 1 },
  { q: 38744, t: "リロード・チャージャー：手札0枚なら引けない", A: { hand: ["リロード・チャージャー"] }, go: ["spell リロード"], end: (a) => a.h.length === 0 && a.m.length === 1, v: 1 },
  { q: 38688, t: "ポクチンちん：妖精のプレリュードでコスト0の召喚は、山札の下へ", opt: PM, A: { hand: ["透明妖精リリン／妖精のプレリュード", "The チュルチュルズ"], mana: X(12, CA) }, B: { battle: ["ポクチンちん"] }, go: [(x) => x.A.S().useAny(x.find(x.A, "透明妖精", ["hand"])), "use The チュル"], a: ["/唱えるコスト/"], end: (a) => no(a.b, "チュル") && tp(a) === 3, v: 1 },
  { q: 38684, t: "断罪スル雷面ノ裁キ：クレバスの下のカードは、全部手札へ", A: { hand: ["断罪スル雷面ノ裁キ"] }, B: { battle: [{ n: DD, under: [F, F, F] }] }, go: ["spell 断罪スル"], a: ["ダイヤモンド", "~1"], end: (a, b) => b.h.length === 3, v: 1 },
  { q: 38635, t: "仲良しビーム：後から出たクリーチャーは影響を受けない", A: { hand: ["綺羅王女プリン／ハンター☆エイリアン仲良しビーム"] }, B: { hand: ["ヘブンズ・フォース", BC], battle: [J] }, go: ["spell 綺羅王女", "b:spell ヘブンズ"], b: [BC], end: () => true, v: 1 },
  { q: 38624, t: "妖精リリンがいる時の妖精のプレリュード：コスト5は1で召喚", opt: PM, A: { battle: ["透明妖精リリン／妖精のプレリュード"], hand: ["透明妖精リリン／妖精のプレリュード", "The チュルチュルズ"], mana: X(9, CA) }, go: [(x) => x.A.S().useAny(x.find(x.A, "透明妖精", ["hand"])), "use The チュル"], a: ["/唱えるコスト/"], end: (a) => has(a.b, "チュル") && tp(a) === 4, v: 1 },
  { q: 38582, t: "マジックス2体：それぞれ3回使えば、呪文も2回唱えられる", opt: PM, A: { hand: [MX, MX], grave: [LF, LF, LF, LF, LF, LF], mana: X(20, CA) }, go: ["use 水の魔術師", "use 水の魔術師"], a: ["/2回追加/", LF, LF, LF, LF, "/2回追加/", LF, LF, LF, LF], end: (a) => a.m.length === 22, v: 1 },
  { q: 38760, t: "テック団：ゼンノーに付いたド・ラガンザークも手札へ", A: { hand: [TK] }, B: { battle: ["全能ゼンノー", "大卍罪 ド・ラガンザーク 卍"] }, go: [(x) => x.B.S().change("点検", (s) => { const [g, a] = s.z.battle; s.cards[a] = { ...s.cards[a], aura: g }; }), "wait 2", "spell テック団"], a: ["コスト5以下"], end: (a, b) => has(b.h, "ガンザーク") && b.b.length === 0, v: 1 },
  { q: 38719, t: "アナリス：能力が2回働いても、破壊できるのは1回だけ", A: { hand: ["電脳鎧冑アナリス"] }, go: ["put 電脳"], a: [YES, "マナ"], end: (a) => a.m.length === 1 && has(a.g, "アナリス"), v: 1 },
  { q: 38714, t: "アクア・三兄弟：相手がコストを0に減らして召喚したウェンディゴを戻せる", opt: PM, A: { hand: ["戦慄のプレリュード", "無記のイザナイ ウェンディゴ・アパッチ"], mana: X(12, CA) }, B: { battle: ["全員集合！アクア・三兄弟／超次元ジェイシーエイ・ホール"] }, go: ["use 戦慄", "use 無記"], b: ["ウェンディゴ"], end: (a) => has(a.h, "ウェンディゴ"), v: 1 },
  { q: 39419, t: "選伐！美孔麗MAX：見られなくても引ける", A: { hand: ["選伐!美孔麗MAX"], deck: [J, J, J, J, F] }, go: ["spell 選伐"], a: ["~1", YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 39406, t: "灰かぶるほどキュート：出したモモキングで、レインボーナスも解決できる", A: { hand: ["灰かぶるほどキュート", "勝熱龍主 モモキング"] }, B: { battle: [BC] }, go: ["spell 灰かぶる"], a: ["モモキング"], end: () => true, v: 1 },
];
