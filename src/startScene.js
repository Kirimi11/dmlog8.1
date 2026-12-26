// 決めた盤面から対戦を始める（2026-12-26 ユーザーの依頼：リプレイの途中からCPUと対戦・好きな盤面で練習）
// ・場面（scene）は、カードの名前と置き場だけの軽い形。対戦の画面（SoloPlay の reset のかわり）が buildSide で本物の盤面にする。
//   操作（change）を通さずに置くので、「出た時」「離れた時」などは働かない
// ・scene = { v:1, from（どこから：{ rid, i, k }）, first:"me"|"cpu"（先攻）, who:"me"|"cpu"（だれの番か）, begin（その番の始めから＝アンタップして引く）, idle（相手は何もしない）, guess（一部は予想）, me:側, cpu:側 }
// ・側 = { deck:{ id, name, cards:[[名前, 枚数]] }, turn（その人の何ターン目か）, ended, hand, battle, mana, shield, grave, abyss, hyper, gr（ここまで [カード]）, top（山札の上に置くカード）, fill:{ hand, mana, shield, grave }（おまかせで足す枚数）, deckN（山札の枚数。なければ残り全部）, chg（マナチャージした回数）, x・once（リプレイに書いてある細かい状態） }
// ・カード = { n（""＝分からない）, id, tap, up, hy, frz, art, un:[下のカード], seal（封印の数）, on（付いている相手の id）, sick（出たばかり）, used（ターンに1回をもう使った）, q（細かい状態） }
import { cardOf, ZN } from "./cpuReplay.js";

const ZS = ["battle", "mana", "grave", "hand", "shield", "abyss"]; // メインデッキのカードの置き場（名前が決まっている物から先に取る）
const parse = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
export const other = (w) => (w === "me" ? "cpu" : "me");
export const deckRows = (d, find) => ((d && d.cards) || []).map(([n, q, a]) => ({ n, q, c: find(n), ...(a ? { a } : {}) })).filter((x) => x.c);

