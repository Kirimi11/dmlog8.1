// CPUの「おかしな手」の直しのテスト（CPUと何度も対戦して見つけた手）：node tools/cpu-quality-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const CB = await import(new URL("../src/cpuCombo.js", import.meta.url).href);
const { makePlan } = await import(new URL("../src/cpuPlan.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;

// ---- 1. 数で押す：ブロッカー1体は1回しかブロックできない ----
// 攻撃できるクリーチャー4体・相手のブロッカー（4000）1体：小さいクリーチャーでも攻撃する（前は全員「負けるだけ」で止まっていた）
const sw = { oshield: 5, oblk: 1, oblkP: 4000, oboard: 2, omax: 4000, board: 4, shield: 5, ready: 4 };
ok(C.suicideAtk(sw, 2000) === false, "攻撃できる数がブロッカーよりずっと多ければ、負けるだけの攻撃ではない");
ok(C.attackEdge(null, sw, { p: 2000 }) >= 0.5, `数で押す場面は攻撃したほうがよい（${C.attackEdge(null, sw, { p: 2000 })}）`);
// 攻撃できるのが2体・ブロッカーも2体：止められるだけなので攻撃しない
const sw2 = { ...sw, oblk: 2, ready: 2 };
ok(C.suicideAtk(sw2, 2000) === true && C.attackEdge(null, sw2, { p: 2000 }) === 0, "ブロッカーで全部止められるなら、負けるだけの攻撃はしない");
ok(C.swarmOk({ ready: 3, oblk: 1 }) && !C.swarmOk({ ready: 2, oblk: 2 }) && !C.swarmOk({ ready: 3, oblk: 0 }), "数で押せるか（swarmOk）");

// ---- 2. コンボ：いらなくなった準備の手順 ----
const du = { names: ["サーチS", "軽減A", "大型B", "メイ"], steps: { サーチS: ["search"], 軽減A: ["reduce"], 大型B: ["fin", "big"], メイ: ["fin"] }, meta: {}, combos: [], hide: [] };
const route = { key: "search>fin", steps: ["search", "fin"], src: "hyp", c: 0, win: 0 };
// ゴールのカード（コスト1のメイ）がもう手札にある：サーチは済んだことにして、ゴールを待たせない
const e1 = CB.evalRoute(route, { hand: [{ n: "サーチS", cost: 2 }, { n: "メイ", cost: 1 }], board: [], grave: [], used: [], mana: 1, free: 1, turn: 1 }, du);
ok(e1.fill[0].done && !e1.miss.length, "ゴールのカードが手札にあれば、サーチの手順は済み");
const book = [{ id: "fin", goal: "fin", routes: [route] }];
const f1 = CB.pickRoute(book, { hand: [{ n: "サーチS", cost: 2 }, { n: "メイ", cost: 1 }], board: [], grave: [], used: [], mana: 1, free: 1, turn: 1 }, du);
ok(f1 && !f1.pieces.includes("サーチS"), "サーチのカードはパーツにしない（マナに置ける）");
const mei = { id: 1, n: "メイ", cost: 1, tags: { creature: 1 }, playable: true };
ok(C.pickUse([mei], null, 1, [], { turn: 1, free: 1, combo: f1 }) === mei, "1コストのゴールのカードを、サーチを待たずに使う");
// 軽減：両方使えるなら軽減が先（済みにしない）。軽減がなくてもいま使えて、両方は使えないなら済み
const rr = { key: "reduce>fin", steps: ["reduce", "fin"], src: "hyp", c: 0, win: 0 };
const e2 = CB.evalRoute(rr, { hand: [{ n: "軽減A", cost: 2 }, { n: "大型B", cost: 7 }], board: [], grave: [], used: [], mana: 7, free: 7, turn: 7 }, du);
ok(!e2.fill[0].done && e2.fill[0].n === "軽減A", "両方使えるなら、軽減を先に使う");
const e3 = CB.evalRoute(rr, { hand: [{ n: "軽減A", cost: 3 }, { n: "大型B", cost: 6 }], board: [], grave: [], used: [], mana: 6, free: 6, turn: 6 }, du);
ok(e3.fill[0].done && e3.fill[0].skip, "軽減を使うと大型が出せないなら、軽減は待たない");
// 1枚のカードはそのターンのマナでしか払えない：マナ4枚でコスト8のゴールは、4ターン先
const e4 = CB.evalRoute({ key: "fin", steps: ["card:大型B"], src: "hyp" }, { hand: [{ n: "大型B", cost: 8 }], board: [], grave: [], used: [], mana: 4, free: 5, turn: 4 }, du);
ok(e4.turns >= 3, `マナはためておけない：コスト8はマナ4枚から3ターン以上（${e4.turns}）`);
// 墓地肥やし→踏み倒しの見込みは、墓地から出すカードがあるときだけ
const duM = { names: ["肥やしM", "ただR", "墓地R"], steps: { 肥やしM: ["mill"], ただR: ["reanim"], 墓地R: ["reanim"] }, meta: { ただR: { e: "光のコスト3以下の呪文を1枚、コストを支払わずに自分の手札から唱えてもよい。" }, 墓地R: { e: "自分の墓地からクリーチャーを1体バトルゾーンに出す。" } } };
const hy = CB.hypoCombos(duM).filter((x) => x.goal === "reanim");
ok(hy.length === 1 && hy[0].routes[0].steps[1] === "card:墓地R", "手札からただで唱えるカードは、墓地肥やしのコンボにしない");

// ---- 3. 計画：次のターンからは、引いたカードをマナに置いてもよい ----
// 手札 2・3・4コスト、マナ1枚（2ターン目）：前は毎ターン手札のカードをマナに置く計画で、使えるカードが1枚だけだった
const pl = makePlan([{ id: 1, n: "二", cost: 2, civ: [] }, { id: 2, n: "三", cost: 3, civ: [] }, { id: 3, n: "四", cost: 4, civ: [] }], [[]], false, { turn: 2 });
const used = pl.steps.flatMap((s) => s.cards);
ok(used.length >= 2, `引いたカードをマナに置けば、手札のカードを2枚以上使える（${pl.text}）`);
ok(pl.now.includes("二"), "今使えるカードは今使う（先のターンのために今のマナを余らせない）");
ok(pl.steps.slice(1).every((s) => !s.charge || s.charge !== "二"), "次のターンからは、使う予定のカードをマナに置かない");

// 4ターン先まで見る：5コストの多色カードを残し（あとで使う）、今は2コストを使う（多色をマナに置くとタップされて何も使えない）
const pl2 = makePlan([{ id: 1, n: "水2", cost: 2, civ: ["水"] }, { id: 2, n: "大9", cost: 9, civ: ["水"] }, { id: 3, n: "多5", cost: 5, civ: ["水", "自然"] }, { id: 4, n: "自2", cost: 2, civ: ["自然"] }], [["自然"]], false, { turn: 2 });
ok(pl2.now.length === 1 && pl2.charge !== "多5", `今使える2コストを使い、多色はマナに置かない（${pl2.text}）`);

// 文明が足りず、重い切り札をマナに置くほかに今のターンに何も使えないなら、置いて使う（ほかに置けるカードがあれば切り札は残す：cpu-plan-test）
const pl3 = makePlan([{ id: 1, n: "闇5", cost: 5, civ: ["闇"] }, { id: 2, n: "闇自2", cost: 2, civ: ["闇", "自然"] }, { id: 3, n: "闇4", cost: 4, civ: ["闇"] }, { id: 4, n: "切札9", cost: 9, civ: ["自然"] }], [["闇"]], false, { turn: 2, free: 1, role: (n) => (n === "切札9" ? "fin" : "") });
ok(pl3.now.includes("闇自2") && pl3.charge === "切札9", `今のターンに使える唯一の方法なら、重い切り札をマナに置く（${pl3.text}）`);

// 相手にクリーチャーがいるとき、最後の除去カードはマナに置かない。同じ切り札が4枚あれば1枚はマナに置いてよい
{
  const B = (i) => ({ id: i, n: "ボル", cost: 6, civ: ["火"] });
  const h = [B(1), B(2), B(3), B(4), { id: 5, n: "デハン", cost: 6, civ: ["闇"] }, { id: 6, n: "凶1", cost: 1, civ: ["火"] }, { id: 7, n: "鎧", cost: 3, civ: ["自然"] }];
  const rl = (n) => (n === "デハン" ? "removal" : n === "ボル" ? "fin" : "");
  const p4 = makePlan(h, [["闇"], ["闇"], ["自然"], ["自然"]], false, { turn: 4, role: rl, ocr: 2 });
  ok(p4.charge !== "デハン", `相手にクリーチャーがいれば、最後の除去はマナに置かない（${p4.text}）`);
  ok(p4.charge === "ボル", `同じ切り札が4枚あれば1枚はマナに置く（${p4.text}）`);
}

// ---- 4. ブロック：生き残って倒せるブロックは、くせ（あまりブロックしない人のまね）でも迷わずする ----
const shyB = { atk: { pl: 5, cr: 0 }, turnT: { 3: 5 }, atkT: {}, myAtk: 10, blk: 1, notes: {} };
ok(C.blockEdge(shyB, { shield: 4, oboard: 6 }, { ap: 1000, bp: 8000, target: "player", breaks: 1 }) >= 0.8, "8000のブロッカーで1000の攻撃は必ずブロック");
ok(C.blockEdge(shyB, { shield: 4, oboard: 6 }, { ap: 6000, bp: 2000, target: "player", breaks: 1 }) < 0.5, "負けるだけのブロックはしない（シールドが多いとき）");

// ---- 5. クリーチャーを攻撃する価値：小さいクリーチャーより、シールドを割る ----
ok(!C.worthHit({ oshield: 4, shield: 5 }, { p: 1000, cost: 1 }), "小さいクリーチャー（1000）は攻撃せず、シールドを割る");
ok(C.worthHit({ oshield: 4, shield: 5 }, { p: 4000, blk: true, cost: 2 }), "ブロッカーは倒す");
ok(C.worthHit({ oshield: 4, shield: 5 }, { p: 7000, cost: 6 }), "大きいクリーチャーは倒す");
ok(!C.worthHit({ oshield: 0, shield: 5 }, { p: 7000, cost: 6, blk: true }), "相手のシールドが0枚なら、プレイヤーを攻撃する");
ok(C.worthHit({ oshield: 4, shield: 1 }, { p: 1000, cost: 1 }), "自分のシールドが少なければ、攻めてくるクリーチャーを減らす");

// ---- 6. コンボのログ：いらなくなった準備の手順は出さない ----
ok(CB.comboText(f1, du) === "", `サーチが済んだ（ゴールが手札にある）コンボはログに出さない（${CB.comboText(f1, du)}）`);
ok(/軽減/.test(CB.comboText(e2, du)) && !/軽減/.test(CB.comboText({ ...e3, fill: [...e3.fill, { s: "fin", n: "メイ", done: false }] }, du)), "使う準備の手順は出し、飛ばした手順は出さない");

// ---- 7. 出せないカード（同じ名前のドリーム・クリーチャーがもういる）：使う予定に入れず、マナに置く ----
{
  const hd = [{ id: 1, n: "夢J", cost: 3, civ: [], dead: 1 }, { id: 2, n: "三", cost: 3, civ: [] }, { id: 3, n: "五", cost: 5, civ: [] }];
  const pd = makePlan(hd, [[], [], []], false, { turn: 3 });
  ok(!pd.steps.some((x) => x.cards.includes("夢J")), `出せないカードは使う予定に入れない（${pd.text}）`);
  const rk = C.rankCharge(hd.map((x) => ({ ...x, tags: { creature: 1 }, playable: !x.dead && x.cost <= 3 })), null, 3, { turn: 3, mana: 3 });
  ok(rk[0].c.n === "夢J", `出せないカードからマナに置く（${rk.map((x) => x.c.n + x.s).join(",")}）`);
}

// ---- 8. 支払い：あとで使うカードの文明のマナは残す ----
{
  const fr = [{ id: "火", civ: ["火"] }, { id: "闇", civ: ["闇"] }, { id: "水", civ: ["水"] }, { id: "闇2", civ: ["闇"] }];
  const pk = C.payPick(fr, ["水"], 3, [["火"]]);
  ok(pk.length === 3 && pk.includes("水") && !pk.includes("火"), `水の3コストは火のマナを残して払う（${pk.join(",")}）`);
  const pk2 = C.payPick([{ id: "多", civ: ["火", "水"] }, { id: "水", civ: ["水"] }, { id: "自", civ: ["自然"] }], ["水"], 2, [["火"]]);
  ok(pk2.includes("水") && pk2.includes("自"), `多色のマナはあとで要る文明のために残す（${pk2.join(",")}）`);
}

// ---- 9. 前の計画どおりでも、このターンのマナを余らせる（多色をタップして置く）なら変える ----
{
  const cv = (x) => x.match(/光|水|闇|火|自然/g) || [];
  const hd = [["かぼちゃ", 2, "自然"], ["ラビ", 5, "光自然"], ["ラビ", 5, "光自然"], ["ピザ", 3, "光火自然"], ["マップ", 1, "自然"], ["メイ", 3, "自然"], ["トレス", 2, "自然"], ["トレス", 2, "自然"]].map((h, i) => ({ id: i, n: h[0], cost: h[1], civ: cv(h[2]) }));
  const prev = { steps: [{ turn: 4, cards: ["かぼちゃ", "マップ"] }, { turn: 5, cards: ["ラビ"] }, { turn: 6, cards: ["ラビ"] }] };
  const pp = makePlan(hd, [["自然"], ["自然"], ["自然"]], false, { turn: 4, free: 3, prev });
  ok(pp.charge !== "ラビ" && pp.steps[0].used === 4, `多色をタップして置くと3しか使えない：単色を置いて4使う（${pp.text}）`);
  const p2 = makePlan([["覇王", 4, "闇火"], ["覇王", 4, "闇火"], ["ヒバナ", 3, "光闇"], ["鋼鉄", 7, "光"], ["アカイブ", 2, "闇"], ["ナテハ", 2, "闇"]].map((h, i) => ({ id: i, n: h[0], cost: h[1], civ: cv(h[2]) })), [["闇", "火"], ["闇", "火"]], false, { turn: 3, free: 2 });
  ok(p2.charge !== "ヒバナ" && p2.steps[0].used === 3, `光の単色を置いて、光闇の3コストをこのターンに使う（${p2.text}）`);
}

// ---- 10. 除去の対象：いちばん危ないもの・とどめを止めるブロッカー・進化 ----
{
  const tv = C.targetVal;
  const small = { p: 2000, cost: 2, b: 1 }, big = { p: 9000, cost: 7, b: 2 }, blk = { p: 3000, cost: 3, b: 1, blk: 1 };
  ok(tv(big) > tv(small) && tv(big) > tv(blk), "ふだんは大きい・ブレイクの多いクリーチャーを選ぶ");
  ok(tv(blk, { near: true }) > tv(big, { near: true }), "とどめが近いときは、止めているブロッカーを先に");
  ok(tv({ ...blk, tap: 1 }, { near: true }) < tv(big, { near: true }), "タップしているブロッカーは、このターンのとどめを止めない");
  ok(tv({ p: 5000, cost: 5, b: 1, u: 2 }) > tv({ p: 6000, cost: 5, b: 1 }), "進化クリーチャー（下のカードもまとめて消せる）を先に");
  ok(tv({ ...small, tap: 1 }, { to: "tap" }) < 0, "タップする効果で、もうタップしているものは選ばない");
  ok(tv({ p: 4000, cost: 4, b: 1 }, { oppTurn: true }) > tv({ p: 5000, cost: 4, b: 1, tap: 1 }, { oppTurn: true }), "相手のターン（S・トリガー）は、まだ攻撃できるクリーチャーを先に");
}

// ---- 11. 守り：とどめを受けそうならブロッカーを残す・シールドが0になる攻撃はブロック ----
ok(C.holdBlocker([2, 1, 1], 3, 1) === true, "相手の打点4・シールド3：ブロッカー1体で攻撃すると次のターンにとどめを受ける→残す");
ok(C.holdBlocker([1], 3, 1) === false && C.holdBlocker([2, 2, 2, 1], 1, 1) === false, "とどめを受けない・残してもとどめを受けるなら、攻撃してよい");
ok(C.blockEdge(null, { shield: 2 }, { ap: 9000, bp: 2000, target: "player", breaks: 2, more: 1 }) === 1, "シールドが0枚になり、まだ攻撃できる相手がいるなら、負けるブロッカーでも止める");
ok(C.blockEdge(null, { shield: 5, oboard: 1 }, { ap: 9000, bp: 2000, target: "player", breaks: 2, more: 0 }) < 0.5, "シールドが多いうちは、負けるだけのブロックはしない");
// ---- 12. 使う順：ドローを先に・相手にクリーチャーがいないなら除去だけの呪文は使わない ----
{
  const dr = { id: 1, n: "ドロー", cost: 2, tags: { spell: 1, draw: 1 }, playable: true };
  const cr = { id: 2, n: "クリ", cost: 3, tags: { creature: 1 }, playable: true };
  ok(C.pickUse([cr, dr], null, 4, [], { turn: 4, free: 5 }) === dr, "両方使えるなら、ドローの呪文を先に");
  const rm = { id: 3, n: "除去", cost: 3, tags: { spell: 1, removal: 1 }, playable: true };
  ok(C.pickUse([rm], null, 4, [], { turn: 4, free: 5, oboard: 0 }) === null, "相手にクリーチャーがいなければ、除去だけの呪文は使わない");
  ok(C.pickUse([rm], null, 4, [], { turn: 4, free: 5, oboard: 1 }) === rm, "相手にクリーチャーがいれば使う");
}

// ---- 13. カードの種類：S・トリガーの説明（手札に加える時）をドローに数えない ----
{
  const { cardTags } = await import(new URL("../src/cpuPolicy.js", import.meta.url).href);
  const dh = cardTags({ t: "呪文", e: "S・トリガー（この呪文を自分のシールドゾーンから手札に加える時、コストを支払わずにすぐ唱えてもよい）\n相手のクリーチャーを1体選び、破壊する。" });
  ok(dh.removal && dh.trigger && !dh.draw, `デーモン・ハンドは除去で、ドローではない（${Object.keys(dh)}）`);
  ok(cardTags({ t: "呪文", e: "S・トリガー\nクリーチャーを1体選び、持ち主の手札に戻す。" }).removal, "「クリーチャーを1体選び、手札に戻す」も除去に数える");
}

// ---- 14. 相手にクリーチャーがいない：除去だけのカード（3枚ある）をマナに置き、使えるクリーチャーは残す ----
{
  const R = { removal: 1, spell: 1 }, CR = { creature: 1 };
  const hd = [["DH", 6, R], ["DH", 6, R], ["DH", 6, R], ["ストーム", 4, CR], ["ハンドガン", 3, CR], ["ボル", 6, CR]].map((h, i) => ({ id: i, n: h[0], cost: h[1], civ: [], tags: h[2] }));
  const p0 = makePlan(hd, [[], [], [], []], false, { turn: 5, free: 4, ocr: 0 });
  ok(p0.charge === "DH", `相手にクリーチャーがいなければ、除去をマナに置く（${p0.text}）`);
  const p1 = makePlan(hd.slice(0, 1).concat(hd.slice(3)), [[], [], [], [], [], []], true, { turn: 7, free: 6, ocr: 0 });
  ok(!p1.now.includes("DH"), `相手にクリーチャーがいなければ、このターンに除去を使う予定にしない（${p1.text}）`);
}

// ---- 15. 山札が少ないときは、ドローの呪文を使わない（山札切れで負けていた） ----
{
  const dr = { id: 1, n: "ドロー", cost: 2, tags: { spell: 1, draw: 1 }, playable: true };
  ok(C.pickUse([dr], null, 9, [], { turn: 9, free: 5, deckN: 3 }) === null, "山札3枚ではドローの呪文を使わない");
  ok(C.pickUse([dr], null, 9, [], { turn: 9, free: 5, deckN: 20 }) === dr, "山札が多ければ使う");
}

// ---- 16. 2枚ある重い切り札（この先4ターンでは使えない）は1枚マナに置いてよい。今使える軽いカードは残す ----
{
  const cv = (x) => x.match(/光|水|闇|火|自然/g) || [];
  const hd = [["ギリ", 8, "水"], ["真気楼", 5, "光水闇"], ["エルボ", 4, "光水"], ["ブレイン", 2, "水"], ["真気楼", 5, "光水闇"], ["ラビ", 3, "水"], ["ギリ", 8, "水"]].map((h, i) => ({ id: i, n: h[0], cost: h[1], civ: cv(h[2]) }));
  const pf = makePlan(hd, [["光", "水", "闇"], ["水"], ["光"]], false, { turn: 4, free: 3, role: (n) => (n === "ギリ" ? "fin" : "") });
  ok(pf.charge === "ギリ", `マナ3枚で手札に8コストの切り札が2枚：1枚はマナに置く（${pf.text}）`);
  const pf2 = makePlan(hd.filter((x) => x.id !== 6), [["光", "水", "闇"], ["水"], ["光"]], false, { turn: 4, free: 3, role: (n) => (n === "ギリ" ? "fin" : "") });
  ok(pf2.charge !== "ギリ", `1枚だけの切り札は置かない（${pf2.text}）`);
}

// ---- 17. コンボのゴールのカードでも、そろうのがずっと先で、ほかに使うカードがないなら使う（ドローなど） ----
{
  const gr = { id: 1, n: "グリモア", cost: 4, tags: { spell: 1, draw: 1 }, playable: true };
  const far = { pieces: ["グリモア"], payoff: "グリモア", miss: ["mill"], nowOk: false, next: [], turns: 3, fill: [] };
  ok(C.pickUse([gr], null, 4, [], { turn: 4, free: 4, combo: far }) === gr, "コンボが3ターン先なら、ドローのゴールのカードを今使う（マナを余らせない）");
  ok(C.pickUse([gr], null, 4, [], { turn: 4, free: 4, combo: { ...far, turns: 1 } }) === null, "コンボが次のターンにそろうなら待つ");
}

// ---- 18. 山札が少ないときは、山札を減らすクリーチャー（ドロー・マナ加速）より、ほかのカードを先に ----
{
  const dc = { id: 1, n: "引くクリ", cost: 5, tags: { creature: 1, draw: 1 }, playable: true };
  const pc = { id: 2, n: "ただのクリ", cost: 5, tags: { creature: 1 }, playable: true };
  ok(C.pickUse([dc, pc], null, 9, [], { turn: 9, free: 5, deckN: 6 }) === pc, "山札6枚：ドローつきのクリーチャーは後回し");
  ok(C.pickUse([{ id: 3, n: "加速", cost: 2, tags: { spell: 1, boost: 1 }, playable: true }], null, 9, [], { turn: 9, free: 5, deckN: 4 }) === null, "山札4枚：マナ加速の呪文は使わない");
}

// ---- 19. 多色カードはタップして置くので、そのターンにその文明で払えない ----
{
  const h = [
    { id: "a", n: "真気楼", cost: 5, civ: ["光", "水", "闇"] },
    { id: "b", n: "エルボロム", cost: 4, civ: ["光", "水"] },
    { id: "c", n: "覚悟の決闘", cost: 6, civ: ["光", "水", "火"], tags: { spell: 1, removal: 1 } },
    { id: "d", n: "グリモア", cost: 4, civ: ["水"] },
    { id: "e", n: "マーシャル", cost: 8, civ: ["水"] },
    { id: "f", n: "ブレイン", cost: 2, civ: ["水"] },
  ];
  const p = makePlan(h, [["光"], ["光"]], false, { turn: 3, free: 2, ocr: 3 });
  ok(p.now.includes("ブレイン") && !["覚悟の決闘", "真気楼", "エルボロム"].includes(p.charge), `多色を置いても水は今は払えない：単色の水を置いて2コストを使う（${p.text}）`);
  const p2 = makePlan([{ id: "x", n: "水2", cost: 2, civ: ["水"] }, { id: "y", n: "水火", cost: 6, civ: ["水", "火"] }], [["光"], ["光"]], false, { turn: 3, free: 2 });
  ok(!p2.now.includes("水2"), `水の単色がなければ、多色を置いても今は水2を使えない（${p2.text}）`);
}

// ---- 3回目：攻撃をやめたクリーチャーをもう一度考える ----
{
  // 1000のクリーチャーは6000のブロッカーに止められるのでやめた（強さ0）。そのあとブロッカーがタップし、相手のシールドも0枚：とどめをさせる
  const before = { oshield: 1, oblk: 1, oblkP: 6000, oboard: 1, omax: 6000, board: 3, shield: 5, ready: 1 };
  const after = { oshield: 0, oblk: 0, oblkP: 0, oboard: 1, omax: 6000, board: 3, shield: 5, ready: 1, lethal: true };
  ok(!C.retryAtk(null, before, { p: 1000 }, 0), "ブロッカーがまだ起きていれば、もう一度は攻撃しない");
  ok(C.retryAtk(null, after, { p: 1000 }, 0), "ブロッカーがタップしてとどめをさせるなら、やめたクリーチャーでも攻撃する");
  ok(C.atkCap(3) === 8 && C.atkCap(9) === 18 && C.atkCap(30) === 20, "攻撃の回数の上限：クリーチャーが9体なら18回（8回で止まって、残りのクリーチャーが攻撃しなかった）");
  // くせでやめた（強さ0.65：相手にブロッカー4000）。そのブロッカーが倒されて相手の盤面が空になった
  const empty = { oshield: 2, oblk: 0, oblkP: 0, oboard: 0, omax: 0, board: 2, shield: 5, ready: 1 };
  ok(C.retryAtk(null, empty, { p: 6000 }, 0.65), `相手の盤面が空になったら、くせでやめたクリーチャーも攻撃する（${C.attackEdge(null, empty, { p: 6000 })}）`);
  ok(!C.retryAtk(null, { ...empty, oboard: 1, oblk: 1, oblkP: 4000, omax: 4000 }, { p: 6000 }, C.attackEdge(null, { ...empty, oboard: 1, oblk: 1, oblkP: 4000, omax: 4000 }, { p: 6000 })), "場面が変わらなければ、もう一度は考えない");
}

// ---- 3回目：引くかどうか選べない効果で山札がなくならないように ----
{
  const dd = { n: "デドダム", t: "クリーチャー", e: "このクリーチャーが出た時、自分の山札の上から3枚を見る。そのうちの1枚を手札に加え、1枚をマナゾーンに置き、残りの1枚を墓地に置く。" };
  const br = { n: "ブレイン", t: "呪文", e: "S・トリガー\nカードを3枚引く。" };
  const may = { n: "任意", t: "呪文", e: "カードを2枚まで引いてもよい。" };
  const look = { n: "見る", t: "クリーチャー", e: "このクリーチャーが出た時、自分の山札の上から3枚を見る。そのうちの1枚を手札に加え、残りを好きな順序で山札の下に置く。" };
  const atk = { n: "攻撃ドロー", t: "クリーチャー", e: "このクリーチャーが攻撃する時、カードを1枚引く。" };
  ok(C.deckDrain(dd) === 3 && C.deckDrain(br) === 3, `必ず減る枚数（見て3枚とも手札・マナ・墓地へ＝3、3枚引く＝3）（${C.deckDrain(dd)}・${C.deckDrain(br)}）`);
  ok(C.deckDrain(may) === 0 && C.deckDrain(look) === 1, "「引いてもよい」は数えない・「残りを山札に戻す」は取る枚数だけ数える");
  ok(C.deckDrain(atk) === 0 && C.deckDrain(atk, "atk") === 1, "攻撃する時のドローは、攻撃のほうに数える");
  const a1 = { id: 1, n: "デドダム", cost: 4, tags: { creature: 1, draw: 1, boost: 1 }, dr: 3, playable: true };
  const a2 = { id: 2, n: "ふつう", cost: 2, tags: { creature: 1 }, dr: 0, playable: true };
  const cx = { turn: 9, free: 6, deckN: 3, oshield: 4, hand: 3 };
  ok(C.pickUse([a1], null, 9, [], cx) === null, "山札3枚で、出た時に山札が3枚減る（選べない）クリーチャーは使わない（次のターンに引けず負ける）");
  ok(C.pickUse([a1, a2], null, 9, [], { ...cx, deckN: 6 }) != null, "山札が多ければ使う");
  ok(C.pickUse([a1], null, 9, [], { ...cx, lethal: true }) === a1, "とどめのときは使う");
}

// ---- 3回目：切り札を守るか、今使える1コストを使うか ----
{
  const P = (id, n, cost, civ, tags) => ({ id, n, cost, civ, tags });
  const hand = [P(1, "ブレイズ", 1, ["火"], { creature: 1 }), P(2, "青銅", 3, ["自然"], { creature: 1, boost: 1 }), P(3, "ボルシャック", 6, ["火"], { creature: 1 }), P(4, "デーモン", 6, ["闇"], { spell: 1, removal: 1 }), P(5, "青銅", 3, ["自然"], { creature: 1, boost: 1 }), P(6, "青銅", 3, ["自然"], { creature: 1, boost: 1 })];
  const role = (n) => (n === "ボルシャック" ? "fin" : "");
  const one = makePlan(hand, [["闇"]], false, { turn: 2, role, free: 1, ocr: 1, dq: { ボルシャック: 2 } });
  ok(one.charge !== "ボルシャック", `デッキに少ししかない切り札は守る（${one.text}）`);
  const many = makePlan(hand, [["闇"]], false, { turn: 2, role, free: 1, ocr: 1, dq: { ボルシャック: 8 } });
  ok(many.charge === "ボルシャック" && many.now.includes("ブレイズ"), `デッキに8枚ある切り札（当分使えない）は1枚マナに置き、今使える1コストを使う（${many.text}）`);
  const cands = hand.map((h) => ({ ...h, dup: hand.filter((x) => x.n === h.n).length - 1, playable: h.n === "ブレイズ" ? false : false, newCiv: !["闇"].some((v) => h.civ.includes(v)), multi: false }));
  const pick = C.pickCharge(cands, { notes: { roles: { ボルシャック: "fin" } } }, 2, { turn: 2, mana: 1, free: 1, plan: many });
  ok(pick && pick.n === "ボルシャック", `マナに置くカードも計画に合わせる（${pick && pick.n}）`);
}

// ---- 3回目：マナ加速（ハッスル・キャッスルなど）はマナに置かず使う ----
{
  const P = (id, n, cost, civ, tags) => ({ id, n, cost, civ, tags });
  const hand = [P(1, "ハッスル", 3, ["自然"], { boost: 1 }), P(2, "X", 5, ["水"], { creature: 1 }), P(3, "Y", 4, ["水"], { creature: 1 }), P(4, "Z", 7, ["水", "自然"], { creature: 1 }), P(5, "W", 6, ["水"], { creature: 1 })];
  const pl = makePlan(hand, [["自然"], ["水"], ["水"]], false, { turn: 4, role: (n) => (n === "ハッスル" ? "boost" : ""), free: 3, ocr: 1 });
  ok(pl.charge !== "ハッスル", `デッキの理解で「マナ加速」のカードは、計画でマナに置かない（${pl.text}）`);
  const cands = hand.map((h) => ({ ...h, dup: 0, playable: h.cost <= 4, multi: h.civ.length > 1 }));
  const rk = C.rankCharge(cands, null, 4, { turn: 4, mana: 3, deck: { roles: { ハッスル: "boost" } } });
  ok(rk[0].c.n !== "ハッスル", `マナに置くカードの順でも、マナ加速は下げる（${rk.map((x) => x.c.n + x.s).join(" ")}）`);
}

// ---- 3回目：マナの払い方で、次のカードの文明を残す ----
{
  // マナ：自然3・光2・水2。自然のコスト3を払ったあと、光水自然のコスト3を使いたい：自然を全部使わない
  const fr = [["自然"], ["光"], ["自然"], ["水"], ["自然"], ["光"], ["水"]].map((civ, i) => ({ id: "m" + i, civ }));
  const pk = C.payPick(fr, ["自然"], 3, [["光", "水", "自然"]]);
  const rest = fr.filter((m) => !pk.includes(m.id));
  ok(pk.length === 3 && rest.some((m) => m.civ.includes("自然")), `自然のマナを1枚残す（払う：${pk.map((id) => fr.find((m) => m.id === id).civ).join(",")}）`);
}

// ---- 3回目：同じカードを続けて使っただけはコンボにしない ----
{
  const du3 = { names: ["真気楼", "ドロー2"], steps: { 真気楼: ["draw", "fin"], ドロー2: ["draw"] }, meta: {}, combos: [], hide: [] };
  const mc = CB.mineCombos({ "真気楼→真気楼": { c: 5 }, "真気楼→ドロー2": { c: 3 } }, du3);
  ok(!mc.some((cb) => cb.routes.some((r) => (r.ex[r.steps[0]] || []).includes("真気楼") && (r.ex[r.steps[r.steps.length - 1]] || []).every((n) => n === "真気楼"))), `《真気楼》→《真気楼》はコンボにしない（${JSON.stringify(mc.map((x) => x.routes.map((r) => r.ex)))}）`);
}

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
