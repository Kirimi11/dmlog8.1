// CPUのループの手順書（12-28）。中身は public/cpu-loops.json（tools/loops-web/book.mjs が、本物の処理で回した1周から自動で書き出す。人が書き足さない）。
// 使い方：①盤面と手順書を合わせる（bookFit）②回す値打ちがあるか（bookWorth）③回すのは SoloPlay.jsx の macStart／macStep（人の「保存したループ」と同じ仕組み）④足りない部品を先読みに渡す（bookIntro → cpuIntro.js と同じ形）
// 1つの手順書：{ id, t, h, side, n0（準備の手の数。残りが1周）, ops, need, deck, res, by }
//   need：{ battle:[{ n, u（下のカード）, t（タップしていてもよい） }], aux:[使わないが場に要る], hand, grave, hyper, mana:[名前], free（アンタップのマナ）, tapM（起こすマナ）, manaN, civ:[文明], cnt:{ grave, hand }（枚数）, oc（相手のクリーチャー）, deckMax・shMax（山札・シールドがこの数以下の時だけ）, dk（山札の条件） }
//   res：{ tag:[…], left（回れる周の上限）, head } tag：deck 相手の山札切れ／atk 何回でも攻撃／brk シールド／kill クリーチャー除去／disc 手札／omana 相手のマナ／untap 自分のマナが起きる／draw・mana・grave・shield 自分のそのゾーンが増える／stock 効果がたまる／ctr 回数だけ
import { atomsIn, atomsOf } from "./loopShow.js";
import { missParts } from "./loopMacro.js";

const FILL = /^(予言者クルト|天災 デドダム|アクア・ガード|凶戦士ブレイズ・クロー)$/;
export const ANY = "*"; // どのカードでもよい所（場面の数合わせのカードを使っていた所）
const uniq = (l) => [...new Set(l)];
const TAG = { deck: "deck", shield: "brk", battle: "kill", hand: "disc", mana: "omana" };
const tagsOf = (atoms) => uniq((atoms || []).map((a) => (a.zone === "deck" && (a.draw || a.to !== "deck") ? "deck" : a.zone === "battle" && !["grave", "hand", "mana", "deck", "shield"].includes(a.to) ? "" : a.zone === "hand" && a.to === "hand" ? "" : TAG[a.zone] || "")).filter(Boolean));
const NET = { 手札: "draw", マナ: "mana", 墓地: "grave", シールド: "shield" };

