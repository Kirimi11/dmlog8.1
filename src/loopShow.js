// ループを行うと何が得られるか（12-28 ユーザー「得られる結果が分かりにくいから1番分かりやすいように」）。ここは文と数だけ。画面は LoopShowUI.jsx、集める所は SoloPlay.jsx の macLap
// 型は2つ（ユーザーの手本）
//   終わりの形が決まるループ：行い終わった時の状態（「水マナ1枚だけタップで、ほかのマナを全部アンタップできる」）
//   1周ごとに増えるループ：「《ロマイオン》の『コスト8以下の呪文を唱える』効果 ＋1」と、回数を選んだ時の合計
// L：loopHit／loopDone／保存したループ、E：いまの盤面 { free（アンタップのマナ）, total, need（最後に使うカードの文明）, opp:{ deck, hand, shield, cre } か null, have（待機の数 { key: n }）, label(e) }

import { arrHead } from "./deckArr.js";
const strip = (t) => String(t || "").replace(/[（(]任意[）)]/g, "").replace(/。$/, "").trim();
const short = (t, n = 34) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

// ── 相手への効果を1つずつの形にする：{ zone, to, n, brk, draw, cond, lim（条件がある）, text } ──
export function atomsOf(x) {
  if (!x) return [];
  const t = String(x.text || "").normalize("NFKC"), out = [];
  if (x.k === "draw") return [{ zone: "deck", to: "hand", draw: x.n || 1 }];
  if (x.special === "h3" || x.special === "c7") { const l = (x.steps || []).flatMap((y) => (y.k === "draw" ? atomsOf(y) : y.k === "top" ? [{ zone: "deck", to: y.to, n: y.n || 1 }] : y.k === "pick" && y.from !== "look" ? [{ zone: y.from, to: y.to, n: y.n || 1, cond: y.cond, ...(y.keep ? { keep: y.n || 1 } : {}) }] : [])); return l.length ? l : [{ text: strip(t) }]; }
  if (x.zone && x.to && !x.special && !["none", "sel", "h3"].includes(x.to)) out.push({ zone: x.zone, to: x.to, n: x.n || 1, ...(x.brk ? { brk: true } : {}), ...(x.cond ? { cond: strip(x.cond) } : {}), ...(Object.keys(x.f || {}).some((k) => k !== "type" && k !== "word") || x.tapf ? { lim: true } : {}), text: strip(t) });
  if (x.zone === "shield" && x.to !== "hand" && out.length && /相手は[^。]{0,8}山札の上から1枚(?:目)?を新しいシールド/.test(t)) return [{ zone: "deck", to: "shield", n: x.n || 1, ...(x.tgt ? { tgt: true } : {}) }]; // 12-28：《超次元の手ホワイト・ブラックホール》：シールドの数は変わらず、相手の山札が減っていく
  const d = /相手は[^。]{0,40}?カードを(\d+)枚引/.exec(t);
  if (x.draw || d) out.push({ zone: "deck", to: "hand", draw: +(d ? d[1] : x.draw) || 1 });
  if (!out.length && t) {
    const h = /手札[^。]{0,20}(\d+)枚[^。]{0,12}捨て/.exec(t);
    const m = /相手は[^。]{0,12}マナゾーンから[^。]{0,14}?(\d+)枚[^。]{0,8}墓地に/.exec(t); // 12-28：《腐敗勇騎ドルマークス》など
    out.push(h ? { zone: "hand", to: "grave", n: +h[1] } : m ? { zone: "mana", to: "grave", n: +m[1] } : { text: strip(t) });
  }
  return out;
}
const same = (a, b) => ["zone", "to", "brk", "text", "cond"].every((k) => (a[k] || "") === (b[k] || "")) && !a.draw === !b.draw;
export const addAtoms = (l) => l.reduce((o, a) => { const h = o.find((y) => same(y, a)); if (h) h.t = (h.t || 1) + 1; else o.push({ ...a }); return o; }, []);

// 前の版で保存したループ：手順と操作のログから分かる分だけ
export function oppOf(L) {
  if (L.opp) return L.opp;
  const l = (L.acts || []).flatMap(atomsOf), s = (L.labels || []).join("\n").normalize("NFKC");
  (L.ops || []).forEach((o) => { if (o.k !== "do" || !/^oact\|/.test(o.sl || "") || !(o.oi || []).length) return; const [, , to, , zone] = o.sl.split("|"); if (zone && to && to !== "none") l.push({ zone, to, n: o.oi.length, tgt: true, ...(/\|shield$/.test(o.sl) && to === "hand" ? { brk: true } : {}) }); });
  const d = /相手は[^。\n]{0,40}?カードを(\d+)枚引/.exec(s);
  if (d && !l.some((a) => a.draw)) l.push({ zone: "deck", to: "hand", draw: +d[1] });
  return addAtoms(l);
}

