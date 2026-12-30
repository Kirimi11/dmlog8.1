// 定石（src/cpuJoseki.js・cpuJosekiLearn.js・cpuSelfBg.js の josekiGame・SoloPlay.jsx の joPs）
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { tidy, readFoe, partsNow, pickJoseki, joHold, joWant, joCharge, joUse, joAtk, joText, adoptJoseki, savedJoseki } = await import("../src/cpuJoseki.js");
const { blankJol, mine, pack, unpack, trackOf, nextTry, noteJo, joProposal, joView, nextJo, pruneJol, baseOf, foeParts, digest } = await import("../src/cpuJosekiLearn.js");
const { cpuSig } = await import("../src/cpuFlags.js");
const { rng } = await import("../src/headless/rng.js");
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const D = ["甲", "乙", "丙", "丁", "戊"], F = ["子", "丑", "寅", "卯", "辰"], st = (o) => ({ t: 2, hand: [], mana: [], battle: [], grave: [], used: new Set(), ...o });
// 使い方
const ps = [{ k: "keep", n: "甲" }, { k: "mana", n: "乙" }, { k: "go", n: "丙" }, { k: "wait", n: "丁", t: 3 }, { k: "after", n: "戊", m: "丙" }];
ok(joHold(ps, st({ hand: ["甲", "乙"] }), "甲") && !joHold(ps, st({ hand: ["甲", "甲"] }), "甲") && !joHold(ps, st({ hand: ["甲"], battle: ["甲"] }), "甲") && !joHold(ps, st({ t: 9, hand: ["甲"] }), "甲"), "残すのは、まだ使っていない1枚目だけ。長くは待たない");
ok(joWant(ps, st({}), "甲") > 0 && !joWant(ps, st({ hand: ["甲"] }), "甲") && !joWant(ps, st({}), "乙"), "残すカードがまだなければ、先に探す");
ok(joCharge(ps, st({ hand: ["甲", "丁", "乙"] }), ["甲", "丁", "乙"]) === 2 && joCharge(ps, st({ hand: ["甲", "丁"] }), ["甲", "丁"]) === 1 && joCharge(ps, st({ hand: ["甲"] }), ["甲"]) === 0, "マナ：先に置くカード・残すカード。ほかになければ普段どおり");
ok(joUse(ps, st({ hand: D }), ["甲", "丙"], "甲") === "丙" && joUse(ps, st({ used: new Set(["丙"]) }), ["甲", "丙"], "甲") === "甲", "すぐ使うカードは1枚目だけ先に");
ok(joUse(ps, st({}), ["丁"], "丁") === "" && joUse(ps, st({ t: 4 }), ["丁"], "丁") === "丁" && joUse(ps, st({}), ["丁"], "丁", true) === "丁" && joUse(ps, st({}), ["戊", "甲"], "戊") === "甲" && joUse(ps, st({ battle: ["丙"] }), ["戊"], "戊") === "戊", "まだ使わないカード。負けそうな時は待たない");
ok(joAtk([{ k: "race", t: 4 }], 4) === 1 && joAtk([{ k: "race", t: 4 }], 5) === 0 && joAtk([{ k: "hold", t: 4 }], 3) === -1 && joAtk([{ k: "hold", t: 4 }], 3, true) === 0, "攻め方");
ok(tidy([{ k: "keep", n: "甲" }, { k: "mana", n: "甲" }, { k: "race", t: 4 }, { k: "hold", t: 4 }]).length === 2, "食いちがう部品は、先の物だけ");
// 相手の見分け：見えたカードだけから。迷う時はベースだけ
const known = [{ dn: "赤", names: new Set(F) }, { dn: "青", names: new Set(["子", "巳", "午", "未", "申"]) }], jo = { id: "j", d: D, dn: "自分", c: [{ k: "race", t: 4 }, { k: "keep", n: "甲" }], vs: [{ d: F, dn: "赤", c: [{ k: "hold", t: 5 }] }] };
ok(!readFoe(["子"], known) && !readFoe(["子", "他"], known) && readFoe(["子", "丑", "寅"], known).dn === "赤" && !readFoe(["壱", "弐", "参"], known), "相手は、はっきり合う時だけ決める");
ok(partsNow(jo, null).length === 2 && partsNow(jo, known[1])[0].k === "race" && partsNow(jo, known[0]).map((p) => p.k).join() === "hold,keep", "対処はベースの上に足し、食いちがう所だけ替わる。知らない相手はベースだけ");
ok(pickJoseki([jo], D) === jo && !pickJoseki([jo], F), "ほかのデッキでは使わない");
// 入れる：ベースと対処は別々。ベースを入れ直しても対処は残る
const sig0 = cpuSig({ joseki: 1 });
adoptJoseki({ id: "x", d: D, dn: "自分", c: [], foe: { d: F, dn: "赤", c: [{ k: "hold", t: 5 }] } }, 5); adoptJoseki({ id: "y", d: D, dn: "自分", c: [{ k: "keep", n: "甲" }] }, 6);
ok(savedJoseki().length === 1 && savedJoseki()[0].c.length === 1 && savedJoseki()[0].vs.length === 1 && cpuSig({ joseki: 1 }) !== sig0, "ベースと対処を別々に入れられて、相性は数え直しになる");
// 見つける：本当に効く物だけが通る
const dgOf = (r, foe) => [{ k: "c", t: 1, l: ["甲", "乙", "丙"], p: r() < 0.5 ? 0 : 1 }, { k: "u", t: 3, l: ["丙", "丁", "-"], p: Math.floor(r() * 3) }, { k: "a", t: 4, w: "丙", l: ["pl", "-"], p: r() < 0.5 ? 0 : 1 }];
ok(JSON.stringify(unpack(pack(dgOf(rng(1)), D), D).map((x) => x.l)) === JSON.stringify(dgOf(rng(1)).map((x) => x.l)), "記録を短くして、元に戻せる");
{ const r = rng(4), gs = Array.from({ length: 300 }, () => { const dg = dgOf(r), foe = r() < 0.5 ? "赤" : "青"; return { foe, first: r() < 0.5 ? 1 : 0, dg, won: r() < (foe === "赤" ? 0.7 : 0.2) + (dg[0].p === 1 ? 0.2 : 0) ? 1 : 0 }; }), m = mine(gs, D);
  ok(["mana|乙||", "keep|甲||"].includes([m[0].p.k, m[0].p.n, "", ""].join("|")), "勝った試合に多い動きが、候補の先頭に来る（相手の強さは引いて見る）"); }