// ── 書き出し（book.mjs から） ──
// カードの番号は、その手順書の中だけの通し番号（#1…）にする。回す時に、実際のカードと1つずつ結びつける（loopMacro.js の findRef の b）
let SYM = null;
const sym = (id) => (id == null ? null : SYM[id] || (SYM[id] = `#${Object.keys(SYM).length + 1}`));
const cutRef = (r) => (r && typeof r === "object" && r.n ? { id: sym(r.id), n: FILL.test(r.n) ? ANY : r.n, z: r.z, ...(r.t ? { t: true } : { t: false }), ...(r.u && r.u.length ? { u: r.u.map((n) => (FILL.test(n) ? ANY : n)) } : r.z === "battle" ? { u: [] } : {}), ...(r.hy ? { hy: 1 } : {}) } : r);
function cutOp(o) {
  const { q, h, turn, free, n, names, rnd, ...x } = o; // eslint-disable-line no-unused-vars
  for (const k of ["ref", "src", "keep"]) if (x[k]) x[k] = cutRef(x[k]);
  for (const k of ["refs", "sel", "ev"]) if (Array.isArray(x[k])) x[k] = x[k].map(cutRef);
  if (x.oi) x.oi = x.oi.map((y) => (FILL.test(y.n) ? { ...y, n: ANY } : y));
  if (rnd) x.rnd = true;
  if (x.k === "pay") x.on = Object.fromEntries(Object.entries(x.on || {}).filter(([k]) => !/t\d+/.test(k))), (x.refs = []); // 払うマナは、その時の盤面で決める
  if (!x.alt) delete x.tn;
  if (x.src && x.k !== "res" && x.k !== "disc") delete x.src; // 効果の見分けは fk で足りる（中身を小さく）
  for (const k of Object.keys(x)) if (x[k] == null || x[k] === false) delete x[k];
  return x;
}
export function makeBook({ id, t, h, side, trg, lead, H, need, show, opp, find, dk }) {
  SYM = {};
  const raw = [...lead, ...H.ops], ops = raw.map(cutOp), civ = find.civs;
  // 名前で要るマナ：起こすだけのマナは、どのマナでもよい
  const by = {}; raw.forEach((o) => (o.k === "pay" || o.k === "tap" || /\|mana\|untap\|/.test(o.sl || "") ? [] : [o.ref, ...(o.refs || [])]).forEach((r) => r && r.z === "mana" && r.id && (by[r.id] = r.n)));
  const mana = Object.values(by), nm = [...need.mana]; need.mana = mana.filter((n) => { const i = nm.indexOf(n); return i >= 0 && (nm.splice(i, 1), true); });
  for (const z of ["hand", "grave"]) if (need[z].some((n) => FILL.test(n))) (need.cnt[z] = Math.max(need.cnt[z] || 0, need[z].length)), (need[z] = need[z].filter((n) => !FILL.test(n))); // どれでもよいカード：枚数だけ
  need.mana = [...need.mana.filter((n) => !FILL.test(n)), ...(need.manaX || [])]; // manaX：中身が条件のマナ（「マナのフェニックスをすべてアンタップ」など）
  delete need.manaX;
  if (need.shield === 0) delete need.shield;
  delete need.deck;
  if (dk) need.dk = dk;
  const used = raw.map((o, i) => (o.k === "pay" && o.withMana && o.c > 0 ? raw.slice(0, i).reverse().find((y) => y.k === "use" || y.k === "evo") : null)).filter((y) => y && y.ref).map((y) => y.ref.n);
  need.civ = uniq(used.flatMap((n) => civ(n)));
  const deck = uniq([...need.battle.flatMap((b) => [b.n, ...b.u]), ...need.aux, ...need.hand, ...need.grave, ...need.mana, ...(need.graveX || []), ...(need.handX || []), ...(dk ? [...(dk.in || []), ...(dk.at || []).map((x) => x.n)] : [])]).filter((n) => !FILL.test(n));
  const hyper = uniq(need.hyper), gain = (H.gain || []).map((g) => ({ k: String(g.key).split("|").slice(0, 2).join("|"), n: g.n, tag: tagsOf(atomsIn(g.e && g.e.steps)) })), net = (H.net || []).filter((x) => x.n > 0);
  const tag = uniq([...tagsOf(opp), ...(H.oppD < 0 ? ["brk"] : []), ...(H.abrk > 0 ? ["atk"] : []), ...(H.untap > 0 ? ["untap"] : []), ...gain.flatMap((g) => g.tag), ...(H.drift ? net.map((x) => NET[x.l]).filter(Boolean) : []), ...(gain.length ? ["stock"] : [])]);
  // 止められ方：手順が使っている物から
  const js = raw, stop = uniq([js.some((o) => o.k === "use" && o.mode === "spell") || js.some((o) => /\|cast\|/.test(o.sl || "")) ? "呪文を止められる" : "", js.some((o) => (o.k === "use" && o.mode !== "spell") || /\|battle\|\|/.test(o.sl || "")) ? "クリーチャーを出せなくされる" : "", js.some((o) => [o.ref, ...(o.refs || [])].some((r) => r && r.z === "grave")) || (need.cnt || {}).grave ? "墓地を片付けられる" : "", js.some((o) => o.k === "atk") ? "攻撃を止められる・S・トリガーを踏む" : "", need.battle.length ? "始める前に場の部品をどかされる" : "", need.free ? "マナが足りなくされる" : ""].filter(Boolean));
  return { id, t, h, ...(side ? { side: 1 } : {}), ...(trg ? { trg } : {}), n0: lead.length, ops, need, deck, ...(hyper.length ? { hyper } : {}), res: { tag: tag.length ? tag : ["ctr"], ...(H.res && H.res.left != null ? { left: H.res.left } : {}), ...(gain.length ? { gain } : {}), per: (atomsOf && opp) ? opp.map((a) => ({ z: a.zone, to: a.to, n: a.draw || a.n || 1, ...(a.lim && a.cond ? { c: a.cond } : {}) })).filter((a) => a.z) : [], ...(H.oppD < 0 ? { oppD: H.oppD } : {}), ...(H.abrk ? { abrk: H.abrk } : {}), ...(H.untap ? { untap: H.untap } : {}), head: (show || {}).head || "" }, by: stop };
}

