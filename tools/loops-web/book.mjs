// 手順書の書き出し：場面（l-*.mjs）を1周だけ回し、CPUが回せる形にして public/cpu-loops.json へ（12-28）
//   node tools/loops-web/book.mjs          新しい場面・変わった場面だけ（中身の印 h がちがう物）
//   node tools/loops-web/book.mjs ID…      その場面を作り直す（ALL=1 で全部）
// 1つの手順書：{ id, t（メモ）, h, side（1＝相手のターンに回す）, n0（ops の頭の何手が準備か。残りが1周）, ops, need（始まりの盤面）, deck（デッキに要る名前）, res（1周で得る物）, by（止められ方） }
// 要らないカードは、抜いて回し直して確かめる（ablate）。人が手で書き足す所はない
import fs from "node:fs";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const here = new URL(".", import.meta.url), OUT = fileURLToPath(new URL("../../public/cpu-loops.json", import.meta.url)), me = fileURLToPath(import.meta.url);
const L = []; for (const f of fs.readdirSync(here).filter((f) => /^l-.*\.mjs$/.test(f)).sort()) L.push(...(await import(new URL(f, here))).default);
const sig = (o) => crypto.createHash("md5").update(JSON.stringify(o, (k, v) => (typeof v === "function" ? String(v) : v))).digest("hex").slice(0, 8);
const FILL = /^(予言者クルト|天災 デドダム|アクア・ガード|凶戦士ブレイズ・クロー)$/; // 場面の数合わせ
if (!process.env.ONE) {
  const ids = process.argv.slice(2), old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : [], by = new Map(old.map((x) => [x.id, x]));
  const todo = L.filter((o) => (ids.length ? ids.includes(o.id) : process.env.ALL || !by.has(o.id) || by.get(o.id).h !== sig(o)));
  const q = todo.map((o) => o.id), bad = [], save = () => fs.writeFileSync(OUT, `[\n${L.filter((o) => by.has(o.id)).map((o) => JSON.stringify(by.get(o.id))).join(",\n")}\n]\n`);
  await Promise.all(Array.from({ length: Math.min(3, q.length) }, async () => {
    while (q.length) {
      const l = q.splice(0, 5); // 1つのプロセスで5場面まで（メモリが増えるため）
      await new Promise((d) => { let t = ""; const p = spawn(process.execPath, [me], { env: { ...process.env, ONE: l.join() }, stdio: ["ignore", "pipe", "inherit"] }); p.stdout.on("data", (x) => (t += x)); p.on("exit", () => { for (const id of l) { const m = new RegExp(`^@@${id}@@(.*)$`, "m").exec(t), r = m && JSON.parse(m[1]); if (r && r.ops) by.set(id, r); else bad.push(`${id}：${(r && r.why) || "落ちた"}`); } d(); }); });
    }
  }));
  save();
  console.log(`${todo.length - bad.length}個を書き出し（全部で${L.filter((o) => by.has(o.id)).length}個・${Math.round(fs.statSync(OUT).size / 1024)}KB）${bad.length ? "\n書けない：" + bad.join("\n　") : ""}`);
  process.exit(0);
}
const { runOne } = await import("./lib.mjs"), { lapParts } = await import("../../src/loopMacro.js"), { oppOf, loopShow } = await import("../../src/loopShow.js"), { makeBook } = await import("../../src/cpuBook.js"), { civsOf } = await import("../../src/deckrules.js");
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
const once = async (o0, T) => {
  const o = { ...o0, T }; let r = null, S0 = null, S1 = null; const rdy = o0.ready;
  o.ready = async (x) => { S0 = x.A.st(); S1 = x.B.st(); if (rdy) await rdy(x); };
  o.book = (P, H, B) => { r = { P, H, B, ops: P.S().macRef.current.ops.filter((y) => y.n <= P.mk0 && !(y.src && y.src.n === "点検")), ent: P.S().hist.entries, side: P.k === "b" ? 1 : 0 }; };
  o.m0 = 0;
  try { await quiet(() => runOne(o)); } catch (e) { return { why: String(e).slice(0, 120) }; }
  if (!r) return { why: "1周の終わりまで行けない" };
  const { H } = r;
  if (H.diff || H.ng || !H.ops || (H.res && !H.res.ok && !H.res.cap && !(H.res.left > 0)) || (H.srch && !H.srch.ok)) return { why: H.diff || H.ng || (H.res && H.res.why) || "手順がない" };
  const low = [...r.ops, ...H.ops].find((y) => y.k === "pay" && y.withMana && y.c > (y.refs || []).length);
  if (low) return { low: low.c, side: r.side, why: `マナを${low.c}払うところを${(low.refs || []).length}しか払っていない` };
  r.sig = JSON.stringify([H.untap > 0, H.oppD, H.abrk || 0, oppOf(H).map((a) => [a.zone, a.to, a.draw || a.n]), (H.gain || []).map((g) => [g.key, g.n]), H.drift ? H.net : 0, !H.res || H.res.ok]);
  // 効果の処理から始まる手順（「出た時」など）：カードを場に出したのは場面の道具なので、その効果が始まった所を始まりの盤面にする
  while (r.ops.length && ["evo", "pay", "alt"].includes(r.ops[0].k)) r.ops.shift(); // 道具で場に出した時の、進化元・支払いの手
  const f0 = [...r.ops, ...H.ops][0], trg = ["res", "do", "next", "num", "disc"].includes(f0.k) ? f0.fk : null;
  const at = trg && r.ent[f0.h] && r.ent[f0.h].st;
  return { ...r, trg, s0: at || (r.side ? S1 : S0), so: r.side ? S0 : S1 };
};
for (let o of L.filter((x) => process.env.ONE.split(",").includes(x.id))) {
  let out;
  try {
    let r = await once(o);
    if (r.low) { // 場面のマナが足りない（合計だけ見る場面）：払える分を足して回し直す
      const k = r.side ? "B" : "A", h = sig(o), m = (o[k] || {}).mana; o = { ...o, [k]: { ...(o[k] || {}), mana: [...(Array.isArray(m) ? m : []), ...Array(r.low + 4).fill("天災 デドダム")] }, h };
      r = await once(o);
    }
    if (r.why) out = { why: r.why };
    else {
      const all = [...r.ops, ...r.H.ops], p = lapParts(all, r.s0), K = r.side ? "B" : "A", src = o[K] || {}, e = r.P.w ? r.P.T_.P.S[r.P.k].e : null, find = { civs: (n) => civsOf(e.findCard(e.cardsNow(), n)) };
      const name = (x) => (typeof x === "string" ? x : x.n), need = { ...p, battle: p.battle.map(({ id, ...b }) => b), aux: [], cnt: {} }; // eslint-disable-line no-unused-vars
      // 使わないのに場にあるカード：抜いても回れば要らない
      const inP = p.battle.map((b) => b.n), rest = []; (Array.isArray(src.battle) ? src.battle : []).forEach((x) => { const i = inP.indexOf(name(x)); if (i >= 0) inP.splice(i, 1); else rest.push(x); });
      const TT = {}, cut = async (k, z, v) => { const c = await once({ ...o, [k]: { ...(o[k] || {}), [z]: v } }, TT); return !c.why && c.sig === r.sig; };
      let bz = Array.isArray(src.battle) ? [...src.battle] : [];
      for (const x of rest) { const w = bz.filter((y) => y !== x || false); if (w.length === bz.length) { const i = bz.indexOf(x); w.splice(i, 1); } if (typeof x === "string") { w.length = 0; let c = 0; bz.forEach((y) => (y === x && !c++ ? 0 : w.push(y))); } if (await cut(K, "battle", w)) bz = w; else need.aux.push(name(x)); }
      // 手札・墓地・マナに置いた残りのカード：枚数やカードの名前が条件になっているか
      for (const z of ["grave", "hand", "mana"]) {
        const l = Array.isArray(src[z]) ? src[z] : [], un = [...p[z]], left = l.filter((x) => { const i = un.indexOf(name(x)); if (i >= 0) return un.splice(i, 1), false; return true; });
        if (z === "mana") { // マナは、払う分とアンタップする分
          const tapN = l.filter((x) => x.tap).length; need.tapM = Math.min(tapN, all.reduce((m, y) => Math.max(m, /\|mana\|untap\|/.test(y.sl || "") ? (y.refs || []).length : 0), 0)); need.manaN = l.length;
          // マナの中身（「マナのフェニックスをすべてアンタップ」など）が条件か：効果のないカードにかえると回らないなら、そのカードも部品
          const D = "五元のロードライト", sw = (only) => l.map((x) => (left.includes(x) && !FILL.test(name(x)) && (!only || name(x) === only) ? (typeof x === "string" ? D : { ...x, n: D }) : x)), nm = [...new Set(left.map(name).filter((n) => !FILL.test(n)))];
          if (nm.length && !(await cut(K, "mana", sw()))) for (const n of nm) if (nm.length === 1 || !(await cut(K, "mana", sw(n)))) (need.manaX = need.manaX || []).push(...l.filter((x) => left.includes(x) && name(x) === n).map(name));
          continue; }
        { const a = r.s0.z[z].map((i) => r.s0.cards[i].n); p[z].forEach((n) => { const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); }); if (!left.length || !a.length) continue; } // 始まりの時にもう残っていない（場に出した）
        const keep = l.filter((x) => !left.includes(x)); let c = [...left]; const l2 = []; l.forEach((x) => { const i = c.indexOf(x); if (i >= 0 && left.includes(x) && c.filter((y) => y === x).length) c.splice(i, 1); else l2.push(x); });
        if (!(await cut(K, z, keep.length ? keep : l2))) need.cnt[z] = r.s0.z[z].length, FILL.test(name(left[0])) || (need[z + "X"] = [...new Set(left.map(name))]);
      }
      // 山札・シールドが少ない時だけの手順か
      const dn = Array.isArray(src.deck) ? src.deck.length : src.deck;
      if (dn != null && dn <= 6 && !(await cut(K, "deck", [...(Array.isArray(src.deck) ? src.deck : Array(dn).fill("予言者クルト")), ...Array(12).fill("予言者クルト")]))) need.deckMax = dn;
      const sh = Array.isArray(src.shield) ? src.shield.length : src.shield;
      if (sh != null && sh < 5 && !(await cut(K, "shield", 5))) need.shMax = sh;
      const O = r.side ? "A" : "B", ob = (o[O] || {}).battle; if (Array.isArray(ob) && ob.length && !(await cut(O, "battle", []))) need.oc = ob.length;
      const show = loopShow(r.H, { deck: r.s0.z.deck.length, free: need.free, total: need.manaN, need: [], have: {}, label: () => "", opp: { deck: 20, hand: 5, shield: 5, cre: 3 } });
      out = makeBook({ id: o.id, t: o.t || o.id, h: o.h || sig(o), side: r.side, trg: r.trg, lead: r.ops, H: r.H, need, show, opp: oppOf(r.H), find, dk: r.ops.length ? null : r.H.parts.dk || null /* 準備がある手順では、始まりの山札の条件は決められない（回してみて合わなければ止まる） */ });
    }
  } catch (e) { out = { why: String((e && e.stack) || e).slice(0, 300) }; }
  process.stdout.write(`\n@@${o.id}@@${JSON.stringify(out)}\n`);
}
process.exit(0);
