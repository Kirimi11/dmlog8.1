// 画面なしの対戦の道具（Node の側）：src/headless/sim.js に、部品の読み方（hooks.mjs）とカードのファイルを渡す。npm install は要らない。
// playMatch({ id, seed, first, a, b, look, onStep }) → { why, win, reason, turn, first, req, errs, esc, look, lab, sec }
import { ROOT } from "./hooks.mjs";
import fs from "node:fs";
import path from "node:path";
import { makePair } from "../../src/headless/sim.js";
// 同じ文章の normalize("NFKC") を覚えておく（カードの文章を何万回も直すので、これだけで約15%速い。画面なしの対戦だけ）
{ const o = String.prototype.normalize, M = new Map();
  String.prototype.normalize = function (f) { if (f !== "NFKC") return o.call(this, f); const s = String(this); if (s.length > 3000) return o.call(s, f); let v = M.get(s); if (v === undefined) { if (M.size > 60000) M.clear(); M.set(s, (v = o.call(s, f))); } return v; }; }
globalThis.__scr = globalThis.__scr || {};
const { makeWindow } = await import(new URL("../../src/headless/dom.js", import.meta.url));
const pub = path.join(ROOT, "public"), files = new Map();
export const readPub = (p) => { if (!files.has(p)) { const f = path.join(pub, p); let t = fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, "utf8") : null; if (t && globalThis.__pubPatch) t = globalThis.__pubPatch(p, t); files.set(p, t); /* __pubPatch：試すためのカードを足す（tools/qa/combo.mjs） */ } return files.get(p); };
export const load = (name, w) => { globalThis.__scr[name] = w; return import(`file://${path.join(ROOT, "src/headless/entry.js")}?s=${name}`); };
let wn = 0;
// 簡単な先読み（src/cpuLookWorker.js）：別の入れ物で動かし、答えは仮の時計で lookMs（450）後に返す
const lookWorker = (P, k, base) => class {
  constructor(u) {
    if (!/cpuLookWorker/.test(String(u))) throw new Error("この道具では使わない");
    const n = `W${++wn}`, w = makeWindow({ ...base, shared: {} });
    w.postMessage = (m) => { const s = JSON.stringify(m); base.setTimeout(() => { if (this.onmessage && !this.dead) this.onmessage({ data: JSON.parse(s) }); }, P.lookMs || 450); };
    globalThis.__scr[n] = this.w = w;
    const p = import(`file://${path.join(ROOT, "src/cpuLookWorker.js")}?s=${n}`).catch((x) => P.err(k, x));
    P.C.real.add(p); p.finally(() => P.C.real.delete(p));
  }
  postMessage(m) { const s = JSON.stringify(m); base.setTimeout(() => { if (!this.dead && this.w.onmessage) this.w.onmessage({ data: JSON.parse(s) }); }, 0); }
  terminate() { this.dead = true; }
};
export const newPair = (tag, o = {}) => makePair({ load, fetchPub: readPub, tag, Worker: o.look === false ? null : lookWorker, ...o });
let n = 0;
export async function playMatch(J) {
  const P = await newPair(`m${++n}`, { look: J.look });
  P.lookMs = J.lookMs;
  if (J.onPair) await J.onPair(P);
  const r = await P.play(J);
  return { id: J.id, ...r, P };
}