// 側 → SoloPlay の盤面。H：{ find, cardZone, hyperPair, backFace, startPlace, shuffle }
export function buildSide(side, rows, first, mine, H) {
  const cards = {}, z = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [], use: [], abyss: [] };
  const back = (v) => { const go = (o) => { if (Array.isArray(o)) return o.map(go); if (o && typeof o === "object") { if (typeof o.$c === "string") return H.find(o.$c) || null; const r = {}; for (const k in o) r[k] = go(o[k]); return r; } return o; }; return go(v); };
  // デッキのカード。番号は、ふつうの対戦（setup）と同じ付け方（リプレイの番号とそろう）
  const pool = new Map();
  let k = 0;
  rows.forEach((x) => { const zone = H.cardZone(x.c); for (let i = 0; i < x.q; i++) pool.set(`c${k++}`, { n: x.n, c: x.c, zone, art: Array.isArray(x.a) && x.a[i] ? x.a[i] : null }); });
  const make = (id, n, c, o = {}) => { const hp = H.hyperPair(c); return { id, n, c: hp ? (o.hy ? hp.on : hp.off) : c, tap: false, up: false, under: [], ...(hp ? { hp } : {}), ...(o.art ? { art: o.art } : {}) }; };
  const faces = (c) => { const b = H.backFace(c); return [c.fr, b && b.n].filter(Boolean); };
  const order = H.shuffle([...pool.keys()]);
  const takeName = (n) => {
    let id = order.find((i) => pool.has(i) && pool.get(i).n === n);
    if (id === undefined) id = order.find((i) => pool.has(i) && pool.get(i).zone !== "main" && faces(pool.get(i).c).includes(n)); // 裏の面（覚醒・龍解・禁断解放した形）
    const p = id === undefined ? null : pool.get(id);
    if (p) pool.delete(id);
    return p && { ...p, id };
  };
  const all = []; // [カード, 置き場]
  const walk = (x, f) => { f(x); (x.un || []).forEach((u) => walk(u, f)); };
  [...ZS, "top", "hyper", "gr"].forEach((zn) => (side[zn] || []).forEach((x) => walk(x, (y) => all.push([y, zn]))));
  // 1 同じデッキのリプレイ（trust）：番号のとおりに取る
  const got = new Map(), used = new Set();
  let nx = 0;
  const fresh = () => { let id; do id = `n${nx++}`; while (used.has(id)); return id; };
  all.forEach(([x]) => { if (x.id) used.add(x.id); });
  if (side.trust) all.forEach(([x]) => { const p = x.id && pool.get(x.id); if (p) { pool.delete(x.id); got.set(x, p); } });
  // 2 名前の分かるカード　3 分からないカード（残りから）
  all.forEach(([x]) => { if (!got.has(x) && x.n) got.set(x, takeName(x.n) || {}); });
  const anyMain = () => { const id = order.find((i) => pool.has(i) && pool.get(i).zone === "main"); if (id === undefined) return null; const p = pool.get(id); pool.delete(id); return { ...p, id }; };
  all.forEach(([x]) => { if (!got.has(x)) got.set(x, anyMain()); });
  const turn = side.turn || 0;
  const put = (x, zn) => {
    const p = got.get(x);
    if (!p) return null; // 残りのカードがない
    const n = x.n || p.n, c = n === p.n ? p.c : H.find(n);
    if (!c) return null;
    const id = x.id || (p.id && !used.has(p.id) ? p.id : fresh());
    used.add(id);
    const card = make(id, n, c, { hy: x.hy, art: x.art || p.art }), q = back(x.q || {});
    Object.assign(card, q, { tap: !!x.tap, up: x.up != null ? !!x.up : zn !== "shield" && zn !== "top" && zn !== "abyss", under: (x.un || []).map((u) => put(u, "battle")).filter(Boolean), ...(x.hy ? { hy: 1 } : {}), ...(x.frz ? { frz: x.frz } : {}) });
    card.under.forEach((u) => (cards[u].up = true));
    if (zn === "battle" && card.bt == null) card.bt = x.sick ? turn : Math.max(0, turn - 1);
    if (zn === "shield" && !x.q && x.sh0 !== false) card.sh0 = true;
    delete card.seal;
    cards[id] = card;
    return id;
  };
  ZS.forEach((zn) => (side[zn] || []).forEach((x) => { const id = put(x, zn); if (id) z[zn].push(id); }));
  const top = (side.top || []).map((x) => put(x, "top")).filter(Boolean);
  const rest = (zone) => order.filter((i) => pool.has(i) && pool.get(i).zone === zone).map((i) => { const p = pool.get(i), id = used.has(i) ? fresh() : i; pool.delete(i); used.add(id); cards[id] = make(id, p.n, p.c, p); return id; });
  // 超次元・GR：決めてあればその並び、なければデッキの分を全部
  for (const zn of ["hyper", "gr"]) {
    if (side[zn]) z[zn] = side[zn].map((x) => put(x, zn)).filter(Boolean);
    else z[zn] = rest(zn);
    z[zn].forEach((id) => (cards[id].up = true));
  }
  const sp = side.trust ? [] : rest("special"); // 禁断などで、まだ置いていない物（リプレイにない物は、もうどこにもない）
  let deck = rest("main");
  // 封印・ゲームの始めにバトルゾーンに置くカード
  const seals = (n) => deck.splice(0, Math.max(0, n));
  ZS.concat([]).forEach((zn) => (side[zn] || []).forEach((x) => {
    const id = z[zn].find((i) => got.get(x) && cards[i] && (x.id ? i === x.id : got.get(x).id === i));
    if (!id || zn !== "battle") return;
    const c = cards[id], t = c.c.t || "", want = Array.isArray((x.q ? parse(JSON.stringify(x.q), {}) : {}).seal) ? x.q.seal : null;
    if (/禁断の鼓動/.test(t) || /最終禁断フィールド/.test(t)) Object.assign(c, { kndn: 1, ...(/最終禁断フィールド/.test(t) ? { fs: 1, cor: c.cor || ["α", "β", "γ", "δ"].slice(0, x.seal || 0) } : {}) });
    if (/零龍の儀/.test(t)) c.zm = 1;
    let s = [];
    if (want) { s = want.filter((i) => deck.includes(i)); deck = deck.filter((i) => !s.includes(i)); }
    if ((x.seal || 0) > s.length) s = [...s, ...seals(x.seal - s.length)];
    if (s.length) { s.forEach((i) => (cards[i].up = false)); c.seal = s; }
  }));
  if (sp.length) { const t = { battle: sp.slice(), deck }; sp.forEach((id) => (cards[id].up = true)); H.startPlace(cards, t); deck = t.deck; z.battle.push(...t.battle); }
  // クロスギア・ウエポンなど：付いている相手
  ZS.slice(0, 1).forEach(() => (side.battle || []).forEach((x) => { if (x.on === undefined || x.on === "" || !x.id || !cards[x.id] || !cards[x.on]) return; const c = cards[x.id], t = c.c.t || ""; if (c.cross != null || c.on != null || c.aura != null) return; c[/クロスギア/.test(t) ? "cross" : /オーラ/.test(t) ? "aura" : "on"] = x.on; }));
  // おまかせで足す
  const f = side.fill || {};
  for (const [zn, up] of [["mana", true], ["hand", true], ["shield", false], ["grave", true]]) for (let i = 0; i < (f[zn] || 0) && deck.length > 1; i++) { const id = deck.shift(); Object.assign(cards[id], { up, ...(zn === "shield" ? { sh0: true } : {}) }); z[zn].push(id); }
  if (side.deckN != null) deck = deck.slice(0, Math.max(1, side.deckN - top.length)); // 1枚もない山札からは始めない（始めたとたんに負ける）
  deck.forEach((id) => (cards[id].up = false));
  z.deck = [...top, ...deck];
  const st = {
    atkN: 0, atkL: [], brk: [], brokenMe: 0, discT: 0, drawT: 0, entT: [], lastBrk: null, gyaku: [], tmp: [], later: [], untapT: [],
    ...Object.fromEntries(Object.entries(side.x || {}).filter(([n]) => n[0] !== "$").map(([n, t]) => [n, back(parse(t, undefined))]).filter(([, v]) => v !== undefined)),
    cards, z, turn, first, lookFrom: null, lookUp: true, opp: 5, win: 0, atk: null, ended: !!side.ended && turn > 0,
  };
  if (side.chg && !st.chg) st.chg = { t: turn, n: side.chg };
  const s = mine ? "m" : "o", once = parse(side.once, []) || [];
  (side.battle || []).forEach((x) => { const id = x.used && z.battle.find((i) => got.get(x) && got.get(x).id === i); if (id) once.push(`${id}:${turn}:${s}`, `${id}:${turn}:${s}:e`, `${id}:${turn}:${s}:lose`, `${id}:${turn}:${s}:discast`, `sc1:${id}:${turn}`); });
  return { st, once };
}