// ── 使う側 ──
// 手順の写しを作り、#番号に結びつけの表（bind）を付ける
export function bindOps(ops, names = []) {
  const b = {}; Object.defineProperty(b, "own", { value: new Set(names) }); // own：手順書の部品（どれでもよい所には使わない）
  const one = (r) => (r && typeof r === "object" && /^#/.test(String(r.id)) ? { ...r, b } : r);
  return ops.map((o) => { const x = { ...o }; for (const k of ["ref", "src", "keep"]) if (x[k]) x[k] = one(x[k]); for (const k of ["refs", "sel", "ev"]) if (Array.isArray(x[k])) x[k] = x[k].map(one); return x; });
}
let BOOK = null, P = null;
export const bookNow = () => BOOK || [];
export function loadBook() {
  if (BOOK) return Promise.resolve(BOOK);
  if (!P) P = fetch(`${(import.meta.env && import.meta.env.BASE_URL) || "/"}cpu-loops.json`).then((r) => (r.ok ? r.json() : [])).then((l) => (BOOK = Array.isArray(l) ? l : [])).catch(() => ((P = null), []));
  return P;
}
// このデッキで組める手順書：部品が全部デッキにある物。names：デッキのカード名（枚数分）
export function booksOf(names, list = bookNow()) {
  const c = {}; (names || []).forEach((n) => (c[n] = (c[n] || 0) + 1));
  return list.filter((b) => {
    if (b.ng && !(typeof window !== "undefined" && window.__dmlogBookTry)) return false; // CPUだけでは回し切れない物
    const w = {}, add = (n) => (w[n] = (w[n] || 0) + 1), d = b.need;
    d.battle.forEach((x) => [x.n, ...x.u].forEach(add)); [...d.aux, ...d.hand, ...d.grave, ...d.mana, ...d.hyper].forEach(add);
    return b.deck.length + (b.hyper || []).length > 0 && Object.entries(w).every(([n, k]) => FILL.test(n) || (c[n] || 0) >= k) && b.deck.every((n) => c[n]);
  });
}
// いまの盤面で始められるか → 足りない物（空なら始められる）。E：{ civs(id)→文明, kd, oc（相手のクリーチャーの数） }
export function bookMiss(b, s, E = {}) {
  const d = b.need, out = missParts({ ...d, battle: [...d.battle.filter((x) => !FILL.test(x.n)), ...d.aux.filter((n) => !FILL.test(n)).map((n) => ({ n, u: [], t: true }))], hand: d.hand.filter((n) => !FILL.test(n)), grave: d.grave.filter((n) => !FILL.test(n)) }, s, E.kd), mz = s.z.mana;
  const fb = d.battle.filter((x) => FILL.test(x.n)).length + d.aux.filter((n) => FILL.test(n)).length; // 数合わせの味方：だれでもよい
  if (fb) { const used = d.battle.length + d.aux.length; if (s.z.battle.length < used) out.push(`ほかの味方が${used - s.z.battle.length}体足りない`); }
  for (const z of ["hand", "grave"]) { const k = Math.max((d.cnt || {})[z] || 0, d[z].length); if (s.z[z].length < k) out.push(`${z === "hand" ? "手札" : "墓地"}が${k - s.z[z].length}枚足りない`); }
  if (E.civs) { const have = new Set(mz.flatMap((i) => E.civs(i))); (d.civ || []).filter((v) => !have.has(v)).forEach((v) => out.push(`マナに${v}がない`)); }
  if (d.deckMax != null && s.z.deck.length > d.deckMax) out.push(`山札が${d.deckMax}枚以下になっていない`);
  if (d.shMax != null && s.z.shield.length > d.shMax) out.push(`シールドが${d.shMax}つ以下になっていない`);
  if ((d.oc || 0) > (E.oc == null ? 99 : E.oc)) out.push("相手のクリーチャーが足りない");
  return out;
}
// 回す値打ち：0＝回さない。o：{ oDeck, oShield, oHand, oCre, oMana, deck, hand, free, mana（全部の枚数）, want（手札にまだ使えないコストのカードがあるか）, lethal（ふつうに殴って勝てる） }
//   3＝その場で勝てる、2＝相手の盤面・手札がなくなる、1＝マナや手札が大きく増える。ふつうに勝てる番は、手順の長いループを回さない
export function bookWorth(b, o) {
  if (o.lethal) return 0;
  const t = b.res.tag, has = (k) => t.includes(k), left = b.res.left == null ? 99 : b.res.left + 1, per = (z) => Math.max(1, ...b.res.per.filter((x) => x.z === z).map((x) => x.n));
  if (has("deck") && o.oDeck > 0 && left * per("deck") >= o.oDeck) return 3;
  if (has("atk") && left >= o.oShield) return 3;
  if (has("brk") && o.oShield > 0) return 2.5;
  if (has("kill") && o.oCre > 0) return 2 + Math.min(4, o.oCre) / 10;
  if (has("disc") && o.oHand > 1) return 2;
  if (has("untap") && o.want && o.mana - o.free >= 2) return 1.5;
  if (has("draw") && o.hand <= 5 && o.deck > 12) return 1.4;
  if (has("mana") && o.want) return 1.2;
  if (has("omana") && o.oMana > 0) return 1.6;
  return 0;
}
// 何周行うか（相手の山札・シールドなどの終わりが決まらない物）
export function bookTimes(b, o) {
  const t = b.res.tag, has = (k) => t.includes(k), l = [];
  if (has("deck")) l.push(o.oDeck + 1);
  if (has("brk") || has("atk")) l.push(o.oShield + 1);
  if (has("kill")) l.push(o.oCre);
  if (has("disc")) l.push(o.oHand);
  if (has("omana")) l.push(o.oMana);
  if (!l.length) { if (has("draw") || has("mana")) l.push(Math.min(10, o.deck - 10)); if (has("grave") || has("shield")) l.push(Math.min(8, o.deck - 10)); }
  return Math.max(1, ...l, l.length ? 1 : 5);
}
