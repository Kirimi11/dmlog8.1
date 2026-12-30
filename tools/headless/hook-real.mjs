// bench.mjs --hook：強化（--test のほう＝t:1 の側）のCPUに、本物の処理の先読み（src/headless/look.js）を使わせる
// --hookopt '{"n":4,"depth":2,"ms":0,"kinds":"ua","margin":0,"value":"重みのファイル"}'
import fs from "node:fs";
import { newPair } from "./match.mjs";
import { lookReal } from "../../src/headless/look.js";
import { cleanValue, winOf } from "../../src/cpuValue.js";
import { REAL_VALUE } from "../../src/realValue.js";
let Q = null, O = {}, V = null, st = null;
const zero = () => (st = { ask: 0, chg: 0, none: 0, ms: 0, roll: 0, ex: [] });
zero();
export async function setup(P, opt) {
  O = { n: 4, depth: 2, kinds: "ua", ...(opt.ho || {}) };
  V = cleanValue(JSON.parse(fs.readFileSync(O.value || new URL("../../public/cpu-value.json", import.meta.url), "utf8")));
  O.lists = O.lists || JSON.parse(fs.readFileSync(new URL("./bench-decks.json", import.meta.url), "utf8")).decks; // 持ち主の端末にある環境デッキの一覧と同じ
  Q = await newPair("s", { look: false });
}
const win = (G, me) => winOf(O.rv ? REAL_VALUE : V, G, me);
export function job(J, P) {
  let k0 = 0;
  for (const k of ["a", "b"]) {
    const w = P.S[k].w;
    w.__dmlogRealKinds = O.kinds;
    w.__dmlogRealOnly = O.only && J[k].t ? 1 : undefined; // 簡単な先読みは使わず、本物の処理だけで、比べる場面も広く
    w.__dmlogAudit = O.audit && J[k].t ? (kd, lab, a, b, t) => a && a.n && st.ex.push({ d: J[k].name, k: kd, t, l: lab, r: a.rate.map((x) => +x.toFixed(3)), v: a.vals.map((x) => x.map((y) => +y.toFixed(2))), b: b && b.n ? b.best : 0 }) : undefined; // 今の判断と、本物の処理で比べた答えを記録するだけ（手は変えない）
    w.__dmlogRealMargin = O.margin || undefined;
    w.__dmlogReal = J[k].t ? (q) => {
      if (q.k === "f" && !O.kinds.includes("f")) return null;
      st.k = st.k || {}; st.k[q.k] = (st.k[q.k] || 0) + 1;
      if (q.fx && O.dbg) { const bad = []; const go = (x, p, d) => { if (typeof x === "function") bad.push(p); else if (x && typeof x === "object" && d < 12) for (const n in x) go(x[n], p + "." + n, d + 1); }; go(q.fx, "", 0); if (bad.length) st.ex.push("関数 " + bad.slice(0, 5).join(" ")); }
      const p = lookReal(Q, win, q, { ...O, seed: J.seed * 1000003 + ++k0, dbg: O.dbg ? (x) => st.ex.length < 6 && st.ex.push(x) : null }).then((a) => { if (!a) st.none++; else { st.ask++; st.ms += a.ms; st.roll += (a.n / 4) * q.ids.length; if (a.best) st.chg++; } return a; }).catch((e) => { st.ex.push(String(e.stack).slice(0, 600)); return null; });
      P.C.real.add(p); p.finally(() => P.C.real.delete(p));
      return p;
    } : undefined;
  }
}
export function stats() { const s = st; zero(); return s; }