// ---- リプレイの手 → 場面 ----
// 落ち着いた所か：攻撃・使っている途中のカードがなく、次の操作の前に効果の処理が残っていない（古い記録は、次の操作の文で見分ける）
const CALM = /^(?:\d+ターン目(?:へ|を終了)|《[^》]+》(?:を(?:使う|唱える|召喚)|を(?:手札から)?マナゾーンへ|で(?:相手|とどめ|《))|相手の《[^》]+》(?:が攻撃|がとどめ))/;
const TALK = /^CPU(?:：|の|（)|^相手の処理：|^相手のターンの終わり$/;
const nextOf = (l, i) => { let j = i + 1; while (l[j] && l[j].b === undefined && TALK.test(l[j].l)) j++; return l[j]; };
const calmSide = (l, i, s) => {
  if (!s || s.k || s.z.use.length || s.z.look.length) return false;
  const n = nextOf(l, i);
  return !n || (n.b !== undefined ? !n.b : CALM.test(n.l));
};
export function calmAt(R, m, k) {
  const s = R.steps[k];
  if (!s || !s.a || !s.b) return false;
  if (m.vs) { // 人との対戦：相手の側は届いた盤面だけ
    if (s.a.k || s.a.z.use.length || s.a.z.look.length || s.b.z.look.length) return false;
    const n = R.steps[k + 1], o = nextOf(R.raw.me, s.ia);
    return (!o || (o.b !== undefined ? !o.b : CALM.test(o.l))) && (!n ? !m.end : n.ts || n.who === "me" || CALM.test(n.l.replace(/^あなたの/, "相手の")));
  }
  if (k === R.steps.length - 1 && m.end) return false; // 決着のあと
  return calmSide(R.raw.me, s.ia, s.a) && calmSide(R.raw.cpu, s.ib, s.b);
}
// いちばん近い（同じか前の）落ち着いた手。なければ -1
export function calmBefore(R, m, i) { for (let k = Math.min(i, R.steps.length - 1); k >= 0; k--) if (calmAt(R, m, k)) return k; return -1; }

