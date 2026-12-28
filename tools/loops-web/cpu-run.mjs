// 手順書の始まりの盤面から、CPUだけで回して終われるか：node tools/loops-web/cpu-run.mjs [ID…]　V=1：記録も出す
// 両方の席をCPUが動かす（自己対戦と同じ）。盤面は場面（l-*.mjs）のまま。EXTRA=1：関係ないカードもある盤面　FREE=1：始めるかも自分で決める　CHECK=1：回し切れない物に印（ng）を付ける。book.mjs で書き直した後に必ず
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setBoard } from "../qa/lib.mjs";
import { two } from "../pvp/two.mjs";
const here = new URL(".", import.meta.url), BOOK = JSON.parse(fs.readFileSync(new URL("../../public/cpu-loops.json", import.meta.url), "utf8")), V = +process.env.V || 0;
const L = []; for (const f of fs.readdirSync(here).filter((f) => /^l-.*\.mjs$/.test(f)).sort()) L.push(...(await import(new URL(f, here))).default);
const ids = process.argv.slice(2), pick = BOOK.filter((b) => !b.side && (!ids.length || ids.includes(b.id)));
if (!process.env.ONE) fs.writeFileSync("/tmp/cr.full", "");
if (!process.env.ONE && pick.length > 1) {
  const q = pick.map((b) => b.id), out = [], n = Math.min(3, q.length);
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const l = q.splice(0, 6); await new Promise((d) => { let t = ""; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...l], { env: { ...process.env, ONE: 1 }, stdio: ["ignore", "pipe", "inherit"] }); p.stdout.on("data", (x) => (t += x)); p.on("exit", () => { for (const id of l) out.push(t.split("\n").find((y) => y.startsWith(`OK ${id}：`) || y.startsWith(`NG ${id}：`)) || `NG ${id}：落ちた`); if (V) console.log(t); fs.appendFileSync("/tmp/cr.full", t); d(); }); }); } }));
  fs.writeFileSync("/tmp/cr.last", out.sort().join("\n")); out.forEach((x) => console.log(x.slice(0, 260)));
  console.log(`${out.filter((x) => x.startsWith("OK")).length}/${out.length}`);
  if (process.env.CHECK && !process.env.EXTRA && !process.env.FREE) { // 回し切れない手順書に印（ng）。相手の番に始まる物は、ここでは確かめられないので、使わせない
    const r = new Map(out.map((x) => [x.slice(3).split("：")[0], x.startsWith("OK")]));
    BOOK.forEach((b) => { if (b.side) b.ng = 1; if (r.has(b.id)) { delete b.ng; if (!r.get(b.id)) b.ng = 1; } });
    fs.writeFileSync(new URL("../../public/cpu-loops.json", import.meta.url), `[\n${BOOK.map((b) => JSON.stringify(b)).join(",\n")}\n]\n`);
    console.log("印を付けた：" + BOOK.filter((b) => b.ng).map((b) => b.id).join(" "));
  }
  process.exit(0);
}
const F = "予言者クルト", D = "五元のロードライト"; // D：5文明の、効果のないカード（場面の《天災 デドダム》は「どの文明も出せるマナ」の代わりなので、本当に払えるカードにかえる）
const boardOf = (b, o) => {
  const A = { ...(o.A || {}) }, B = { deck: 20, hand: 3, ...(o.B || {}) }, d = b.need, m = Array.isArray(A.mana) ? [...A.mana] : [], un = m.filter((x) => !x.tap).length;
  const five = (x) => { const n = typeof x === "string" ? x : x.n; return /^(予言者クルト|天災 デドダム|アクア・ガード|凶戦士ブレイズ・クロー)$/.test(n) && !d.mana.includes(n) ? (typeof x === "string" ? D : { ...x, n: D }) : x; };
  A.mana = [...m.map(five), ...Array(Math.max(0, d.free - un)).fill(D)];
  if (d.civ.length && !A.mana.some((x) => (x.n || x) === D)) A.mana.push(D); // 場面のマナでは文明が出ない時
  if (d.oc && !(Array.isArray(B.battle) && B.battle.length)) B.battle = [F, F, F];
  if (process.env.EXTRA) { // 実際の対戦に近く、関係ないカードを足した盤面
    const l = (v, n) => (Array.isArray(v) ? v : Array(v == null ? n : v).fill(F)), dk = (d.dk || {}).at, w = ["A・ザラシー", "うごめく者ボーン・グール", "お宝猫ニャンジロー"];
    A.hand = [...l(A.hand, 0), w[0], w[1]]; A.battle = [...l(A.battle, 0), w[2]]; A.grave = [...l(A.grave, 0), w[1], w[2]]; A.mana = [...A.mana, w[0], w[2], D];
    if (!(dk || []).length && d.deckMax == null) A.deck = [...l(A.deck, 0), ...Array.from({ length: 20 }, (_, i) => w[i % 3])];
    A.shield = d.shMax != null ? d.shMax : A.shield || 4;
    B.hand = l(B.hand, 4); B.battle = [...l(B.battle, 0), w[0], w[2]]; B.mana = l(B.mana, 5); B.deck = Math.max(18, l(B.deck, 20).length);
  }
  return { A, B };
};
const p0 = globalThis.__srcPatch;
globalThis.__srcPatch = (f, s, w) => { const t = (p0 && p0(f, s, w)) ?? s; if (!/SoloPlay\.jsx$/.test(f)) return t; const a = "    const now = Date.now();\n    if (r.tk && now - r.tk > 5000)"; if (!t.includes(a)) throw new Error("止める所がない"); return t.replace(a, `    if ((0,eval)('globalThis').__hold && vsPhase === "game") return; if ((0,eval)('globalThis').__once && (vsResultRef.current || vsPhase !== "game")) return;\n${a}`); };
for (const b of pick) {
  const o = L.find((x) => x.id === b.id), say = [];
  try {
    globalThis.__hold = true; globalThis.__once = false;
    if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
    const T = await two("c" + pick.indexOf(b) + "x", { cpu: "both", opt: { payMana: true } });
    { const log = []; Object.defineProperty(log, "push", { value(m) { return Array.prototype.push.call(this, m.t === "start" ? { ...m, first: "p1" } : m); } }); T.P.rooms.set("cpu-test", { seats: {}, log, snap: {} }); } // A が先攻
    if (!(await T.start())) { console.log(`NG ${b.id}：始まらない`); continue; }
    const X = T.A, Y = T.B;
    for (let i = 0; i < 20; i++) { await T.run(0.5); if (!X.fx() && !Y.fx() && !X.st().atk) break; }
    const bd = boardOf(b, o);
    setBoard(T, X, bd.A); setBoard(T, Y, bd.B);
    for (let q = 0; q < 6; q++) { await T.run(0.5); for (const P of [X, Y]) { if (P.fx()) (P.S().setF(null), (q = 0)); } }
    (T.after || []).splice(0).forEach((f) => f());
    for (const P of [X, Y]) { const S = P.S(); S.onceRef.current.clear(); S.pendRef.current.length = 0; S.change("点検：盤面の用意", (s) => { s.entCnt = s.entElm = null; }); }
    if (b.need.dk && (b.need.dk.at || []).length) X.S().loopRef.current.kd = new Set(X.z().deck); // 山札の並びが条件の手順：前に見て知っていることにする
    await T.run(1);
    const sn = (P) => { const z = P.z(), s = P.st(); return Object.fromEntries(["battle", "hand", "mana", "grave", "shield", "deck"].map((k) => [k, z[k].length]).concat([["free", z.mana.filter((i) => !s.cards[i].tap).length]])); };
    const a0 = sn(X), b0 = sn(Y), h0 = X.S().hist.entries.length, tn = X.S().vsTurn;
    X.w.__dmlogBook = []; X.w.__dmlogBookTry = process.env.FREE ? undefined : b.id; X.w.__dmlogBookMiss = null;
    if (b.trg) { // 効果から始まる手順：場面と同じように、カードを出す・効果を待機に入れる所までする
      const e = T.P.S.a.e, S = X.S(), nz = (y) => String(y).normalize("NFKC").replace(/\s/g, ""), find = (P, n, zs = ["hand", "battle", "mana", "grave", "shield", "deck", "hyper"]) => { for (const z of zs) for (const i of P.z()[z] || []) if (nz(P.st().cards[i].n).includes(nz(n))) return i; throw new Error("ない：" + n); };
      const x = { A: X, B: Y, T, find, card: (n) => e.findCard(e.cardsNow(), n), fx: (P, st, name = "点検", kind = "spell", src = null) => P.S().queue([P.S().mkEff(src, name, st, kind)]) };
      if (o.ready) await o.ready(x);
      const g = (o.go || []).find((y) => typeof y === "string") || "", [op, ...r] = g.split(" "), n = r.join(" ");
      if (op === "put") { const id = find(X, n, ["hand", "grave", "mana", "deck"]), z = Object.keys(X.z()).find((k) => X.z()[k].includes(id)); x.fx(X, [{ k: "pick", from: z, n: 1, may: false, to: "battle", f: {}, only: [id], cond: "クリーチャー" }]); }
      if (op === "put") { await T.run(0.8); const q = X.w.document.querySelectorAll("button").find((y) => /^重ねずに出す/.test(y.textContent.trim())); if (q) q.click(); }
      else if (op === "sum") S.useCard(find(X, n), "battle", "creature");
      else if (op === "spell") S.useCard(find(X, n), "grave", "spell");
      else if (op === "atk") S.attack(find(X, n, ["battle"]), "player");
    }
    globalThis.__once = true; globalThis.__hold = false;
    const over = () => X.S().vsResultRef.current || Y.S().vsResultRef.current, t0 = T.C.now, lab = () => X.S().hist.entries.slice(h0).map((e) => e.label);
    let e1 = null, a1 = null, b1 = null;
    for (let i = 0; i < 700 && !over() && !(e1 && i > e1.at + 40) && X.S().vsTurn === "me"; i++) { await T.run(1); if (!e1 && (X.w.__dmlogBook || []).some((x) => x.id === b.id)) { e1 = { ...X.w.__dmlogBook.find((x) => x.id === b.id), at: i }; a1 = sn(X); b1 = sn(Y); } }
    await T.run(3);
    const a2 = sn(X), b2 = sn(Y), res = over(), l = lab(), st = l.some((x) => x.startsWith("CPU：ループ「") && /始める/.test(x)) || (X.w.__dmlogBook || []).length > 0, win = /win|勝/.test(JSON.stringify(res || "")) || (res && JSON.stringify(res));
    const ok = st && ((e1 && e1.ok) || (res && res.win));
    const df = (p, q) => Object.keys(p).filter((k) => q && p[k] !== q[k]).map((k) => `${k}${p[k]}→${q[k]}`).join(" ");
    console.log(`${ok ? "OK" : "NG"} ${b.id}：${!st ? `始めない（${(X.w.__dmlogBookMiss || ["？"]).join("・")}）` : e1 ? e1.why + (e1.laps ? `（${e1.laps}周）` : "") : "回したまま"}　自[${df(a0, a1 || a2)}] 相[${df(b0, b2)}]${res ? ` 結果${JSON.stringify(res)}` : ""} ${Math.round((T.C.now - t0) / 1000)}秒 〔${b.res.tag.join()}〕${T.P.errs.length ? " エラー" + JSON.stringify(T.P.errs[0]).slice(0, 200) : ""}`);
    if (V > 1) console.log("OPS", (X.w.__dmlogBookOps || []).length, JSON.stringify(X.w.__dmlogBookOps || []).length, JSON.stringify((X.w.__dmlogBookOps || []).map((y) => [y.k, y.fk, y.sl, JSON.stringify(y).length])));
    if (V) console.log(l.map((x) => "   " + x.slice(0, 200)).join("\n"), "\n", JSON.stringify(X.w.__dmlogBook), JSON.stringify(X.w.__dmlogBookX || []).slice(0, 1500));
    else if (!ok) console.log("  X " + JSON.stringify((X.w.__dmlogBookX || [])[0] || "").slice(0, 700));
  } catch (e) { console.log(`NG ${b.id}：例外 ${String((e && e.stack) || e).replace(/\n/g, " ").slice(0, 240)}`); }
}
process.exit(0);
