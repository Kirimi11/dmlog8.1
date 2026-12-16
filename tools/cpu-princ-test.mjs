// ゲームの考え方と、デッキのタイプごとの勝ち方（cpuPrinciples.js）のテスト：node tools/cpu-princ-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const P = await import(new URL("../src/cpuPrinciples.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
// ---- 1試合のまとめ ----
const tags = (n) => ({ 軽いクリ: { creature: 1 }, ドロー: { spell: 1, draw: 1 }, 除去: { spell: 1, removal: 1 }, 切り札: { creature: 1 } }[n] || {});
const log = (o) => {
  const es = [];
  for (let t = 1; t <= o.turn; t++) {
    if (t <= (o.ch3 || 0)) es.push({ l: "《X》を手札からマナゾーンへ", t });
    if (t === 2 && o.cr) es.push({ l: "《軽いクリ》を使う", t });
    if (t === 3 && o.draw) es.push({ l: "《ドロー》を唱える", t }, { l: "《ドロー》を唱える", t });
    if (t === o.fin) es.push({ l: "《切り札》を使う", t });
    if (o.atk && t >= o.atk) es.push({ l: `《軽いクリ》で相手プレイヤー${t === o.turn && o.won ? "にとどめ" : "を攻撃"}`, t });
    es.push({ l: `${t}ターン目を終了`, t });
  }
  return P.summarizeGame(es, { won: o.won, me: o.me || "ビートダウン", opp: o.opp || "", fin: ["切り札"], tags });
};
const g1 = log({ turn: 6, ch3: 3, cr: 1, draw: 1, fin: 5, atk: 4, won: true });
ok(g1.ch3 === 3 && g1.cr3 && g1.draws === 2 && g1.firstAtk === 4 && !g1.atkGap && g1.fin === 5, "まとめ：序盤のマナ・クリーチャー・ドロー・攻撃・切り札");
ok(g1.route === "fin" && g1.won && g1.turn === 6, "勝ち方：切り札");
ok(log({ turn: 5, ch3: 3, cr: 1, atk: 3, won: true }).route === "beat", "勝ち方：攻め切り");
// ---- 学ぶ：序盤にマナを置いた試合ほど勝つ → 「序盤はマナ」が強くなる ----
const games = [];
for (let i = 0; i < 14; i++) games.push(log({ turn: 7, ch3: 3, cr: i % 2, atk: 5, won: i % 7 !== 0 }));
for (let i = 0; i < 14; i++) games.push(log({ turn: 7, ch3: 1, cr: i % 2, atk: 5, won: i % 4 === 0 }));
const L = P.learnPrinciples(games, {});
const em = L.find((x) => x.k === "earlyMana");
console.log(`   序盤のマナ：強さ ${em.w}（はじめ ${em.w0}）・${em.ev}`);
ok(em.w > em.w0 && em.n === 28, "データで「序盤はマナを伸ばす」が強くなる");
// 相手のタイプ別：コントロール相手に早く攻めた試合は負け → 「むやみに割らない」が強くなる
const g2 = [];
for (let i = 0; i < 10; i++) g2.push(log({ turn: 8, ch3: 3, atk: 3, won: false, opp: "コントロール" }));
for (let i = 0; i < 10; i++) g2.push(log({ turn: 8, ch3: 3, atk: 6, won: i % 5 !== 0, opp: "コントロール" }));
const L2 = P.learnPrinciples(g2, {});
const nb = L2.find((x) => x.k === "noBreakCtrl");
ok(nb.w > nb.w0, `コントロール相手：むやみに割らない（${nb.w0}→${nb.w}）`);
ok(nb.byType["コントロール"] > nb.w0, "相手のタイプ別の強さ");
// ---- 判断が変わる ----
const pr = P.princCtx("コントロール", L2);
const base = { oshield: 5, oblk: 0, oboard: 1, omax: 1000, board: 1, shield: 5, turn: 4, ready: 1 };
const e0 = C.attackEdge(null, base, { p: 5000 });
const e1 = C.attackEdge(null, { ...base, princ: pr, otype: "コントロール" }, { p: 5000 });
ok(e1 < e0, `コントロール相手には攻撃しにくく（${e0}→${e1}）`);
const prA = P.princCtx("速攻", L);
const c2 = [{ id: 1, n: "ブロッカー", cost: 3, tags: { creature: 1, blocker: 1 } }, { id: 2, n: "大きいの", cost: 4, tags: { creature: 1 } }];
ok(C.pickUse(c2, null, 4, [], { princ: prA, otype: "速攻", turn: 4 }).n === "ブロッカー", "速攻相手には守りのカードを先に");
ok(C.pickUse(c2, null, 4, [], { turn: 4 }).n === "大きいの", "（考え方がなければ大きいほう）");
const rm = [{ id: 1, n: "除去", cost: 3, tags: { spell: 1, removal: 1 } }, { id: 2, n: "クリ", cost: 4, tags: { creature: 1 } }];
ok(C.pickUse(rm, null, 5, [], { princ: P.princCtx("", L), obig: true, turn: 5 }).n === "除去", "相手の大きいクリーチャーから除去");
const b0 = C.blockEdge(null, { shield: 2, oboard: 3 }, { ap: 5000, bp: 2000, target: "player", breaks: 1 });
const b1 = C.blockEdge(null, { shield: 2, oboard: 3, princ: P.princCtx("", L) }, { ap: 5000, bp: 2000, target: "player", breaks: 1 });
ok(b1 > b0, `相手の打点が足りそうなら守る（${b0}→${b1}）`);
ok(P.princFx(P.princCtx("", P.learnPrinciples([], { trigRisk: { d: 0.3 } })), "extra", null, { oshield: 3 }) === 1, "S・トリガーの分、とどめの打点を1つ多め（強いとき）");
// ---- 人が直す・文で教える ----
P.editPrinciple("earlyMana", "off");
ok(P.learnPrinciples(games).find((x) => x.k === "earlyMana").w === 0, "「消す」で効かなくなる");
P.editPrinciple("earlyMana", "on");
P.editPrinciple("handAdv", "weak");
ok(P.learnPrinciples([]).find((x) => x.k === "handAdv").w < 0.6, "「弱める」");
const got = P.teachPrinciple("速攻相手には守りを優先して受けきる。コンボ相手には早く攻めて間に合わせない");
ok(got.map((x) => x.k).join(",") === "defVsAggro,raceCombo", "文で教えた考え方");
// ---- 勝ち方（デッキのタイプごと） ----
const wp = P.winPatterns([...games, log({ turn: 9, ch3: 3, fin: 8, won: true, me: "ランプ" })]);
console.log("   " + wp.map((x) => x.text).join("\n   "));
ok(wp.some((x) => x.type === "ランプ" && x.routes.fin === 1) && wp[0].n === 28, "デッキのタイプごとの勝ち方");
ok(P.strengthLabel(0.7) === "高" && P.strengthLabel(0.5) === "中" && P.strengthLabel(0.2) === "低", "強さの言葉");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
