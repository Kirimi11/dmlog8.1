// 残り：その他（8）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/", PM = { payMana: true };
const J = "解体人形ジェニー", AG = "アクア・ガード", CB = "凶戦士ブレイズ・クロー", DS = "卍 デ・スザーク 卍", GY = "堕魔 グリギャン", VJ = "堕魔 ヴォジャワ", ZE = "堕魔 ドゥリケン", JO = "ジョット・ガン・ジョラゴン", LF = "フェアリー・ライフ", DH = "デーモン・ハンド", BG = "天地命動 バラギアラ／輪廻暴冥", MU = "堕魔 ザンバリー", SV = "煌メク聖戦 絶十", NR = "ノリのりん", TOY = "TOYザマス";
const lab = (x, P, re) => x[P].S().hist.entries.filter((e) => re.test(e.label)).length;
const mv = (P, from, to, o = {}) => (x) => x.fx(x[P], [{ k: "pick", from, n: 1, may: false, to, f: {}, ...o }]);
export default [
  { q: 32405, t: "黒豆だんしゃく：サーファーが自身を戻したら、マナに置かれない", A: { hand: ["アクア・サーファー"] }, B: { battle: ["黒豆だんしゃく／白米男しゃく"] }, go: ["put アクア"], a: ["/クリーチャー/", "アクア・サーファー"], end: () => true, v: 1 },
  { q: 32341, t: "魔神轟怒：先に出した分も数える", A: { hand: [CB, CB, CB], gr: ["“魔神轟怒”ブランド"] }, go: ["put 凶戦士", "put 凶戦士", "put 凶戦士", (x) => x.fx(x.A, [{ k: "gr", n: 1 }]), "atk “魔神"], end: (a) => has(a.b, "↷“魔神"), v: 1 },
  { q: 32028, t: "ルルフーラ：相手のクリーチャーの能力で捨てられても引けない", A: { hand: [J] }, B: { hand: ["音響の精霊ルルフーラ"] }, go: ["put 解体"], a: ["ルルフーラ"], end: (a, b) => b.h.length === 0, v: 1 },
  { q: 31933, t: "パラディソ・シエル：自身しかいなければ、自身を戻す", A: { hand: ["パラディソ・シエル"] }, go: ["put パラディソ"], end: (a) => a.b.length === 0 && a.h.length === 1, v: 1 },
  { q: 31834, t: "ダイヤモン将：シールドがなければ墓地に置かれる", A: { battle: ["超煌ノ裁キ ダイヤモン将"], shield: 0 }, go: ["b:kill 超煌"], a: [YES], end: (a) => a.g.length === 1 && a.s.length === 0, v: 1 },
  { q: 31823, t: "ソー☆ギョッ：虚無月の門でも出せる", A: { battle: [VJ, VJ, VJ, VJ], hand: ["堕呪 ゴンパドゥ", "卍 ギ・ルーギリン 卍／卍獄ブレイン"], grave: ["ソー☆ギョッ", VJ, VJ, VJ, VJ] }, go: ["spell 堕呪"], a: ["宣:ルーギリン", "ヴォジャワ+ヴォジャワ+ヴォジャワ+ヴォジャワ", YES], end: (a) => has(a.b, "ルーギリン") && has(a.b, "ソー☆"), v: 1 },
  { q: 31807, t: "ノリのりん2体でも、2度までしかトリガーしない", A: { battle: [NR, NR], hand: ["ヘルコプ太"] }, go: ["put ヘルコプ太"], a: ["/もう1度使う/", "/もう1度使う/"], end: (a, b, x) => true, v: 1 },
  { q: 31797, t: "アドマニ：表向きで置いた時も出せる", A: { hand: ["青守銀 アドマニ", "命翼ノ裁キ"], shield: 1 }, go: ["spell 命翼"], a: [YES, YES], end: (a) => has(a.b, "アドマニ"), v: 1 },
  { q: 31792, t: "スコーラー：召喚せずに出した後の2体目では、追加ターンは得られない", A: { hand: ["次元の嵐 スコーラー", "次元の嵐 スコーラー"] }, go: ["put 次元", "sum 次元"], end: (a, b, x) => !x.A.S().live.current.xturn, v: 1 },
  { q: 31792.1, t: "スコーラー：最初の召喚なら追加ターン", A: { hand: ["次元の嵐 スコーラー"] }, go: ["sum 次元"], end: (a, b, x) => !!x.A.S().live.current.xturn, v: 1 },
  { q: 31767, t: "オガヤード：マナと墓地から1枚ずつ戻せる", A: { hand: ["「逆相」の頂 オガヤード・スンラート"], mana: [NR], grave: ["ヘルコプ太"] }, go: ["sum 「逆相」"], a: [NR + "+ヘルコプ太"], end: (a) => a.h.length === 2, v: 1 },
  { q: 31760, t: "ハク★ヨン：無月の門・絶でも出せる", A: { grave: ["ハク★ヨン", "卍月 ガ・リュザーク 卍／卍・獄・殺", ...X(6, VJ)] }, go: ["end"], a: ["/無月|する|使う/", X(6, VJ).join("+"), YES, YES], end: (a) => has(a.b, "ガ・リュザーク") && has(a.b, "↷ハク★ヨン"), v: 1 },
  { q: 31746, t: "絶十：シールドがなければ何も置けない", A: { hand: [SV], shield: 0 }, go: ["put 煌メク"], end: (a) => a.s.length === 0 && a.d.length === 20, v: 1 },
  { q: 31729, t: "テン★カッツ：ふつうに召喚しただけでは出せない", A: { hand: [DS], grave: ["テン★カッツ"] }, go: ["sum 卍"], a: [YES], end: (a) => no(a.b, "テン★カッツ"), v: 1 },
  { q: 31708, t: "ムカデ：ふつうに召喚しても、下に4枚あればよい", A: { battle: [{ n: "無明夜叉羅ムカデ", under: X(4, VJ) }], grave: [F, J] }, go: ["atk 無明"], a: [YES], end: () => true, v: 1 },
  { q: 31687, t: "マイケル・ギャンドル：下にあった魔導具4枚で4枚引ける", A: { battle: ["マイケル・ギャンドル", { n: DS, under: X(4, VJ) }] }, go: ["b:kill 卍"], a: [YES, YES, YES, YES], end: (a) => a.h.length === 4, v: 1 },
  { q: 31686, t: "リブロッコ・タンク：束は1つ", A: { hand: ["リブロッコ・タンク"], shield: [{ n: "命翼ノ裁キ", up: 1, under: [F] }, F] }, go: ["put リブロッコ"], end: (a) => a.s.length === 0 && a.m.length === 3, v: 1 },
  { q: 31669, t: "グリギャン：自身の能力で墓地に置いたスザークは、無月の門で出せない", A: { hand: [GY], battle: [VJ, VJ], grave: X(3, VJ), deck: [DS, F, F, F] }, go: ["put 堕魔"], a: [YES, DS], end: (a) => has(a.g, "スザーク"), v: 1 },
  { q: 31659, t: "命翼ノ裁キ：加えたシールドの上に置ける", A: { hand: ["命翼ノ裁キ"], shield: 0 }, go: ["spell 命翼"], end: (a) => a.s.length === 1 && has(a.s, "命翼") && a.g.length === 0, v: 1 },
  { q: 31648, t: "阿修羅サソリムカデ：ターンの終わりに出したら、破壊しなくてよい", A: { hand: ["阿修羅サソリムカデ"], battle: [F, F, F] }, go: [(x) => x.A.S().change("点検：予約", (s) => (s.later = [...(s.later || []), { t: s.turn, src: null, name: "点検", steps: [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: {} }] }])), "end", "b:end"], a: ["阿修羅"], end: (a) => a.b.length === 4 && has(a.b, "阿修羅"), v: 1 },
  { q: 31646, t: "ナハトファルター：2枚は必ずマナに置く", A: { battle: ["ジーク・ナハトファルター"], hand: ["キングダム・オウ禍武斗／轟破天九十九語"] }, go: ["put キングダム"], a: ["no"], end: (a) => a.m.length >= 1 && a.d.length <= 18, v: 1 },
  { q: 31628, t: "TOYザマス：重ねた枚数だけ引ける", A: { hand: ["ペトローバの天宝"] }, B: { battle: [TOY] }, go: ["put ペトローバ"], a: ["/^各シールドに置く/"], b: X(5, YES), end: (a, b) => b.h.length === 5, v: 1 },
  { q: 31627, t: "TOYザマス：城でも引ける", A: { hand: ["ハッスル・キャッスル"] }, B: { battle: [TOY] }, go: ["use ハッスル"], b: [YES], end: (a, b) => b.h.length === 1, v: 1 },
  { q: 31585, t: "サイゾウミスト：シールドがなければ何も起こらない", A: { hand: ["怒流牙 サイゾウミスト"], shield: 0 }, go: ["put 怒流牙", (x) => x.fx(x.A, [{ k: "pick", from: "shield", n: 9, upTo: true, may: false, to: "grave", f: {} }]), "end", "b:end"], end: (a) => a.h.length === 1 && a.s.length === 0, v: 1 },
  { q: 31583, t: "ドルゲーザ：両方持つクリーチャーはそれぞれで数える", A: { hand: ["剛撃戦攻ドルゲーザ"] }, go: ["put 剛撃"], a: [YES, YES], end: (a) => a.h.length === 2, v: 1 },
  { q: 31581, t: "ドルゲユキムラ：ジャイアント・インセクトもジャイアントに数える", opt: PM, A: { battle: X(4, "アオジシ・スパイダー"), hand: ["終の怒流牙 ドルゲユキムラ"] }, go: ["use 終の怒流牙"], a: ["/コストを支払わずに召喚/", "アオジシ"], end: (a) => has(a.b, "ドルゲユキムラ"), v: 1 },
  { q: 31572, t: "ヘルコプ太：途中でやめられる", A: { battle: X(9, "ヘルコプ太"), hand: ["ヘルコプ太"] }, go: ["put ヘルコプ太"], a: [...X(5, "/^1枚引く/"), "/^ここでやめる/"], end: (a) => a.h.length === 5, v: 1 },
  { q: 31645, t: "ナハトファルター：手札に戻すのはアンタップの後", A: { mana: [{ n: "ジーク・ナハトファルター", tap: 1 }] }, go: ["end", "b:end"], a: [YES], end: (a) => has(a.h, "ナハト") && a.m.length === 0, v: 1 },
];