// 1周の最後に、アンタップした後で払うマナの枚数（＝終わった時にタップで残る枚数）。手順がなければ1枚
export function tailPay(ops) {
  let at = -1;
  const nest = (ops || []).map((o) => o.k === "loop" && (o.L || {}).untap > 0).lastIndexOf(true); // はさんだマナアンタップのループ
  (ops || []).forEach((o, i) => /\|untap\|/.test(o.sl || "") && (at = i));
  if (nest > at) return ((ops[nest].L || {}).tail || 0) + ops.slice(nest + 1).reduce((n, o) => n + (o.k === "pay" ? (o.refs || []).filter((r) => r.z === "mana").length : 0), 0);
  if (at < 0) return 1;
  return ops.slice(at + 1).reduce((n, o) => n + (o.k === "pay" ? (o.refs || []).filter((r) => r.z === "mana").length : 0), 0);
}

// ── 待機に入る効果の中身を短い文にする ──
const FROM = { hand: "手札", mana: "マナ", grave: "墓地", deck: "山札", shield: "シールド", hyper: "超次元", gr: "超GR", look: "見たカード" };
export function effText(e, label) {
  const l = (e && e.steps) || [], x = l.find((y) => y && y.k !== "finish" && y.k !== "note");
  if (!x) return "";
  const c = strip(x.cond) || "カード", n = x.n > 1 && x.n < 99 ? `${x.n}枚` : "";
  if (x.k === "pick" && x.to === "cast") return `${c}を唱える`;
  if (x.k === "pick" && x.to === "battle") return `${c}を${FROM[x.from] ? `${FROM[x.from]}から` : ""}出す`;
  if (x.k === "pick" && x.from === "battle" && x.to === "grave") return /^破壊/.test(c) ? `${c.replace(/^破壊する/, "")}を破壊する` : `${c}を破壊する`;
  if (x.k === "draw") return `カードを${x.n || 1}枚引く`;
  if (x.k === "modes") { // 選べる効果：相手への分を先に
    const o = (x.options || []).filter((y) => (y.steps || []).length), b = o.find((y) => /相手/.test(y.text || "")) || o[0];
    return short(strip(b ? b.text : x.text));
  }
  return short(strip((label && label(e)) || x.text) || `${c}${n}`);
}
export const atomsIn = (steps) => (steps || []).flatMap((x) => (!x ? [] : x.k === "modes" ? (x.options || []).flatMap((o) => atomsIn(o.steps)) : x.k === "oact" || x.k === "opp" ? atomsOf(x) : []));

// ── 相手への効果を、行い終わった時の状態に ──
const GO = { grave: "破壊", hand: "手札に戻", mana: "マナに置", deck: "山札に戻", shield: "シールドに置" };
const verb = (to) => (to === "grave" ? "破壊できる" : /^(hand|deck)$/.test(to) ? `${GO[to]}せる` : `${GO[to]}ける`);
function oppEnd(a, o) {
  const row = (l, k, n) => (o && o[k] != null ? { l, from: o[k], to: 0, laps: Math.ceil(o[k] / Math.max(1, n || 1)) } : null);
  if (a.zone === "deck" && (a.draw || ["shield", "grave", "mana", "hand"].includes(a.to))) return { rank: 0, head: a.draw ? "相手に山札を全部引かせられる（山札切れで勝ち）" : `相手の山札を0枚にできる（山札切れで勝ち）`, row: row("相手の山札", "deck", a.draw || a.n) };
  if (a.zone === "shield") return { rank: 1, head: a.brk || a.to === "hand" ? "相手のシールドを全部ブレイクできる" : "相手のシールドを全部なくせる", row: row("相手のシールド", "shield", a.n) };
  if (a.zone === "hand" && a.to !== "hand") return { rank: 3, head: a.to === "grave" || !GO[a.to] ? "相手の手札を全部捨てさせられる" : `相手の手札を全部${verb(a.to)}`, row: row("相手の手札", "hand", a.n) };
  if (a.zone === "battle" && GO[a.to] && a.keep) return { rank: 2, head: `相手のクリーチャーを${a.keep}体だけ残して${verb(a.to)}`, row: null }; // 12-28：「1体選び、残りを手札に戻す」（《深海の伝道師 アトランティス》）は、全部は戻せない
  if (a.zone === "battle" && GO[a.to]) return { rank: 2, head: `${a.lim && a.cond ? `相手の${a.cond.replace(/^相手の/, "")}` : "相手のクリーチャー"}を全部${verb(a.to)}`, row: a.lim ? null : row("相手のクリーチャー", "cre", a.n) };
  if (a.zone === "mana" && a.to === "grave") return { rank: 4, head: "相手のマナを全部墓地に置ける", row: row("相手のマナ", "mana", a.n) };
  if (a.zone === "battle" && a.to === "tap") return { rank: 5, head: "相手のクリーチャーを全部タップできる", row: null };
  return null;
}

