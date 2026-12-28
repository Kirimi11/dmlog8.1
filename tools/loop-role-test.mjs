// 12-28 創世竜2体のループを自動で回す時の選び方：node tools/loop-role-test.mjs [1=一人回し／2=人どうし／3=CPU対戦]（ブラウザなし。tools/pvp/two.mjs）
// ①下に置く先を手順として覚え、2体を「下にカードがあるか」で見分ける ②1体目で置いたら、2体目の分は一覧に残らない ③続けられない形なら、盤面が変わる前に止める ④マナのアンタップが2周目からも増える
import { two } from "./pvp/two.mjs";
import { findRef, findRefs, refOf, LONE } from "../src/loopMacro.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const only = process.argv[2], SO = "創世竜 Drache der'Zen", SC = "轟廻！グランドスラム・スコーピオン", AT = "アトランティスの海幻", GN = "フェアリー・ライフ", TR = "トラップの地版";
if (!only) { // 見分け方だけ
  const s = { z: { battle: ["a", "b"], hand: ["h"] }, cards: { a: { n: "竜", under: [] }, b: { n: "竜", under: ["x", "y"] }, h: { n: "竜" }, x: { n: "X" }, y: { n: "Y" }, w: { n: "W" } } }, r = refOf(s, "b");
  ok(r.u.join() === "X,Y" && !("u" in refOf(s, "h")), "場のカードだけ、下のカードを覚える", r);
  s.cards.a.under = ["y", "x"]; s.cards.b.under = []; ok(findRef(s, r, [], null, true) === "a" && findRef(s, r) === "b", "役割が入れ替わったら、下にカードがある方を選ぶ（role なしは前と同じ）");
  s.cards.a.under = []; ok(findRef(s, r, [], null, true) === LONE && findRefs(s, [r], null, true) === LONE, "どちらの下にもカードがなければ、選ばずに止める");
  s.cards.a.under = ["w"]; s.cards.b.under = ["w", "x", "y"]; ok(findRef(s, { ...r, id: "a" }, [], null, true) === "b", "覚えたカードを全部ふくむ方を選ぶ");
  const { u, ...o } = r; ok(findRef(s, o, [], null, true) === "b" && u.length === 2, "前の版で覚えた物（下のカードの記録なし）は、前と同じ選び方");
}
const oldOps = (ops) => ops.map((o) => { const f = (r) => { if (!r) return r; const { u, ...x } = r; return x; }; return o.k === "do" && /^tuck/.test(o.sl) ? { k: "next", src: f(o.src), fk: o.fk, sg: o.sg, sl: o.sl, rnd: false, skip: false, mi: null, ins: null, own: true, btn: "", n: o.n, free: o.free, turn: o.turn } : { ...o, refs: o.refs && o.refs.map(f), ref: f(o.ref) }; }); // eslint-disable-line no-unused-vars
for (const mode of ["1", "2", "3"]) if (!only || only === mode) {
  console.log(["── 一人回し ──", "── 人どうし ──", "── CPU対戦 ──"][mode - 1]);
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two("role" + mode, { opt: { payMana: true }, ...(mode === "3" ? { cpu: true } : {}) });
  if (mode === "1") { await T.solo1(); T.A.S().change("点検", (s) => void (s.turn = 5)); } else if (!(await T.start())) { ok(false, "対戦が始まる"); continue; }
  const A = T.A, S = () => A.S(), q = (s) => A.w.document.querySelectorAll(s), nm = (i) => A.st().cards[i].n, id = (z, n) => A.z()[z].find((i) => nm(i) === n), un = (i) => (A.st().cards[i].under || []).map(nm);
  const hum = (f) => { A.w.event = { type: "click" }; try { return f(); } finally { A.w.event = undefined; } }, so = () => A.z().battle.filter((i) => nm(i) === SO), free = () => A.z().mana.filter((m) => !A.st().cards[m].tap).length;
  const clk = (re) => { const b = q("button").filter((x) => re.test(x.textContent.trim()) && !x.disabled).pop(); if (b) b.click(); return !!b; };
  const board = async (under = []) => { // under：2体目の創世竜の下に、はじめからあるカード
    if (mode !== "1") T.B.set({ battle: [], hand: 3, mana: 3, deck: 20, shield: 5 });
    A.set({ battle: [SO, SO, ...under], hand: [SC, AT], mana: [...Array(5).fill(GN), ...Array(5).fill(AT)], deck: 10, shield: 3 });
    S().change("点検：向きと下のカード", (s) => { s.z.mana.forEach((m, i) => (s.cards[m] = { ...s.cards[m], tap: i !== 0 })); const u = s.z.battle.slice(2); s.z.battle = s.z.battle.slice(0, 2); s.cards[s.z.battle[1]] = { ...s.cards[s.z.battle[1]], under: u }; });
    for (let k = 0; k < 4; k++) { await T.run(0.6); if (A.fx() || S().pendRef.current.length) { S().pendRef.current.length = 0; S().setF(null); k = 0; } }
    S().clearUI(); await T.run(0.3);
  };
  const tuck = async (h) => { const e = [...q("[data-pcand]")].find((y) => y.getAttribute("data-pcand") === h) || [...q("[data-tuckhost]")].find((y) => y.getAttribute("data-tuckhost") === h); if (!e) return ok(false, "下に置く先を押せる", A.step()); e.click(); await T.run(0.3); clk(/^決定$/); await T.run(1); };
  let left = 0;
  const lap = async (h) => { // 本人の手で1周：2枚を h の下に置き、シンカパワーで h を手札へ（G-NEO なので下のカードだけが戻る）
    for (const [n, m0] of [[SC, GN], [AT, AT]]) {
      hum(() => S().useCard(id("hand", n), "battle", "creature")); await T.run(1);
      S().setPay({ ...S().pay, chosen: [A.z().mana.find((i) => !A.st().cards[i].tap && nm(i) === m0)] }); await T.run(0.4); hum(() => S().payExec(true)); await T.run(1.5);
      let put = false;
      for (let g = 0; g < 14 && A.fx(); g++) {
        const f = A.fx(), x = A.step();
        if (!x) { if (put && f.wait.some((e) => e.name === SO)) left++; const w = f.wait.find((e) => e.name === SO) || f.wait[0]; hum(() => S().fxResolve(w.key)); await T.run(1); continue; }
        if (x.k === "tuck") { if (put) ok(false, "2体目の分は聞かない"); await tuck(h); put = true; } else if (x.to === "untap") { const t = A.z().mana.filter((i) => A.st().cards[i].tap); hum(() => S().fxDo([...t.filter((i) => nm(i) === AT).slice(0, 2), ...t.filter((i) => nm(i) === GN).slice(0, 2)])); await T.run(1); } else if (x.to === "hand") { hum(() => S().fxDo([h])); await T.run(1); } else { hum(() => S().fxNext([], true)); await T.run(1); }
      }
    }
  };
  const prove = async (h) => { const e = q('[aria-label="メニュー"]')[0]; if (e) e.click(); await T.run(0.4); const m = q('[data-menu="loopstart"]')[0]; if (m) m.click(); await T.run(0.4); await lap(h); clk(/^1周終わり$/); await T.run(1); const L = S().loopHit; S().clearUI(); await T.run(0.3); return L; };
  const auto = async (L, ops, pick, n = 4) => { S().macStart({ mode: "go", name: "点検", ops, parts: L.parts, inFx: L.inFx, oppB: [], cont: true, left: n, L }); let h = 0; for (let i = 0; i < 400; i++) { await T.run(0.5); const R = S().macRef.current.run; if (!R || R.ui === "rest") break; if (R.ui === "human") { if (++h > 6 || !pick) break; const x = A.step(); if (x && x.k === "tuck") await tuck(pick()); } } return h; };
  const good = (u2 = 0) => so().length === 2 && un(so()[0]).length + un(so()[1]).length === u2 && A.names("hand").includes(SC) && A.names("hand").includes(AT);
  const at = () => [so().map((i) => `${i}[${un(i)}]`), A.names("hand"), free()];
  for (const h of [0, 1]) {
    const w = ["先に出した", "後から出した"][h]; left = 0; await board(); const L = await prove(so()[h]);
    ok(L && L.ops && !L.diff && L.res.ok && L.untap === 2, `${w}創世竜に入れる1周を証明できる（マナ+2）`, L && [L.diff, L.untap, at()]); if (!L || !L.ops) continue;
    ok(!left, "1体目で置いた後、2体目の「下に置いてもよい」は一覧に残らない", left);
    await board(); const a = await auto(L, L.ops); ok(!a && good() && free() === 9, `${w}方：聞かれずに4周回る（アンタップ ${free()}枚）`, [a, at()]);
    const o = JSON.parse(JSON.stringify(L.ops).replaceAll(`"${so()[0]}"`, '"zz1"').replaceAll(`"${so()[1]}"`, '"zz2"')); await board(); const b = await auto(L, o); ok(!b && good(), `${w}方：別の対戦（カードの番号がちがう）でも回る`, [b, at()]);
    for (const p of [0, 1]) { await board(); const c = await auto(L, oldOps(L.ops), () => so()[p]); ok(c <= 2 && c > 0 && good(), `前の版で保存した手順：聞かれた時に${["先に", "後から"][p]}出した方を選んでも回り、2周目からは聞かない`, [c, at()]); }
    await board([TR]); const d = await auto(L, L.ops.map((y) => y)); ok(!d && good(1) && un(so()[1]).join() === TR, "もう1体の下に別のカードがあっても、下にカードがない方で回る", [d, at()]);
  }
  // 続けられない形：下に置いたカードがなくなったら、創世竜を手札に戻す前に止める
  await board(); const L = await prove(so()[0]); await board(); S().macStart({ mode: "go", name: "点検", ops: L.ops, parts: L.parts, inFx: L.inFx, oppB: [], cont: true, left: 4, L });
  for (let i = 0; i < 200; i++) { await T.run(0.1); const x = A.step(); if (x && x.k === "pick" && x.to === "hand") { S().change("点検：下のカードをなくす", (s) => s.z.battle.forEach((b) => { s.z.grave.push(...(s.cards[b].under || [])); s.cards[b] = { ...s.cards[b], under: [] }; })); break; } }
  await T.run(3); ok(so().length === 2 && !S().macRef.current.run, "下のカードがなくなったら、創世竜を戻す前に止まる", at());
  if (mode !== "1") { S().setF(null); await T.run(4); const v = (T.B.S().oppSnap || {}).battle || []; ok(v.length === A.z().battle.length && v.every((o, i) => (o.u || 0) === un(A.z().battle[i]).length), "相手の画面に見えている盤面が同じ", v); }
  ok(!T.P.errs.length, "例外なし", String(T.P.errs[0]));
}
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
