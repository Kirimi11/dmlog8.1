// CPU対戦の「続きから」の確かめ（src/cpuKeep.js）：画面なしの対戦の途中で丸ごと写し、画面を全部捨てて作り直し、写した所から決着まで進める。
// 使い方：node tools/headless/resume.mjs [試合数=6] [種=1] [写す回数=3]
// 見るもの：写せた割合・途中の種類（自分の番／相手の番／効果の途中）・大きさ・戻した直後の盤面が同じか・そのあと決着まで進むか・例外
import fs from "node:fs";
import { newPair, load } from "./match.mjs";
import { ROOT } from "./hooks.mjs";
import { rng } from "../../src/headless/sim.js";
export const DECKS = JSON.parse(fs.readFileSync(new URL("./bench-decks.json", import.meta.url), "utf8")).decks;
const ck = async (n) => import(`file://${ROOT}/src/cpuKeep.js?s=${n}`.replace("//src", "/src"));
let tagN = 0;
export async function resumeMatch({ seed = 1, a = DECKS[0], b = DECKS[1], cuts = 3, want = null, live = false, nv = false, dbg = null, idleMin = 0, maxTurn = 60 }) {
  const tag = `r${++tagN}`, out = { seed, a: a.name, b: b.name, cuts: [], tries: 0, calm: 0, why: {}, errs: [] };
  let P = await newPair(tag, { look: !!process.env.LOOK });
  let M = { a: await ck(tag + "a"), b: await ck(tag + "b") }, room = `cpu-${tag}`;
  for (const k of ["a", "b"]) P.S[k].w.__dmlogKeepTest = 1;
  // a を「人」に見立てて、ときどき手を止める（CPUの手番を進める 90ms の見張りのうち、先に始まるほうが a）
  const add0 = P.C.add, H = (P.hold = { on: false, nth: 0, at: 0 });
  P.C.add = (f, ms, every, args) => { if (every && ms === 90 && H.nth++ === 0) { const g = f; f = (...x) => { if (!H.on) g(...x); }; } return add0(f, ms, every, args); };
  const rnd = rng(seed * 77 + 5);
  const sig = (P) => JSON.stringify(["a", "b"].map((k) => { const s = P.S[k].w.__dmlogCpuNow().st; return [s.turn, s.z, Object.fromEntries(Object.entries(s.cards).map(([i, c]) => [i, [c.n, c.tap, c.up, c.under, c.seal]]))]; }));
  let snap = null, next = 3000 + rnd() * 6000, last = 0, stop = false;
  const kindOf = () => { const x = P.S.a.w.__dmlogCpuNow(), y = P.S.b.w.__dmlogCpuNow(); return (x.busy || y.busy ? "効果の途中・" : "") + (x.me ? "aの番" : y.me ? "bの番" : "渡す途中"); };
  // idleMin：1回目に戻したあと、a が何度か idleMin 分ずつ手を止める（その間、CPUが勝手に進めないか・そのあと続けられるか）
  const idle = () => {
    const now = P.C.now, w = P.S.a.w.__dmlogCpuClock;
    if (now - (idle.tick || 0) >= 500) { idle.tick = now; if (H.on) idle.touch = idle.touch || now; else idle.touch = 0; M.a.clockTick(w, 1798000000000 + now, 1798000000000 + (idle.touch || now)); P.S.b.w.__dmlogCpuClock = w; }
    if (!H.on) { if ((idle.n || 0) < 3 && now >= next && (!want || want(kindOf()))) (H.on = true), (H.at = now), (idle.n = (idle.n || 0) + 1), (idle.k = kindOf()), (idle.log = -1); return false; }
    const n = P.rooms.get(room).log.length;
    if (now - H.at > 15000 && idle.log < 0) idle.log = n;
    if (now - H.at > idleMin * 60000) { H.on = false; next = now + 1000 + rnd() * 6000; (out.idle = out.idle || []).push(`${idle.k}${n !== idle.log ? `：待っている間に${n - idle.log}つ進んだ` : ""}`); if (n !== idle.log) out.errs.push("手を止めている間に進んだ：" + JSON.stringify(P.rooms.get(room).log.slice(idle.log).map((m) => m.t))); }
    return false;
  };
  const onStep = () => {
    if (dbg) dbg(P);
    if (idleMin && out.cuts.length) return idle();
    if (!P.S.a.w.__dmlogCpuNow || !P.S.b.w.__dmlogCpuNow || !P.turnOf || P.S.a.w.__dmlogCpuNow().st.turn < 1) return false;
    // live：手を止めずに、片方にまだ届いていない知らせがある一瞬を写す（急いで操作している時に閉じた形）
    if (live) {
      if (out.cuts.length >= cuts || P.C.now < next) return false;
      out.tries++;
      const why = {}, v = M.a.capture(P.S.a.w.__dmlogKeep, P.S.b.w.__dmlogKeep, room, 0, why), tail = v ? JSON.parse(v.r).tail : [];
      if (!v) return void (out.why[why.w] = (out.why[why.w] || 0) + 1);
      out.calm++;
      if (!tail.length || (want && !want(kindOf()))) return false;
      snap = { v, sig: sig(P), kind: `${kindOf()}・途中の知らせ${tail.map((x) => x.t).join("+")}`, turn: P.turnOf(), ls: {} };
      return true;
    }
    if (!H.on) { if (out.cuts.length < cuts && P.C.now >= next) (H.on = true), (H.at = P.C.now); return false; }
    if (P.C.now - H.at < 4000 || P.C.now - last < 40) return false; // 手を止めて4秒（CPUが返事を終えて、待っている状態）
    last = P.C.now;
    const why = {};
    const t0 = performance.now();
    const v = M.a.capture(P.S.a.w.__dmlogKeep, P.S.b.w.__dmlogKeep, room, 0, why);
    out.tries++;
    if (v) out.ms = Math.max(out.ms || 0, Math.round(performance.now() - t0));
    if (!v) { const w = why.w + (why.t ? "（" + String(why.t.f).replace(/\s+/g, " ").slice(0, 160) + "）" : ""); if (P.C.now - H.at < 12000) return false; out.why[`${w}｜${kindOf()}`] = (out.why[`${w}｜${kindOf()}`] || 0) + 1; H.on = false; next = P.C.now + 300 + rnd() * 1500; return false; }
    out.calm++;
        const kind = kindOf();
    if (want && !want(kind)) { H.on = false; next = P.C.now + 100 + rnd() * 700; return false; }
    snap = { v, sig: sig(P), kind, turn: P.turnOf(), ls: Object.fromEntries(["a", "b"].map((k) => [k, P.S[k].w.localStorage])) };
    return true;
  };
  const J = { seed, first: seed % 2 ? "a" : "b", guide: false, a: { name: a.name, cards: a.cards }, b: { name: b.name, cards: b.cards }, onStep, maxTurn, maxWall: 240 };
  let r = await P.play(J);
  while (snap) {
    // 画面を全部捨てて、写したものだけから作り直す
    const s0 = snap; snap = null;
    const cut = { kind: s0.kind, turn: s0.turn, kb: Math.round((s0.v.me.length + s0.v.cpu.length) / 1024) };
    out.cuts.push(cut);
    // nv：戻す側を「新しい版」にする（状態を途中に3つ足した SoloPlay。順番はずれるが、名前で戻る）
    if (nv && out.cuts.length === 1) {
      cut.named = !!s0.v.named; cut.idle = !!s0.v.idle;
      globalThis.__srcPatch = (f, src, scr) => (/^nv/.test(scr) && /SoloPlay\.jsx$/.test(f) ? src.replace(/(\n[^\n]*= keep\.begin\(\);[^\n]*\n)/, '$1  const [zzNew, setZzNew] = useState("新しい状態");\n  const zzRef = useRef({ a: 1 });\n').replace(/\n  const fxRef = useRef\(null\);/, "\n  const zzMid = useRef(5);\n  window.__zz = [zzNew, zzRef.current, zzMid.current, setZzNew];$&") : src);
      const Q = await newPair(tag, { look: !!process.env.LOOK, load: (n, w) => load("nv" + n, w) });
      Object.assign(Q, { hold: P.hold }); Q.C.now = P.C.now; Q.rooms.set(room, P.rooms.get(room));
      for (const k of ["a", "b"]) { Q.S[k].w.__dmlogKeepTest = 1; const x = P.S[k].w.localStorage, y = Q.S[k].w.localStorage; for (let j = 0; j < x.length; j++) y.setItem(x.key(j), x.getItem(x.key(j))); Q.S[k].rnd = rng(seed * 9 + (k === "a" ? 1 : 2)); }
      P.stop(); P = Q; M = { a: await ck("nv" + tag + "a"), b: await ck("nv" + tag + "b") };
      const add1 = P.C.add; P.C.add = (f, ms, every, args) => { if (every && ms === 90 && H.nth++ === 0) { const g = f; f = (...x) => { if (!H.on) g(...x); }; } return add1(f, ms, every, args); };
    }
    r = await resume(P, M, s0, room, tag, cut, { ...J, base: s0.turn }, () => (next = P.C.now + 2000 + rnd() * 5000), sig);
    out.errs.push(...P.errs.map((e) => e.m.slice(0, 300)));
    if (r.why !== "とちゅうで終わり") break;
  }
  if (!out.cuts.length) out.errs.push(...P.errs.map((e) => e.m.slice(0, 300)));
  return { ...out, end: r.why, win: r.win, reason: r.reason, turn: r.turn, res: r.res };
}
async function resume(P, M, s0, room, tag, cut, J, sched, sig) {
  for (const k of ["a", "b"]) { const s = P.S[k]; if (s.root) { try { s.root.unmount(); } catch { /* 片付け */ } s.root = null; } s.e.reset(); delete s.w.__dmlogCpuNow; delete s.w.__dmlogKeep; delete s.w.__dmlogCpuClock; }
  Object.assign(P.hold, { on: false, nth: 0 });
  const now0 = P.C.now;
  P.C.reset(); P.C.now = now0 + 3600000; P.errs.length = 0; // 1時間あとに戻ってきた P.rooms.clear();
  for (const o of [P.results, P.lab]) for (const k of Object.keys(o)) delete o[k];
  M.a.revive({ ...s0.v });
  const rm = P.rooms.get(room);
  P.S.a.w.__dmlogCpuBoot = { room, cpu: s0.v.me };
  P.S.b.w.__dmlogCpuBoot = { room, cpu: s0.v.cpu };
  Object.assign(P.S.b.w.__dmlogCpuClock = P.S.b.w.__dmlogCpuClock || {}, P.S.a.w.__dmlogCpuClock);
  for (const k of ["a", "b"]) { const s = P.S[k], el = s.w.document.body; el.kids = []; s.root = s.e.createRoot(el); s.root.render(s.e.createElement(s.e.CpuHost)); }
  sched();
  let lastN = -1, lastAt = 0, seen = false;
  const w0 = Date.now(), turn0 = J.base;
  P.turnOf = () => turn0 + rm.log.filter((m) => m.t === "turn").length;
  for (;;) {
    if (!seen && P.S.a.w.__dmlogCpuNow && P.S.b.w.__dmlogCpuNow) { seen = true; cut.same = sig(P) === s0.sig; cut.zz = JSON.stringify((P.S.a.w.__zz || []).slice(0, 3)); }
    const ra = P.results[`${room}|${tag}a`], rb = P.results[`${room}|${tag}b`];
    if (ra || rb) return { why: "決着", win: (ra ? ra.win : !rb.win) ? "a" : "b", reason: (ra || rb).reason, turn: P.turnOf(), res: [!!ra, !!rb] };
    const n = rm.log.length;
    if (n !== lastN || P.hold.on) (lastN = n), (lastAt = P.C.now);
    else if (P.C.now - lastAt > 90000) return { why: "止まり", turn: P.turnOf(), res: ["a", "b"].map((k) => { const w = P.S[k].w, x = w.__dmlogCpuNow(), f = w.__dmlogKeep; return { me: x.me, atk: x.st.atk, oppAtk: x.st.oppAtk, look: x.st.z.look, r: JSON.stringify({ ...x.r, plan: 0, ans: 0 }).slice(0, 300), btn: w.document.querySelectorAll("button").map((b) => b.textContent).filter((t) => t.length > 1).join("|").slice(0, 400), log: (P.lab[k] || []).slice(-3), n: f.since() }; }) };
    if (P.turnOf() > J.maxTurn) return { why: "終わらない", turn: P.turnOf() };
    if (Date.now() - w0 > J.maxWall * 1000) return { why: "時間がかかりすぎ", turn: P.turnOf() };
    if (seen && J.onStep()) return { why: "とちゅうで終わり", turn: P.turnOf() };
    if (!(await P.C.step())) return { why: "止まり（何も動かない）", turn: P.turnOf() };
  }
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const [N = 6, S = 1, C = 3] = process.argv.slice(2).map(Number);
  let ng = 0;
  for (let i = 0; i < N; i++) {
    const s = S + i, r = await resumeMatch({ seed: s, a: DECKS[s % DECKS.length], b: DECKS[(s * 3 + 1) % DECKS.length], cuts: C, nv: !!process.env.NV, live: !!process.env.LIVE, idleMin: +process.env.IDLE || 0, want: [null, (k) => /効果/.test(k), (k) => /bの番/.test(k)][process.env.W ? +process.env.W : i % 3] });
    const ok = r.end === "決着" && r.cuts.every((c) => c.same) && !r.errs.length;
    if (!ok) ng++;
    console.log(`${ok ? "OK" : "NG"} 種${s} ${r.a}×${r.b} ${r.end}${r.reason ? "(" + r.reason + ")" : ""} T${r.turn} 写せた ${r.calm}/${r.tries} 最長${r.ms}ms\n   ${r.cuts.map((c) => `T${c.turn} ${c.kind} ${c.kb}KB ${c.same ? "同じ" : "ちがう"}`).join(" / ")}\n   写せない理由 ${JSON.stringify(r.why)}${r.idle ? "\n   手を止めた所 " + r.idle.join(" / ") : ""}${r.errs.length ? "\n   例外 " + r.errs.slice(0, 3).join("\n        ") : ""}${r.end !== "決着" ? "\n   " + JSON.stringify(r.res) : ""}`);
  }
  console.log(ng ? `NG ${ng}` : "全部 OK");
  process.exit(ng ? 1 : 0);
}
