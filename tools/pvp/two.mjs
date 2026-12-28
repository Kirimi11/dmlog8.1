// 人どうしの2画面を、ブラウザなしでつなぐ土台（12-25）。部屋は本物の api/room.js（メモリの置き場）。時計は仮の時計なので、何分待つ場面もすぐ終わる。
//   const T = await two(); await T.start(); → T.A・T.B（盤面・ボタン）、T.run(秒, 条件)、T.off(画面)：通信を切る
// REPO=前のソースの場所 で、前の版を同じ手順で動かせる
import path from "node:path";
import { newPair } from "../headless/match.mjs";
import { ROOT } from "../headless/hooks.mjs";
import { rng } from "../../src/headless/sim.js";
for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "VERCEL"]) delete process.env[k];
// o.cpu：B の画面をCPUが動かす（CPU対戦）。"both"＝両方
export async function two(tag = "two", o = {}) {
  const { default: room } = await import(`file://${path.join(ROOT, "api/room.js")}`);
  const P = await newPair(tag, { look: process.env.LOOK ? undefined : false, ...(process.env.SLOWCPU ? { slow: "b" } : {}) }), C = P.C, sent = [], cut = { a: false, b: false };
  if (+process.env.JIT) { const add = C.add, r = rng(+process.env.JITSEED || 5); C.add = (f, ms, every, args) => add(f, every || !(+ms > 1) ? ms : (+ms || 0) + Math.floor(r() * r() * +process.env.JIT), every, args); }
  const seatOf = {};
  const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
  globalThis.__dmlogRoomNow = () => C.now; // api/room.js の期限（EX）を仮の時計で数える
  P.api = async (u, o) => {
    if (!/^\/api\/room/.test(u)) return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
    const post = o && o.method === "POST", b = post ? JSON.parse(o.body) : null, q = Object.fromEntries(new URLSearchParams(u.split("?")[1] || ""));
    const who = b && b.pid ? (b.pid.endsWith("a") ? "a" : "b") : seatOf[(b || q).seat];
    if (cut[who]) return { ok: false, status: 503, json: async () => ({ error: "cut" }), text: async () => "" };
    let code = 200, out = null;
    const res = { setHeader() {}, status(c) { code = c; return res; }, json(x) { out = JSON.stringify(x); } };
    await room({ method: post ? "POST" : "GET", query: q, body: b }, res);
    const j = JSON.parse(out);
    if (b && b.op === "join" && j.seat) seatOf[j.seat] = who;
    if (b && b.op === "send") sent.push({ who, at: C.now, ...b.msg });
    if (b && b.op === "snap") sent.push({ who, at: C.now, t: "snap", snap: b.snap });
    return { ok: code < 400, status: code, json: async () => JSON.parse(out), text: async () => out };
  };
  const FILL = ["予言者クルト", "A・ザラシー", "うごめく者ボーン・グール", "“LES”のスパナ", "お宝猫ニャンジロー"];
  const card = (k, n) => { const e = P.S[k].e; const c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n); return c; };
  const side = (k) => {
    const w = P.S[k].w, S = () => Object.values(w.__dmlogSweepBy || {})[0];
    const me = {
      k, w, S, st: () => S().live.current, z: () => S().live.current.z, fx: () => S().fxRef.current,
      step: () => { const f = S().fxRef.current; return f && f.steps ? f.steps[f.i] : null; },
      txt: () => w.document.body.textContent,
      btn: (re) => w.document.querySelectorAll("button").find((b) => re.test(b.textContent.trim()) && !b.disabled),
      click: (re) => { const b = me.btn(re); if (b) b.click(); return !!b; },
      bs: () => w.document.querySelectorAll("button").map((b) => b.textContent.trim()).filter(Boolean).join("|"),
      // 文が合う、いちばん内側の押せる箱（カードの絵など、ボタンではない物）
      tap: (re) => { const l = w.document.querySelectorAll("div").filter((d) => d.props.onClick && re.test(d.textContent.trim())); const e = l[l.length - 1]; if (e) e.click(); return !!e; },
      names: (z) => me.z()[z].map((i) => me.st().cards[i].n),
      // 盤面を決める：{ battle:[名前], hand:[…], deck:[…]（書いた枚数だけの山札）, mana, grave, shield }
      set: (o) => S().change("点検：盤面を決める", (s) => {
        const pool = Object.keys(s.cards).filter((i) => !s.z.hyper.includes(i) && !s.z.gr.includes(i));
        for (const z of Object.keys(s.z)) if (!["hyper", "gr"].includes(z)) s.z[z] = [];
        const def = { deck: 20, hand: 5, shield: 5, mana: 0, battle: 0, grave: 0, ...o };
        let n = 0;
        for (const [z, v] of Object.entries(def)) for (const nm of Array.isArray(v) ? v : Array.from({ length: v }, (_, i) => FILL[i % 5])) {
          const id = pool[n++]; if (id == null) break;
          s.cards[id] = { id, n: nm, c: card(k, nm), up: !["deck", "shield"].includes(z), tap: false, under: [], bt: z === "battle" ? 0 : undefined };
          s.z[z].push(id);
        }
        s.lookFrom = null; delete s.lookHold; delete s.s7Ids; s.reveal = false; s.atk = null; s.oppAtk = null;
      }),
      cast: (n) => S().useCard(me.z().hand.find((i) => me.st().cards[i].n === n), "grave", "spell"),
    };
    return me;
  };
  const T = { P, C, sent, cut, room: () => [...globalThis.__dmlogRooms.entries()] };
  T.run = async (sec, until = () => false) => { const t = C.now + sec * 1000; while (C.now < t) { if (until()) return true; if (!(await C.step())) break; } return !!until(); };
  T.mount = async (k) => {
    const s = P.S[k]; s.w.__dmlogSweepOn = true; s.w.__dmlogSweepBy = {}; s.w.confirm = () => true; s.w.__dmAsk = () => true; s.w.localStorage.setItem("dmlog_vs_pid", "p-" + k); if (o.opt) s.w.localStorage.setItem("dmlog_solo_opt", JSON.stringify(o.opt)); if (process.env.CPU_FLAGS) s.w.localStorage.setItem("dmlog_cpu_flags", process.env.CPU_FLAGS); // o.opt：画面の設定（マナを払う、など）
    const { default: Solo } = await import(`file://${ROOT}/src/SoloPlay.jsx?s=${tag}${k}`);
    s.w.document.body.kids = [];
    s.root = s.e.createRoot(s.w.document.body);
    s.root.render(s.e.createElement(Solo, { rows: FILL.map((n) => ({ n, q: 8, c: card(k, n) })), onZoom() {}, vsAuto: T.solo ? undefined : "test-1234", deckName: k, deckId: k, ...(o.cpu && (k === "b" || o.cpu === "both") ? { cpu: "all", vsAuto: "cpu:test" } : o.cpu ? { vsAuto: "cpu:test" } : {}) }));
  };
  // A が先攻の対戦を始めて、A の2ターン目（自由に動ける所）まで進める
  T.start = async () => {
    for (const k of ["a", "b"]) P.S[k].rnd = rng(k === "a" ? 11 : 12);
    const R = Math.random; Math.random = () => 0.1; // 先攻は p1（A）
    await T.mount("a"); await T.run(3); await wait(); await T.run(2); await T.mount("b"); await T.run(3); await wait();
    T.A = side("a"); T.B = side("b");
    if (o.lobby) await o.lobby(T); // 待合画面で確かめる物がある時
    for (const k of [T.A, T.B]) { await T.run(20, () => k.btn(/^対戦開始/)); if (!(o.cpu && (k === T.B || o.cpu === "both"))) k.click(/^対戦開始/); await T.run(1); }
    const ok = await T.run(60, () => T.A.S().vsPhase === "game" && T.A.S().vsTurn === "me" && T.A.st().turn > 0 && /ターン終了/.test(T.A.txt()));
    Math.random = R;
    await T.run(4);
    return ok;
  };
  T.solo1 = async () => { P.S.a.rnd = rng(11); T.solo = true; await T.mount("a"); T.A = side("a"); await T.run(2); };
  T.turns = () => sent.filter((m) => m.t === "turn").length;
  return T;
}
