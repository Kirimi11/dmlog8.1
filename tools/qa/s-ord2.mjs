// 複雑な処理：同時の誘発の順番（2）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", AG = "アクア・ガード", DD = "天災 デドダム", COCO = "コッコ・ルピア", DAY = "アポカリプス・デイ", MMK = "モモキング-MAX", DGG = "ボルシャック・ドギラゴン", SURF = "アクア・サーファー", BEN = "砕慄接続 グレイトフル・ベン";
const YES = "/^する$/", DECL = "/^宣言する/";
const before = (t, a, b) => t.indexOf(a) >= 0 && (t.indexOf(b) < 0 || t.indexOf(a) < t.indexOf(b));
const KILL = (P, ns) => (x) => x[P].S().change("点検：破壊", (s) => ns.forEach((n) => { const i = s.z.battle.findIndex((b) => s.cards[b].n.includes(n)); s.z.grave.push(...s.z.battle.splice(i, 1)); }));
export default [
  { q: 42846, t: "R.S.F.K.：革命チェンジで入れ替わったあとでも、ガチンコ・ジャッジとブレイクをする", A: { battle: ["R.S.F.K."], hand: ["轟く革命 レッドギラゾーン"], deck: X(20, DR) }, B: { deck: X(20, F) }, go: ["atk R.S"], a: ["/革命チェンジ/", ...X(7, "/ガチンコ・ジャッジする/")], end: () => true, v: 1 },
  { q: 42643, t: "ナンバーナインがいる時は、デッド・ディザスターのアタック・チャンスを宣言できない", A: { battle: ["SSS級天災 デッドダムド"], grave: ["SSS級天災 デッドダムド"], hand: ["天災秘伝デッド・ディザスター"], mana: X(5, DD) }, B: { battle: ["偽りの王 ナンバーナイン"] }, go: ["atk デッドダムド"], a: ["/^唱える/"], end: (a, b, x) => !x.log.includes("唱える|"), v: 1 },
  { q: 42634, t: "コオニ小町：ターン・プレイヤーから選んで、同時に捨てる", A: { hand: ["コオニ小町", F, J] }, B: { hand: [F, J] }, go: ["put コオニ"], a: [F], b: [J], end: (a, b) => a.h.join() === J && b.h.join() === F, v: 1 },
  { q: 42520, t: "CRYMAX ジャオウガ：お互いに3枚選び、残りを墓地へ", A: { hand: ["CRYMAX ジャオウガ"], shield: X(5, F) }, B: { shield: X(5, F) }, go: ["put CRYMAX"], end: (a, b) => a.s.length === 3 && b.s.length === 3 && a.g.length === 2 && b.g.length === 2, v: 1 },
  { q: 41665, t: "バイラス・カースド：ホーリー・スパークでタップされたら、待機中のデーモン・ハンドは唱えられない", A: { battle: [DR, "超神龍バイラス・カースド"] }, B: { shield: ["ホーリー・スパーク", DH] }, go: ["atk ボルシャック"], b: [DECL, "ホーリー"], end: (a, b) => a.b.length === 2 && has(b.h, DH), v: 1 },
  { q: 41448, t: "EVE-鬼MAX：バトルに勝った時の破壊が、バイケンの海幻より先", A: { battle: ["EVE-鬼MAX"] }, B: { battle: ["バイケンの海幻", F], hand: [AG] }, go: ["atk EVE"], a: [F, "バイケン"], end: (a, b) => no(b.b, "バイケン") && has(b.h, AG), v: 1 },
  { q: 41175, t: "ブレイン・コンチェルト：唱えている自身は墓地にないので選べない", A: { battle: [F], hand: ["ブレイン・コンチェルト"], grave: [F, J] }, B: { grave: [F] }, go: ["spell ブレイン"], a: [F, "いずれかの墓地"], end: () => true, v: 1 },
  { q: 41114, t: "モーツァルト：アマテラス・キリコは下のドラゴンごと墓地へ", A: { hand: ["偽りの王 モーツァルト"], battle: [{ n: "神歌の歌姫 アマテラス・キリコ", under: ["暴嵐竜 Susano-O-Dragon"] }] }, go: ["put モーツァルト"], end: (a) => a.g.length === 2 && a.b.length === 1 },
  { q: 41091, t: "ガチャンコ ガチロボ：モモキング-MAX 3体。2体目が出たら1体戻してから3体目", A: { battle: ["ガチャンコ ガチロボ"], deck: [...X(3, MMK), ...X(17, F)] }, go: ["atk ガチャンコ"], end: (a) => has(a.b, MMK) && has(a.h, MMK, 2), v: 1 },
  { q: 41090, t: "灰燼と天門の儀式：モモキング-MAX が2体になったら、バトルより先に1体戻す（出した方を戻すとバトルしない）", A: { battle: [MMK], hand: ["灰燼と天門の儀式"], grave: [MMK] }, B: { battle: [F] }, go: ["spell 灰燼"], a: ["モモキング"], end: (a, b) => has(a.b, MMK) && has(a.h, MMK), v: 1 },
  { q: 40874, t: "G.R.QX. と ダッチー：ターン・プレイヤーのマナドライブが先", A: { hand: ["“魔神轟怒”万軍投"], gr: [{ n: "ダダダチッコ・ダッチー", tap: 1, sw: 1 }], mana: X(6, DR) }, B: { battle: ["G.R.QX."] }, go: ["spell 万軍投"], end: () => true, v: 1 },
  { q: 40694, t: "S・トリガーとG・ストライクを使ってから、出た時・見せた時を好きな順で", A: { battle: [DR, F] }, B: { shield: [SURF, "煌星龍 サッヴァーク"] }, go: ["atk ボルシャック"], b: [DECL], end: () => true, v: 1 },
  { q: 40681, t: "ブリティオーラ：ディスタスと同時に破壊されたら、誘発しない", A: { hand: [DAY], battle: X(5, F) }, B: { battle: ["終槍接続 ブリティオーラ", "天翼 クリティブ-1"] }, go: ["spell アポカリプス"], end: (a, b, x) => !x.log.includes("ブリティオーラ"), v: 1 },
  { q: 40638, t: "ウサギアス（バトル中+5000）と デスマーチ（−4000）：ウサギアスが勝つ", A: { battle: ["ギーク戦車 ウサギアス"] }, B: { battle: [{ n: "死神術士デスマーチ", under: [J], tap: 1 }] }, go: ["atk ウサギアス > デスマーチ"], end: (a, b) => a.b.length === 1 && b.b.length === 0, v: 1 },
  { q: 40413, t: "ネロ・グリフィスII世：ナイトと同時に破壊されたら、1回だけ", A: { hand: [DAY], battle: X(4, F) }, B: { battle: ["魔光大帝ネロ・グリフィスⅡ世", "魔光騎聖ブラッディ・シャドウ"] }, go: ["spell アポカリプス"], end: () => true, v: 1 },
  { q: 40398, t: "ザンテツとダーク・ルピア：同時に破壊されたコッコ・ルピアもドラゴンとして数える（2回）", A: { battle: X(3, F) }, B: { battle: ["熱血龍 ザンテツビッグ・ホーン", "ダーク・ルピア", COCO] }, go: [KILL("B", ["ザンテツ", "コッコ"]), "wait 2"], b: [F, F], end: (a) => a.b.length === 1, v: 1 },
  { q: 40249, t: "クリティブ-1：革命0トリガーで出たヴィルヘルムとドギラゴンを、先に山札の下へ", A: { battle: ["天翼 クリティブ-1", F] }, B: { hand: [DGG, DGG], shield: 0, mana: X(7, F), deck: ["偽りの王 ヴィルヘルム", ...X(20, COCO)] }, go: ["atk クリティブ"], b: [YES, YES], end: () => true, v: 1 },
  { q: 40191, t: "メヂカラ・コバルトの「唱えた時」より、万軍投で出たカット 丙-二式が先", A: { hand: ["“魔神轟怒”万軍投"], gr: X(3, "カット 丙-二式"), mana: X(6, J) }, B: { battle: ["メヂカラ・コバルト・カイザー"], hand: [F, F] }, go: ["spell 万軍投"], a: [YES, F], b: ["/2枚|^する/"], end: (a, b, x) => before(x.log, "丙-二式", "コバルト・カイザー:draw"), v: 1 },
  { q: 40109, t: "正義星帝：アンタップしているオーリリアは、ブロッカーだけ使える", A: { battle: [DR] }, B: { battle: ["正義の煌き オーリリア", { n: "「正義星帝」 ＜鬼羅.Star＞", tap: 1 }] }, go: ["atk ボルシャック"], end: () => true, v: 1 },
  { q: 39992, t: "ボルシャック・西南・ドラゴン4体が同時に破壊：2体までセイバーで残せる", A: { hand: [DAY], battle: X(2, F) }, B: { battle: X(4, "ボルシャック・西南・ドラゴン") }, go: ["spell アポカリプス"], b: ["1", "西南", "1", "西南"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 39985, t: "不屈！熱血!!：破壊された時の効果で引いた灼熱連鎖は、灼熱ドロン・ゴーで出せない", A: { hand: [DH] }, B: { battle: ["不屈！熱血!! テスタ・ロッサ"], hand: [], deck: X(20, "灼熱連鎖 テスタ・ロッサ") }, go: ["spell デーモン"], b: ["手札を1枚捨て"], end: (a, b, x) => has(b.h, "灼熱連鎖") && b.b.length === 0, v: 1 },
  { q: 39769, t: "寄成ギョウ：S・トリガーのサーファー2体は、2体とも出てから、ギョウが出た時を使う", A: { battle: ["The邪悪 寄成ギョウ", DR] }, B: { battle: [F, F], shield: [SURF, SURF], hand: [] }, go: ["atk ボルシャック"], b: [DECL], a: ["/この能力を使う/", "相:クルト", "/この能力を使う/", "相:クルト"], end: (a, b) => has(b.b, SURF, 2) && b.h.length === 2, v: 1 },
  { q: 39748, t: "永遠の無：パワー0のヴィルヘルムが先に破壊され、呪文を墓地に置いた時はもういない", A: { hand: ["永遠の無"] }, B: { battle: ["偽りの王 ヴィルヘルム"] }, go: ["spell 永遠"], end: (a, b) => b.m.length === 0 && b.b.length === 0 && a.g.length === 1, v: 1 },
  { q: 39441, t: "貴様の罪のジャッジメント：多色クリーチャーと同時に破壊されても、レインボーナスで残る", A: { hand: [DAY], battle: X(4, F) }, B: { battle: ["貴様の罪のジャッジメント", DD] }, go: ["spell アポカリプス"], end: (a, b) => has(b.b, "ジャッジメント") && has(b.g, "デドダム"), v: 1 },
  { q: 39429, t: "ウラミ入道2体が同時に破壊：それぞれ自身の分だけ（2体破壊）", A: { battle: X(2, "ウラミ入道") }, B: { battle: X(4, F) }, go: [KILL("A", ["ウラミ", "ウラミ"]), "wait 2"], a: [F, F], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 39428, t: "特攻む月からのセンコウ：シールド3枚が離れても、手札が1枚になったら捨てない", A: { battle: ["特攻む月からのセンコウ"], hand: ["CRYMAX ジャオウガ"], shield: X(6, F) }, B: { hand: X(3, F), shield: X(3, F) }, go: ["put CRYMAX"], end: (a, b) => b.h.length === 1, v: 1 },
  { q: 42647, t: "グレイトフル・ベン：ササゲール2を2つ使うと4軽くなり、EXライフとベン自身が墓地へ", A: { battle: ["星魂接続 パーフェクト・ワールド", "星魂接続 パーフェクト・ワールド", BEN], hand: ["聖魔連結王 バロディアス"], mana: [F, J, DR, DR] }, go: ["use バロディアス"], a: ["グレイトフル+グレイトフル"], end: (a) => no(a.b, "グレイトフル") && has(a.b, "バロディアス") && has(a.b, "パーフェクト", 2), v: 1 },
  { q: 38756, t: "オシオキムーン：2枚重なったシールドが離れたら2回", A: { battle: [DR] }, B: { battle: ["終わり無き月々のトリヒキ"], shield: [{ n: F, under: [F] }] }, go: ["atk ボルシャック"], b: [YES, YES], end: (a, b) => b.h.length === 4, v: 1 },
];
