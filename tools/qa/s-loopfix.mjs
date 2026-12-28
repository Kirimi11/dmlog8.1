// 12-28：知られているループを回して見つけた、カードの処理の抜け（tools/loops-web）
const F = "予言者クルト", MG = "百発人形マグナム", ZB = "黒神龍ザルバ", CL = "チェシャ・ルピア", DR = "ボルシャック・ドラゴン", BI = "ビシャモンス・デーケン／「深淵より来たれ、魂よ」", KY = "魔導管理室 カリヤドネ／ハーミット・サークル";
const X = (n, c) => Array.from({ length: n }, () => c), has = (l, n) => l.some((y) => y.includes(n)), no = (l, n) => !has(l, n);
export default [
  { q: 1, t: "墓地からすべて出した時も、出た時が1体ずつ起きる", A: { hand: [BI], grave: [ZB, ZB], mana: X(9, "天災 デドダム") }, B: { hand: [] }, go: [`spell ${BI}`], a: [], end: (a, b) => a.b.length === 2 && b.h.length === 2 },
  { q: 2, t: "チェシャ・ルピア：自分のドラゴンが破壊されたら墓地から出る", A: { battle: [DR], grave: [CL] }, go: ["b:start", "b:kill ボルシャック"], a: [], end: (a) => has(a.b, CL) },
  { q: 3, t: "チェシャ・ルピア：ドラゴンでなければ出ない", A: { battle: [F], grave: [CL] }, go: ["b:start", "b:kill クルト"], a: [], end: (a) => no(a.b, CL) },
  { q: 4, t: "チェシャ・ルピア×熱血の誓い：どのクリーチャーもドラゴン", A: { battle: [F, "熱血の誓い"], grave: [CL] }, go: ["b:start", "b:kill クルト"], a: [], end: (a) => has(a.b, CL) },
  { q: 5, t: "カリヤドネ：唱えた呪文は1枚ごとに山札の下（次の呪文の前に戻っている）", A: { hand: [KY], grave: ["セイレーン・コンチェルト", "ブラッディ・クロス", ...X(12, "ブラッディ・タイフーン")], mana: ["アクア・ガード"], deck: [F, F] }, go: [`sum ${KY}`], a: ["コンチェルト+クロス", "アクア", "アクア"], end: (a) => a.d.length === 2 && a.d[0].includes("コンチェルト") && a.d[1].includes("クロス") },
  { q: 6, t: "I am：コストを支払わずに召喚したら、進化ではない自分のクリーチャーがすべて手札に戻る", A: { battle: X(5, "貝獣 ラリア"), hand: ["I am"] }, go: [(x) => { const S = x.A.S(), o = S.altOptions(x.find(x.A, "I am", ["hand"])).find((y) => /支払わず/.test(y.title)); o.run(); }], a: ["/重ねずに出す/"], end: (a) => a.b.length === 0 && a.h.length === 6 },
  { q: 7, t: "最終兵ッキー：下にカードがあるクリーチャーを山札の下に置く時、束の順番を持ち主が選ぶ（公式Q&A 43765）", A: { battle: [{ n: "ジョット・首魁・ジョラゴン", under: ["Dr.富士山ッピング"] }], hand: ["最終兵ッキー"], mana: X(5, F), deck: X(3, F) }, go: ["sum 最終兵ッキー"], a: ["ジョラゴン", "=富士山+ジョラゴン", "no", "no", "no"], end: (a) => a.d.slice(-2)[0].includes("富士山") && a.d.slice(-1)[0].includes("ジョラゴン") },
];
