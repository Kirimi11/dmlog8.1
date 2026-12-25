// シーザー（～そして覚醒へ…～ がいる間、シールドの呪文がS・トリガーになる）を、手順を探しながら回す（2026-12-25）。
// 本人の説明：使った呪文は「山札を引き切って引き直す」。《真邪連結 バウ・M・ロマイオン》の墓地回収もある。
// 決まった1周を覚えるのではなく、盤面をカードの文どおりにまねて、少し先まで試して（ビーム探索）いちばんよい選び方を選ぶ。
// 見えていないカード（山札の並び・裏向きのシールド）は、残りのカードからくじで決めて試す（中身は見ない）。
export const N = { E: "～そして覚醒へ…～", R: "真邪連結 バウ・M・ロマイオン", C: "マーシャル・クロウラー", Z: "～世紀末の善悪～", A: "ウルの天宝", N: "「正義の記念碑」", B: "ブレイン・スラッシュ", S: "真気楼と誠偽感の決断", P: "ペテンズ・ゲート", X: "死神ゼノミックナウ", K: "コラプス・ウェーブ", U: "サイキック・ユー", J: "♪立ち上がる 悪魔に天使 堕ちるかな", L: "シンクロ・ルピア／「D4に敗北は許されない！」", W: "堕呪 ウキドゥ", D: "覚悟の決闘" };
const INV = Object.fromEntries(Object.entries(N).map(([k, v]) => [v, k]));
export const codeOf = (n) => INV[n] || "F"; // F＝知らないカード
export const czDeck = (names) => { const s = new Set(names || []); return ["E", "C", "B", "S"].every((k) => s.has(N[k])); };
const SPELL = "BSPXKUJLWD", NAT = "BPXKJLDA", CRE = "RCEZL"; // NAT：真気楼で墓地から実行してよいもの（正義の記念碑・サイキック・ユーは選ばない）
const isS = (c) => SPELL.includes(c);
const COST = { A: 4, E: 6, Z: 5, C: 8, R: 8, B: 6, S: 5, P: 8, X: 2, K: 5, J: 4, L: 3, W: 2, D: 6 };
const rm = (s, c) => { const i = s.indexOf(c); return i < 0 ? s : s.slice(0, i) + s.slice(i + 1); };
const uniq = (s) => [...new Set(s)];
const sort = (s) => (s.length < 2 ? s : [...s].sort().join(""));
export const key = (x) => [x.b.slice().sort().join(","), sort(x.h), sort(x.s), sort(x.g), x.d, x.q.join(","), x.t.map(sort).join(","), sort(x.o), x.om, x.oc, x.oh, x.m, sort(x.mn || ""), x.a || 0].join("|");
const cp = (x) => ({ ...x, b: x.b.slice(), q: x.q.slice(), t: x.t.slice() });
// 盤面：b＝自分の場（"C"・"E"・"EA"（下にA）・"RB"（ロマイオン＋EXシールドの中身B）・"R"）、h/s/g/d＝手札・シールド（?＝裏向き）・墓地・山札（上から）
//   u＝裏向きのシールドの中身のくじ、q＝いま処理中の残り、t＝待っているS・トリガー（新しい組が後ろ）、o＝ほかに待っている能力、om/oc/oh＝相手のマナ・クリーチャー・手札、m＝使えるマナ
const onE = (x) => x.b.some((y) => y[0] === "E");
function enter(x, c, under = "") { // x は写しずみ。クリーチャー・タマシードが出る
  if (c === "R") { if (x.d.length < 2) { x.dead = 1; return x; } x.b.push("R" + x.d[0]); x.d = x.d.slice(1); x.o += "r"; return x; }
  x.b.push(c + under);
  if (c === "C") x.o += "c"; else if (c === "E") x.o += "e"; else if (c === "Z") x.o += "z"; else if (c === "A") x.o += "a"; else if (c === "L" && x.oc) x.oc--, x.oh++;
  return x;
}
function leave(x, i, to) { // 自分のクリーチャー i が離れる
  const y = x.b[i];
  if (y[0] === "R" && y.length > 1) { x.g += y[1]; x.b[i] = "R"; x.o += "x"; return x; }
  x.b.splice(i, 1);
  if (to === "s") x.s += y; else x[to] += y;
  return x;
}
function toShieldBreak(x, cards) { // cards：割れたシールドの中身。使えるものは宣言するかを選ぶ
  const e = onE(x);
  let can = "";
  for (const c of cards) if ("BPXKJDAL".includes(c) || (e && (isS(c) || "ERZ".includes(c)))) can += c; else x.h += c;
  if (can) x.q.unshift("T" + sort(can));
  return x;
}
const spellTasks = (c) => ({ B: ["MB"], S: ["MS"], P: ["d1", "a"], X: ["k"], K: ["K"], U: [], J: ["d1"], L: ["d2"], W: ["d1"], D: ["dd"] }[c]);
// 自動で進む所を進める
function run(x) {
  for (let n = 0; n < 60 && !x.dead && x.q.length; n++) {
    const a = x.q[0];
    if (a[0] === "d" && a !== "dd") { const k = +a[1]; x.q.shift(); if (x.d.length <= k) { x.dead = 1; return x; } x.h += x.d.slice(0, k); x.d = x.d.slice(k); x.dr = (x.dr || 0) + k; continue; }
    if (a[0] === "f") { x.q.shift(); x.g += a[1]; continue; }
    if (a[0] === "b") { x.q.shift(); x.d += a[1]; continue; }
    if (a === "K" && !x.mn) { x.q.shift(); if (x.om > 0) x.om--; continue; }
    if (a === "a") { x.q.shift(); const all = []; let s = ""; for (const c of x.s) if (c === "?") { all.push(x.u[0] || "F"); x.u = x.u.slice(1); } else s += c; for (const c of s) all.push(c); x.s = ""; const i = x.b.findIndex((y) => y[0] === "R" && y.length > 1); if (i >= 0) { all.push(x.b[i][1]); x.b[i] = "R"; x.o += "x"; } toShieldBreak(x, all); continue; }
    if (a === "e") { x.q.shift(); if (x.d.length < 2) { x.dead = 1; return x; } x.s += "?"; x.u += x.d[0]; x.d = x.d.slice(1); x.q.unshift("i1"); continue; }
    if (a[0] === "D" && !x.h && !x.t.length) { x.q.shift(); continue; }
    if (a === "V" && !uniq(x.g).some((c) => CRE.includes(c))) { x.q.shift(); continue; }
    if (a === "G" && !uniq(x.g).some((c) => NAT.includes(c))) { x.q.shift(); continue; }
    if ((a === "k" || a === "3") && !x.b.some((y) => CRE.includes(y[0]))) { if (a === "k" || !x.oc) { x.q.shift(); if (x.oc) x.oc--; continue; } }
    if (a === "v" && !/[EZ]/.test(x.h)) { x.q.shift(); continue; }
    if (a[0] === "I" && !x.s && !x.b.some((y) => y[0] === "R" && y.length > 1)) { x.q.shift(); continue; }
    break;
  }
  return x;
}
// クロウラーで置くカードの組：全部／引かずにすむものだけ／そこから1種類を抜いた形・1種類だけ、など（全部の組はためさない）
const DRAW = "WJDPZU";
function subsets(s) {
  const ks = uniq(s), r = new Set([""]), of = (f) => [...s].filter(f).join(""), full = of(() => 1), safe = of((c) => !DRAW.includes(c)), safeP = of((c) => c === "P" || !DRAW.includes(c));
  for (const b of new Set([full, safe, safeP, of((c) => "ERZACSB".includes(c)), of((c) => "SB".includes(c)), of((c) => "SBK".includes(c)), of((c) => "SBKX".includes(c)), of((c) => "SBR".includes(c)), of((c) => "SBRC".includes(c)), of((c) => "SBRKC".includes(c))])) { r.add(sort(b)); for (const k of uniq(b)) { r.add(sort(b.split(k).join(""))); r.add(sort(rm(b, k))); } }
  for (const k of ks) { r.add(k); r.add(sort(of((c) => c === k))); }
  return [...r];
}
const pick = (s, k) => (k <= 0 ? [""] : [...new Set(combos(sort(s), k))]);
function combos(s, k) { if (k === 0) return [""]; const o = []; let last = ""; for (let i = 0; i + k <= s.length; i++) { if (s[i] === last) continue; last = s[i]; for (const r of combos(s.slice(i + 1), k - 1)) o.push(s[i] + r); if (o.length > 80) break; } return o; }
// 選ぶ所：[[選び方, 次の盤面], …]。選び方は本物の画面の操作に直せる形
export function acts(x) {
  const out = [], put = (a, y) => { run(y); out.push([a, y]); };
  if (x.dead || x.end) return out;
  const a = x.q[0];
  if (a) {
    const z = () => { const y = cp(x); y.q.shift(); return y; };
    if (a === "K") { // コラプス・ウェーブ：相手のマナを戻すか、自分のマナのカードを山札の上へ戻して、すぐ使うか（引く・シールドに置いてブレイクする）
      { const y = z(); if (y.om > 0) y.om--; put({ k: "wave", c: "" }, y); }
      for (const c of uniq(x.mn)) { const y = z(); y.mn = rm(y.mn, c); y.m = Math.min(y.m, y.mn.length); y.d = c + y.d; put({ k: "wave", c }, y); }
    } else if (a[0] === "T") { // S・トリガーの宣言
      const cs = a.slice(1), opts = new Set([cs]);
      for (const c of uniq(cs)) opts.add([...cs].filter((w) => w !== c).join(""));
      opts.add([...cs].filter((w) => !DRAW.includes(w)).join("")); opts.add([...cs].filter((w) => !"WLJDZ".includes(w)).join(""));
      for (const v of opts) { const y = z(); let r = cs; for (const c of v) r = rm(r, c); y.h += r; if (v) y.t.push(v); put({ k: "trig", v, all: cs }, y); }
    } else if (a === "MB") for (const v of ["12", "2", "1"]) { const y = z(); y.q.unshift(...(v.includes("1") ? ["d3", "D1"] : []), ...(v.includes("2") ? ["V"] : [])); put({ k: "mode", v }, y); }
    else if (a === "MS") for (const v of ["11", "12", "13", "22", "23", "33"]) { const y = z(); y.q.unshift(...[...v].flatMap((c) => (c === "1" ? ["d2", "D1"] : c === "2" ? ["G"] : ["3"]))); put({ k: "mode", v }, y); }
    else if (a[0] === "D" && x.h) for (const c of uniq(x.h)) { const y = z(); y.h = rm(y.h, c); y.g += c; put({ k: "disc", c }, y); }
    else if (a[0] === "D") for (const c of uniq(x.t.join(""))) { const y = z(); for (let i = y.t.length - 1; i >= 0; i--) if (y.t[i].includes(c)) { y.t[i] = rm(y.t[i], c); break; } y.t = y.t.filter(Boolean); y.g += c; put({ k: "disc", c, w: 1 }, y); }
    else if (a === "V") for (const c of uniq(x.g).filter((w) => CRE.includes(w))) { const y = z(); y.g = rm(y.g, c); put({ k: "rev", c }, enter(y, c)); }
    else if (a === "G") for (const c of uniq(x.g).filter((w) => NAT.includes(w))) { const y = z(); y.g = rm(y.g, c); if (c === "A" || c === "L") enter(y, c); else y.q.unshift(...spellTasks(c), "b" + c); put({ k: "g2", c }, y); }
    else if (a === "3" || a === "k") {
      const seen = new Set();
      x.b.forEach((w, i) => { if (!CRE.includes(w[0]) || seen.has(w)) return; seen.add(w); const y = z(); leave(y, i, a === "3" ? "s" : "g"); if (a === "k" && y.oc) y.oc--; put({ k: a === "3" ? "sh" : "kill", c: w[0] }, y); });
      if (a === "3" && x.oc) { const y = z(); y.oc--; put({ k: "sh", c: "*" }, y); }
    } else if (a === "H") for (const v of subsets([...x.h].filter((c) => c !== "N").join(""))) { const y = z(); for (const c of v) y.h = rm(y.h, c); y.s += v; if (v) y.q.unshift("I" + v.length); put({ k: "place", v }, y); }
    else if (a[0] === "I" || a[0] === "i") {
      const n = Math.min(+a.slice(1), x.s.length + (x.b.some((y) => y[0] === "R" && y.length > 1) ? 1 : 0)), ri = x.b.findIndex((y) => y[0] === "R" && y.length > 1);
      if (a[0] === "i") put({ k: "brk", v: "", ex: 0 }, z());
      for (const ex of ri >= 0 ? [0, 1] : [0]) for (const v of n - ex <= x.s.length ? pick(x.s, n - ex) : []) {
        if (/N/.test(v)) continue;
        const y = z(), all = [];
        for (const c of v) { y.s = rm(y.s, c); if (c === "?") { all.push(y.u[0] || "F"); y.u = y.u.slice(1); } else all.push(c); }
        if (ex) { all.push(y.b[ri][1]); y.b[ri] = "R"; y.o += "x"; }
        put({ k: "brk", v, ex }, toShieldBreak(y, all));
      }
      if (!out.length) put({ k: "brk", v: "", ex: 0 }, z());
    } else if (a === "Q") for (const v of (() => { const g = [...x.g].filter(isS).join(""); return pick(g, Math.min(2, g.length)); })()) { const y = z(); for (const c of v) y.g = rm(y.g, c); y.h += v; put({ k: "ret", v }, y); }
    else if (a === "Y") { put({ k: "rx", c: "" }, z()); for (const c of uniq(x.h).filter((w) => isS(w) && w !== "U")) { const y = z(); y.h = rm(y.h, c); y.q.unshift(...spellTasks(c), "f" + c); put({ k: "rx", c }, y); } }
    else if (a === "v") { put({ k: "evo", c: "" }, z()); for (const c of "EZ") if (x.h.includes(c)) { const y = z(); y.h = rm(y.h, c); const i = y.b.lastIndexOf("A"); if (i >= 0) y.b.splice(i, 1); put({ k: "evo", c }, enter(y, c, "A")); } }
    else if (a === "z2") for (const v of [...pick(x.h, Math.min(2, x.h.length)), ...uniq(x.h), ""]) { const y = z(); for (const c of v) y.h = rm(y.h, c); y.g += v; const k = Math.min(v.length, y.oh); y.oh -= k; put({ k: "zd", v }, y); }
    else if (a === "dd") { if (x.d.length < 4) { const y = z(); y.dead = 1; out.push([{ k: "dd", v: "" }, y]); } else { const c = x.d.slice(0, 3); for (const [i, j, l] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) { const y = z(); y.d = y.d.slice(3); y.s += c[i]; y.h += c[j]; y.g += c[l]; if (y.oc && (COST[c[l]] || 5) >= 5) y.oc--; put({ k: "dd", v: c[i] + c[j] + c[l] }, y); } } }
    return out;
  }
  if (x.t.length) { const b = x.t[x.t.length - 1]; for (const c of uniq(b)) { const y = cp(x), r = rm(b, c); if (r) y.t[y.t.length - 1] = r; else y.t.pop(); if ("AERZL".includes(c)) enter(y, c); else y.q.unshift(...spellTasks(c), "f" + c); put({ k: "pend", c, t: 1 }, y); } return out; }
  if (x.o) { for (const c of uniq(x.o)) { const y = cp(x); y.o = rm(y.o, c); y.q.push(...{ c: ["H"], r: ["Q"], x: ["Y"], e: ["e"], z: ["d3", "z2"], a: ["v"] }[c]); put({ k: "pend", c }, y); } return out; }
  { const y = cp(x); y.end = 1; out.push([{ k: "end" }, y]); }
  if (x.a > 0 && onE(x) && x.d.length > 1) { const y = cp(x); y.a--; y.o += "e"; put({ k: "atk" }, y); } // 覚醒の攻撃（山札の上をシールドに置いて、ブレイクできる）
  for (const c of uniq(x.h)) { const k = COST[c]; if (!k || k > x.m || "NUWL".includes(c)) continue; const y = cp(x); y.h = rm(y.h, c); y.m -= k; if (isS(c)) y.q.push(...spellTasks(c), "f" + c); else enter(y, c); put({ k: "play", c }, y); }
  return out;
}
// 点：相手のマナ・クリーチャー・手札を減らし、自分の場と続ける力を残す。山札切れは負け
const NEED = { E: 1, R: 1, Z: 3, J: 1, W: 1, D: 3, P: 1 }, PV = { S: 4, B: 4, E: 5.5, R: 5, Z: 3.5, A: 1.5, P: 1, J: 0.3, L: 1.5, W: 0.3 };
export function score(x) {
  if (x.dead) return -1000;
  const cre = x.b.filter((y) => CRE.includes(y[0])), e = cre.some((y) => y[0] === "E");
  let v = -2.2 * x.om - 3 * x.oc - 0.8 * x.oh + 0.8 * Math.min(6, x.s.length) + 0.35 * Math.min(8, x.h.length);
  if (x.mn) v += 1.3 * Math.min(8, x.mn.length); // 自分のマナも、次の番に使う
  for (const y of cre) v += { E: 5, R: 4, C: 3, Z: 2.5, L: 1 }[y[0]];
  if (x.om === 0 && x.oc === 0) v += 25;
  if (x.end) return v - ([200, 200, 16, 9, 5, 2.5, 1][x.d.length] || 0);
  // 続ける力：待っている呪文・クロウラーとロマイオンの「出た時」・手札の呪文。かならず引く枚数が山札より多ければ負ける形
  let need = 0;
  for (const c of x.t.join("")) { need += NEED[c] || 0; v += c === "K" ? 2.4 : c === "X" ? (x.oc ? 1 : -2) : c === "D" ? (x.oc ? 2.5 : 0.5) : c === "L" ? (x.oc ? 4 : 1) : PV[c] || 0.5; }
  for (const c of x.o) { need += { e: 1, z: 3 }[c] || 0; v += c === "a" ? (/[EZ]/.test(x.h) ? 4 : 0) : { c: e ? Math.min(9, 1 + 1.1 * x.h.length) : 2, r: 3, x: 2.5, e: 2, z: 1.5 }[c]; }
  for (const q of x.q) need += q === "dd" ? 3 : q[0] === "d" ? +q[1] : 0, v += q[0] === "I" ? 0 : 0.4;
  if (need >= x.d.length) v -= 60 + 10 * (need - x.d.length);
  else v -= [0, 24, 12, 6, 3][x.d.length - need] || 0; // 読みとちがう引き方に備えて、少し残す
  if (e) { const hs = uniq(x.h).filter(isS).length, all = x.h + x.g; v += 0.5 * hs + (/R/.test(all) ? 1 : 0) + (/C/.test(all) ? 1.5 : 0); }
  return v + 0.12 * (x.dr || 0);
}
// いちばんよい道すじ：[[選び方, 盤面], …]。w＝幅、n＝深さ、ms＝考える時間
export function plan(x0, { w = 80, n = 90, ms = 1500, max = 1e9, now = () => Date.now() } = {}) {
  const t0 = now();
  let beam = [{ x: run(cp(x0)), p: null, a: null, v: 0 }], best = null, seen = new Set(), st = 0;
  for (let i = 0; i < n && beam.length; i++) {
    const nx = [];
    for (const b of beam) for (const [a, y] of acts(b.x)) {
      st++;
      const v = score(y), nd = { x: y, p: b, a, v };
      if (y.end || y.dead) { if (!best || v > best.v) best = nd; continue; }
      const k = key(y);
      if (seen.has(k)) continue;
      seen.add(k);
      nx.push(nd);
    }
    nx.sort((a, b) => b.v - a.v);
    beam = nx.slice(0, w);
    if (st > max || now() - t0 > ms) break;
  }
  if (beam[0] && (!best || beam[0].v > best.v + 6)) best = beam[0]; // まだ続けられる
  const r = [];
  for (let b = best; b && b.p; b = b.p) r.unshift([b.a, b.x]);
  return { path: r, v: best ? best.v : -1e9, st, x: best && best.x };
}