const CHARGE = /^《[^》]+》を手札からマナゾーンへ$/;
const sideFrom = (R, m, k, who) => {
  const step = R.steps[k], s = who === "me" ? step.a : step.b, raw = R.raw[who], at = who === "me" ? step.ia : step.ib, veil = !!m.vs;
  const last = (rx) => { for (let j = at; j >= 0; j--) if (rx.test(raw[j].l)) return j; return -1; };
  const st0 = last(/^\d+ターン目へ/), turn = st0 >= 0 ? +raw[st0].l.match(/^\d+/)[0] : veil && who === "cpu" ? raw[at] ? raw[at].t : 0 : raw[at] ? raw[at].t : 0;
  // 出たターン（古い記録には書いていないので、場にいる間をさかのぼって見つける）
  const born = (id) => { let j = at; while (j > 0 && raw[j - 1].s.z.battle.includes(id)) j--; return j > 0 || turn === 0 ? raw[j].t : 0; };
  const sh0 = new Set(raw[0] ? raw[0].s.z.shield : []);
  const C = (id, zn) => {
    const c = cardOf(s, id, R.names), q = s.q && s.q[id] ? parse(s.q[id], null) : null, n = c.n === "？" ? "" : c.n;
    const known = !!(s.q && Object.keys(s.q).length);
    return { id: veil && who === "cpu" ? undefined : id, n, tap: c.tap, ...(zn === "shield" || zn === "abyss" || zn === "battle" ? { up: c.up } : {}), ...(c.hy ? { hy: 1 } : {}), ...(c.frz ? { frz: true } : {}), ...(c.art ? { art: c.art } : {}), ...(c.sl ? { seal: c.sl } : {}), ...(c.on !== "" ? { on: c.on } : {}), ...(c.un.length ? { un: c.un.map((u) => C(u, "")) } : {}), q: known ? q || {} : { ...(zn === "battle" ? { bt: born(id) } : {}), ...(zn === "shield" && sh0.has(id) ? { sh0: true } : {}) } };
  };
  const o = { turn, ended: false, deckN: s.d };
  ZN.forEach((zn) => { if (zn !== "look" && zn !== "use") o[zn] = s.z[zn].map((id) => C(id, zn)); });
  const nx = raw[at + 1], x = { ...(s.x || {}) }, on = nx && nx.s.x && nx.s.x.$once && nx.t === turn ? nx.s.x.$once : x.$once;
  delete x.$once;
  if (Object.keys(x).length) (o.x = x), (o.ended = x.ended === "true");
  else { const e = last(/^\d+ターン目を終了/); o.ended = e > st0; let n = 0; for (let j = Math.max(0, st0); j <= at; j++) if (CHARGE.test(raw[j].l)) n++; if (n) o.chg = n; }
  if (on) o.once = on;
  if (veil && who === "cpu") { o.hyper = undefined; o.gr = undefined; if (st0 < 0) o.ended = false; } // 相手の超次元・GRは、選んだデッキの物を使う
  return o;
};
// 返り値：{ sc, k }（k：始める手。i と違えば、少し前から）。decks：{ me, cpu }（リプレイにデッキが残っていない時に選んだもの）
export function sceneFromReplay(R, m, i, decks = {}) {
  const k = calmBefore(R, m, i);
  if (k < 0) return null;
  const s = R.steps[k], dk = R.dk || {}, me = sideFrom(R, m, k, "me"), cpu = sideFrom(R, m, k, "cpu");
  let who = s.tw || (m.first ? "me" : "cpu"), begin = !s.tn;
  const own = who === "me" ? me : cpu, vsEnd = m.vs && who === "cpu" && /ターン目を終了/.test(s.l);
  const nx = R.steps.slice(k + 1).find((x) => x.ts);
  if (s.tn && (own.ended || vsEnd || (R.steps[k + 1] && R.steps[k + 1].ts))) (begin = true), (own.ended = true), (who = nx ? nx.tw : other(who));
  // 番の人は途中・そうでない人は番を終えた形
  const A = who === "me" ? me : cpu, B = who === "me" ? cpu : me;
  A.ended = begin && A.turn > 0;
  B.ended = B.turn > 0;
  const same = (d, name) => d && d.length ? { name: name || "デッキ", cards: d } : null;
  me.deck = m.vs ? decks.me || same(dk.me, m.me) : same(dk.me, m.me) || decks.me;
  cpu.deck = m.vs ? decks.cpu : same(dk.cpu, m.cpu) || decks.cpu;
  me.trust = !m.vs && !!same(dk.me);
  cpu.trust = !m.vs && !!same(dk.cpu);
  if (!me.deck || !cpu.deck) return { need: { me: !me.deck, cpu: !cpu.deck }, k };
  return { k, sc: { v: 1, from: { rid: m.id, i, k }, first: m.first ? "me" : "cpu", who, ...(begin ? { begin: 1 } : {}), ...(m.vs ? { guess: 1 } : {}), me, cpu } };
}
// 見えているカードの名前（相手のデッキを選ぶ時の目安）
export function seenNames(R, m, k, who = "cpu") {
  const out = new Map();
  R.steps.slice(0, k + 1).forEach((x) => { const s = who === "cpu" ? x.b : x.a; if (!s) return; const c = new Map(); for (const id in s.c) { const n = cardOf(s, id, R.names).n; if (n !== "？") c.set(n, (c.get(n) || 0) + 1); } c.forEach((v, n) => out.set(n, Math.max(v, out.get(n) || 0))); });
  return out;
}
export const deckFit = (cards, seen) => { let hit = 0, all = 0; seen.forEach((q, n) => { all += q; const x = (cards || []).find((y) => (y.n || y[0]) === n); if (x) hit += Math.min(q, x.q || x[1] || 0); }); return all ? hit / all : 0; };

