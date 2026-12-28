// 対戦のリプレイ（2026-12-24・25 ユーザーの依頼）：対戦の記録を軽い形で端末に覚え、終わってから1手ずつ見返す。画面は src/CpuReplay.jsx
// ・新しい仕組みで盤面を追わない。自分の画面とCPUの画面が、もともと持っている「操作の記録」（hist：1操作ごとの文と盤面）を1秒ごとに読み、増えた分だけ「前との違い」で書く
// ・読むだけ：対戦の状態・効果・乱数・部屋には何も書かない。覚えられない時は、リプレイが残らないだけで対戦はそのまま
// ・人との対戦（o.vs）：自分の画面が知っていた事だけ。相手の側は、届いた盤面と操作の文（SnapSide）から書く。相手の手札・裏のシールド、自分の裏のシールドの中身は書かない
// ・覚える場所は IndexedDB（続きから：cpuKeep.js とは別の入れ物）
import { loadThink } from "./cpuAim.js";
import { packPick, openPick } from "./cpuPick.js"; // 12-28：CPUが効果の中で選んだ物

export const MAX_KEEP = 50; // 覚えておく対戦の数（CPUとの対戦・人との対戦それぞれ。お気に入りは別に MAX_FAV まで）
export const MAX_FAV = 30;
export const MAX_ALL = 20e6; // 全部の大きさ（文字の数）。こえたら、お気に入りでない古い対戦から消す
export const MAX_ONE = 2e6; // 1つの対戦の大きさ。こえたら、そこから先は書かない
export const ZN = ["hand", "battle", "mana", "shield", "grave", "hyper", "gr", "look", "use", "abyss"]; // 山札は枚数だけ