// ---------- 本物の画面とのつなぎ ----------
// Q：{ s 盤面, fx, ax いまの手順, me 自分のターンか, opp 相手の見える盤面, btns, press, els, setFx, fxResolve, fxStop, useAny, playable(id), pause }、R：この対戦の覚え（SoloPlay の r.cz）
const exIds = (s) => new Set(s.z.battle.flatMap((id) => s.cards[id].exl || []).map(String));
export function see(R, s) {
  // 山札に戻したカードの場所は、切り直されるまで覚えている。並びが変わった・まとめて混ぜて入った時は忘れる（中身をのぞかない）
  const d = s.z.deck.map(String), o = R.dk || [];
  if (d.length !== o.length || d.some((i, k) => i !== o[k])) {
    const os = new Set(o), ds = new Set(d), kept = d.filter((i) => os.has(i)), a = d.findIndex((i) => os.has(i)), b = d.length - 1 - [...d].reverse().findIndex((i) => os.has(i));
    const mid = kept.length && d.slice(a, b + 1).some((i) => !os.has(i)), ord = o.filter((i) => ds.has(i)).some((i, k) => i !== kept[k]);
    if (mid || ord) d.forEach((i) => R.known.delete(i));
    else if (kept.length) { if (d.length - 1 - b > 1) d.slice(b + 1).forEach((i) => R.known.delete(i)); if (a > 1) d.slice(0, a).forEach((i) => R.known.delete(i)); }
    R.dk = d;
  }
  for (const z of ["hand", "grave", "battle", "mana"]) for (const id of s.z[z]) R.known.add(String(id)); for (const id of s.z.shield) if (s.cards[id].up) R.known.add(String(id)); }
