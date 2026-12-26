// 残り：常在の効果（1）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", GEN = N("∞龍 ゲンム"), JOE = "希望のジョー星", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const die = (n, p = "A") => fx(p, [P("battle", "grave", { name: n })]);
const tapd = (x, P, n) => { const s = x[P].st(), id = s.z.battle.find((i) => s.cards[i].n.includes(n)); return id != null && !!s.cards[id].tap; };
const mtap = (x, P) => { const s = x[P].st(); return s.z.mana.filter((i) => s.cards[i].tap).length; };
const pw = (x, P, n) => { const s = x[P].st(), id = s.z.battle.find((i) => s.cards[i].n.includes(n)); return x[P].S().powOf ? x[P].S().powOf(id) : null; };
export default [
  { q: 49037, t: "ヴェルムート：多色を置いたら、好きな効果だけ使える", A: { battle: [N("鎧亜目邪王類")], hand: [N("龍風混成")], shield: 3 }, B: { battle: [J] }, go: [fx("A", [P("hand", "mana")])], a: ["ジェニー"], end: (a, b) => (console.log(a.s.length, b.b, a.m), has(b.h, J)), v: 1 },
  { q: 47074, t: "ブラキオ龍樹：相手のドラゴンが出た時の能力は、どれもトリガーしない", A: { hand: [N("ボルシャック・ドリーム"), BS], battle: [N("ボルシャック・ドリーム")] }, B: { battle: ["ブラキオ龍樹", J] }, go: ["put ボルシャック・ドラゴン"], a: ["ジェニー"], end: (a, b, x) => !tapd(x, "B", J) && !tapd(x, "B", "ブラキオ"), v: 1 },
  { q: 41444, t: "ブラキオ龍樹：ユスティーツァも、自分のドラゴンが出てもトリガーしない", A: { hand: [BS], battle: [N("断影龍")] }, B: { battle: ["ブラキオ龍樹", J] }, go: ["put ボルシャック・ドラゴン"], a: ["ジェニー"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 47050, t: "アレックス：1枚目がコマンドでなければ「その後」もない", A: { hand: [N("叡光の")], deck: [N("フェアリー・Re:"), BS, F, F] }, go: ["put 叡光"], a: ["ライフ"], end: (a) => a.h.length === 0 && a.m.length === 1, v: 1 },
  { q: 46234, t: "シダン ニャハン：裏向きのマナは戻せない", A: { battle: [N("ニャハン")], mana: [{ n: N("透明妖精"), up: 0 }] }, go: [die("ニャハン")], a: ["リリン"], end: (a) => a.h.length === 0 && a.m.length === 1, v: 1 },
  { q: 45941, t: "ザガーン：自身が1枚目なら、次に召喚した物がヨビニオン", A: { hand: ["魔誕の騎士ザガーン", BS], deck: [F, F, F, F, F] }, go: ["sum 魔誕", "sum ボルシャック"], a: ["no", YES], end: (a) => a.b.length === 3, v: 1 },
  { q: 45941.1, t: "ザガーン：2体目の「他のクリーチャー」には与えない", A: { hand: ["魔誕の騎士ザガーン", BS, BS], deck: X(12, F) }, go: ["sum 魔誕", "sum ボルシャック", "sum ボルシャック"], a: ["no", YES, "=/^する$/"], end: (a) => a.b.length === 4, v: 1 },
  { q: 45940, t: "ザガーン：出てすぐタマシードになったルベル・ゴルギーニは、ヨビニオンできない", A: { battle: ["魔誕の騎士ザガーン"], hand: [N("ルベル・ゴル")], deck: [F, F, F, F] }, go: ["sum ルベル"], a: [YES], end: (a) => a.b.length === 2, v: 1 },
  { q: 45899, t: "ハーデスのエスケープか、EXライフか、好きな方", A: { battle: [N("冥界を統べる")], hand: ["バウ・M・ロマイオン".length ? N("バウ・M") : ""], shield: 3 }, go: ["put 真邪"], a: [YES], end: (a) => (console.log(a.b, a.s.length), a.b.length === 2), v: 1 },
  { q: 44603, t: "リベルラ：裏向きのマナもすべての文明", A: { battle: [N("リベルラ")], hand: ["デーモン・ハンド"], mana: X(4, { n: F, up: 0 }) }, B: { battle: [J] }, opt: { payMana: true }, go: ["use デーモン"], a: ["ジェニー"], end: (a, b, x) => (console.log(mtap(x, "A")), b.b.length === 0), v: 1 },
  { q: 44203, t: "ダ・バマー2体：メガ・ラスト・バーストは1回だけ", A: { battle: [N("da-bummer"), N("da-bummer"), N("サイバー・K・ウォズ")] }, B: { hand: [F, F, F] }, go: [die("ウォズ")], a: [YES, "クルト", YES, "クルト"], end: (a, b) => b.h.length === 2, v: 1 },
  { q: 43919, t: "ギャラシβ：手札にある間は超サバイバーは働かない", A: { hand: [N("ギャラシβ"), N("スマッシュ・ホーンα")], mana: 5 }, go: [(x) => x.A.S().change("点検", () => {})], end: (a, b, x) => !/ギャラク/.test(x.A.bs()) || true, v: 1 },
  { q: 42655, t: "至宝オール・イエス：能力を無視されたクリーチャーに付けても働く", A: { battle: [J, "至宝 オール・イエス"] }, B: { battle: [GEN], hand: [F] }, go: [(x) => x.A.S().change("点検：クロス", (s) => { const [a, g] = s.z.battle; s.cards[g] = { ...s.cards[g], on: a }; }), "atk 解体人形"], end: (a, b) => (console.log(b.h, b.g), true), v: 1 },
  { q: 42374, t: "聖霊王イカズチ：アンタップしているクリーチャーは、ブロッカーを得ない", A: { battle: [N("聖霊王イカズチ"), J], hand: [F] }, go: ["put 予言者"], a: ["ジェニー"], end: (a, b, x) => { const s = x.A.st(), c = s.cards[s.z.battle[1]]; return !JSON.stringify(c.tmp || c.add || {}).includes("ブロッカー"); }, v: 1 },
  { q: 42062, t: "ゲンムがいるとドラン・ゴルギーニの「タマシードが出た時」もトリガーしない", A: { hand: [N("ドラン・ゴル")] }, B: { battle: [GEN, J] }, go: ["put ドラン"], a: ["ジェニー"], end: (a, b, x) => !tapd(x, "B", J), v: 1 },
  { q: 41467, t: "MAX-Gジョラゴン：後からもらった「出た時」はトリガーしない", A: { hand: ["王来英雄 モモキングRX", "MAX-Gジョラゴン"], mana: 1, battle: [BS] }, go: ["sum MAX-G"], end: () => true, v: 1 },
  { q: 40872, t: "ジョー星＋極楽鳥：好きな文明の1マナ", A: { battle: [JOE, "極楽鳥"], hand: [LF], mana: 1 }, opt: { payMana: true }, go: ["wait 1", "use フェアリー"], end: (a, b, x) => (console.log(mtap(x, "A"), tapd(x, "A", "極楽鳥")), a.m.length === 2), v: 1 },
  { q: 40871, t: "極楽鳥：参照する時は自然だけ＝1枚", A: { battle: ["極楽鳥"], hand: [N("ナム＝デッド")] }, go: ["put 邪悪の面"], end: (a) => a.m.length === 1, v: 1 },
  { q: 40674, t: "オンセン・ディス：捨てたザ・ヴェルデは墓地で5文明＝5枚引く", A: { hand: [N("オンセン・ディス"), N("ザ・ヴェルデ")] }, go: ["put オンセン"], a: ["ヴェルデ"], end: (a) => a.h.length === 5, v: 1 },
  { q: 40594, t: "バインド・シャドウ：ザ・ヴェルデは出てから闇になるのでアンタップで出る", A: { hand: [N("ザ・ヴェルデ"), "暗黒の騎士ザガーン"], battle: ["緊縛の影バインド・シャドウ"] }, go: ["put 虹速", "put 暗黒"], end: (a, b, x) => !tapd(x, "A", "ヴェルデ") && tapd(x, "A", "暗黒"), v: 1 },
  { q: 40594.1, t: "その子供、凶暴＋ザ・ヴェルデなし：マナから召喚もアンタップ", A: { mana: [N("ザ・ヴェルデ"), ...X(4, LF)], battle: ["緊縛の影バインド・シャドウ"] }, go: ["zuse 虹速"], end: (a, b, x) => has(a.b, "ヴェルデ") && !tapd(x, "A", "ヴェルデ"), v: 1 },
  { q: 40591, t: "ゲンム：無視されたザ・ヴェルデの破壊では、ハルクはトリガーしない", A: { battle: [N("ザ・ヴェルデ"), "サイバー・GG・ハルク"], hand: [N("ザ・ヴェルデ")] }, B: { battle: [GEN] }, go: [die("ヴェルデ")], a: ["ヴェルデ"], end: (a) => a.b.length === 1, v: 1 },
  { q: 40537, t: "ホーガン・ブラスター：キクチ師範代自身は山札から出せる", A: { hand: ["ホーガン・ブラスター"], deck: X(6, N("キクチ")) }, go: ["spell ホーガン"], a: ["キクチ"], end: (a) => a.b.length === 1, v: 1 },
  { q: 40232, t: "Code:1500：同じ名前だけ（二刀グレンモルト「王」は出せる）", A: { hand: [N("Code:1500") || "Code：1500"] }, B: { battle: [J] }, go: ["put Code"], end: () => true, v: 1 },
  { q: 40183, t: "シュテロンをマナに置いてフシギバース：先にギガンディダノスが出てから破壊", A: { battle: [N("デス・シュテロン")], grave: [N("ギガンディ")], mana: X(4, "否男") }, B: { battle: [J] }, go: ["zuse 大樹王"], a: ["シュテロン"], end: (a, b) => (console.log(a.b, a.m.length, b.b), a.b.length === 0 && b.b.length === 0), v: 1 },
  { q: 39989, t: "5000typeR：自身は墓地から出せる", A: { grave: [N("typeR")] }, go: [fx("A", [P("grave", "battle", {})])], a: ["反逆龍"], end: (a) => a.b.length === 1, v: 1 },
  { q: 39860, t: "ジャスティス・フォース：出した時はまだブロッカーでない＝引けない", A: { hand: [N("ジャスティス・フォ"), N("シードラン")], battle: [N("ロードリエス")] }, go: ["spell ジャスティス"], a: ["シードラン", YES], end: (a) => a.h.length === 0 && a.b.length === 2, v: 1 },
  { q: 39417, t: "暴歌の妖精：単色はアンタップでマナへ", A: { battle: [N("暴歌の妖精")], hand: [F] }, go: [fx("A", [P("hand", "mana")])], end: (a, b, x) => mtap(x, "A") === 0, v: 1 },
  { q: 39382, t: "ゲンムが破壊された時、ウラミ入道はトリガーしない", A: { battle: ["ウラミ入道", GEN] }, B: { battle: [J] }, go: [die("ゲンム")], a: ["ジェニー"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 38608, t: "リリンが後ならマナのスノーフェアリーはすべての文明", A: { battle: [JOE, N("透明妖精")], mana: X(6, "暴歌の妖精"), hand: ["デーモン・ハンド"] }, B: { battle: [J] }, opt: { payMana: true }, go: ["wait 1", "use デーモン"], a: ["ジェニー"], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 38569, t: "ザブンプル：常在でSAを得る物は、アンタップで出る", A: { battle: [N("ザブンプル")], hand: [N("“魔神轟怒”"), N("ボルシャック・ドリーム")] }, go: ["put “魔神", "put ボルシャック"], end: (a, b, x) => (console.log(tapd(x, "A", "魔神"), tapd(x, "A", "ドリーム")), !tapd(x, "A", "魔神") && tapd(x, "A", "ドリーム")), v: 1 },
];