// ---- 自分で並べた盤面（端末の中。リプレイと同じ置き場） ----
export const blankSide = (deck, turn = 3) => ({ deck, turn, hand: [], battle: [], mana: [], shield: [], grave: [], abyss: [], top: [], fill: { hand: 3, mana: turn, shield: 5, grave: 0 } });
export const blankBoard = (me, cpu) => ({ v: 1, id: "", name: "", first: "me", who: "me", begin: 0, idle: 0, me: blankSide(me, 3), cpu: blankSide(cpu, 2) });
// 並べた盤面 → 場面（番の人・終えた人の形をそろえる）
export function sceneFromBoard(b) {
  const sc = JSON.parse(JSON.stringify({ v: 1, from: { bid: b.id }, name: b.name, first: b.first, who: b.who, ...(b.begin ? { begin: 1 } : {}), ...(b.idle ? { idle: 1 } : {}), me: b.me, cpu: b.cpu }));
  const A = sc[sc.who], B = sc[other(sc.who)];
  if (b.begin) A.turn = Math.max(0, A.turn - 1); // その番の始めから：1つ前の番を終えた形
  A.ended = !!b.begin && A.turn > 0;
  B.ended = B.turn > 0;
  if (b.begin) delete A.chg;
  delete B.chg;
  return sc;
}
// 何ターン目か（番の人の番）から、相手の番の数を決める
export const turnsOf = (who, first, n) => (who === first ? { [who]: n, [other(who)]: n - 1 } : { [who]: n, [other(who)]: n });
// 始められない理由（なければ ""）
export function boardStop(b, find, cardZone) {
  for (const w of ["me", "cpu"]) {
    const s = b[w], nm = w === "me" ? "あなた" : "相手";
    if (!s.deck) return `${nm}のデッキを選んでください`;
    const main = (s.deck.cards || []).reduce((a, [n, q]) => { const c = find(n); return a + (c && cardZone(c) === "main" ? q : 0); }, 0);
    const n = ["hand", "battle", "mana", "shield", "grave", "abyss", "top"].reduce((a, zn) => a + (s[zn] || []).reduce((x, c) => x + 1 + (c.un || []).length + (c.seal || 0), 0), 0) + Object.values(s.fill || {}).reduce((a, v) => a + (v || 0), 0);
    if (main < 10) return `${nm}のデッキが10枚未満です`;
    if (n >= main && (s.deck.cards || []).length) { const own = ["hand", "battle", "mana", "shield", "grave", "abyss", "top"].reduce((a, zn) => a + (s[zn] || []).filter((c) => (s.deck.cards || []).some(([x]) => x === c.n)).length, 0) + Object.values(s.fill || {}).reduce((a, v) => a + (v || 0), 0); if (own >= main) return `${nm}の山札が残りません。おまかせの枚数を減らしてください`; }
  }
  return "";
}