// ---- 盤面 → 短い形（1枚＝1つの文）。w：場のカードのパワー { id: 数 } ----
const flag = (c) => (c.tap ? 1 : 0) + (c.up ? 2 : 0) + (c.hy ? 4 : 0) + (c.frz ? 8 : 0);
// veil：裏向きのシールドの中身を書かない
// 12-26：プレイヤーにかかっている効果。[持ち主から見てだれに, 文, カード, いつまで, 条件, 良い効果]
export const effBrief = (l) => JSON.stringify((l || []).slice(0, 12).map((x) => [x.w, x.t, x.s || "", x.u || "", x.c || "", x.g ? 1 : 0]));
export const effOpen = (e) => { try { return JSON.parse(e || "[]").map(([w, t, s, u, c, g]) => ({ w, t, s, u: u || null, c, ...(g ? { g: 1 } : {}) })); } catch { return []; } };
// 12-26（リプレイの途中から始める：startScene.js）：盤面の細かい状態。q：カード { id: 文 }（出たターン・封印など）、x：盤面（使った回数・このターンだけの効果など）{ 名前: 文 }。見せる所では使わない
const QNO = new Set(["id", "n", "c", "tap", "up", "under", "hp", "btAt", "art", "hy", "frz"]), XNO = new Set(["cards", "z", "atk", "oppAtk", "rv", "rva", "kh", "kd", "khIn", "reveal", "lookFrom", "lookUp", "opp", "win", "atkHold"]);
const thin = (k, v) => (v && typeof v === "object" && typeof v.n === "string" && typeof v.t === "string" && ("e" in v || "k" in v || "civ" in v) ? { $c: v.n } : v); // カードの中身は名前だけ
const extra = (o, no) => { const r = {}; for (const k in o) if (!no.has(k) && o[k] != null && o[k] !== false && typeof o[k] !== "function" && !(Array.isArray(o[k]) && !o[k].length)) r[k] = o[k]; return r; };
const str = (v) => { try { const t = JSON.stringify(v, thin); return t && t.length < 4000 ? t : ""; } catch { return ""; } };
export function brief(st, nameNo, w = null, old = null, veil = false) {
  const c = {}, z = {}, C = st.cards || {}, q = {}, x = {};
  if (veil) (st.z.shield || []).forEach((id) => { if (C[id] && !C[id].up) c[id] = [nameNo(""), 0, "", "", "", "", ""].join("|"); });
  const add = (id) => {
    const x = C[id];
    if (!x || c[id] !== undefined) return;
    const un = x.under || [], sl = x.seal || [], e = str(extra(x, QNO));
    if (e && e !== "{}") q[id] = e;
    const p = w && w[id] != null ? w[id] : old && old.c[id] ? old.c[id].split("|")[5] || "" : "";
    c[id] = [nameNo(x.n), flag(x), un.join(","), sl.length || "", x.cross != null ? x.cross : x.on != null ? x.on : x.aura != null ? x.aura : "", p, x.art ? nameNo(x.art) : ""].join("|");
    un.forEach(add);
  };
  ZN.forEach((k) => { z[k] = (st.z[k] || []).slice(); z[k].forEach(add); });
  // パワーは場にある間だけ
  const bz = new Set(z.battle);
  for (const id in c) if (!bz.has(id)) { const a = c[id].split("|"); if (a[5]) (a[5] = ""), (c[id] = a.join("|")); }
  const xs = extra(st, XNO);
  for (const k in xs) { const t = str(xs[k]); if (t) x[k] = t; }
  return { z, c, q, x, d: (st.z.deck || []).length, k: st.atk ? st.atk.id : st.oppAtk ? "?" : "" }; // k："?" は、相手の攻撃を受けている間
}
// 並びの違い [初めの位置, 消す数, 足す物…]
const cut = (a, b) => {
  let i = 0, j = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return a.length === b.length && i === a.length ? null : [i, a.length - i - j, ...b.slice(i, b.length - j)];
};
const E0 = { z: Object.fromEntries(ZN.map((k) => [k, []])), c: {}, q: {}, x: {}, d: 0, k: "" };
// 名前→文の違い。なくなった物は 0
const kv = (a = {}, b = {}) => { let o = null; for (const k in b) if (a[k] !== b[k]) (o = o || {})[k] = b[k]; for (const k in a) if (b[k] === undefined) (o = o || {})[k] = 0; return o; };
const kvGo = (a = {}, o) => { const n = { ...a, ...o }; for (const k in o) if (o[k] === 0) delete n[k]; return n; };
export function diff(p, n) {
  const o = {};
  p = p || E0;
  ZN.forEach((k, i) => { const x = cut(p.z[k], n.z[k]); if (x) (o.z = o.z || {})[i] = x; });
  for (const id in n.c) if (p.c[id] !== n.c[id]) (o.c = o.c || {})[id] = n.c[id];
  const gone = Object.keys(p.c).filter((id) => n.c[id] === undefined);
  if (gone.length) o.g = gone;
  if (p.d !== n.d) o.d = n.d;
  if (p.k !== n.k) o.k = n.k;
  if ((p.e || "[]") !== (n.e || "[]")) o.e = n.e || "[]";
  const q = n.q && kv(p.q, n.q), x = n.x && kv(p.x, n.x);
  if (q) o.q = q;
  if (x) o.x = x;
  return o;
}
export function apply(p, o) {
  p = p || E0;
  const n = { z: p.z, c: p.c, q: o.q ? kvGo(p.q, o.q) : p.q || {}, x: o.x ? kvGo(p.x, o.x) : p.x || {}, d: o.d ?? p.d, k: o.k ?? p.k, ...(o.e ?? p.e ? { e: o.e ?? p.e } : {}) };
  if (o.z) { n.z = { ...p.z }; for (const i in o.z) { const [a, b, ...x] = o.z[i], l = p.z[ZN[i]].slice(); l.splice(a, b, ...x); n.z[ZN[i]] = l; } }
  if (o.c || o.g) { n.c = { ...p.c, ...o.c }; (o.g || []).forEach((id) => delete n.c[id]); }
  return n;
}