const run = (gain, seed, o = {}) => { // gain(部品の並び) → 勝率に足す分
  const r = rng(seed), T = trackOf(blankJol(), "自分"); let ev = "", n = 0;
  while (!["good", "none"].includes(T.ph) && n < 9000) { const y = nextTry(T, r), foe = r() < 0.5 ? "赤" : "青", first = r() < 0.5, dg = dgOf(r); n++; ev = noteJo(T, { foe, first, dg, on: y.on, arm: y.arm, won: r() < (foe === "赤" ? 0.6 : 0.3) + (first ? 0.05 : -0.05) + gain(y.c) }, D, ["赤", "青"], o); }
  return T; };
{ let g = 0, b = 0; for (let i = 0; i < 20; i++) { if (run((c) => (c.some((p) => p.k === "keep" && p.n === "丙") || c.some((p) => p.k === "go") ? 0.15 : 0), i + 1, { parts: ps }).ph === "good") g++; if (run(() => 0, i + 1, { parts: ps }).ph === "good") b++; }
  ok(g >= 14 && b === 0, `効く定石は20回のうち${g}回通り、効かない物は${b}回`); }
const T = run((c) => (c.some((p) => p.k === "go") ? 0.2 : 0), 3, { parts: ps }), d1 = { name: "自分", cards: D.map((n) => ({ n, q: 8 })) }, f1 = { name: "赤", rate: 9, cards: F.map((n) => ({ n, q: 4 })) }, pr = joProposal(T, d1);
ok(T.ph === "good" && pr.kind === "joseki" && /勝/.test(pr.ev) && pr.data.c.some((p) => p.k === "go") && /すぐ使う/.test(pr.why), `提案：${pr.title}／${pr.why}／${pr.ev}`);
const pf = joProposal({ ...T, c: [{ k: "first", n: "子" }] }, d1, f1);
ok(pf.key !== pr.key && pf.data.foe.dn === "赤" && !pf.data.c.length && /先にどかす/.test(pf.why), "対処は、ベースと別の提案になる");
// 順番：ベースが通ったデッキだけ、対処に進む
{ const s = blankJol(), ds = [{ ...d1, rate: 20 }, f1, { name: "青", rate: 5, cards: [] }]; const one = () => nextJo(s, ds, rng(1), 3, [ds[0]]), a = one(); s.dk["自分"] = T; const b = one(); s.dk["自分"] = { ph: "none", an: 1, bn: 1, aw: 0, bw: 0 }; const c = one();
  ok(!a.foe && a.A.name === "自分" && b.foe.name === "赤" && baseOf({ dk: { 自分: T } }, "自分").length && c.foe.name === "赤" && !baseOf(s, "自分").length, "ベースが先、そのあと対処。差が出なかったデッキは、普段のCPUをベースにして対処へ");
  ok(foeParts(d1, f1, T).some((p) => p.k === "first") && joView(s)[0].name && pruneJol(s, ["赤"]) > 0 && !s.dk["自分"], "対処の候補・見せる形・環境から消えたデッキ"); }
