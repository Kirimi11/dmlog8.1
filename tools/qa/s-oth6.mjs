// 残り：その他（6）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/", PM = { payMana: true };
const J = "解体人形ジェニー", AG = "アクア・ガード", CB = "凶戦士ブレイズ・クロー", LF = "フェアリー・ライフ", DE = "天災 デドダム", ZK = "終末縫合王 ザ＝キラー・キーナリー", QX = "Q.Q.QX.／終葬 5.S.D.", AZ = "アカシック・ゼット", DH = "デーモン・ハンド", BB = "不死鳥縫合 ブラック・ビッグバン", FA = "フォース・アゲイン", TZ = "帝神龍装 ティーゾリス";
const lab = (x, P, re) => x[P].S().hist.entries.filter((e) => re.test(e.label)).length;
const ov = (nm, n) => { const m = nm.length; return n; };
export default [
  { q: 47917, t: "ペトローバの天宝：選んだ枚数だけ表向きで重ねる", A: { hand: ["ペトローバの天宝"] }, go: ["put ペトローバ"], a: ["/^左から1$/", "/^左から3$/", "/^選んだ2つ/"], end: (a) => a.s.length === 5 && a.d.length === 18, v: 1 },
  { q: 47494, t: "ミヅハノメノカミ：「多色クリーチャーが出た時」は使えない", A: { hand: ["水神 ミヅハノメノカミ"], shield: 2 }, B: { deck: X(5, "紅き団長 ドギラゴン悪"), battle: [J] }, go: ["put 水神"], end: (a, b) => b.g.length === 1 && has(b.b, J), v: 1 },
  { q: 46072, t: "XENARCHの「自分のクリーチャーが出た時」は、キーナリーがいてもトリガーする", A: { battle: ["死神覇王 ブラックXENARCH"], hand: [F] }, B: { battle: [ZK], hand: [F, F] }, go: ["put 予言者"], a: [YES], end: (a, b) => has(b.g, "キーナリー"), v: 1 },
  { q: 44360, t: "ダーク・ヒドラをアカシック・ゼットで使う：アカシック・ゼットと同じ種族を戻す", A: { hand: ["凶星王ダーク・ヒドラ"] }, B: { battle: [AZ], grave: ["アストラル・リーフ", "ボルシャック・ドラゴン", AZ, J] }, go: ["put 凶星王"], a: ["no"], b: [YES, AZ], end: (a, b) => has(b.h, AZ), v: 1 },
  { q: 44358, t: "ジャスミンをアカシック・ゼットで使う：破壊するのはアカシック・ゼット", A: { hand: ["霞み妖精ジャスミン"] }, B: { battle: [AZ] }, go: ["put 霞み"], a: ["no"], b: [YES, YES], end: (a, b) => has(b.g, AZ) && b.m.length === 1 && has(a.b, "ジャスミン"), v: 1 },
  { q: 44354, t: "アカシック・ゼット：能力のないクリーチャーの後の2体目でも使える", A: { hand: [F, "霞み妖精ジャスミン"] }, B: { battle: [AZ] }, go: ["put 予言者", "put 霞み"], a: ["no"], b: [YES, YES], end: (a, b) => b.m.length === 1, v: 1 },
  { q: 44346, t: "ロストメモリ：ターンの終わりに入った後に墓地に置かれた物は出せない", A: { hand: ["「無月」の頂 ＄スザーク＄"], grave: X(6, "堕魔 ヴォジャワ") }, B: { hand: ["衒影鎧 ロストメモリ"] }, go: [(x) => 0, "end"], a: ["宣:スザーク", X(6, "ヴォジャワ").join("+"), YES], b: [YES], end: (a, b) => no(b.b, "ロストメモリ") && has(b.g, "ロストメモリ"), v: 1 },
  { q: 43927, t: "ダイナモ：イワシモンズだけでは使えない", A: { battle: ["一なる伝印 イワシモンズ", F] }, go: ["atk 予言者"], a: ["イワシモンズ"], end: (a) => a.h.length === 0, v: 1 },
  { q: 43924, t: "ガンナー＝パトローラー：シールドの数だけシールド化", A: { hand: ["ガンナー＝パトローラー"], shield: [{ n: F, under: [F] }, F, F, F] }, go: ["put ガンナー"], end: (a) => a.s.length === 4 && a.g.length === 5, v: 1 },
  { q: 43797, t: "Napo獅子：0枚捨てて1枚引く", A: { hand: ["Napo獅子-Vi無粋／♪オレの歌 聞けよ聞かなきゃ 殴り合い", F] }, go: ["put Napo"], a: ["no"], end: (a) => a.h.length === 2 && a.g.length === 0, v: 1 },
  { q: 43794, t: "Napo獅子：フォース・アゲインで出し直したら、メガ・ラスト・バーストは使えない", A: { battle: ["Napo獅子-Vi無粋／♪オレの歌 聞けよ聞かなきゃ 殴り合い"], hand: [FA] }, B: { battle: [J, J] }, go: ["spell フォース"], a: ["Napo", YES], end: (a, b, x) => has(a.b, "Napo") && lab(x, "A", /オレの歌[^》]*》を唱/) === 0, v: 1 },
  { q: 43766, t: "ジャガイスト：キーナリーがいてもトリガーする", A: { battle: ["邪幽 ジャガイスト"], deck: ["ガ：ナテハ", F, F, F], grave: ["グ：ルナグーシ"] }, B: { battle: [ZK] }, go: [(x) => x.fx(x.A, [{ k: "look", n: 1, may: false }, { k: "pick", from: "look", n: 1, may: false, to: "battle", f: {} }])], a: ["ナテハ", "ルナグーシ"], end: (a) => has(a.b, "ルナグーシ"), v: 1 },
  { q: 43758, t: "灼熱ドロン・ゴー：キーナリーがいても「そうしたら」は使える", A: { battle: ["灼熱の闘志 テスタ・ロッサ"], hand: ["灼熱連鎖 テスタ・ロッサ"] }, B: { battle: [ZK] }, go: ["b:kill 灼熱"], a: [YES], end: (a) => has(a.b, "連鎖") && a.g.length === 6, v: 1 },
  { q: 43487, t: "ジャガイスト：手札1枚ではメクレイドできない", A: { hand: ["邪幽 ジャガイスト", F], deck: X(6, "グ：ルナグーシ") }, go: ["put 邪幽"], a: [YES, F], end: (a) => a.h.length === 1 && a.b.length === 1, v: 1 },
  { q: 43461, t: "クロスギアは、クロスしているクリーチャーが離れても残る", A: { battle: [F, "竜牙 リュウジン・ドスファング"] }, go: [(x) => x.A.S().change("点検：クロス", (s) => { const [f, g] = s.z.battle; s.cards[g] = { ...s.cards[g], cross: f }; }), "b:kill 予言者"], end: (a) => has(a.b, "ドスファング") && a.b.length === 1, v: 1 },
  { q: 43457, t: "鬼羅王女プリン：山札を見られなければ何も起きない", A: { hand: ["鬼羅王女プリン"] }, B: { battle: [QX] }, go: ["put 鬼羅"], a: [YES], end: (a) => a.h.length === 0 && a.m.length === 0, v: 1 },
  { q: 43354, t: "ガ：ナテハ：シールド1つではメクレイドできない", A: { battle: ["ガ：ナテハ"], shield: 1, deck: X(8, "グ：ルナグーシ") }, go: ["end", "b:end"], a: [YES], end: (a) => a.s.length === 1 && a.b.length === 1, v: 1 },
  { q: 43064, t: "シリエス：名前に「メカ」があるだけのクリーチャーではトリガーしない", A: { battle: ["星姫械 シリエス"], hand: ["ボルシャック・メカ・ドラゴン"] }, go: ["put ボルシャック"], a: [YES], end: (a, b, x) => lab(x, "A", /カードを1枚引く/) === 0, v: 1 },
  { q: 43059, t: "ルナグーシ2体を墓地から出しても引けない", A: { hand: ["絶望と反魂と滅殺の決断"], grave: ["グ：ルナグーシ", "グ：ルナグーシ", F, F, F, F, F] }, go: ["spell 絶望"], a: ["＋2", "＋2", "ルナグーシ", "ルナグーシ"], end: (a) => has(a.b, "ルナグーシ", 2) && a.h.length === 0, v: 1 },
  { q: 43049, t: "破壊兵タクヤ：クリーチャーがいなければマナを置く", A: { mana: 1 }, B: { battle: ["破壊兵タクヤ"] }, go: [(x) => x.fx(x.A, [{ k: "top", n: 1, to: "mana" }])], end: (a) => a.g.length === 1 && a.m.length === 1, v: 1 },
  { q: 43049.1, t: "破壊兵タクヤ：マナがなければクリーチャーを置く", A: { battle: [F], mana: 1 }, B: { battle: ["破壊兵タクヤ"] }, go: [(x) => x.fx(x.A, [{ k: "top", n: 1, to: "mana" }]), (x) => x.fx(x.A, [{ k: "top", n: 1, to: "mana" }])], a: ["/クリーチャー1体/"], end: (a) => has(a.g, F), v: 1 },
  { q: 42928, t: "アルカディアス・モモキング：1体目のタマシード/クリーチャーだけがタップで出る", A: { hand: ["邪龍 ジャブラッド", F] }, B: { battle: ["アルカディアス・モモキング"] }, go: ["put 邪龍", "put 予言者"], a: ["no"], end: (a) => has(a.b, "↷邪龍") && no(a.b, "↷" + F), v: 1 },
  { q: 42661, t: "デス・ザ・チョイス：ブータンPUNKは無色なので出せない", A: { hand: ["デス・ザ・チョイス"], shield: 0, deck: X(3, "神豚 ブータンPUNK／ブータン両成敗") }, B: { battle: [J] }, go: ["end", "b:atk 解体人形"], a: ["デス・ザ・チョイス"], end: (a) => no(a.b, "ブータン"), v: 1 },
  { q: 42642, t: "トリノ・アトム：表向きにできなければマナに置けない", A: { battle: ["完全神核トリノ・アトム"] }, B: { battle: [QX] }, go: ["end", "b:end"], end: (a) => a.m.length === 0, v: 1 },
  { q: 42641, t: "ターボ＋1：0枚捨てて1枚引く", A: { battle: [CB], hand: ["超音速 ターボ＋1", F] }, go: ["put 超音速"], a: [CB, "no"], end: (a, b, x) => lab(x, "A", /カードを1枚引く/) === 1, v: 1 },
  { q: 42504, t: "クリスド：相手のターンの終わりに＄スザーク＄で破壊されても、手札に戻せる", A: { hand: ["「無月」の頂 ＄スザーク＄"], grave: X(6, "堕魔 ヴォジャワ") }, B: { battle: ["ボルシャック・クリスド"] }, go: ["end"], a: [YES], b: [YES], end: () => true, v: 1 },
  { q: 42475, t: "モンジロー：《零》とロマノグリラ0世は、同じ名前ではない", A: { battle: ["あるまじきモンジロー", "零"], mana: ["零獄接続王 ロマノグリラ0世"] }, go: ["end"], a: ["ロマノグリラ", "no"], end: (a) => no(a.b, "ロマノグリラ"), v: 1 },
  { q: 42358, t: "ニヤリー・ゲット：片面だけ無色のツインパクトは無色のカードではない", A: { hand: ["ゼロの裏技ニヤリー・ゲット"], deck: X(4, "神豚 ブータンPUNK／ブータン両成敗") }, go: ["spell ゼロの裏技"], end: (a) => a.h.length === 0 && a.d.length === 4, v: 1 },
];
