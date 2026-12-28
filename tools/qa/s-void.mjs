// 進行不能（競技イベント運営ルール 4.5、公式Q&A 32486・45929）：抜けられない強制のくり返しは、その動きを止めて先へ進める（12-26）
const X = (n, c) => Array.from({ length: n }, () => c);
const F = "予言者クルト", RO = "ロッキーロック", MG = "百発人形マグナム", KO = "コーライル", TA = "♪立ち上がる 悪魔に天使 堕ちるかな", G = "∞龍 ゲンムエンペラー", E = "神聖龍 エモーショナル・ハードコア", J = "青銅の鎧";
const EV = "エヴォル・ドギラゴン", MN = "開運うれぴーマネッキー", PA = "偽りの名 パピロニア", BU = "凶戦士ブレイズ・クロー";
const has = (l, n) => l.some((x) => x.includes(n));
const stop = (r) => /進行不能になるため/.test(r.L.join());
const must = (x) => x.A.S().change("点検", (s) => (s.tmp = [{ id: s.z.battle[0], text: "可能なら攻撃する（点検）", until: "mystart", kws: [], power: 0, bplus: 0, n: 1 }]));
const tel = (f) => async (x) => { x.tel = {}; f(x); for (let i = 0; i < 20; i++) { await x.T.run(0.3); for (const P of ["A", "B"]) if (/進行不能になるため/.test(x[P].txt())) x.tel[P] = 1; } }; // テロップがお互いの画面に出るか
const atk = (n, k) => X(k, "atk " + n);
const gst = (n) => ({ n, st: { declN: G } });
export default [
  { q: 32486, t: "超GRが《ロッキーロック》だけで、相手に《百発人形マグナム》：GR召喚を止めて、パラリラの続き（1枚引く）へ進む", A: { hand: ["パラリラ・セーリング"], gr: [RO, RO] }, B: { battle: [MG] }, go: ["spell パラリラ", "wait 20"], end: (a) => stop(a) && a.b.length === 0 && a.h.length === 1 && a.g.length === 1, v: 1 },
  { q: 32486.1, t: "超GRにほかのクリーチャーがいれば、止めない", A: { hand: ["パラリラ・セーリング"], gr: [RO, RO, "全能ゼンノー"] }, B: { battle: [MG] }, go: ["spell パラリラ", "wait 10"], end: (a) => !stop(a), v: 1 },
  { q: 32486.2, t: "CPU：マグナムのCPU対戦でも止まって先へ進む", cpu: true, A: { hand: ["パラリラ・セーリング"], gr: [RO, RO] }, B: { battle: [MG] }, go: ["spell パラリラ", "wait 20"], end: (a) => stop(a) && a.h.length === 1, v: 1 },
  { q: 45929, t: "7の宣言はできない。ほかの数字は言える", A: { battle: [G], hand: [TA] }, B: { battle: [gst(E)] }, go: ["spell ♪立ち"], a: ["数:7", "数:6"], end: (a, b, x) => a.g.length === 1 && /数字】6/.test(a.L.join()) && !/数字】7/.test(a.L.join()), v: 1 },
  { q: 45929.1, t: "7を言った後に、選ばれているゲンムエンペラーは出せない", A: { battle: [F], hand: [TA, G] }, B: { battle: [gst(E)] }, go: ["spell ♪立ち", tel((x) => x.A.S().useCard(x.find(x.A, "ゲンム"), "battle", "creature"))], a: ["数:7"], end: (a, b, x) => has(a.h, "ゲンム") && x.tel.A === 1 && x.tel.B === 1, v: 1 },
  { q: 45929.2, t: "ゲンムエンペラーが選ばれていなければ、出せる", A: { battle: [F], hand: [TA, G] }, B: { battle: [{ n: E, st: { declN: F } }] }, go: ["spell ♪立ち", "sum ゲンム"], a: ["数:7"], end: (a) => has(a.b, "ゲンム"), v: 1 },
  { q: 45929.3, t: "類似例 勝熱と弾丸と自由の決断：エモーショナルは選べない", A: { battle: [G], hand: ["勝熱と弾丸と自由の決断"] }, B: { battle: [gst(E)] }, go: ["spell 勝熱"], a: ["＋3", "＋2", "/^決定/", "エモーショナル", F], end: (a, b, x) => a.g.length === 1 && !x.B.st().tmp?.some((t) => /無視/.test(t.text)), v: 1 },
  { q: 45929.4, t: "CPU：7の宣言はほかの数字にする", cpu: true, A: { battle: [gst(E), F] }, B: { battle: [G], hand: [TA], mana: X(5, "アクア・ハルカス") }, go: ["end", "wait 60"], end: (a, b) => !/数字】7/.test(b.L.join()), v: 1 },
  { q: 4, t: "可能なら攻撃する：抜けられない攻撃は止まり、攻撃しなくてもターンを終われる", A: { battle: [{ n: EV, under: [BU] }] }, B: { battle: [{ n: MN, tap: 1 }, { n: PA, tap: 1 }] }, go: [must, ...atk("エヴォル > マネッキー", 6), "end", "wait 2"], end: (a, b, x) => stop(a) && (a.L.join().match(/を攻撃（|のクリーチャーを攻撃/g) || []).length <= 5 && x.A.S().vsTurn !== "me", v: 1 },
  { q: 4.1, t: "ほかに攻撃できるクリーチャーがいれば、止めない", A: { battle: [{ n: EV, under: [BU] }, BU] }, B: { battle: [{ n: MN, tap: 1 }, { n: PA, tap: 1 }] }, go: [must, ...atk("エヴォル > マネッキー", 6)], end: (a) => !stop(a), v: 1 },
  { q: 34809, t: "コーライルの出し合い（何ターンもかかる）は止めない", A: { hand: [KO], deck: 20 }, B: { battle: [KO] }, go: ["put コーライル"], a: ["相:コーライル"], end: (a, b) => !stop(a) && b.b.length === 0, v: 1 },
  { q: 1, t: "《斬隠オロチ》：山札に進化でないクリーチャーがなければ、全部見て戻すだけ", A: { hand: ["斬隠オロチ"] }, B: { battle: [{ n: EV, under: [BU] }], deck: X(6, "デーモン・ハンド") }, go: ["put 斬隠オロチ", "wait 10"], a: ["相:エヴォル"], end: (a, b) => b.d.length >= 7, v: 1 },
  { q: 42372, t: "《特級チューシ・シャオ・ハン》で、お互いの山札が同時に0枚：両方負け", A: { hand: ["特級チューシ・シャオ・ハン"], deck: 2 }, B: { deck: 2 }, go: ["sum 特級チューシ・シャオ・ハン", (x) => (x.r = [x.A.S().vsResultRef, x.B.S().vsResultRef]), "wait 20"], end: (a, b, x) => (console.log(JSON.stringify(x.r.map((q) => q.current))), x.r.every((q) => q.current && q.current.draw)), v: 1 },
  // 12-28（loops-web-2）：ネットで「誰も止められないループ」と紹介されている形
  { q: 2, t: "山札も場も《斬隠オロチ》だけ：出し直しが続くので、途中で止めて先へ進む", A: { hand: ["斬隠オロチ"], battle: ["斬隠オロチ"], deck: X(8, "斬隠オロチ") }, B: {}, go: ["put 斬隠オロチ", "wait 40"], end: (a) => stop(a) && a.b.length === 2 && a.d.length === 8 },
  { q: 3, t: "《チェシャ・ルピア》と《熱血の誓い》に、相手の《百発人形マグナム》：選ぶ所がないので止まる", A: { battle: ["チェシャ・ルピア", "熱血の誓い"] }, B: { battle: [MG] }, go: ["b:kill チェシャ", "wait 30"], end: (a) => stop(a) && has(a.g, "チェシャ") },
  { q: 5, t: "《阿修羅ムカデ》同士：「出してもよい」なので、どちらかがやめれば終わる（止めない）", A: { hand: ["阿修羅ムカデ"] }, B: { battle: ["阿修羅ムカデ"] }, go: ["put 阿修羅ムカデ", "wait 10"], a: ["相:阿修羅ムカデ", "/^する/", "相:阿修羅ムカデ", "=no"], b: ["/^する/", "相:阿修羅ムカデ", "/^する/", "相:阿修羅ムカデ"], end: (a, b) => !stop(a) && !stop(b) && has(a.g, "阿修羅") && has(b.b, "阿修羅") },
];