// 閉じている間の自己対戦の結果：形の合う物だけ読み、名前の合う環境デッキだけ提案にする
{ const { cleanCloud } = await import("../src/cpuSelfCloud.js"), { goods, cloudJo } = await import("../src/cpuJosekiLearn.js"), s = blankJol(); s.dk["自分"] = T; const w = goods(s), c = cleanCloud({ v: 1, rec: {}, joWon: [...w, { ...w[0], c: [{ k: "<b>", n: "甲" }] }, { ...w[0], an: -1 }, { ...w[0], dn: "知らない" }] });
  ok(w.length === 1 && c.jo.length === 2 && cloudJo(c.jo, [d1, f1]).length === 1 && !cleanCloud({ v: 1, rec: {} }).jo.length, "閉じている間の結果は、形の合う定石だけ読む"); }
{ const s = blankJol(), E = [f1, { ...f1, name: "青", rate: 20 }, { ...f1, name: "緑", rate: 1 }], x = nextJo(s, E, rng(2), 3, [d1]), r = rng(4), c = {}, v = {};
  ok(x.A === d1 && E.includes(x.B), "本人のデッキの番でも、相手は環境デッキ");
  for (let i = 0; i < 2000; i++) { const y = nextJo(s, E, r); c[y.A.name] = (c[y.A.name] || 0) + 1; v[y.B.name] = (v[y.B.name] || 0) + 1; }
  ok(c["青"] > c["赤"] && c["赤"] > 400 && !c["緑"] && v["緑"] > 100, `環境デッキは使用率の高い2つを同時に進め、少ないデッキも相手として当たる（青${c["青"]}・赤${c["赤"]}、相手の緑${v["緑"]}）`);
  for (const d of E.slice(0, 2)) s.dk[d.name] = { ph: "none", aw: 0, an: 0, bw: 0, bn: 0 }, E.forEach((f) => f !== d && (s.vs[`${d.name}＞${f.name}`] = { ph: "none" }));
  ok(nextJo(s, E, r).A.name === "緑", "上の2つが終わったら、次のデッキへ進む"); }
