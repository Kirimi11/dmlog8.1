// 正解のある場面集（2026-12-24）：ユーザーが教えた場面を本物の盤面に並べ、CPUの1ターンを動かして、教えのとおりに動くかを確かめる。AIを直すたびに流す。
//   node tools/headless/scenes.mjs                全部（1場面×種3つ。決まった乱数）
//   node tools/headless/scenes.mjs --only 名前の一部 --log   動いた記録も出す　／ --flags '{"real":1}' 強化を入れて解く　／ --seeds 3
// 場面は scenes.json。me・opp：{ hand:[名前], mana:[名前], battle:[名前か {n,tap}], shield:枚数, grave:[名前], handN:枚数 }、turn：自分の何ターン目か、
// do：このターンの記録に出てほしい形（全部）、not：出てはいけない形、foe：相手の番の場面（相手が攻撃してくる。do・not は受ける側の記録で見る）
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
if (process.env.SCENE) {
  const { sc, seed, flags } = JSON.parse(process.env.SCENE);
  const { playMatch } = await import("./match.mjs");
  const D = read("bench-decks.json").decks, dk = (x) => (typeof x === "string" ? D.find((d) => d.name === x) : x);
  let staged = 0, n = 1;
  const put = (s, find, who, p) => {
    const Z = ["hand", "mana", "battle", "grave", "shield"];
    for (const z of Z) { s.z.deck.push(...s.z[z]); s.z[z] = []; }
    for (const id of s.z.deck) s.cards[id] = { ...s.cards[id], tap: false, up: false, under: [] };
    const take = (nm) => { const i = s.z.deck.findIndex((id) => s.cards[id].n === nm); if (i >= 0) return s.z.deck.splice(i, 1)[0]; const c = find(nm); if (!c) throw new Error("カードがない：" + nm); const id = `x${n++}`; s.cards[id] = { id, n: c.n, c, tap: false, up: true, under: [] }; return id; };
    for (const z of Z) for (const x of Array.isArray(p[z]) ? p[z] : []) { const o = typeof x === "string" ? { n: x } : x, id = take(o.n); s.cards[id] = { ...s.cards[id], up: z !== "shield", tap: !!o.tap, ...(z === "battle" ? { bt: (p.turn || 1) - 1 } : {}) }; s.z[z].push(id); }
    const fill = (z, k) => { while (s.z[z].length < k) { const id = s.z.deck.pop(); s.cards[id] = { ...s.cards[id], up: z !== "shield" }; s.z[z].push(id); } };
    fill("hand", p.handN || 0); fill("mana", p.manaN || 0); fill("shield", typeof p.shield === "number" ? p.shield : (p.shield || []).length || 5);
    while (s.z.deck.length > 26) s.z.deck.pop();
    s.turn = p.turn;
  };
  const from = {};
  const res = await playMatch({
    id: "sc" + seed, seed, first: sc.foe ? "b" : "a", a: { ...dk(sc.deck), storage: { ...(flags ? { dmlog_cpu_flags: flags } : {}), ...(sc.storage || {}) } }, b: dk(sc.oppDeck), maxWall: 60,
    async onStep({ S, C }) {
      const A = S.a.w.__dmlogCpuNow, B = S.b.w.__dmlogCpuNow;
      if (!A || !B) return false;
      const a = A(), b = B(), act = sc.foe ? b : a;
      if (!staged) {
        if (act.me && act.st.turn === 1 && !act.busy && act.st.z.hand.length) {
          for (const k of ["a", "b"]) { const m = S[k].m || (S[k].m = S[k].e); const f = (nm) => m.findCard(m.cardsNow(), nm), p = k === "a" ? sc.me : sc.opp; S[k].w.__dmlogCpuSet("場面を並べた", (s) => put(s, f, k, { turn: (k === "a") === !sc.foe ? sc.turn : sc.turn - (sc.foe ? 0 : 1), ...p })); }
          staged = C.now + 1;
        }
        return false;
      }
      return act.st.turn >= sc.turn && !act.me && C.now > staged + 4000 && !act.busy;
    },
  });
  const cut = (l) => { const i = l.findIndex((x) => /場面を並べた/.test(x)); return i < 0 ? [] : l.slice(i + 1); };
  const la = cut(res.lab.a), end = la.findIndex((x) => new RegExp(`:${sc.turn}ターン目を終了`).test(x)), log = (sc.foe || end < 0 ? la : la.slice(0, end + 1)).map((x) => x.replace(/^\d+:d\d+:/, ""));
  if (res.why === "決着") log.push(res.win === "a" ? "このターンに勝った" : "負けた");
  const foe = cut(res.lab.b), t = log.join("\n") + "\n" + foe.map((x) => x.replace(/^\d+:d\d+:/, "相手の画面：")).join("\n");
  const ng = [...(sc.do || []).filter((r) => !new RegExp(r, "m").test(t)).map((r) => "ない：" + r), ...(sc.not || []).filter((r) => new RegExp(r, "m").test(t)).map((r) => "してはいけない：" + r)];
  if (!log.length || res.errs.length) ng.push("動かなかった " + JSON.stringify([res.why, res.errs.slice(0, 1)]).slice(0, 500));
  fs.writeSync(1, "\nRESULT " + JSON.stringify({ ok: !ng.length, ng, log, foe: cut(res.lab.b).slice(0, 40), sec: res.sec }) + "\n");
  process.exit(0);
}
const flags = opt("flags") ? JSON.parse(opt("flags")) : null, K = +opt("seeds", 3);
const list = (opt("file") ? JSON.parse(fs.readFileSync(opt("file"), "utf8")) : read("scenes.json")).scenes.filter((s) => !opt("only") || s.name.includes(opt("only")));
const jobs = list.flatMap((sc) => Array.from({ length: K }, (_, i) => ({ sc, seed: 11 + i, flags })));
let nx = 0;
const run = (j) => new Promise((ok) => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, SCENE: JSON.stringify(j) }, stdio: ["ignore", "pipe", "pipe"] }); let so = "", se = ""; p.stdout.on("data", (d) => (so += d)); p.stderr.on("data", (d) => (se += d)); p.on("exit", () => { const m = /\nRESULT (.*)\n/.exec(so); j.r = m ? JSON.parse(m[1]) : { ok: false, ng: ["落ちた " + se.slice(-500)], log: [] }; ok(); }); });
await Promise.all(Array.from({ length: +opt("jobs", 4) }, async () => { while (nx < jobs.length) await run(jobs[nx++]); }));
let full = 0, w = 0;
for (const sc of list) {
  const rs = jobs.filter((j) => j.sc === sc).map((j) => j.r), n = rs.filter((r) => r.ok).length;
  w += n; if (n === K) full++;
  console.log(`${n === K ? "○" : n ? "△" : "×"} ${n}/${K} ${sc.name}${n === K ? "" : `　${[...new Set(rs.flatMap((r) => r.ng))].slice(0, 3).join("／")}`}`);
  if (args.includes("--log")) rs.forEach((r) => console.log(r.log.map((x) => "    " + x).join("\n") + (args.includes("--foe") ? "\n    相手の側：\n" + (r.foe || []).map((x) => "    " + x).join("\n") : "") + "\n    --"));
}
console.log(`場面集 ${list.length}：全部正解 ${full}・正解率 ${Math.round((w / jobs.length) * 100)}%`);