function boardOf(R, s, opp, wait) {
  const c = (id) => codeOf(s.cards[id] && s.cards[id].n), ex = exIds(s), w = new Set((wait || []).map(String)), kn = (id) => R.known.has(String(id));
  const pool = [...s.z.deck, ...s.z.shield].filter((id) => !kn(id)).map(c);
  let sd = R.seed = (R.seed * 1103515245 + 12345) & 0x7fffffff;
  for (let i = pool.length - 1; i > 0; i--) { sd = (sd * 1103515245 + 12345) & 0x7fffffff; const j = sd % (i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const L = (id) => (kn(id) ? c(id) : pool.pop());
  const b = s.z.battle.map((id) => { const e = (s.cards[id].exl || []).find((y) => s.z.shield.map(String).includes(String(y))), k = c(id); return k === "R" ? (e != null ? "R" + L(e) : "R") : k + (s.cards[id].under || []).map((y) => c(y)).join(""); }).filter((y) => y[0] !== "F" || y.length > 1);
  const sh = s.z.shield.filter((id) => !ex.has(String(id))), un = sh.filter((id) => !kn(id)), num = (v) => (Array.isArray(v) ? v.length : +v || 0), o = opp || {};
  const us = un.map(() => pool.pop());
  return { b, h: s.z.hand.filter((id) => !w.has(String(id))).map(c).join(""), s: sh.map((id) => (kn(id) ? c(id) : "?")).join(""), g: s.z.grave.map(c).join(""), d: s.z.deck.map(L).join(""), u: us.join(""),
    om: num(o.mana), oc: (o.battle || []).filter((y) => y && !y.sl && !y.nc).length, oh: num(o.hand), m: s.z.mana.filter((id) => !s.cards[id].tap).length, mn: s.z.mana.map(c).join(""), a: R.eatk || 0 };
}
const same = (x, y) => x.om === y.om && x.oc === y.oc && sort(x.h) === sort(y.h) && sort(x.g) === sort(y.g) && x.s.length === y.s.length && x.d.length === y.d.length && x.b.map((v) => v[0]).sort().join("") === y.b.map((v) => v[0]).sort().join("");
// 解決中の呪文は、本物では先に墓地にあることがある：その分を墓地から引いてくらべる
const adj = (m, y) => { if (y.g.length === m.g.length - 1) for (const c of uniq(m.g)) if (isS(c) && sort(rm(m.g, c)) === sort(y.g)) return { ...y, g: m.g }; // 使い終わった呪文が、まだ墓地に置かれていない
  let g = y.g; for (const c of m.q) if ((c[0] === "f" || c[0] === "b") && g.length > m.g.length) g = rm(g, c[1]); return g === y.g ? y : { ...y, g }; };
const like = (x, y0, y = adj(x, y0)) => x.h.length === y.h.length && x.g.length === y.g.length && x.s.length === y.s.length && x.d.length === y.d.length && x.b.length === y.b.length;
const OPT = { w: 120, n: 160, max: 25000, ms: 2500 };
function replan(R, x) { R.M = x; const r = plan(x, R.opt || OPT); R.path = r.path; R.v = r.v; R.plans = (R.plans || 0) + 1; return r; }
const waitSrc = (b) => (b.src != null ? b.src : b.decl && b.steps && b.steps[0] ? b.steps[0].src : null);
const isStrig = (b) => b.kind === "strig" || !!b.decl;
// 途中から入る時（覚えがない時）の、いま処理中の残り
function guess(fx, ax) {
  const n = codeOf(fx.name), f = ax ? `${ax.k}:${ax.from || ""}>${ax.to || ""}` : "";
  if (n === "C" && f === "pick:hand>shield") return ["H"];
  if (n === "E" && f === "pick:shield>hand") return ["i1"];
  if (n === "R" && f === "pick:grave>hand") return ["Q"];
  if (n === "R" && f === "pick:hand>cast") return ["Y"];
  if (n === "Z" && f === "pick:hand>grave") return ["z2"];
  if (n === "A" && f === "pick:hand>battle") return ["v"];
  if (ax && ax.k === "modes" && mdOf(ax) !== "M" + n) return null;
  if (n === "B" && ax && ax.k === "modes") return ["MB", "fB"];
  if (n === "S" && ax && ax.k === "modes") return ["MS", "fS"];
  if (f === "pick:mana>deck" && /自分のを選ぶとき/.test(ax.cond || "")) return n === "K" ? ["K", "fK"] : ["K"];
  if (n === "X" && f === "pick:battle>grave") return ["k", "fX"];
  return null;
}
const FIT = { K: "mana>deck", H: "hand>shield", I: "shield>hand", i: "shield>hand", Q: "grave>hand", Y: "hand>cast", v: "hand>battle", D: "hand>grave", z: "hand>grave", V: "grave>battle", G: "grave>cast", 3: "battle>shield", k: "battle>grave", M: "modes" };
const mdOf = (ax) => { const l = ax.options || [], t = l.map((y) => y.text || "").join("／"); return l.length === 3 && /シールド化/.test(t) ? "MS" : l.length === 2 && /墓地から/.test(t) && /引/.test(t) ? "MB" : ""; }; // 真気楼・ブレイン・スラッシュの選択か
const fits = (q, ax) => !!q && (q[0] !== "M" || mdOf(ax) === q) && FIT[q[0]] === (ax.k === "modes" ? "modes" : ax.from + ">" + ax.to);
const OK = /^決定（\d+(枚|つ|体|回)?）$/, NO = /^(選ばない|しない|使わない|次へ)$/;
export function step(R, Q) {
  const { s, fx, ax } = Q, code = (id) => codeOf(s.cards[id] && s.cards[id].n);
  see(R, s);
  R.eatk = Q.me && Q.eatk ? Q.eatk() : 0;
  if (R.tk === Q.tk && R.tn > 600) return false; // 念のため：1つの番に続ける手の上限
  if (!fx) { // 何も処理していない：自分のターンなら、使うカードを考える
    R.M = null; R.decl = [];
    if (!Q.me || Q.busy || !Q.opp) return false;
    const x = boardOf(R, s, Q.opp);
    if (!R.on && s.turn > 2 && !x.om && !x.oc) return false; // 相手の盤面がまだ届いていない
    const k = key({ ...x, d: "", u: "", q: [], t: [], o: "" });
    if (R.noK === k) return false;
    if (!onE(x) && !/[ECSB]/.test(x.h)) return false;
    const base = { ...x, q: [], t: [], o: "" }, r = replan(R, base), a = r.path[0] && r.path[0][0];
    if (a && a.k === "play" && r.v > score({ ...base, end: 1 }) + 3) {
      const id = s.z.hand.find((y) => code(y) === a.c && Q.playable(y, a.c));
      if (id !== undefined && (R.tr = (R.tr && R.tr.k === k ? { k, n: R.tr.n + 1 } : { k, n: 0 })).n < 3) { R.M = r.path[0][1]; R.path = r.path.slice(1); R.on = 1; Q.useAny(id, true, true); return Q.pause(300), true; }
    }
    R.noK = k; R.M = null;
    return false;
  }
  const ws = fx.wait.filter(isStrig), wo = fx.wait.filter((b) => !isStrig(b)), idle = !fx.steps.length;
  if (fx.wait.some((b) => b.opp)) return false;
  const at = `${fx.key}|${fx.i}|${fx.name}`;
  if (R.wait === at) return false;
  R.wait = null;
  if (!idle && ax && ax.k === "ocast" && s.z.deck.length <= 12 && (ax.names || []).some((n) => /引く|引き|引い|山札/.test(Q.text(n)))) return Q.press(/^唱えない$/) ? (Q.pause(100), true) : false; // 善悪で相手の呪文を唱える時：自分の山札が減る呪文は、残りが少ない時は唱えない
  if (!idle && ax && ax.k === "modes" && (ax.face || (ax.options || []).some((y) => /召喚/.test(y.text || y.title || "")))) { // ツインパクトのどちらの面で使うか：クリーチャー
    const i = (ax.options || []).findIndex((y) => /召喚|出す|クリーチャー/.test(y.text || y.title || ""));
    R.wait = at;
    if (i < 0) return false;
    Q.setFx({ ...fx, sel: [i] });
    return Q.pause(100), true;
  }
  if (!idle && (!ax || (ax.k !== "pick" && ax.k !== "modes"))) return false; // 自動で進む所
  R.decl = (R.decl || []).filter((id) => s.z.hand.map(String).includes(id)); // 宣言して、まだ使っていないカード（手札にあるが、使うもの）
  const now = boardOf(R, s, Q.opp, [...ws.map(waitSrc), ...R.decl]);
  // 覚えがない・合わない時は、いまの画面から作り直す
  const oc = (b) => ({ C: "c", R: b.kind === "creature" ? "r" : "x", E: "e", Z: "z", A: "a" }[codeOf(b.name)] || "");
  const mk = (q) => ({ ...now, q, t: ws.length ? [ws.map((b) => codeOf(b.name)).join("")] : [], o: wo.map(oc).join("") });
  // 《覚悟の決闘》：見た3枚がわかってから、シールド・手札・墓地への分け方を考える
  if (!idle && ax && ax.k === "pick" && ax.from === "look" && (ax.to === "shield" || ax.to === "hand") && /手札に加えるカード（残りは墓地へ）|表向きでシールド化/.test(ax.cond || "")) {
    const ds = Q.els("[data-pcand]"), one = (c) => { const sl = (fx.sel || []).map(String); if (sl.length) return code(sl[0]) === c ? !!Q.press(OK) : false; const d = ds.find((y) => code(y.dataset.pcand) === c); if (d) d.click(); return !!d; };
    if (ax.to === "shield") {
      const at3 = `${at}|${s.z.deck.length}`;
      if (R.dd !== at3) {
        const l = ds.map((y) => y.dataset.pcand);
        for (const i of l) R.known.add(String(i));
        const M = R.M && R.M.q[0] === "dd" ? R.M : R.path[0] && R.path[0][0].k === "dd" && R.M ? R.M : null;
        const q = M ? M.q : ["dd", "fD"];
        replan(R, { ...now, d: l.map(code).join("") + now.d, q, t: M ? M.t : ws.length ? [ws.map((b) => codeOf(b.name)).join("")] : [], o: M ? M.o : wo.map((b) => ({ C: "c", R: b.kind === "creature" ? "r" : "x", E: "e", Z: "z", A: "a" }[codeOf(b.name)] || "")).join("") });
        const a = R.path[0];
        if (!a || a[0].k !== "dd" || l.length < 3) { R.M = null; R.ddv = null; return false; }
        R.dd = at3; R.ddv = a[0].v; R.M = a[1]; R.path = R.path.slice(1); R.acts = (R.acts || 0) + 1;
      }
      if (R.ddv && one(R.ddv[0])) return Q.pause(120), true;
      return false;
    }
    if (R.ddv && one(R.ddv[1])) return Q.pause(120), true;
    return false;
  }
  if (!R.M) {
    const q = idle ? [] : guess(fx, ax);
    if (!q || (idle && !fx.wait.length)) return false;
    replan(R, mk(q));
  } else {
    // 1つだけの待ちは自動で始まる：待ちを始めた後の形と合えば、そこまで進んだことにする
    if (!like(R.M, now) || (!idle && R.path[0] && R.path[0][0].k === "pend")) for (let j = 0; j < 4 && R.path[j] && R.path[j][0].k === "pend"; j++) if (like(R.path[j][1], now) && !!R.path[j][1].q.length === !idle) { R.M = R.path[j][1]; R.path = R.path.slice(j + 1); break; }
    if (!idle && !fits(R.M.q[0], ax)) { // 覚えている「次に選ぶ所」と画面がちがう：画面に合わせる
      const g = guess(fx, ax);
      if (!g) return false;
      const k = ax.from === "shield" || ax.k !== "modes" ? { C: "c", R: ax.to === "cast" ? "x" : "r", E: "e", Z: "z", A: "a" }[codeOf(fx.name)] || "" : "";
      R.path = [];
      R.M = { ...R.M, q: [...g, ...(R.M.q.some((y) => /^[A-Z]/.test(y[0]) || y[0] === "f" || y[0] === "b") && isS(codeOf(fx.name)) ? [] : R.M.q)], o: rm(R.M.o, k) };
    }
    if (idle) { // 待っているものは、画面の一覧に合わせる
      const wt = sort(ws.map((b) => codeOf(b.name)).join("")), w2 = sort(wo.map(oc).join("")), q = R.path[0] && R.path[0][0].k !== "pend" ? [] : R.M.q;
      if (sort(R.M.t.join("")) !== wt || sort(R.M.o) !== w2 || q.length !== R.M.q.length) { R.path = []; R.M = { ...R.M, q: [], t: sort(R.M.t.join("")) === wt ? R.M.t : wt ? [wt] : [], o: w2 }; }
    }
    const nw = adj(R.M, now);
    if (!same(R.M, nw) || !R.path.length) {
      replan(R, { ...nw, q: R.M.q, t: R.M.t, o: R.M.o });
    }
  }
  while (R.path[0] && !idle && ax && R.path[0][0].k === "pend") { R.M = R.path[0][1]; R.path.shift(); } // 1つだけの待ちは自動で始まる
  const nx = R.path[0];
  if (!nx) return false;
  const [a, after] = nx, sel = (fx.sel || []).map(String), hid = new Set([...ws.map((b) => String(waitSrc(b))), ...R.decl]);
  const done = (f) => { // f：画面を押す。押している間に S・トリガーの宣言（declare）まで進むことがあるので、先に覚えを進める
    const o = [R.M, R.path];
    R.M = after; R.path = R.path.slice(1);
    if (f && f() === false) { [R.M, R.path] = o; return fail(); }
    R.bad = 0; R.acts = (R.acts || 0) + 1; R.tn = R.tk === Q.tk ? R.tn + 1 : 1; R.tk = Q.tk;
    return Q.pause(150), true;
  };
  const fail = () => { if ((R.bad = (R.bad || 0) + 1) > 6) { R.fails = (R.fails || 0) + 1; R.M = null; R.bad = 0; } return false; };
  if (R.at2 === at) { if (++R.at2n > 14) { R.wait = at; R.M = null; R.path = []; return false; } } else { R.at2 = at; R.at2n = 0; } // 同じ所で進まない時は、ふだんのCPUにまかせる
  const multi = (want, ex, unk) => {
    const w = [...want], exs = exIds(s);
    let ne = ex ? 1 : 0;
    const off = (i) => { const d = Q.els("[data-pcand]").sort((y, w) => !!(s.cards[w.dataset.pcand] || {}).tap - !!(s.cards[y.dataset.pcand] || {}).tap).find((y) => y.dataset.pcand === i); if (!d) return fail(); d.click(); return (R.bad = (R.bad || 0) + 1) > 6 ? fail() : (Q.pause(100), true); }; // ちがうカードを選んでいたら外す
    const nm = (i) => (exs.has(String(i)) ? "ex" : s.z.shield.map(String).includes(String(i)) && !R.known.has(String(i)) ? "?" : code(i));
    for (const i of sel) { const n = nm(i); if (n === "ex") { if (ne) ne = 0; else return off(i); continue; } const k = w.indexOf(n); if (k < 0) return off(i); w.splice(k, 1); }
    if (!w.length && !ne) { return done(() => !!Q.press(sel.length ? OK : NO)); }
    const d = Q.els("[data-pcand]").find((y) => { const i = y.dataset.pcand; if (sel.includes(i)) return false; const n = nm(i); return n === "ex" ? !!ne : w.includes(n) && (a.w || !hid.has(i)); });
    if (!d) return fail();
    d.click();
    return Q.pause(100), true;
  };
  if (idle) {
    if (a.k !== "pend") { if (a.k === "end" || a.k === "atk") return false; return fail(); }
    const b = fx.wait.find((y) => (a.t ? isStrig(y) && codeOf(y.name) === a.c : !isStrig(y) && oc(y) === a.c));
    if (!b) return fail();
    return done(() => { Q.fxResolve(b.key); });
  }
  if (!ax) return false;
  const nmF = codeOf(fx.name);
  if ("LWJUDP".includes(nmF) && !(a.k === "dd")) return false; // 決まった処理・ふだんのCPUが選ぶ
  if (ax.k === "modes" && a.k === "mode") return (R.wait = at), done(() => { Q.setFx({ ...fx, sel: [...a.v].map((c) => +c - 1) }); });
  if (ax.k !== "pick") return false;
  const f = ax.from, t = ax.to;
  if (a.k === "wave" && f === "mana") return multi(a.c);
  if (a.k === "place" && t === "shield") return multi(a.v);
  if (a.k === "brk" && f === "shield") return multi(a.v, a.ex);
  if ((a.k === "disc" && f === "hand") || (a.k === "rev" && t === "battle") || (a.k === "g2" && f === "grave")) return multi(a.c);
  if (a.k === "zd" && f === "hand") return multi(a.v);
  if (a.k === "sh" && f === "battle" && a.c === "*") { R.wait = at; R.M = after; R.path.shift(); return false; } // 相手のどれにするかは、ふだんのCPUが選ぶ
  if ((a.k === "kill" || a.k === "sh") && f === "battle") return multi(a.c);
  if (a.k === "ret" && t === "hand") return multi(a.v);
  if ((a.k === "rx" && f === "hand" && t === "cast") || (a.k === "evo" && f === "hand" && t === "battle")) return multi(a.c);
  return fail();
}
// 割れたシールドのうち、S・トリガーを宣言するもの（ids：宣言できるカード）
export function declare(R, s, ids, opp) {
  see(R, s);
  const code = (id) => codeOf(s.cards[id] && s.cards[id].n), cs = sort(ids.map(code).filter((c) => c !== "F" && c !== "N" && c !== "U").join(""));
  if (!cs) return [];
  let M = R.M;
  const now = boardOf(R, s, opp, ids);
  M = M && M.q[0] && M.q[0][0] === "T" ? { ...now, q: ["T" + cs, ...M.q.slice(1)], t: M.t, o: M.o } : { ...now, q: ["T" + cs], t: M ? M.t : [], o: M ? M.o : "" };
  const r = replan(R, M), a = r.path[0];
  if (!a || a[0].k !== "trig") return ids;
  R.M = a[1]; R.path = r.path.slice(1);
  let v = a[0].v;
  const l = ids.filter((id) => { const c = code(id); if (!v.includes(c)) return false; v = rm(v, c); return true; });
  R.decl = [...(R.decl || []), ...l.map(String)];
  return l;
}
export const czNew = () => ({ known: new Set(), seed: 7, M: null, path: [] });