// ---- 1つの画面（自分／CPU）の操作の記録を、増えた分だけ書き足す ----
export class Side {
  constructor(tab, lines = [], veil = false) { this.eff = null; this.tab = tab; this.veil = veil; this.base = 0; this.lines = lines; this.at = []; this.enc = []; this.st = null; this.h = null; this.len = 0; lines.forEach((l) => { this.at.push(JSON.parse(l).a || 0); this.len += l.length + 1; }); }
  last() {
    const n = this.lines.length - 1;
    if (n < 0) return null;
    if (!this.enc[n]) { let s = null; this.lines.forEach((l) => (s = apply(s, JSON.parse(l)))); this.enc[n] = s; }
    return this.enc[n];
  }
  back(n) { while (this.lines.length > n) { this.len -= this.lines.pop().length + 1; this.at.pop(); this.enc.length = Math.min(this.enc.length, this.lines.length); this.st = null; } }
  push(e, pw) {
    const p = this.last(), n = brief(e.st, this.tab, pw, p, this.veil);
    if (this.eff) try { const x = effBrief(this.eff(e.st)); if (x !== "[]" || (p && p.e)) n.e = x; } catch { /* 出せない時は書かない */ }
    if ("onB" in e) { const l = (e.onB || []).filter((k) => String(k).includes(`:${e.turn}`)); if (l.length && !this.veil) n.x.$once = JSON.stringify(l); } // この操作の前に使った「ターンに1回」
    const busy = "fxB" in e ? !!(e.fxB || (e.pdB || []).length || e.taB) : null; // この操作の前に、効果の処理の途中だったか
    const l = JSON.stringify({ a: e.at || 0, t: e.turn || 0, l: e.label || "", ...(busy == null ? {} : { b: busy ? 1 : 0 }), ...diff(p, n) });
    this.lines.push(l);
    this.at.push(e.at || 0);
    this.enc[this.lines.length - 1] = n;
    this.enc[this.lines.length - 40] = undefined; // 古い分は、戻した時に書いた物から作り直す
    this.st = e.st;
    this.pw = !!pw;
    this.len += l.length + 1;
  }
  // h：hist（{ entries, idx, off }）。戻した（一手戻す・続きからで少し前に戻った）分は消して、いまの流れに合わせる。返り値：変わったか
  read(h, pwOf = () => null) {
    if (!h || (h === this.h && (this.pw || !this.st || !pwOf(this.st)))) return false; // パワーは少し後で決まるので、決まったらもう一度書く
    this.h = h;
    // 人との対戦を読み直して続けた時（操作の記録は1行からやり直しになる）：前に書いた同じ操作の後ろにつなぐ
    if (this.veil && !this.st && AGAIN.test(h.entries[0].label || "")) this.base = Math.max(0, this.at.lastIndexOf(h.entries[0].at || 0));
    const off = h.off || 0, B = this.base, no = (j) => B + (j > 0 ? j + off : 0), pos = (n) => (n > B ? n - B - off : 0);
    let n = Math.min(no(h.idx), this.lines.length - 1);
    while (n >= B) { const j = pos(n), e = j >= 0 && (j > 0 || n === B) ? h.entries[j] : null; if (!e || (e.at || 0) === this.at[n]) break; n--; }
    let ch = n + 1 < this.lines.length;
    if (ch) this.undo = [this.at[n] || 0, (h.entries[pos(n) + 1] && pos(n) + 1 <= h.idx && h.entries[pos(n) + 1].at) || Date.now()]; // 戻した間（この間に選んだ物も消す）
    this.back(n + 1);
    // いちばん新しい操作は、行を足さずに盤面だけ変わることがある
    const e0 = n >= B && h.entries[pos(n)];
    if (e0 && !(B && n === B) && no(h.idx) === n && (this.st !== e0.st || (!this.pw && pwOf(e0.st)))) { const was = this.lines[n], pw = pwOf(e0.st); this.back(n); this.push(e0, pw); ch = ch || was !== this.lines[n]; n = this.lines.length - 1; }
    for (let j = 0; j <= h.idx; j++) if (no(j) > n) { this.push(h.entries[j], pwOf(h.entries[j].st)); ch = true; }
    return ch;
  }
}

