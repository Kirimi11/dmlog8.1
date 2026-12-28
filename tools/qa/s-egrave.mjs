// 墓地が空だと何も起きない効果（《パーリ騎士の心絵》など。12-28 ユーザーの依頼）と、墓地が空でもシャッフルだけは行う効果（《ポクチンちん》など）。src/fx/emptyGrave.js
const F = "予言者クルト", J = "解体人形ジェニー", KO = "パーリ騎士の心絵", BT = "バース＝ターブ", BS = "ボルシャック・ドラゴン", PO = "ポスト＝ポッター", YES = "/^する$/";
const X = (n, c) => Array(n).fill(c), D = [BS, ...X(29, F)];
const say = (p) => p.L.filter((l) => l.includes("何もしなかった")), asked = (p) => p.L.some((l) => /プレイヤー.*(自分|相手)/.test(l));
const put = (P, k) => (x) => x.fx(x[P], [{ k: "pick", from: "hand", n: k, upTo: false, may: false, to: "battle", f: {} }]);
const n = (l, c) => l.filter((y) => y.includes(c)).length;
export default [
  { q: 1, t: "心絵：どちらの墓地も空なら、聞かずに片づけて、記録に1行", A: { hand: [KO] }, go: ["put 心絵"], end: (a, b, x) => say(a).length === 1 && say(a)[0].includes(KO) && !asked(a) && !x.A.fx() },
  { q: 2, t: "心絵：自分の墓地にあれば聞く", A: { hand: [KO], grave: [J, J] }, go: ["put 心絵"], a: ["/^自分$/"], end: (a) => !say(a).length && a.g.length === 0 && n(a.d.slice(-2), J) === 2 },
  { q: 3, t: "心絵：相手の墓地だけにあれば聞く（相手を選べる）", A: { hand: [KO] }, B: { grave: [J, J] }, go: ["put 心絵"], a: ["/^相手$/"], end: (a, b) => !say(a).length && b.g.length === 0 && n(b.d.slice(-2), J) === 2 },
  { q: 4, t: "心絵・バース＝ターブ・心絵：全部が何も起きないなら、一覧を出さずに1行でまとめて片づける", A: { hand: [KO, BT, KO] }, go: [put("A", 3)], end: (a, b, x) => say(a).length === 1 && say(a)[0].includes(`《${KO}》×2`) && say(a)[0].includes(BT) && !x.A.fx() },
  { q: 5, t: "ほかの効果が先：墓地が増えたら、心絵は残って聞く", A: { hand: [KO, PO], deck: [J, J, ...X(20, F)] }, go: [put("A", 2)], a: ["心絵+ポスト", "ポスト", "no", "/^自分$/"], end: (a) => !say(a).length && a.g.length === 0 && n(a.d, J) === 2 && a.d[a.d.length - 1] === J },
  { q: 6, t: "ほかの効果が残っている間に心絵を選んだ時は、片づけずに聞く", A: { hand: [KO, PO], deck: [J, J, ...X(20, F)] }, go: [put("A", 2)], a: ["心絵+ポスト", "心絵", "/^自分$/", "no"], end: (a) => !say(a).length && a.g.length > 0 },
  { q: 7, t: "相手の手札を先に捨てさせたら、心絵は残って相手を選べる（相手の盤面が届くのを待つ）", A: { hand: [KO, J] }, B: { hand: [BS] }, go: [put("A", 2)], a: ["ジェニー", "ボルシャック", "/^相手$/"], end: (a, b) => !say(a).length && b.g.length === 0 && b.d[b.d.length - 1].includes("ボルシャック") },
  { q: 8, t: "型破の兎：マナに置いた後、残りが何も起きないなら聞かない", A: { hand: ["型破の兎"] }, go: ["put 型破"], end: (a, b, x) => a.m.length === 1 && say(a).length === 1 && say(a)[0].includes("残りの効果") && !x.A.fx() },
  { q: 9, t: "相手の画面でも同じ（Bの番に、Bの心絵）", A: {}, B: { hand: [KO] }, go: ["end", "b:start", "b:put 心絵"], end: (a, b, x) => say(b).length === 1 && !x.B.fx() },
  { q: 10, t: "CPUの心絵：同じに片づける", cpu: true, A: {}, B: { hand: [KO] }, go: [put("B", 1), "wait 8"], end: (a, b, x) => say(b).length === 1 && !asked(b) && !x.B.fx() },
  { q: 11, t: "ポクチンちん：墓地が空でも聞いて、自分の山札だけシャッフルする", A: { hand: ["ポクチンちん"], deck: D }, B: { deck: D }, go: ["put ポクチン"], a: ["/^自分$/"], end: (a, b) => !say(a).length && a.d[0] !== BS && a.d.length === 30 && b.d[0] === BS },
  { q: 12, t: "ポクチンちん：墓地が空の相手も選べて、相手の山札だけシャッフルする", A: { hand: ["ポクチンちん"], deck: D }, B: { deck: D }, go: ["put ポクチン"], a: ["/^相手$/"], end: (a, b) => !say(a).length && a.d[0] === BS && b.d[0] !== BS && b.d.length === 30 },
  { q: 13, t: "オリーブオイル：同じ（相手）", A: { hand: ["埋没のカルマ オリーブオイル"], deck: D }, B: { deck: D }, go: ["put 埋没"], a: ["/^相手$/"], end: (a, b) => a.d[0] === BS && b.d[0] !== BS },
  { q: 14, t: "サーディン：同じ（自分）", A: { hand: ["缶隊長 サーディン"], deck: D }, go: ["put 缶隊長"], a: ["/^自分$/"], end: (a) => a.d[0] !== BS && a.d.length === 30 },
  { q: 15, t: "ピュリファイ・ジョーカー：シャッフルしてから2枚引く", A: { hand: ["審秘の精霊ピュリファイ・ジョーカー"], deck: D }, B: { deck: D }, go: ["put 審秘"], a: ["/^相手$/"], end: (a, b) => a.h.length === 2 && n(a.h, BS) === 1 && b.d[0] !== BS },
  { q: 16, t: "メガ・ドラゲナイ・ドラゴン：攻撃する時、墓地が空でもシャッフルする", A: { battle: ["メガ・ドラゲナイ・ドラゴン"], deck: D }, go: ["atk メガ"], a: ["/^自分$/"], end: (a) => a.d[0] !== BS && a.d.length === 30 },
  { q: 17, t: "シャコガイル：墓地が空でもシャッフルする", A: { hand: ["水上第九院 シャコガイル"], deck: D }, go: ["put シャコガイル"], end: (a) => a.d[0] !== BS },
  { q: 18, t: "クローチェ・フオーコ：お互いの墓地が空でも、両方シャッフルする（37183）", A: { hand: ["龍素記号Xf クローチェ・フオーコ"], deck: D }, B: { deck: D }, go: ["put 龍素"], end: (a, b) => a.d[0] !== BS && b.d[0] !== BS },
  { q: 19, t: "ブラッドゥ：墓地が空の相手を選んで、シャッフルだけ（42956）", A: { hand: ["凶鬼98号 ガシャゴン／堕呪 ブラッドゥ"], deck: D }, B: { deck: D }, go: ["spell 凶鬼98号"], a: ["効果 2"], end: (a, b) => b.d[0] !== BS && b.d.length === 30 },
  { q: 20, t: "オキヨメ：墓地が空の相手を選んで、シャッフルだけ（42956）", A: { hand: ["清浄のカルマ インカ／オキヨメ・水晶チャージャー"], deck: D }, B: { deck: D }, go: ["spell 清浄"], a: ["効果 2"], end: (a, b) => b.d[0] !== BS && a.d[0] === BS },
  { q: 21, t: "床弾坊：相手の墓地が空でも、相手の山札をシャッフルする", A: { hand: ["床弾坊"] }, B: { deck: D }, go: ["spell 床弾坊"], end: (a, b) => b.d[0] !== BS },
  { q: 22, t: "デュエランド：離れた時、墓地に自分だけでもシャッフルする", A: { battle: ["夢の変形 デュエランド"], deck: D }, go: ["bounce デュエランド"], end: (a) => a.d[0] !== BS && a.d.length === 31 },
  { q: 23, t: "ポクチンちんと心絵がいっしょ：ポクチンちんは聞き、心絵は残りがそれだけになってから片づく", A: { hand: [KO, "ポクチンちん"], deck: D }, go: [put("A", 2)], a: ["ポクチン", "/^自分$/"], end: (a, b, x) => a.d[0] !== BS && say(a).length === 1 && !x.A.fx() },
  { q: 24, t: "グィムショウ（聞かずに進む物）は前のまま止まらない", A: { hand: ["緑知銀 グィムショウ", KO] }, go: [put("A", 2)], end: (a, b, x) => !x.A.fx() && !asked(a) },
  { q: 25, t: "相手が破壊するクリーチャーを選んでいる間は心絵を片づけない。破壊されたら相手を選べる", A: { hand: [KO, "蛇修羅コブラ"] }, B: { battle: [J, BS] }, go: [put("A", 2)], a: ["心絵+蛇修羅", "蛇修羅", "/^相手$/"], b: ["ジェニー"], end: (a, b) => !say(a).length && b.g.length === 0 && b.d[b.d.length - 1] === J },
  { q: 26, t: "CPU（ポクチンちん）：墓地が空でも止まらずに終わる", cpu: true, B: { hand: ["ポクチンちん"], deck: D }, A: { deck: D }, go: [put("B", 1), "wait 8"], end: (a, b, x) => !x.B.fx() && !say(b).length && (a.d[0] !== BS || b.d[0] !== BS) },
  { q: 27, t: "《エンター・ザ・ショベル》は、墓地が空ならシャッフルもしない（36646。選んだカードを戻す効果）", A: { hand: ["掘削機装エンター・ザ・ショベル"], deck: D }, B: { deck: D }, go: ["put 掘削"], end: (a, b, x) => a.d[0] === BS && b.d[0] === BS && !x.A.fx() },
];