// 1周のループの結果 → { kind:"end"|"plus"|"none", head, rows:[{ l, from, to }], per:[{ l, n, have }], note }
export function loopShow(L, E = {}) {
  if (!L) return null;
  const heads = [], rows = [], per = [], o = E.opp || null, notes = [];
  // 1) 相手の山札・シールドなど、行い終わった時の形が決まる物
  const atoms = oppOf(L), ends = [];
  atoms.forEach((a) => { const r = oppEnd(a, o); if (r) ends.every((y) => y.head !== r.head) && ends.push(r); else if (a.text) per.push({ l: `相手への「${short(a.text)}」`, n: a.t || 1, rank: 6 }); });
  if (L.oppD < 0 && !ends.some((y) => y.rank === 1)) ends.push({ rank: 1, head: "相手のシールドを全部ブレイクできる", row: o && o.shield != null ? { l: "相手のシールド", from: o.shield, to: 0, laps: Math.ceil(o.shield / -L.oppD) } : null });
  if (L.oppD > 0) per.push({ l: "相手のシールド", n: L.oppD, rank: 6 });
  if (L.abrk > 0) ends.push({ rank: 0.5, head: "何回でも攻撃できる", row: o && o.shield != null ? { l: "相手のシールド", from: o.shield, to: 0, laps: Math.ceil(o.shield / L.abrk) + 1 } : null }); // 12-28：攻撃でシールドが減る1周（最後の1回はダイレクトアタック）
  // 2) マナのアンタップ
  if (L.untap > 0) {
    const t = L.tail != null ? L.tail : tailPay(L.ops), civ = (E.need || []).length ? (E.need || []).join("か") : "";
    ends.push({ rank: 1.5, head: t ? `${civ}マナ${t}枚だけタップで、ほかのマナを全部アンタップできる` : "マナを全部アンタップできる", row: E.total != null ? { l: "使えるマナ", from: E.free, to: Math.max(E.free || 0, E.total - t) } : null });
  }
  ends.sort((a, b) => a.rank - b.rank).forEach((y) => { heads.push(y.head); if (y.row) rows.push(y.row); });
  // 3) 1周ごとに増える物：待機に入る効果
  (L.gain || []).forEach((g) => {
    const nm = (g.e && g.e.name) || String(g.key || "").split("|")[0], t = g.e ? effText(g.e, E.label) : "";
    per.push({ l: `《${nm}》の${t ? `「${t}」` : ""}効果`, n: g.n, have: (E.have || {})[g.key], rank: 2, big: atomsIn(g.e && g.e.steps).some((a) => a.zone === "shield") ? 0 : 1 });
  });
  // 4) 数字の宣言
  [...new Set((L.decls ? L.decls.map((d) => d.name) : L.declN || []).filter(Boolean))].forEach((n) => heads.push(`《${n}》で、好きな数字を全部宣言できる`));
  if (L.arr) { const t = arrHead(E.deck != null ? E.deck : 0, L.arr.k); if (t) heads.push(t); }
  // 5) 盤面にも待機にも出ない回数（このターンに唱えた数など）
  const C = ctrRows(L.ctr);
  // 6) 1周ごとに枚数が変わる物（関係ない札が動くだけの1周）
  if (L.drift) (L.net || []).forEach((x) => (x.n > 0 ? per.push({ l: x.l, n: x.n, rank: 4 }) : notes.push(`${x.l}は1周で${-x.n}枚へります`)));
  per.sort((a, b) => a.rank - b.rank || (a.big || 0) - (b.big || 0));
  const kind0 = heads.length ? "end" : per.length || C.length ? "plus" : "none";
  if (!per.length && !heads.length) C.forEach((c) => per.push(c)); // ほかに得られる物がない時だけ
  const plus = (p) => `${p.l} ＋${p.n}`, weak = ends.length > 0 && ends.every((y) => y.rank >= 5) && per.some((p) => p.rank === 2); // 相手をタップするだけより、待機に入る効果（《ロマイオン》の「8以下を唱える」など）を先に
  if (weak) heads.forEach((h) => notes.unshift(h));
  const head = heads.length && !weak ? heads.slice(0, ends.length && ends[0].rank === 0 ? 1 : 2).join("、") : per.length ? `1周ごとに ${plus(per[0])}${per.length > 1 ? `　ほか${per.length - 1}つ` : ""}` : "行っても、増える物・変わる物はありません";
  // 行い終わるまでの周の数：1体ずつ選ぶ効果で山札にも触る時は、クリーチャーがいなくなった後に山札が減り始める（《アルカディア・スパーク》は1体戻して1枚引かせるので、その間は減らない）
  const lap = rows.filter((r) => r.laps != null && r.from > 0), one = atoms.some((a) => a.tgt && a.zone === "battle"), fin = !lap.length ? 0 : one && lap.length > 1 ? lap.reduce((n, r) => n + r.laps, 0) : Math.max(...lap.map((r) => r.laps));
  if (L.tgt && !(L.tact || []).length) notes.push("相手のカードを選ぶので、1周ずつ回します");
  if (L.srch && L.srch.ok) notes.push(`${[...new Set(L.srch.names)].map((n) => `《${n}》`).join("")}は、好きなだけめくって必ず取れます。行った後の山札は切り直した形にします`);
  if (atoms.length && !o) notes.push("一人回しでは相手がいないので、相手への分は盤面に出ません");
  if (L.res && !L.res.ok && L.res.why) notes.push(`${L.res.why.replace(/（ループは成立しない）/, "")}`);
  const kind = weak ? "plus" : kind0;
  return { kind, head, rows: rows.filter((r) => r.from !== r.to), per, note: notes.join("。"), fin };
}
// このターンの回数の記録（loopStock.js の ctrOf）のうち、名前を付けられる物だけ
const CTR = [[/^castT\.n$/, "このターンに唱えた呪文の数"], [/^drawT$/, "このターンに引いた枚数"], [/^discT$/, "このターンに捨てた枚数"], [/^putT\.n$/, "このターンに出したクリーチャーの数"]];
export function ctrRows(ctr) {
  const out = [];
  Object.entries(ctr || {}).forEach(([k, v]) => { const h = v > 0 && !/!$/.test(k) && CTR.find(([re]) => re.test(k)); if (h && !out.some((y) => y.l === h[1])) out.push({ l: h[1], n: v, rank: 9 }); });
  return out;
}