const AGAIN = /再読み込みのあと、続きから/;
// 人との対戦：相手の側。届いた盤面（vsSnapOf）と、その中の操作の文から書く。カードの番号は届かないので、名前と置き場から同じカードらしい物をつなぐ
export class SnapSide {
  constructor(tab, lines = []) {
    this.tab = tab; this.lines = lines; this.len = 0; this.s = null; this.i = 0; this.no = 0; this.v = null; this.last = lines.length ? JSON.parse(lines[lines.length - 1]) : null;
    lines.forEach((l) => { const o = JSON.parse(l); this.s = apply(this.s, o); this.i = Math.max(this.i, o.i || 0); this.len += l.length + 1; Object.keys(o.c || {}).forEach((id) => { this.no = Math.max(this.no, parseInt(id.slice(1), 10) || 0); }); });
  }
  state(o) {
    const p = this.s || E0, used = new Set(), c = {}, z = {}, nameOf = (id) => +p.c[id].split("|")[0];
    const T = { battle: (o.battle || []).map((x) => ({ ...x })), mana: o.mana || [], shield: (o.shield || []).map((n) => ({ n })), grave: (o.grave || []).map((n) => ({ n })), look: (o.lk || []).map((n) => ({ n })), hand: Array.from({ length: +o.hand || 0 }, () => ({ n: null })) };
    const ks = Object.keys(T);
    ZN.forEach((k) => (z[k] = []));
    const take = (list, n) => { const id = list.find((x) => !used.has(x) && nameOf(x) === n); if (id) used.add(id); return id; };
    ks.forEach((k) => { z[k] = T[k].map((x) => take(p.z[k], (x.k = this.tab(x.n || "")))); });
    ks.forEach((k) => { z[k] = z[k].map((id, j) => id || (T[k][j].n && take(ks.flatMap((q) => p.z[q]), T[k][j].k)) || "s" + ++this.no); });
    ks.forEach((k) => T[k].forEach((x, j) => {
      const id = z[k][j], un = k === "battle" && Array.isArray(x.un) ? x.un.map((n, q) => { const u = `${id}u${q}`; c[u] = [this.tab(n || ""), 0, "", "", "", "", ""].join("|"); return u; }) : [];
      c[id] = [x.k, (x.tap ? 1 : 0) + (x.n && !x.dn ? 2 : 0) + (x.hy ? 4 : 0), un.join(","), x.sl || "", "", k === "battle" && x.p != null ? x.p : "", x.art ? this.tab(x.art) : ""].join("|");
      delete x.k;
    }));
    const e = effBrief([...(o.rs || []), ...(o.pe || [])]);
    return { z, c, d: +o.deck || 0, k: "", ...(e !== "[]" || p.e ? { e } : {}) };
  }
  put(o) { const l = JSON.stringify(o); this.lines.push(l); this.last = o; this.len += l.length + 1; }
  read(o, now = Date.now()) {
    if (!o || o.ph !== "game" || o.v === this.v || (this.g != null && o.g != null && o.g !== this.g)) return false; // 前の試合の盤面が遅れて届くことがある
    this.v = o.v;
    const n = this.state({ ...o, mana: (o.mana || []).map((x) => ({ ...x })) }), d = diff(this.s, n), log = (o.log || []).filter((x) => x && x.l), top = Math.max(0, ...log.map((x) => +x.i || 0));
    const add = log.filter((x) => +x.i > this.i).sort((x, y) => x.i - y.i);
    if (top < this.i && log.length) this.put({ a: now, t: o.turn || 0, l: "操作を戻した" });
    this.i = log.length ? top : this.i;
    if (!add.length && !Object.keys(d).length) return false;
    add.forEach((x, j) => this.put({ a: now, t: x.t || 0, l: String(x.l), i: +x.i, ...(j === add.length - 1 ? d : {}) }));
    if (!add.length) this.put({ a: now, t: o.turn || 0, l: "", ...d });
    this.s = n;
    return true;
  }
}

// ---- 覚える場所 ----
const DB = "dmlog-cpu-replay", ST = "kv", IDX = "index";
const idb = () => new Promise((ok, ng) => {
  const r = window.indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(ST);
  r.onsuccess = () => ok(r.result);
  r.onerror = r.onblocked = () => ng(r.error || new Error("blocked"));
});
const run = async (mode, f) => {
  const db = await idb();
  try {
    return await new Promise((ok, ng) => {
      const tx = db.transaction(ST, mode), q = f(tx.objectStore(ST));
      tx.oncomplete = () => ok(q && q.result);
      tx.onerror = tx.onabort = () => ng(tx.error || new Error("保存できません"));
    });
  } finally { db.close(); }
};
let chain = Promise.resolve();
const later = (f) => { const p = chain.then(f); chain = p.catch(() => {}); return p; }; // 書く順番を守る
const readIdx = async () => { const v = await run("readonly", (s) => s.get(IDX)); return Array.isArray(v) ? v : []; };
// 残す対戦を決める：新しい順に MAX_KEEP まで（お気に入りは消さない）・全部で MAX_ALL まで。keep：いま書いている対戦
export function pickDrop(list, keep = "") {
  const l = [...list].sort((a, b) => b.at - a.at), out = [];
  let size = 0;
  const cnt = { 0: 0, 1: 0 }, g = (x) => (x.vs ? 1 : 0);
  l.filter((x) => x.fav || x.id === keep).forEach((x) => (size += x.size || 0));
  l.forEach((x) => { if (x.fav || x.id === keep) return void (!x.fav && cnt[g(x)]++); if (cnt[g(x)] + 1 > MAX_KEEP || size + (x.size || 0) > MAX_ALL) return void out.push(x.id); cnt[g(x)]++; size += x.size || 0; });
  return out;
}
const putOne = async (meta, data) => {
  let list = await readIdx();
  const was = list.find((x) => x.id === meta.id);
  list = [...list.filter((x) => x.id !== meta.id), { ...meta, ...(was && was.fav ? { fav: 1 } : {}) }];
  for (let k = 0; ; k++) {
    const drop = new Set(pickDrop(list, meta.id));
    if (k) { const o = list.filter((x) => !x.fav && x.id !== meta.id && !drop.has(x.id)).sort((a, b) => a.at - b.at).slice(0, 3 * k); if (!o.length) throw new Error("保存する場所がありません"); o.forEach((x) => drop.add(x.id)); }
    for (const id of drop) await run("readwrite", (s) => s.delete("d:" + id));
    list = list.filter((x) => !drop.has(x.id));
    try {
      await run("readwrite", (s) => { s.put(data, "d:" + meta.id); return s.put(list, IDX); });
      return;
    } catch (e) { if (k >= 3) throw e; } // いっぱい：古い対戦を消してもう一度
  }
};
export const listReplays = () => later(readIdx).then((l) => l.sort((a, b) => b.at - a.at)).catch(() => []);
export const loadReplay = (id) => later(() => run("readonly", (s) => s.get("d:" + id))).catch(() => null);
export const dropReplay = (id) => later(async () => { await run("readwrite", (s) => s.delete("d:" + id)); const l = (await readIdx()).filter((x) => x.id !== id); await run("readwrite", (s) => s.put(l, IDX)); return l; });
export const favReplay = (id, on) => later(async () => { const l = await readIdx(); if (on && l.filter((x) => x.fav).length >= MAX_FAV) throw new Error("full"); const n = l.map((x) => (x.id === id ? { ...x, fav: on ? 1 : 0 } : x)); await run("readwrite", (s) => s.put(n, IDX)); return n; });

