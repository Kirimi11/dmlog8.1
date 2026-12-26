// 複雑な処理：同時の誘発の順番（2）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", DEC = "/宣言する/", MU = "無頼勇騎ゴンタ", OK = "/^する$/";
const all = (P, f = {}) => (x) => x.fx(x[P], [{ k: "all", from: "battle", to: "grave", f, cond: "カード" }]);
const at = (x, a, b) => { const i = x.all.indexOf(a), j = x.all.indexOf(b); return i >= 0 && j >= 0 && i < j; };
const S = (P, n) => (x) => x[P].S().z.shield.length === n;
export default [
  { q: 43868, t: "ガ・リュザーク：S・バックで墓地が13枚になっても、S・トリガーは無い", A: { battle: [DR], grave: X(6, F) }, B: { shield: [J, "卍月 ガ・リュザーク 卍／卍・獄・殺"], hand: ["秩序の意志"], grave: X(6, F) }, go: ["atk ボルシャック"], b: ["/S・バック使わない/", DEC, "秩序"], end: (a, b) => has(b.h, "ガ・リュザーク"), v: 1 },
  { q: 43763, t: "ソウル・ヴァイラックス：ササゲールで破壊したクリーチャーは手札に戻せない", opt: { payMana: true }, A: { battle: ["無法 アリス-1"], hand: ["真槍電融 ソウル・ヴァイラックス"], mana: X(4, MU) }, B: {}, go: ["use 真槍電融"], end: (a) => has(a.b, "アリス") || has(a.h, "ソウル"), v: 1 },
  { q: 43756, t: "灼熱ドロン・ゴー：同時に2体破壊されても、手札2枚なら2回だけ", A: { battle: X(2, "灼熱の闘志 テスタ・ロッサ"), hand: X(2, "灼熱連鎖 テスタ・ロッサ"), deck: 20 }, B: {}, go: [all("A")], a: [OK, OK, OK, OK], end: (a, b, x) => has(a.b, "灼熱連鎖") && x.A.z().deck.length === 10, v: 1 },
  { q: 43367, t: "マジック・H・コレクター：いっしょに加わるカードをS・バックには使えない", A: { battle: [DR] }, B: { battle: ["マジック・H・コレクター／♪マジソンを 集めて早し ストリーム"], shield: X(2, "学校男／ゾンビ・カーニバル"), hand: [] }, go: ["atk ボルシャック"], b: ["/使わない/"], end: (a, b) => has(b.h, "学校男", 2), v: 1 },
  { q: 41436, t: "チェンジの海幻：ターンのはじめに、2枚のうち1枚だけ出る", A: {}, B: { battle: ["トラップの地版"], grave: X(2, "チェンジの海幻") }, go: ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2"], b: [OK, OK], end: (a, b) => has(b.b, "チェンジの海幻") && has(b.g, "チェンジの海幻"), v: 1 },
  { q: 40690, t: "ミノガミ：G・ストライクが先、見せた時の能力はその後", A: { battle: [DR, J] }, B: { shield: ["ミノガミ ＜サガ.Star＞", F], deck: ["チアスカーレット アカネ", ...X(5, F)] }, go: ["atk ボルシャック"], b: ["ミノガミ", DEC, J], end: (a, b, x) => /ミノガミ/.test(x.all), v: 1 },
  { q: 40176, t: "ポミリン：フシギバースでタップして置いた多色カードもアンタップする", opt: { payMana: true }, A: { battle: ["虹色妖精ポミリン／レイニー・アトラス"], mana: [] , hand: [] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "top", n: 1, to: "mana", tap: true }])], end: () => true, v: 1 },
  { q: 40169, t: "ドギラゴン：下のエヴォ・ルピアの能力で、その上に重ねられる", A: { battle: [J] }, B: { shield: 0, hand: ["ボルシャック・ドギラゴン", "カマキリ変怪 ＜マンティス.鬼＞"], deck: ["エヴォ・ルピア", ...X(6, F)] }, go: ["atk 解体"], b: ["/ドギラゴン|革命0/", "エヴォ・ルピア", "カマキリ"], end: (a, b) => b.b.some((n) => /^カマキリ.*ドギラゴン/.test(n)), v: 1 },
  { q: 39395, t: "ドゥコハン：多色クリーチャーといっしょに破壊されたら、出ない", A: { battle: ["戯具 ドゥコハン", "聖魔連結王 バロディアス"], shield: 5 }, B: {}, go: [all("A"), "end"], end: (a) => has(a.g, "ドゥコハン"), v: 1 },
  { q: 39353, t: "グラスパー：革命チェンジで入れ替わっても、グラスパーのパワーを見る", A: { battle: [{ n: "グレート・グラスパー", under: [F] }], hand: ["勇者の1号 ハムカツマン蒼"], mana: [DR, "連鎖類超連鎖目 チェインレックス"] }, B: { shield: 5 }, go: ["atk グレート"], a: ["/入れ替える|革命チェンジ/", "ハムカツマン", "次へ", DR], end: (a) => has(a.b, "ハムカツマン") && has(a.b, DR), v: 1 },
  { q: 39307, t: "ラビリピトと、出したメラヴォルガル：両方働く", A: { battle: ["追憶人形ラビリピト"], hand: ["卍夜の降凰祭"], deck: [...X(4, "堕魔 ドゥポイズ"), "凶鬼卍号 メラヴォルガル", F, F] }, B: { hand: [F, F], shield: 5 }, go: ["spell 卍夜"], a: ["堕魔 ドゥポイズ+堕魔 ドゥポイズ+堕魔 ドゥポイズ+堕魔 ドゥポイズ+メラヴォルガル"], end: (a, b) => has(a.b, "メラヴォルガル") && b.s.length === 3 && b.h.length === 2, v: 1 },
  { q: 39111, t: "正裁Z：2枚いっしょに加えても、1枚捨ててもう1枚をサバキZで唱えられる", A: { battle: [J], shield: [{ n: "魂穿ツ煌世ノ正裁Z", up: 1, under: ["魂穿ツ煌世ノ正裁Z"] }, F] }, B: { battle: ["聖板龍 ジークシュトルツ", J] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "hand", f: {} }])], a: ["魂穿ツ", "/S・バック使わない/", DEC, "魂穿ツ"], end: (a, b) => a.h.length < 2, v: 1 },
  { q: 38777, t: "サンブレード・NEX：召喚する時の能力が先、出た時は後", opt: { payMana: true }, A: { hand: ["聖霊龍騎サンブレード・NEX", F], mana: ["聖霊龍騎サンブレード・NEX", ...X(5, F)], deck: 8 }, B: { shield: 5 }, go: ["use 聖霊龍騎"], b: ["/^する$|はい/"], end: (a, b) => has(a.b, "サンブレード"), v: 1 },
];