// 本物の処理：定石が手を変え、教えていないデッキでは変わらない
const { pool, envOf, tier } = await import("./selfplay/joseki-lib.mjs");
{ const t = tier(), E = envOf(t), A = E[0], B = E[1], j = { id: "t", d: A.cards.map((c) => c.n), c: [{ k: "mana", n: A.cards[0].n }, { k: "race", t: 20 }], vs: [{ d: B.cards.map((c) => c.n), dn: B.name, c: [{ k: "hold", t: 6 }] }] };
  const js = [null, { a: j }, { a: { ...j, d: B.cards.map((c) => c.n) } }].map((x, i) => ({ id: "g" + i, seed: 777, first: "a", a: A, b: B, rec: 1, flags: {}, tier: t, jo: x })), R = {};
  await pool({ jobs: 3, next: () => js.shift(), on: (m) => (R[m.id] = m) });
  const h = (m) => Object.values(m.hit.a).reduce((a, b) => a + b, 0);
  ok(["g0", "g1", "g2"].every((k) => R[k].win && !R[k].errs) && h(R.g1) > 0 && !h(R.g0) && !h(R.g2), `本物の対戦：定石で${h(R.g1)}回手が変わり、決着した。ほかのデッキの定石は使われない`);
  ok(JSON.stringify(R.g0.dg) === JSON.stringify(R.g2.dg), "定石がない時は、手が前と同じ"); }
// アプリの1戦（作り物の対戦）
globalThis.window = globalThis.window || { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
globalThis.Event = globalThis.Event || class {};
globalThis.document = globalThis.document || { hidden: false };
{ const { josekiGame } = await import("../src/cpuJosekiBg.js"), { listProposals } = await import("../src/cpuPropose.js"), r = rng(8), decks = [{ ...d1, rate: 20 }, f1]; let n = 0, bad = 0;
  const play = async (a, b, o) => { const me = a.name === "自分" ? "a" : "b", J = me === "a" ? o.joA : o.joB; o.onEnd({ __dmlogRv: [] }, { __dmlogRv: [] }, {}); if ((me === "a" ? o.joB : o.joA).length) bad++; return { win: r() < 0.4 + (J.length && J[0].c.length ? 0.25 : 0) ? me : me === "a" ? "b" : "a", first: "a" }; };
  const s = blankJol(); s.dk["自分"] = { ph: "check", c: [{ k: "keep", n: "甲" }], g: [], n: 0, aw: 0, an: 0, bw: 0, bn: 0 }; s.dk["赤"] = s.vs["赤＞自分"] = { ph: "none", aw: 0, an: 0, bw: 0, bn: 0 }; /* 学ぶのは「自分」だけにする */ mem.dmlog_cpu_joslearn = JSON.stringify(s);
  while (n++ < 2500 && !listProposals().length) await josekiGame({ play, say() {}, stop: () => false, flags: {}, rnd: r, decks });
  ok(listProposals().length === 1 && !bad && listProposals()[0].st === "new" && savedJoseki()[0].id === "y", `アプリでも、勝ち越したら提案に出すだけ（${n}戦）。自動では入らない`); }
{ // under：主役の下が2枚以上たまったら、まとめて動かす札を先に使い、それまではふつう
  const pu = [{ k: "under", n: "主", m: "動" }], su = (k) => st({ t: 5, hand: ["動", "他"], battle: ["主"], und: { 主: k } });
  ok(joHold(pu, su(2), "動", "mana") && !joHold(pu, su(1), "動", "mana") && joUse(pu, su(3), ["他", "動"], "他") === "動" && joUse(pu, su(1), ["他", "動"], "他") !== "動", "下のカードをまとめて動かす札");
}
console.log(ng ? `NG ${ng}` : "ぜんぶ OK");
process.exit(ng ? 1 : 0);