// 「これは変」にした手（src/cpuOdd.js）。リプレイが消えても残る。端末の中だけ
export const loadOdd = () => later(() => run("readonly", (s) => s.get("odd"))).then((v) => (Array.isArray(v) ? v : [])).catch(() => []);
export const editOdd = (f) => later(async () => { const v = await run("readonly", (s) => s.get("odd")), n = f(Array.isArray(v) ? v : []); await run("readwrite", (s) => s.put(n, "odd")); return n; });

// 自分で並べた盤面（好きな盤面で練習：SceneHost.jsx）。端末の中だけ
export const loadBoards = () => later(() => run("readonly", (s) => s.get("boards"))).then((v) => (Array.isArray(v) ? v : [])).catch(() => []);
export const editBoards = (f) => later(async () => { const v = await run("readonly", (s) => s.get("boards")), n = f(Array.isArray(v) ? v : []); await run("readwrite", (s) => s.put(n, "boards")); return n; });

// ---- 対戦中の書き手 ----
export const VS_HOLD = 3 * 3600000; // 人との対戦は、決着がつくか3時間たつまで一覧に出さない（まだ続けられるので）
const cpuWin = () => { for (const f of document.querySelectorAll('iframe[title="CPU"]')) { try { if (f.contentWindow.__dmlogKeep) return f.contentWindow; } catch { /* まだ開いていない */ } } return null; };
// CPUの考え（recordThink）を短く：[いつ, 番, 何を, 狙い, [[手, 勝率]…], 選んだ手, 変えたか]
const thinkLine = (e) => [e.at, e.t, e.kind || "", e.aim ? `${e.aim.text || ""}${e.aim.why ? `（${e.aim.why}）` : ""}` : "", (e.cands || []).slice(0, 8).map((x) => [String(x.label), x.rate]), e.pick || "", e.changed ? 1 : 0];
const stays = (R, at) => !(R.gone || []).some(([a, b]) => at > a && at < b - 1500); // 戻した間に選んだ物ではないか
let cur = null; // いま書いている対戦
// 人との対戦（o.vs）：K は { hist, opp：相手の盤面 }
// K：自分の画面の控え（keep）。o：{ key, me, cpu, first, dk（使ったデッキ { me, cpu }：[[名前, 枚数]]） }。返り値は止める関数
export function startReplay(K, o) {
  if (typeof window === "undefined" || !window.indexedDB) return () => {};
  const R = (cur = { key: o.key, id: "rp" + Date.now().toString(36), at: Date.now(), names: [], th: [], pk: [], pk0: 0, pkN: "", tAt: 0, xAt: 0, end: null, cut: 0, dirty: false, off: false, ready: false });
  let map = new Map(), A, B, saveAt = Date.now(), gap = 8000, turn = -1;
  const nameNo = (n) => { let k = map.get(n); if (k === undefined) (k = R.names.length), R.names.push(n), map.set(n, k); return k; };
  const init = (v) => { if (v) { R.names = v.names; R.th = v.th || []; R.pk = v.pk || []; R.pk0 = R.pk.length; R.pkA = Math.max(0, ...R.pk.map((p) => p[0])); map = new Map(R.names.map((n, i) => [n, i])); R.tAt = R.th.length ? Math.max(...R.th.map((x) => x[0])) : 0; R.xAt = R.tAt; } A = new Side(nameNo, v ? v.a.map((x) => JSON.stringify(x)) : [], !!o.vs); B = new (o.vs ? SnapSide : Side)(nameNo, v ? v.b.map((x) => JSON.stringify(x)) : []); B.g = o.g; R.ready = true; };
  // 続きから始めた対戦は、前に書いた分の後ろに足す
  later(async () => {
    const m = (await readIdx()).filter((x) => x.key === o.key && !x.end && (!o.vs || (Date.now() - x.upd < VS_HOLD && AGAIN.test(K.hist.entries[0].label || "")))).sort((x, y) => y.at - x.at)[0];
    const v = m && (await run("readonly", (s) => s.get("d:" + m.id)));
    if (v) (R.id = m.id), (R.at = m.at), (R.cut = m.cut || 0);
    init(v ? JSON.parse(v) : null);
  }).catch(() => init(null));
  const think = () => {
    const l = loadThink().filter((e) => e && e.at > R.tAt && e.at >= R.at - 2000);
    l.forEach((e) => { if ((e.cands || []).length > 1 || e.aim) R.th.push(thinkLine(e)); R.tAt = Math.max(R.tAt, e.at); });
  };
  const read = () => {
    if (!R.ready || R.off || R.cut) return;
    if (o.vs) {
      A.eff = K.eff || null;
      const p = A.read(K.hist), q = B.read(K.opp);
      if (p || q) R.dirty = true;
      if (A.len + B.len > MAX_ONE) R.cut = 1;
      return;
    }
    const w = o.cpuWin ? o.cpuWin() : cpuWin(), C = w && w.__dmlogKeep;
    A.eff = K.eff || null;
    if (C) B.eff = C.eff || null;
    let ch = A.read(K.hist, (st) => pwOf(K, st));
    if (C && C.hist) ch = B.read(C.hist, (st) => pwOf(C, st)) || ch;
    // 12-28：CPUが効果の中で選んだ物。前から残っている分（pk0）の後ろに、CPUの画面にある分を置く。一手戻した間の分は消す
    if (B.undo) { R.gone = [...(R.gone || []), B.undo]; B.undo = null; const n = R.pk.length; R.pk = R.pk.slice(0, R.pk0).filter((p) => stays(R, p[0])).concat(R.pk.slice(R.pk0)); R.pk0 -= n - R.pk.length; R.pkN = ""; }
    const pl = C && C.pk && C.pk.list;
    if (pl) { const k = `${pl.length}:${pl.reduce((a, p) => a + (p.more || 0), 0)}`; if (k !== R.pkN) (R.pkN = k), (R.pk = [...R.pk.slice(0, R.pk0), ...pl.filter((p) => p.a >= R.at - 2000 && p.a > (R.pkA || 0) && stays(R, p.a)).map((p) => packPick(p, nameNo))]), (ch = true); }
    // 攻撃しない・使わないと決めた理由（CPUの画面の確かめ用の控え。いつもは画面に出ない）
    const T = (w && w.__dmlogCpuTrace) || [];
    let x = R.xAt;
    for (let i = T.length - 1; i >= 0 && T[i].at > R.xAt; i--) { const e = T[i]; if (e.at < R.at - 2000) break; x = Math.max(x, e.at); if (/^no/.test(e.a)) R.th.push([e.at, e.t, e.a, "", [], e.n || "", 0, e.why || ""]); }
    R.xAt = x;
    if (!ch) return;
    R.dirty = true;
    const t = K.hist.entries[K.hist.idx].turn + (C && C.hist ? C.hist.entries[C.hist.idx].turn : 0) * 1000;
    if (t !== turn) (turn = t), think(); // 考えの控えは200件までなので、番ごとに写す
    if (A.len + B.len > MAX_ONE) R.cut = 1;
  };
  const save = () => {
    if (!R.ready || R.off || !R.dirty || A.lines.length < 2) return null;
    const t0 = performance.now();
    if (!o.vs) think();
    R.dirty = false;
    saveAt = Date.now();
    const data = `{"v":1,"names":${JSON.stringify(R.names)},"th":${JSON.stringify(R.th)},"pk":${JSON.stringify(R.pk)},"dk":${JSON.stringify(o.dk || null)},"a":[${A.lines.join(",")}],"b":[${B.lines.join(",")}]}`;
    const meta = { id: R.id, key: o.key, at: R.at, upd: Date.now(), me: o.me || "", cpu: o.vs ? String((K.opp && K.opp.dn) || "") : o.cpu || "", ...(o.vs ? { vs: 1 } : {}), first: !!o.first, ...(o.prac ? { prac: 1 } : {}), turn: K.hist.entries[K.hist.idx].turn || 0, n: A.lines.length + B.lines.length, size: data.length, ...(R.cut ? { cut: 1 } : {}), ...(R.end ? { end: R.end } : {}) };
    gap = Math.max(8000, (performance.now() - t0) * 200); // 重くならないように、かかった時間の200倍は間をあける
    return later(() => putOne(meta, data)).catch((e) => { console.warn("replay", e && e.message); R.fail = (R.fail || 0) + 1; if (R.fail >= 5) R.off = true; else R.dirty = true; });
  };
  const safe = (f) => { try { return f(); } catch (e) { console.warn("replay", e); R.off = true; return null; } }; // うまく書けない時は、この対戦のリプレイをやめるだけ
  R.go = () => safe(() => { read(); return save(); });
  const t = setInterval(() => safe(() => { read(); if (Date.now() - saveAt > gap) save(); }), 1000);
  const hide = () => R.go();
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", hide);
  return () => {
    R.go();
    clearInterval(t);
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", hide);
    if (cur === R) cur = null;
  };
}
const pwOf = (K, st) => { const l = K.pw && K.pw.get(st); if (!l) return null; const o = {}; (st.z.battle || []).forEach((id, i) => { if (l[i] && l[i].p != null) o[id] = l[i].p; }); return o; };
// 勝ち負けが決まった：すぐに1回書く（このあと待合画面に戻る時にもう1回）
export function endReplay(r) { if (cur && r) { cur.end = { win: !!r.win, ...(r.draw ? { draw: 1 } : {}), reason: r.reason || "", turn: r.turn || 0, at: Date.now() }; cur.dirty = true; if (cur.go) cur.go(); } }