// ---- 分かれ目：CPUの勝率の見込みが、前から大きく動いた所 ----
// 考え（steps[].th）に残っている見込みだけを使う（新しく計算しない）。1つの番の見込み＝その番で最初に選んだ手の勝率
export function turnsPoints(R, max = 5, min = 8) {
  const pts = [];
  R.steps.forEach((s, i) => (s.th || []).forEach(([, t, kind, , c, pick]) => { if (!["charge", "use", "atk"].includes(kind)) return; const x = (c || []).find(([l]) => l === pick) || (c || [])[0]; if (x && Number.isFinite(+x[1])) pts.push({ i, t: t || s.t, r: Math.round(+x[1]), pick: String(pick || (x && x[0]) || "") }); }));
  const out = [];
  for (let j = 1; j < pts.length; j++) if (pts[j].i !== pts[j - 1].i && Math.abs(pts[j].r - pts[j - 1].r) >= min) out.push({ i: pts[j].i, t: pts[j].t, from: pts[j - 1].r, to: pts[j].r, prev: pts[j - 1].i, pick: pts[j].pick });
  return out.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, max).sort((a, b) => a.i - b.i);
}
// 場面 → 自分の画面に渡す物（SoloPlay の scene）。job：CPUの画面に渡す物（自分の手札などは入れない）
export function splitScene(sc) {
  const one = (w) => ({ side: { ...sc[w], deck: undefined }, first: sc.first === w, mine: sc.who === w, ...(sc.begin ? { begin: 1 } : {}) });
  return { ...one("me"), from: sc.from || null, name: sc.name || "", ...(sc.guess ? { guess: 1 } : {}), cpuCards: sc.cpu.deck.cards.map(([n, q]) => ({ n, q })), cpuName: sc.cpu.deck.name || "デッキ", job: { ...one("cpu"), ...(sc.idle ? { idle: 1 } : {}) } };
}