// n 周した時の合計（「5周で ＋5」）。S：loopShow の答え
export const sumText = (S, n) => (S && n > 0 ? S.per.map((p) => `${p.l} ＋${p.n * n}${p.have ? `（合わせて${p.have + p.n * n}）` : ""}`) : []);
// 行った後に残す1行。n：行った周の数
export function doneText(S, n, now) {
  if (!S) return "";
  const r = S.rows.map((x) => { const v = now && now[x.l] != null ? now[x.l] : x.to; return `${x.l} ${x.from}→${v}`; }), p = sumText(S, n);
  return [...r, ...p].slice(0, 3).join("、");
}

// ── 行う前の説明（紙の対戦と同じ：始まりの盤面 → 得られる結果 → 回す）。自分の画面・相手の画面・記録で同じ物を使う（12-28）──
// 相手にも送るので、入れるのはループで使うカードだけ（手札・山札のほかの中身は入れない）
// L：ループ、S：loopShow の答え、s0：いまの盤面、o：{ n（回数）, name, deck（山札の条件の文）, civs(名前)→文明 }
const grp = (l) => { const o = []; l.forEach((x) => { const h = o.find((y) => y.n === x.n && (y.u || []).join() === (x.u || []).join()); if (h) h.c = (h.c || 1) + 1; else o.push({ ...x }); }); return o; };
export function explainOf(L, S, s0, o = {}) {
  if (!L) return null;
  const st = { battle: [], hand: [], mana: [], grave: [], hyper: [], free: 0, civ: [], deck: o.deck || [] }, p = L.parts, nm = (i) => ((s0 && s0.cards[i]) || {}).n;
  if (p) {
    st.battle = grp((p.battle || []).map((b) => ({ n: b.n, u: b.u || [] })));
    for (const z of ["hand", "grave", "hyper"]) st[z] = grp((p[z] || []).map((n) => ({ n })));
    const un = new Set((L.ops || []).filter((x) => /^pick\|mana\|untap\|/.test(x.sl || "")).flatMap((x) => (x.refs || []).map((r) => r.n))); // アンタップするだけのマナは、どのカードでもよい
    st.mana = grp((p.mana || []).filter((n) => !un.has(n)).map((n) => ({ n })));
    st.free = p.free || 0;
    if (st.free && o.civs) st.civ = [...new Set((L.ops || []).filter((x) => x.k === "use" && x.ref).flatMap((x) => o.civs(x.ref.n) || []))].slice(0, 5);
  } else if (s0) { // 手順を覚えていない物（CPUのループなど）：操作の行に名前が出ているカードが、いまある所
    const ns = [...new Set((L.labels || []).flatMap((t) => [...String(t).matchAll(/《([^》]+)》/g)].map((m) => m[1])))];
    for (const n of ns) for (const z of ["battle", "hand", "grave", "hyper"]) { const k = (s0.z[z] || []).filter((i) => nm(i) === n && (s0.cards[i] || {}).up !== false).length; if (k) { st[z].push({ n, ...(k > 1 && z === "battle" ? { c: k } : {}) }); break; } }
  }
  return { v: 1, name: o.name || L.name || "", n: o.n || 0, st, head: S ? S.head : "", kind: S ? S.kind : "", rows: S ? S.rows.map(({ l, from, to }) => ({ l, from, to })) : [], per: S ? S.per.slice(0, 4).map((x) => ({ l: x.l, n: x.n })) : [] };
}
export const ZONES = [["battle", "場"], ["hand", "手札"], ["mana", "マナ"], ["grave", "墓地"], ["hyper", "超次元"]];
export const freeText = (st) => (st.free ? `使えるマナ${st.free}枚${(st.civ || []).length ? `（${st.civ.join("・")}）` : ""}` : "");
const nmT = (x) => `《${x.n}》${x.u && x.u.length ? `（下に${x.u.map((u) => `《${u}》`).join("")}）` : ""}${x.c ? `×${x.c}` : ""}`;
// 記録・観戦・リプレイに残す1行
export function explainText(ex) {
  if (!ex) return "";
  const st = ex.st, l = ZONES.filter(([z]) => st[z].length).map(([z, t]) => `${t}${st[z].map(nmT).join("")}`), f = freeText(st);
  if (f) l.push(f);
  if (st.deck.length) l.push(`山札 ${st.deck.join("・")}`);
  return `${l.length ? `始まりの盤面：${l.join("、")}。` : ""}${ex.kind && ex.kind !== "none" ? `得られる結果：${ex.head}` : ""}`;
}
// 相手の画面では、向きを入れかえて読む
const turnT = (t) => String(t || "").replace(/相手/g, "あなた").replace(/山札切れで勝ち/g, "山札切れで相手の勝ち");
export const flipEx = (ex) => ({ ...ex, head: turnT(ex.head), rows: (ex.rows || []).map((r) => ({ ...r, l: turnT(r.l) })), per: (ex.per || []).map((r) => ({ ...r, l: turnT(r.l) })) });
// 届いた説明を、形の合う分だけにする（ほかの人の画面から来る物なので）
export function safeEx(x) {
  if (!x || typeof x !== "object" || !x.st) return null;
  const T = (t, n = 60) => String(t == null ? "" : t).slice(0, n), I = (v) => Math.max(0, Math.min(99999, Math.floor(+v) || 0)), A = (l, n) => (Array.isArray(l) ? l.slice(0, n) : []);
  const st = { free: I(x.st.free), civ: A(x.st.civ, 5).map((t) => T(t, 4)), deck: A(x.st.deck, 6).map((t) => T(t, 80)) };
  ZONES.forEach(([z]) => (st[z] = A(x.st[z], 16).filter((c) => c && c.n).map((c) => ({ n: T(c.n), u: A(c.u, 8).map((u) => T(u)), ...(c.c ? { c: I(c.c) } : {}) }))));
  return { name: T(x.name), n: I(x.n), st, head: T(x.head, 200), kind: T(x.kind, 8), rows: A(x.rows, 4).map((r) => ({ l: T(r.l), from: I(r.from), to: I(r.to) })), per: A(x.per, 4).map((r) => ({ l: T(r.l, 90), n: I(r.n) })) };
}