// ---- 見返す時：書いた物 → 1手ずつの盤面 ----
// 返り値 { names, steps: [{ who:した人 "me"|"cpu", t, l:文, at, a:自分の盤面, b:CPUの盤面, mv:動いたカード（"a:c3"）, th・say:その手の前の考え, tw・tn:だれの何ターン目か, ts:番の始まり }] }。効果の処理は何もしない（書いてある盤面を並べるだけ）
const ROUTE = /^相手の処理：/; // 相手の画面が自分のカードを動かした写し
const TALK = /^CPU(?:：|の)/;
const START = /^(\d+)ターン目へ/;
export function openReplay(json) {
  const v = JSON.parse(json), all = [];
  [["me", v.a], ["cpu", v.b]].forEach(([who, l]) => (l || []).forEach((x, i) => all.push({ who, i, o: x })));
  const t0 = Math.min(...all.filter((x) => x.o.a).map((x) => x.o.a));
  all.forEach((x) => (x.at = x.o.a || t0 - 1));
  all.sort((x, y) => x.at - y.at || (x.who === y.who ? x.i - y.i : x.who === "me" ? -1 : 1));
  const th = (v.th || []).slice().sort((x, y) => x[0] - y[0]);
  const pks = (v.pk || []).map((p) => openPick(p, v.names)).sort((x, y) => x.a - y.a);
  const steps = [];
  let a = null, b = null, k = 0, wait = [], say = [], tw = "", tn = 0, ia = -1, ib = -1;
  const raw = { me: [], cpu: [] }; // 画面ごとの、書いてある操作の全部 { l：文, t：番, b：前に処理の途中だったか（ない＝古い記録）, s：盤面 }。途中から始める時に使う（startScene.js）
  all.forEach((x) => {
    const mine = x.who === "me", p = mine ? a : b, n = apply(p, x.o), ts = START.test(x.o.l || "");
    if (ts) (tw = x.who), (tn = +x.o.l.match(START)[1]);
    const mv = p ? moved(p, n, !ts).map((id) => (mine ? "a:" : "b:") + id) : [];
    const same = p && p.z === n.z && p.c === n.c && p.k === n.k && p.d === n.d;
    if (mine) (a = n), (ia = raw.me.length); else (b = n), (ib = raw.cpu.length);
    raw[x.who].push({ l: x.o.l || "", t: x.o.t || 0, b: x.o.b, s: n });
    if (!x.o.l && same) return;
    while (k < th.length && th[k][0] <= x.at) wait.push(th[k++]);
    const l = String(x.o.l || "");
    if (!p && !mine) return; // CPUの側の「ゲーム開始」は、自分の側の行にまとめる
    if (same && (ROUTE.test(l) || /^(?:相手|自分)?の?ターンの終わり$/.test(l))) return;
    if (!mine && same && TALK.test(l)) return void say.push(l); // CPUの考えの文だけの行は、次の手に付ける
    steps.push({ who: x.who, t: x.o.t, l: mine ? l : l ? l.replace(/相手/g, "あなた") : "盤面が変わった", at: x.at, a, b, mv, th: mine ? [] : wait, say: mine ? [] : say, tw, tn, ts, ia, ib });
    if (!mine) (wait = []), (say = []);
  });
  // 12-28：効果の中で選んだ物を、そのすぐ後の CPU の手に付ける。行き先は、その後の本当の盤面で確かめる
  { let j = 0; pks.forEach((p) => { while (j < steps.length && !(steps[j].who === "cpu" && steps[j].at >= p.a)) j++; const i = j < steps.length ? j : steps.length - 1, s = steps[i]; if (!s) return; (s.pk = s.pk || []).push(p); const id = p.k === "p" && (p.c.find((y) => y.s) || { id: [] }).id[0]; if (id) for (let q = i, k = 0; q < steps.length && k < 4; q++) { if (steps[q].who !== "cpu") continue; k++; const z = s.b && ZN.find((y) => steps[q].b.z[y].includes(id)) || "deck"; if (z !== p.z && z !== "look") { p.real = z; break; } } }); }
  if (steps.length && !steps[0].b && b) for (const s of steps) { if (s.b) break; s.b = all.find((x) => x.who === "cpu") ? apply(null, all.find((x) => x.who === "cpu").o) : null; }
  return { names: v.names, steps, dk: v.dk || null, raw, pk: Array.isArray(v.pk) };
}
// 置き場が変わったカード。flags：場のカードは、タップ・表裏・重なりが変わった時も
export function moved(p, n, flags) {
  const at = (s) => { const m = new Map(); ZN.forEach((k) => s.z[k].forEach((id) => m.set(id, k))); return m; };
  if (p.z === n.z && p.c === n.c) return [];
  const x = at(p), y = at(n), out = [];
  y.forEach((k, id) => { if (x.get(id) !== k) out.push(id); else if (flags && k === "battle" && p.c[id] !== n.c[id]) { const q = p.c[id].split("|"), r = n.c[id].split("|"); if (q[1] !== r[1] || q[2] !== r[2]) out.push(id); } });
  return out;
}
export const cardOf = (s, id, names) => { const [n, f, un, sl, on, p, art] = String(s.c[id] || "").split("|"); return { id, n: names[+n] || "？", tap: !!(f & 1), up: !!(f & 2), hy: !!(f & 4), frz: !!(f & 8), un: un ? un.split(",") : [], sl: +sl || 0, on: on || "", p: p === "" || p == null ? null : +p, art: art ? names[+art] : null }; };
const KIND = { aim: "狙いを決めた", charge: "マナに置くカード", use: "使うカード", atk: "攻撃" };
const WHY = { suicide: "ブロックされて負けるだけ", lure: "攻撃先を引き寄せられて負けるだけ", sick: "召喚酔い" };
// CPUの考え → 読める文 [{ h:見出し, l:[行] }]
export function thinkText(th) {
  return (th || []).map(([, , kind, aim, c, pick, ch, why]) => {
    if (/^no/.test(kind)) return { h: `《${String(pick).split("／")[0]}》${kind === "noatk" ? "で攻撃しない" : "を使わない"}${WHY[why] ? `（${WHY[why]}）` : ""}`, l: [] };
    return { h: `${KIND[kind] || "考え"}${aim && kind === "aim" ? `：${aim}` : ""}`, l: (c || []).map(([t, r]) => ({ t, r, on: t === pick })), ch: !!ch, aim: kind === "aim" ? "" : aim };
  }).filter((x) => x.h !== "考え" || x.l.length);
}
