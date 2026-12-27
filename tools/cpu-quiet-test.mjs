// 自己対戦がほかの機能に影響しない（src/cpuQuiet.js・CpuHost.jsx）：端末の保存に何も書かない・触っている間は休む
import { quietStorage, selfHeld, watchTouch, HOLD } from "../src/cpuQuiet.js";
import { newPair } from "./headless/match.mjs";
import fs from "node:fs";
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
// ブラウザと同じ形（Storage の型に働きがある）
class Storage { constructor() { this.d = {}; } getItem(k) { return this.d[k] ?? null; } setItem(k, v) { this.d[k] = String(v); } removeItem(k) { delete this.d[k]; } clear() { this.d = {}; } }
const w = { Storage, localStorage: new Storage(), sessionStorage: new Storage() };
w.localStorage.setItem("a", "1");
quietStorage(w);
w.localStorage.setItem("a", "2"); w.localStorage.setItem("b", "3"); w.sessionStorage.setItem("s", "4");
ok(w.localStorage.getItem("a") === "2" && w.localStorage.getItem("b") === "3" && JSON.stringify(w.localStorage.d) === '{"a":"1"}', "書いた物はその画面の中だけ。端末の保存はそのまま");
w.localStorage.removeItem("a"); w.localStorage.clear();
ok(w.localStorage.getItem("a") === null && w.localStorage.d.a === "1" && w.sessionStorage.d.s === "4", "消す・全部消すも届かない");
const L = {}; const t = { addEventListener: (e, f) => (L[e] = f), removeEventListener: (e) => delete L[e] };
globalThis.window = { top: t };
const off = watchTouch(t);
ok(!selfHeld(), "触っていない時は進む"); L.pointerdown();
ok(selfHeld() && !selfHeld(Date.now() + HOLD + 10), "触ると休み、少したつと続きから"); off();
ok(!selfHeld() && !Object.keys(L).length, "やめたら見張りも外れる");
delete globalThis.window;
// 本物の処理の1試合：端末の保存が、試合の前と後で1文字も変わらない
const D = JSON.parse(fs.readFileSync(new URL("./headless/bench-decks.json", import.meta.url))).decks, g = (n) => D.find((d) => d.name === n);
const P = await newPair("q", { look: false });
const real = { a: {}, b: {} };
for (const k of ["a", "b"]) { const ls = P.S[k].w.localStorage, set = ls.setItem; ls.setItem = function (n, v) { real[k][n] = 1; return set.call(this, n, v); }; }
const run = async (quiet) => { for (const k of ["a", "b"]) real[k] = {}; const r = await P.play({ id: "q", seed: 7, first: "a", quiet, a: { ...g("デアリアトム"), flags: { cost: 1, decl: 1 } }, b: { ...g("バード"), flags: {} } }); return [r.why, r.win, r.turn, JSON.stringify(r.lab.a).length, Object.keys({ ...real.a, ...real.b }).filter((n) => n !== "dmlog_cpu_job")]; };
const q = await run(true), n = await run(false);
ok(q[0] === "決着" && q[4].length === 0, `自己対戦の試合で端末に書いた物：${q[4].length}（普通の裏の試合は ${n[4].length}）`);
ok(q.slice(0, 4).join() === n.slice(0, 4).join(), "切り離しても、試合の中身は同じ");
// 12-27：動きのくせ（普段のCPU対戦と同じ prof）が効き、そのCPUどうしの試合でも、くせの記録は変わらない
const H = "自分：すべての対戦", cs = g("バード").cards;
const store = { dmlog_cpu_prof: { [H]: { name: H, uid: "t", me: true, games: 9, lines: 99, charge: { [cs[0].n]: 30, [cs[1].n]: 25 }, use: { [cs[2].n]: { c: 20, t: 40 } }, atk: { pl: 5, cr: 30 }, atkT: { 3: 9 }, turnT: { 3: 9, 4: 9 }, order: { atkFirst: 9, useFirst: 0, chargeFirst: 0, chargeLater: 9 }, notes: { roles: {} } } } };
const go = async (prof) => { for (const k of ["a", "b"]) real[k] = {}; const side = (n) => ({ ...g(n), flags: {}, storage: store, prof }); const r = await P.play({ id: "h", seed: 11, first: "a", quiet: true, a: side("バード"), b: side("レッドゾーン") }); const kept = ["a", "b"].every((k) => P.S[k].lsF.getItem.call(P.S[k].w.localStorage, "dmlog_cpu_prof") === JSON.stringify(store.dmlog_cpu_prof)); return { kept, s: JSON.stringify([r.win, r.turn, r.lab]), why: r.why, w: Object.keys({ ...real.a, ...real.b }).filter((n) => n !== "dmlog_cpu_prof") }; };
const h1 = await go(H), h0 = await go(undefined);
ok(h1.why === "決着" && h1.s !== h0.s, "記録から覚えた動きのくせが、裏の試合のCPUにも効く");
ok(h1.w.length === 0 && h1.kept, `くせを使っても端末には書かない（${h1.w.join()}）`);
process.exit(ng ? 1 : 0);
