// 「次の段階」が早く開いていないかを見る（12-28）。場面のファイルを流しながら、画面を細かく見て、
//   早い：相手（B）が効果を処理している・待機に入れている間に、A が シールドを選べる／次の攻撃ができる
//   一瞬：だれも押していないのに、選べる形になってから閉じた（攻撃を受ける・ブロックする も）
// を数える。REPO=前のソース で前の版も見られる。OFF=300 のように、2人目の見に行く時刻をずらせる
//   node tools/qa/flash.mjs s-lupia s-atk1 …　（場面の答えの合否も出す。JOBS=4）
import { spawn } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), dir = path.dirname(me), [, , ...A] = process.argv, one = A.find((x) => x[0] === "@"), files = A.filter((x) => x[0] !== "@" && x[0] !== "-");
if (!one) {
  const jobs = +(process.env.JOBS || 4), q = files.flatMap((f) => Array.from({ length: 3 }, (_, i) => [f, i])); let ok = 0, ng = [], fl = [];
  const go = async () => { for (let x; (x = q.shift());) await new Promise((d) => { const p = spawn(process.execPath, [me, x[0], "@" + x[1]], { stdio: ["ignore", "pipe", "pipe"] }); let t = "", e = ""; p.stdout.on("data", (y) => (t += y)); p.stderr.on("data", (y) => (e += y)); p.on("close", (c) => { for (const l of t.split("\n")) if (/^OK/.test(l)) ok++; else if (/^NG/.test(l)) ng.push(`${x[0]} ${l}`); else if (/^早い|^一瞬/.test(l)) fl.push(`${x[0]} ${l}`); if (c) ng.push(`${x[0]} 落ちた ${e.slice(0, 300)}`); d(); }); }); };
  await Promise.all(Array.from({ length: jobs }, go));
  console.log([...ng, ...fl].join("\n")); console.log(`== OK ${ok}・NG ${ng.length}・早い ${fl.filter((l) => / 早い/.test(l)).length}・一瞬 ${fl.filter((l) => / 一瞬/.test(l)).length}（OFF=${process.env.OFF || 0}）`);
  process.exit(0);
}
const { scene } = await import("./lib.mjs");
{ const p0 = globalThis.__srcPatch; globalThis.__srcPatch = (f, s0, w) => { const s = p0(f, s0, w) ?? s0; return /SoloPlay\.jsx$/.test(f) ? s.replace("window.__dmlogSweep = o;", "o.actGateNow = actGateNow; o.lateRef = lateRef; window.__dmlogSweep = o;") : s; }; }
const { default: S } = await import(path.resolve(dir, files[0] + ".mjs"));
const L = S.filter((_, i) => i % 3 === +one.slice(1)).filter((o) => !process.env.Q || process.env.Q.split(",").includes(String(o.q)));
for (const o of L) {
  let cl = { a: 0, b: 0 }; const go = { *[Symbol.iterator]() { for (const g of o.go || []) { cl.a++; cl.b++; yield g; } } }; // 場面の操作も「押した」に数える
  const out = new Map(), hit = (k, t) => { if (!out.has(k)) out.set(k, t); };
  const pre = (T) => {
    if (o.pre) o.pre(T);
    const run = T.run, { A, B } = T, st = { a: {}, b: {} }; cl = { a: 0, b: 0 }; let last = -1, in1 = 0;
    for (const P of [A, B]) { const pr = Object.getPrototypeOf(P.w.document.body), c0 = pr.click; if (!pr.__w) { pr.__w = { f: null }; pr.click = function (...x) { pr.__w.f(); return c0.apply(this, x); }; } pr.__w.f = () => cl[P.k]++; }
    const busy = (P) => { const S = P.S(), f = P.fx(), y = P.step(); return S.pendRef.current.length || S.nioQ || (f && !(y && ["oppwait", "h2wait"].includes(y.k)) && ((f.steps || []).length || (f.wait || []).length)) ? (f ? f.name || ((f.wait || [])[0] || {}).name : "待機") || "効果" : ""; };
    const open = (P) => {
      const S = P.S(), D = P.w.document, l = {}, s = P.st(); if (S.vsResultRef.current) return l;
      if (s.atk && (D.querySelectorAll("[data-shopen]").length || D.querySelectorAll("[data-shpick]").some((b) => !b.disabled))) l["シールドを選ぶ"] = `${s.turn}:${s.atkN}`;
      if (S.vsTurn === "me" && !s.atk && S.actGateNow && s.turn > 0 && !s.ended) { try { if (S.actGateNow("atk").go) l["次の攻撃"] = `${s.turn}:${s.atkN}`; } catch { /* 描く前 */ } }
      if (s.oppAtk && !s.oppAtk.blocked) { for (const b of D.querySelectorAll("button")) if (!b.disabled && /^(攻撃を受ける|ブロックしない)/.test(b.textContent.trim())) l["受ける・ブロック"] = `${s.turn}:${s.oppAtk.an}`; }
      return l;
    };
    const see = () => {
      for (const [P, O] of [[A, B], [B, A]]) {
        const now = open(P), w = st[P.k];
        for (const k of new Set([...Object.keys(w), ...Object.keys(now)])) {
          if (now[k] && w[k] && w[k].key === now[k]) { const b = P === A ? busy(O) : ""; if (b && T.C.now - w[k].at > 0 && !w[k].b) (w[k].b = 1), hit("早い" + P.k + k, `早い ${P.k.toUpperCase()} ${k}：相手が《${b}》を処理している`); continue; }
          if (w[k] && !now[k] && cl[P.k] === w[k].c && T.C.now > w[k].at) { const b = busy(P); if (b) hit("一瞬" + P.k + k, `一瞬 ${P.k.toUpperCase()} ${k}：${((T.C.now - w[k].at) / 1000).toFixed(2)}秒開いてから《${b}》`); }
          if (now[k]) w[k] = { key: now[k], at: T.C.now, c: cl[P.k] }; else delete w[k];
        }
      }
    };
    T.run = (s, u) => run(s, () => { if (!in1 && T.C.now - last >= 20) { in1 = 1; last = T.C.now; try { see(); } catch (e) { hit("x", "早い 例外 " + e.message); } finally { in1 = 0; } } return u ? u() : false; });
  };
  let r; try { r = await scene({ ...o, go, pre }); if (!o.still && (r.ng || !r.ok || r.errs.length)) { const r2 = await scene({ ...o, go, pre, still: 28, patience: 10 }); if (r2.ok) r = r2; } } catch (e) { r = { ng: e.message }; }
  console.log(`${r.ng || !r.ok || r.errs.length ? "NG" : "OK"} ${o.q} ${o.t || ""}${r.ng ? " " + r.ng : ""}${r.stuck ? " 止まり:" + r.stuck : ""}`.replace(/\n/g, " ").slice(0, 300));
  for (const t of out.values()) console.log(`${t}　…${o.q} ${o.t || ""}`);
}
process.exit(0);
