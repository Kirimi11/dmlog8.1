// 残り：選び方（1）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", DD = "天災 デドダム", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const die = (n, p = "A") => fx(p, [P("battle", "grave", { name: n })]), B0 = (n) => fx("B", [P("hand", "battle", { name: n })]);
const tapd = (x, P, n) => { const s = x[P].st(), id = s.z.battle.find((i) => s.cards[i].n.includes(n)); return id != null && !!s.cards[id].tap; };
const MR = "深淵の壊炉 マーダン＝ロウ", CX = "DARK MATERIAL COMPLEX", PP = N("プリンセス・パーティ"), DZ = N("同期の妖精"), AP = "アカシック・パラレル";
export default [
  { q: 49942, t: "ガラワルド：アンタップしていても効果を行う", A: { battle: [N("ワイルド＝ガラ"), J] }, B: { hand: [F, F] }, go: [die(J)], a: ["=ガラワルド", YES, YES], end: (a, b) => a.h.length === 1 && b.h.length === 1, v: 1 },
  { q: 49842, t: "マーダン＝ロウ：スコーラーの追加ターンは得られない", A: { battle: [MR, J, J] }, B: { grave: [N("次元の嵐")] }, go: ["atk 深淵の", "end", "wait 1"], a: ["スコーラー", "スコーラー"], end: (a, b, x) => !has(b.g, "スコーラー") && x.A.st().turn === x.A.st().turn, v: 1 },
  { q: 49529, t: "ドールバロム：闇を含む多色は捨てない", A: { hand: [N("切札接続")] }, B: { hand: [N("真気楼と誠偽感の決断"), F] }, go: ["put 切札"], a: ["no", "効果 1"], end: (a, b) => b.h.length === 1 && has(b.h, "真気楼"), v: 1 },
  { q: 48758, t: "ジ・オリジナル：獣を選ぶなら持ち主が選ぶ（フィールドは選べない）", A: { hand: [N("ヴァミリア・バレル")] }, B: { battle: [DD, N("アカネ＆アサギ")], shield: [{ n: N("神帝の黒月"), up: 1 }, F] }, go: ["put 冥土"], a: ["デドダム"], b: ["アカネ"], end: (a, b) => !has(b.b, "アカネ") && has(b.b, "デドダム"), v: 1 },
  { q: 47900, t: "ディメンジョネーク：手札0枚でも1枚引ける", A: { hand: [N("ディメンジョネーク")] }, go: ["put 魔誕"], a: [YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 47493, t: "ミヅハノメ：「次のうち1つを選ぶ」はどちらか1つ", A: { hand: [N("ミヅハノメ")] }, B: { deck: [N("ワダトキ"), F, F, F, F] }, go: ["put 水神"], a: [YES, "効果 2", YES], end: (a, b) => a.h.length === 3 && has(b.g, "ワダトキ"), v: 1 },
  { q: 47049, t: "インフィニティ・シリウス：種族を持つタマシードも呪文で選ばれない", A: { hand: [N("♪蛙の子")] }, B: { battle: [N("インフィニティ・シリウス"), N("サザンの天宝")] }, go: ["spell 歌舞音愛"], a: ["インフィニティ+サザン"], end: (a, b) => b.b.length === 1 && has(b.b, "サザン"), v: 1 },
  { q: 46614, t: "マーダン＝ロウ：ドリーム・ドラゴンの「各ターンに一度、自分のドラゴンが出た時」も使える", A: { battle: [MR, J, J] }, B: { battle: [F], grave: [N("ボルシャック・ドリーム・")] }, go: ["atk 深淵の"], a: ["ドリーム", "ドリーム", "クルト"], end: (a, b, x) => tapd(x, "B", F), v: 1 },
  { q: 46603, t: "武器商人：光と闇をすべてか、0枚", A: { hand: [N("悪意の武器商人")], deck: [F, J, J, F, F] }, go: ["put ～悪意"], a: ["/^はい$/"], end: (a) => a.h.length === 3, v: 1 },
  { q: 46598, t: "ゴルファンタジスタ：引いてから、マナに置くか決められる", A: { battle: [N("超重竜 ゴルファン")], hand: [F, F], mana: 3 }, go: ["end", "wait 1", "b:end", "wait 2"], a: ["効果 1", YES, "no"], end: (a) => a.h.length === 5 && a.m.length === 3, v: 1 },
  { q: 46571, t: "アガルーム：5体タップでも2枚だけ置ける", A: { battle: [{ n: N("アガルーム"), hy: 1 }, { n: F, tap: 1 }, { n: F, tap: 1 }, { n: F, tap: 1 }, { n: F, tap: 1 }] }, go: ["end", "wait 1"], a: ["/^2枚置く$/"], end: (a) => a.g.length === 2, v: 1 },
  { q: 46253, t: "ラストジャッジ：1体も出さなくても、12体いれば追加ターン", A: { battle: [N("ラストジャッジ"), ...X(11, "ラブリー・ハート").map(() => N("ティグヌス"))] }, go: ["end", "wait 1", "b:end", "wait 2"], a: ["効果 1", "no"], end: (a, b, x) => !!x.A.st().xturn, v: 1 },
  { q: 46058, t: "覇覇覇ジャオウガ：シールド7つのハイパー・エン・ゲルスで獣は残る", A: { hand: [N("鬼ヶ覇覇覇")] }, B: { battle: [{ n: N("ハイパー・エン・ゲルス"), hy: 1 }, J, F, BS], shield: 7 }, go: ["put 鬼ヶ"], b: ["ゲルス"], end: (a, b) => b.b.length === 4 && b.s.length === 3, v: 1 },
  { q: 46058.1, t: "覇覇覇ジャオウガ：獣がいなくても、残りの手札とシールドは墓地", A: { hand: [N("鬼ヶ覇覇覇")] }, B: { hand: [F, F, F, F] }, go: ["put 鬼ヶ"], end: (a, b) => b.s.length === 3 && b.h.length === 2 && b.g.length === 4, v: 1 },
  { q: 46058.2, t: "覇覇覇ジャオウガ：獣だけ", A: { hand: [N("鬼ヶ覇覇覇")] }, B: { battle: [J, F], shield: 2 }, go: ["put 鬼ヶ"], b: ["ジェニー"], end: (a, b) => b.s.length === 2 && b.b.length === 1, v: 1 },
  { q: 45792, t: "シラハの絆：途中で獣でなくなったジャシン帝は残る", A: { hand: [PP] }, B: { battle: [N("漆黒の深淵 ジャシン"), J, DD, N("アクア少年")], }, go: ["put プリンセス"], a: ["ジャシン帝+ジェニー+デドダム"], b: ["ジェニー"], end: (a, b) => has(b.b, "ジャシン") && b.s.length === 6 && b.m.length === 1, v: 1 },
  { q: 45577, t: "シラハの絆：離れないCOMPLEXだけに全部を当てることはできない", A: { hand: [PP] }, B: { battle: [CX, J, F] }, go: ["put プリンセス"], a: ["COMPLEX+ジェニー+クルト"], b: ["COMPLEX", "ジェニー"], end: (a, b) => has(b.b, "COMPLEX") && b.b.length === 1, v: 1 },
  { q: 45447, t: "シラハの絆：1体だけならシールド化", A: { hand: [PP] }, B: { battle: [J] }, go: ["put プリンセス"], a: ["ジェニー"], end: (a, b) => b.s.length === 6 && b.b.length === 0, v: 1 },
  { q: 45447.1, t: "シラハの絆：2体ならシールド化とマナ", A: { hand: [PP] }, B: { battle: [J, F] }, go: ["put プリンセス"], a: ["ジェニー+クルト"], b: ["ジェニー"], end: (a, b) => b.s.length === 6 && b.b.length === 0 && b.m.length === 1, v: 1 },
  { q: 45131, t: "フミビロム：下に重ねられただけでは「上に重ねた時」は使えない", A: { hand: [N("超楽識")] }, B: { battle: [{ n: N("SSS級天災"), under: [F] }, { n: N("SSS級天災"), under: [F] }] }, go: ["put 超楽識"], a: ["デッドダムド+デッドダムド", "デッドダムド"], end: (a, b) => b.b.length === 1 && a.b.length === 1, v: 1 },
  { q: 45129, t: "フミビロム：同期の妖精と、もう1体を選べる", A: { hand: [N("超楽識")] }, B: { battle: [DZ, J, F] }, go: ["put 超楽識"], a: ["同期+ジェニー"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 44833, t: "アカシック・パラレル：ハイパーモードはうつらない", A: { hand: [AP] }, B: { battle: [{ n: N("蒼き王道"), hy: 1 }] }, go: ["put アカシック", (x) => { const el = x.r; const s = x.A.st(); x.p = s.z.battle.map((i) => s.cards[i].hy || 0).join(); }], a: ["ドギラゴン"], end: (a, b, x) => x.p === "0", v: 1 },
  { q: 44362, t: "アカシック・ゼット：「この獣」はアカシック・ゼット自身", A: { hand: [N("ボルシャック・ドギラゴン")], battle: [BS] }, B: { battle: [N("アカシック・ゼット")] }, go: ["put ボルシャック"], a: ["ボルシャック・ドラゴン", "no"], b: [YES, "ドギラゴン"], end: (a, b) => a.b.length === 0 && has(b.b, "ゼット"), v: 1 },
  { q: 44323, t: "ヨミノ晴明R：フレンド・バーストのタップは相手が選ぶ", A: { battle: [N("歌舞音愛"), N("歌舞音愛"), N("強瀾怒闘")], hand: [N("歌舞音愛")] }, B: { battle: [N("ヨミノ晴明R")] }, go: ["put 歌舞"], a: ["強瀾"], end: (a, b, x) => tapd(x, "A", "キューブリック"), v: 1 },
  { q: 44318, t: "母なる星域：離れないCOMPLEXを選んでも、進化獣を出せる", A: { battle: [CX], hand: ["母なる星域"], mana: [N("SSS級天災"), ...X(7, F)] }, go: ["spell 母なる"], a: ["COMPLEX", "デッドダムド", "COMPLEX"], end: (a) => has(a.b, "デッドダムド"), v: 1 },
  { q: 44217, t: "ゴルギーニ・エン・ゲルス：相手がいなくても4回引ける", A: { battle: [N("ゴルギーニ・エン")] }, go: ["end", "wait 1", "b:end", "wait 2"], a: ["効果 1", "＋1", "＋1", "＋1", "＋1", "/^決定$/"], end: (a) => a.h.length === 5, v: 1 },
  { q: 44193, t: "ドゥポイズ：選ばずに破壊するのでネメシスも破壊", A: { battle: [N("偽りの嘘")], hand: [N("ドゥポイズ")] }, go: ["put 堕魔"], end: (a) => a.b.length === 0, v: 1 },
  { q: 44120, t: "ジャドク丸：シールドがなくても破壊する", A: { hand: [N("ジャドク丸")], shield: 0 }, B: { battle: [J] }, go: ["put 「大蛇」"], a: ["ジェニー"], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 44115, t: "マーダン＝ロウ：フレンド・バーストは呪文側がなく何も唱えない", A: { battle: [MR, J, J] }, B: { battle: [F], grave: [N("ヨービリン")] }, go: ["atk 深淵の"], a: ["ヨービリン", "ヨービリン", YES, "マーダン"], end: (a, b) => b.b.length === 1 && !has(b.g, "ヨービリン"), v: 1 },
  { q: 44094, t: "スザーク：カードだけ離れたら、下の6枚は墓地", A: { hand: [N("煌龍 サッヴァーク")] }, B: { battle: [{ n: N("頂＄スザーク"), under: X(6, N("ドゥポイズ")) }] }, go: ["put 煌龍"], a: ["スザーク", "/./"], end: (a, b) => b.b.length === 0 && b.g.length === 6, v: 1 },
  { q: 43757, t: "テスタ・ロッサ：連鎖の2枚とも「そうしたら」以降を行う", A: { battle: [N("灼熱の闘志")], hand: ["灼熱連鎖 テスタ・ロッサ", "灼熱連鎖 テスタ・ロッサ"], deck: X(20, F) }, go: [die(N("灼熱の闘志"))], a: ["=灼熱の闘志", YES, YES], end: (a) => a.b.length === 1 && a.g.filter((n) => n === F).length === 10, v: 1 },
  { q: 43045, t: "カート・ビートル：ジャイアント＝ジャイアントを含む種族すべて", A: { hand: ["カート・ビートル"], deck: [N("チアスカーレット アカネ"), N("シャイニングロード"), F, F, F] }, go: ["put カート"], a: ["/^さ$/", "/^ジャイアント$/"], end: (a) => a.h.length === 2, v: 1 },
  { q: 43044, t: "カート・ビートル：ジャイアント・インセクトなら、ジャイアントは入らない", A: { hand: ["カート・ビートル"], deck: [N("チアスカーレット アカネ"), N("雲の超人"), F, F, F] }, go: ["put カート"], a: ["/^ジャイアント・インセクト$/"], end: (a) => a.h.length === 0, v: 1 },
  { q: 42980, t: "ザーク・砲・ピッチ：クロスしている獣を破壊しても、クロスギアは残る", A: { hand: [N("ザーク・砲")] }, B: { battle: ["否男", "至宝 オール・イエス"] }, go: [(x) => x.B.S().change("点検", (s) => { const [a, g] = s.z.battle; s.cards[g] = { ...s.cards[g], cross: a }; }), "put ザーク"], a: ["否男"], end: (a, b) => b.b.length === 1 && has(b.b, "オール"), v: 1 },
  { q: 42977, t: "ザーク・砲・ピッチ：新世壊を破壊したら下のカードも墓地", A: { hand: [N("ザーク・砲")] }, B: { battle: [{ n: N("卍 新世壊"), under: [N("ガシャゴン")] }] }, go: ["put ザーク"], a: ["新世壊"], end: (a, b) => b.b.length === 0 && b.g.length === 2, v: 1 },
];
