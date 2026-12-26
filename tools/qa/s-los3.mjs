// 複雑な処理・環境：敗北・山札切れ（3）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", OK = "/^する$/", AQ = "アクア・サーファー", MU = "無頼勇騎ゴンタ";
const KEN = "ケンゲキオージャ 〜究極火焔〜", HK = "勝利龍装 クラッシュ“覇道”", WIN = "/勝ち|勝つ|勝利し/";
const r1 = (P) => { const r = P.S().vsResultRef.current; return !r ? "-" : r.win ? "win" : "lose"; }, R = (x) => `${r1(x.A)}/${r1(x.B)}`;
const WINA = (a, b, x) => R(x) === "win/lose", LOSE = (a, b, x) => R(x) === "lose/win", NONE = (a, b, x) => R(x) === "-/-";
const kn = (P, n = 1) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
const AURA = "コッコ・ルピア", GON = "無頼勇騎ゴンタ", V3 = ["勝利のガイアール・カイザー", "勝利のプリンプリン", "勝利のリュウセイ・カイザー"], ORE = "唯我独尊ガイアール・オレドラゴン";
export default [
  { q: 37928, t: "レジェンド ガイアール：バトルで勝った時も「破壊された時」が働く", A: { battle: ["勝利のレジェンド ガイアール"], deck: X(6, DR) }, B: { battle: [{ n: "不滅の精霊パーフェクト・ギャラクシー", tap: 1 }] }, go: ["atk 勝利のレジェンド > 不滅の精霊"], end: (a, b) => has(b.g, "不滅の精霊") && some(a.b, DR) && a.b.length === 2, v: 1 },
  { q: 37928.1, t: "レジェンド ガイアール：攻撃する時の能力で2体破壊したら、2回使える", A: { battle: ["勝利のレジェンド ガイアール"], deck: X(6, DR) }, B: { battle: [F, F] }, go: ["atk 勝利のレジェンド"], end: (a, b) => b.b.length === 0 && a.b.filter((c) => c.includes(DR)).length === 2, v: 1 },
  { q: 37876, t: "グランドダイス2体：1体目が偶数なら負け", A: { battle: [DR] }, B: { battle: [{ n: "奇天烈X グランドダイス", tap: 1 }, { n: "奇天烈X グランドダイス", tap: 1 }], shield: 0, deck: ["天災 デドダム", ...X(9, F)].map((n, i) => (i ? n : "ホーリー・スパーク")) }, go: ["atk ボルシャック"], end: WINA, v: 1 },
  { q: 37279, t: "アクア警備員 ラスト：シールドが無くなった相手への攻撃は勝ち", A: { hand: ["アクア警備員 ラスト"], battle: [DR] }, B: { shield: 1 }, go: ["put アクア警備員", "atk ボルシャック"], a: ["相手のシールド", "ク"], end: WINA, v: 1 },
  { q: 37137, t: "ドロダブル：墓地に呪文が無いなら、最後の1枚を引いて負け", A: { battle: ["龍素記号Tb ドロダブルBros."], deck: 1 }, B: {}, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }])], a: [OK], end: LOSE, v: 1 },
  { q: 37114, t: "ニュートン専用パンツァー：お互いに引き続けられて、先に山札が無くなった方が負け", A: { battle: ["龍素記号Bg ニュートン専用パンツァー"], deck: 2 }, B: { battle: ["龍素記号Bg ニュートン専用パンツァー"], deck: 9 }, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }]), "wait 3"], a: [OK, OK], b: [OK, OK, OK], end: (a, b, x) => b.d.length === 8 && LOSE(a, b, x), v: 1 },
  { q: 37049, t: "サンバースト・NEXのかわりにバトライオウが勝っても、アンタップできない", A: { battle: [{ n: "超竜サンバースト・NEX", under: [DR] }, "爆竜勝利 バトライオウ"] }, B: { battle: [{ n: GON, tap: 1 }] }, go: ["atk 超竜 > 無頼"], a: [OK, "バトライオウ", OK], end: (a, b) => some(a.b, "↷超竜サンバースト") && b.b.length === 0, v: 1 },
  { q: 36992, t: "アリス：山札3枚以下で引いたら負け", A: { hand: ["電脳決壊の魔女 アリス"], deck: 3 }, B: {}, go: ["put 電脳決壊"], a: [OK], end: LOSE, v: 1 },
  { q: 36952, t: "ターミネーター：墓地が無いなら、最後の1枚を引いて負け", A: { battle: ["世界の果て ターミネーター"], deck: 1 }, B: {}, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }])], a: [OK], end: LOSE, v: 1 },
  { q: 36952.1, t: "ターミネーター：墓地があれば、引くかわりに戻して負けない", A: { battle: ["世界の果て ターミネーター"], deck: 1, grave: [J] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }])], a: [OK, "ジェニー"], end: (a, b, x) => has(a.h, J) && a.d.length === 1 && NONE(a, b, x), v: 1 },
  { q: 36909, t: "アレキサンドライト：山札6枚を見ても負けない", A: { hand: ["驚異的陣形 アレキサンドライト"], deck: 6 }, B: {}, go: ["put 驚異的"], end: (a, b, x) => a.d.length === 6 && NONE(a, b, x), v: 1 },
  { q: 36784, t: "ワーグナー：山札2枚なら、呪文を加えて残りを戻し、負けない", A: { hand: ["真実の王 ワーグナー"], deck: [DH, F] }, B: {}, go: ["put 真実の王"], end: (a, b, x) => has(a.h, DH) && a.d.length === 1 && NONE(a, b, x), v: 1 },
  { q: 36671, t: "モエル：山札3枚なら見て戻すだけで負けない", A: { hand: ["鬼ライダー モエル"], deck: 3 }, B: {}, go: ["put 鬼ライダー"], end: (a, b, x) => a.d.length === 3 && NONE(a, b, x), v: 1 },
  { q: 36671.1, t: "モエル：最後の1枚を手札に加えたら負け", A: { hand: ["鬼ライダー モエル"], deck: ["勝利宣言 鬼丸「覇」"] }, B: {}, go: ["put 鬼ライダー"], a: ["鬼丸"], end: LOSE, v: 1 },
  { q: 36651, t: "鬼「王者」：攻撃の後でアンタップしても、負けない", A: { battle: [DR] }, B: { battle: [{ n: "十弐制覇 鬼「王者」", under: ["勝利宣言 鬼丸「覇」"], tap: 1 }], shield: 0 }, go: ["atk ボルシャック", (x) => x.fx(x.B, [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "untap", f: {} }])], b: ["王者"], end: (a, b, x) => !some(b.b, "↷") && NONE(a, b, x), v: 1 },
  { q: 36552, t: "勝利のガイアール・カイザー：出たターンにプレイヤーも攻撃できる", A: { hand: ["フェアリー・ライフ"], hyper: [V3[0]] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hyper", n: 1, upTo: false, may: false, to: "battle", f: {} }]), "atk 勝利のガイアール"], a: ["ガイアール"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 36533, t: "アパッチ・ウララー：相手の手札が無ければ、サイキックは出せない", A: { hand: ["勝利のアパッチ・ウララー"], hyper: [V3[0]] }, B: { hand: [] }, go: ["put 勝利のアパッチ"], end: (a) => a.b.length === 1, v: 1 },
  { q: 36532, t: "レティーシャ：パワー0のサイキックにセイバーを使っても、また破壊される", A: { hand: ["深淵の逆転撃"], mana: X(6, "深淵の逆転撃") }, opt: { payMana: true }, B: { battle: ["勝利の道標レティーシャ", V3[1]] }, go: ["use 深淵"], a: ["プリンプリン"], b: [OK, OK], end: (a, b, x) => b.b.length === 0 && has(b.g, "レティーシャ"), v: 1 },
  { q: 36531, t: "レティーシャ：手札に戻される時はセイバーを使えない", A: { hand: ["スパイラル・ゲート"] }, B: { battle: ["勝利の道標レティーシャ", V3[1]] }, go: ["spell スパイラル"], a: ["/^相手のクリーチャーから選ぶ$/", "プリンプリン"], end: (a, b) => b.b.length === 1 && some(b.b, "レティーシャ"), v: 1 },
  { q: 36483, t: "カチュア：山札6枚を見ても負けない", A: { hand: ["ドラゴンフレンド・カチュア"], deck: X(6, DR) }, B: {}, go: ["put ドラゴンフレンド"], a: ["no"], end: (a, b, x) => NONE(a, b, x), v: 1 },
  { q: 36361, t: "ヴォルグ・サンダー：クリーチャーが2体出なければ、相手は全部墓地に置いて負ける", A: { hand: ["ヴォルグ・サンダー"], hyper: [] }, B: { deck: [F, DH, DH, DH] }, go: ["put ヴォルグ"], a: ["相手"], end: (a, b, x) => b.g.length === 4 && WINA(a, b, x), v: 1 },
  { q: 36236, t: "カノウプス：山札1枚なら、それを加えて負け", A: { battle: ["蒼神龍カノウプス"], hand: [F], deck: [J] }, B: {}, go: ["end"], a: ["ク", OK, "ジェニー"], end: LOSE, v: 1 },
  { q: 36235, t: "カノウプス：山札2枚なら、1枚加えて負けない", A: { battle: ["蒼神龍カノウプス"], hand: [F], deck: [J, DR] }, B: {}, go: ["end"], a: ["ク", OK, "ジェニー"], end: (a, b, x) => has(a.h, J) && a.d.length === 1 && NONE(a, b, x), v: 1 },
  { q: 36077, t: "ボルシャック・メビウス：アンタップしたので、同じターンにもう一度攻撃できる", A: { battle: ["勝利の覚醒者ボルシャック・メビウス"] }, B: { shield: 5 }, go: ["atk 勝利の覚醒者", "atk 勝利の覚醒者"], end: (a, b) => b.s.length < 3 && some(a.b, "↷"), v: 1 },
  { q: 36019, t: "アレフティナ：シールドが10枚になったら勝つ", A: { battle: ["光霊姫アレフティナ"], shield: 9 }, B: {}, go: [(x) => x.fx(x.A, [{ k: "top", n: 1, to: "shield" }])], end: WINA, v: 1 },
  { q: 35001, t: "青銅の鎧：最後の1枚をマナに置いて負け", A: { hand: ["青銅の鎧"], deck: 1 }, B: {}, go: ["put 青銅の鎧"], end: (a, b, x) => a.m.length === 1 && LOSE(a, b, x), v: 1 },
  { q: 34994, t: "ドルマゲドンXが離れたら、相手のドルマゲドンX（コア無し）がいても自分が負け", A: { battle: [{ n: "終焉の禁断 ドルマゲドンX", st: { xcore: 0 } }] }, B: { battle: [{ n: "終焉の禁断 ドルマゲドンX", st: { xcore: 0 } }] }, go: [kn("A")], a: ["ドルマゲドン"], end: LOSE, v: 1 },
  { q: 34869, t: "ピロロン：ターンのはじめに山札1枚で2倍引いたら負け", A: { battle: ["ピロロン"], deck: 1, shield: 5 }, B: {}, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1 }])], a: [OK, OK], end: LOSE, v: 1 },
  { q: 45593, t: "希望と勝利の伝説で、ドリーム・ボルメテウスを出せる", A: { hand: ["希望と勝利の伝説", "ドリーム・ボルメテウス・ホワイト・ドラゴン"] }, B: {}, go: ["spell 希望"], a: ["ドリーム"], end: (a) => some(a.b, "ドリーム"), v: 1 },
  { q: 45514, t: "プロフェシー：リンクしているサイキックのセルは破壊されない", A: { hand: ["「心」の頂天 プロフェシー"], battle: [] }, B: { battle: [ORE, GON] }, go: ["put 「心」"], end: (a, b) => b.b.length === 1 && some(b.b, "オレドラゴン"), v: 1 },
  { q: 41549, t: "負けない相手にも攻撃できる", A: { battle: [DR] }, B: { battle: [{ n: "十弐制覇 鬼「王者」", tap: 1 }], shield: 0 }, go: ["atk ボルシャック"], end: (a, b, x) => some(a.b, "↷ボルシャック") && NONE(a, b, x), v: 1 },
  { q: 39760, t: "神の試練で負けない相手でも、ゲンムエンペラーを出したら勝つ", A: { hand: ["∞龍 ゲンムエンペラー"] }, B: { hand: ["神の試練"], deck: ["コッコ・ルピア", DR, DH] }, go: [(x) => x.B.S().nextTurn && 0, (x) => x.B.S().change("点検：神の試練のあと", (s) => { s.noDeckLose = true; s.z.hand.push(...s.z.deck.splice(0)); }), "wait 2", "put ∞龍"], end: WINA, v: 1 },
  { q: 40214, t: "アモデゴラス：横向きのカードがマナへ行くなら、相手は負けない", A: { battle: ["魔素縫合 アモデゴラス", "Q.Q.QX.／終葬 5.S.D."], hand: [] }, B: { battle: [] , deck: 8 }, go: ["atk Q.Q.QX.", "end", (x) => x.fx(x.B, [{ k: "draw", n: 6 }])], end: (a, b, x) => b.m.length >= 1 && NONE(a, b, x), v: 1 },
  { q: 40373, t: "ダーク・ヒドラ：V覚醒リンクした後の種族で、墓地のカードを戻せる", A: { battle: ["凶星王ダーク・ヒドラ／魂と記憶の盾", V3[1], V3[2]], hyper: [V3[0]], grave: ["天下統一シャチホコ・カイザー"] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hyper", n: 1, upTo: false, may: false, to: "battle", f: {} }])], a: ["ガイアール", "シャチホコ"], end: (a) => some(a.b, "オレドラゴン") && has(a.h, "シャチホコ"), v: 1 },
  { q: 38695, t: "次元隠しの術：オレドラゴンを選んだら、同じコスト30のクリーチャーが出せない", A: { hand: ["怒流牙忍法 次元隠しの術"] }, B: { battle: [ORE] }, go: ["spell 怒流牙"], a: ["オレドラゴン"], end: (a, b, x) => (x.A.st().tmp || []).some((t) => /コスト30のクリーチャーを出せない/.test(t.text || "")), v: 1 },
  { q: 40896, t: "アカシック・パラレル（オレドラゴンになっている）：破壊されたら墓地へ", A: { hand: ["アカシック・パラレル"] }, B: { battle: [ORE] }, go: ["put アカシック", kn("A")], a: ["オレドラゴン", "オレドラゴン"], end: (a) => a.b.length === 0 && has(a.g, "アカシック"), v: 1 },
  { q: 40892, t: "アカシック・パラレル（ドキンダムXになっている）：離れても負けない", A: { hand: ["アカシック・パラレル"] }, B: { battle: ["伝説の禁断 ドキンダムX"] }, go: ["put アカシック", kn("A")], a: ["ドキンダム"], end: (a, b, x) => a.b.length === 0 && has(a.g, "アカシック") && NONE(a, b, x), v: 1 },
  { q: 40886, t: "アカシック・パラレル（リュウセイになっている）：V覚醒リンクはできない", A: { battle: [V3[0], V3[1]], hand: ["アカシック・パラレル"] }, B: { battle: [V3[2]] }, go: ["put アカシック"], a: ["リュウセイ"], end: (a) => a.b.length === 3 && !some(a.b, "オレドラゴン"), v: 1 },
  { q: 40111, t: "ジャンヌ・ダルク2体：ブロックした1体の分だけ能力を使える", A: { battle: [DR, GON, J] }, B: { battle: ["勝利の女神ジャンヌ・ダルク", "勝利の女神ジャンヌ・ダルク"] }, go: ["atk ボルシャック"], b: ["ジャンヌ", "ゴンタ+ジェニー"], end: (a, b) => a.b.filter((c) => c.includes("↷")).length >= 2 && b.b.filter((c) => c.includes("↷")).length === 1, v: 1 },
  { q: 39773, t: "寄成ギョウ：アパッチ・ウララーの能力を、相手の手札から使う", A: { hand: ["勝利のアパッチ・ウララー", DR] }, B: { battle: ["The邪悪 寄成ギョウ"], hyper: [V3[0]], hand: [] }, go: ["put 勝利のアパッチ"], b: ["ウララー", "ボルシャック", "ガイアール"], end: (a, b) => some(b.b, "ガイアール"), v: 1 },
];
