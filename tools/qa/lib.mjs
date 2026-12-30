// 公式の「よくある質問」の場面を、画面なしの2画面で動かして、公式の答えと比べる道具（12-26）
//   A＝いまのターンのプレイヤー、B＝相手（Q&Aの「自分／相手」は場面ごとに読みかえる）
//   場面：{ q:番号, t:"メモ", A:{…}, B:{…}, go:[操作…], a:[Aの答え…], b:[Bの答え…], end:(A,B,x)=>正しいか }
//   盤面：{ battle:["名", {n,under:[…],tap:1,sick:1}], hand, mana, grave, shield, deck, hyper }。数なら《予言者クルト》をその枚数。shield の {n,up:1} は表向き
//   操作："sum 名"（マナなしで召喚）・"put 名"（効果で手札から出す）・"spell 名"（唱える）・"use 名"（人が使う時と同じ入口）・"zuse 名"（墓地・マナから使うボタン）・"atk 名"（プレイヤーへ）・"atk 名 > 相手の名"・"end"・"b:start"（Bのターンを始める）・"b:…"（Bがする）・関数
//     "act 名 > 能力"（場のカードを押した時の窓の能力）・"kill 名"（《デーモン・ハンド》を唱える）・"bounce 名"（《スパイラル・ゲート》）・"tomana 名"（《ナチュラル・トラップ》）。関数の中では x.fx(P, 手順)
//   答え：順に使う。カード名（の一部）＝そのカードを選ぶ、"+"でつなぐと同時に選ぶ、"/文/"＝そのボタンを押す、"no"＝次の「してもよい」を断る。
//     "=…"＝それより前の答えを使い終えてから使う
//     "相:名"＝「相手のクリーチャーから選ぶ」に切りかえてから選ぶ。待機の一覧では、名前を書くとその効果を先に処理する
//     答えが書いてない所は、選ばなければならない物は先頭、「してもよい」は断る
import { two } from "../pvp/two.mjs";
import { hyperPair } from "../../src/effects.js";
export const F = "予言者クルト";
const KILL = { kill: "デーモン・ハンド", bounce: "スパイラル・ゲート", tomana: "ナチュラル・トラップ", killall: "アポカリプス・デイ" }; // 本物の呪文で動かす
let uid = 0;
// 暗い選ぶ画面のカードに、カードの番号と名前の目印を付けて読む
globalThis.__srcPatch = (f, s) => (process.env.QA_FLASH && /SoloPlay\.jsx$/.test(f) ? s.replace("const flash = (m, ms = 2000) => {", "const flash = (m, ms = 2000) => {\n    (globalThis.__fl = globalThis.__fl || []).push(String(m));") : /DuelBoard\.jsx$/.test(f) ? s.replace("data-tcard={", 'data-tk={String(x.k)} data-tn={x.n || (x.c && x.c.n) || ""} data-ton={x.on ? "1" : "0"} data-tok={x.can ? "1" : "0"} data-tcard={') : null);
// OFF=300 のように渡すと、2人目の画面が相手の動きを見に行く時刻を、その分（ミリ秒）ずらす（12-27）。本物の対戦では、ずれ方は対戦ごとに違い、結果と盤面が一緒に届いたり別々に届いたりする
if (+process.env.OFF) { const p0 = globalThis.__srcPatch, A = "\n    tick();\n"; globalThis.__srcPatch = (f, s0, w) => { const s = p0(f, s0, w) ?? s0; if (!/SoloPlay\.jsx$/.test(f)) return s; const j = s.indexOf(A, s.indexOf(" r = await vsPoll(")); if (j < 0) throw new Error("OFF：ずらす所が見つからない"); return s.slice(0, j) + `\n    if (vs.seat === "p2") t = setTimeout(tick, ${+process.env.OFF}, ["-"]); else tick();\n` + s.slice(j + A.length); }; }
const ZONES = { deck: 20, hand: 0, shield: 5, mana: 0 };
const norm = (s) => String(s || "").normalize("NFKC").replace(/\s/g, "");
export function setBoard(T, P, o) {
  const hyId = [], seals = [], keep = []; // keep：クリーチャーでないカードの封印は、置いたコマンドで外れても元にもどす
  if (o.hyper && o.hyper.some((n) => typeof n === "string" && /クゥオーン・ゲルド|ヴォルゼオス・バラモルド|^Volzeos|^新世界秩序/.test(n))) o = { ...o, mg: o.hyper.filter((n) => /クゥオーン・ゲルド|ヴォルゼオス・バラモルド|^Volzeos|^新世界秩序/.test(n)), hyper: o.hyper.filter((n) => !/クゥオーン・ゲルド|ヴォルゼオス・バラモルド|^Volzeos|^新世界秩序/.test(n)) }; // 合体後のカードは専用の置き場
  P.S().change("点検：盤面を決める", (s) => {
    const e = T.P.S[P.k].e, db = e.cardsNow();
    s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = []; if (!s.turn) s.turn = 1; // 後攻の1ターン目前（turn 0）だと、パワー0の破壊などが動かない
    const mk = (x, z) => {
      if (typeof x === "string") x = { n: x };
      const id = "t" + ++uid, c = e.findCard(db, x.n); if (!c) throw new Error("カードがない：" + x.n);
      s.cards[id] = { id, n: c.n, c, up: x.up != null ? !!x.up : !["deck", "shield"].includes(z), tap: !!x.tap, under: (x.under || []).map((u) => mk(u, "battle")), ...(z === "battle" ? { bt: x.sick ? s.turn : 0 } : {}), ...(/零龍の儀/.test(c.t || "") ? { zm: 1 } : {}), ...(x.st || {}) };
      const hp = hyperPair(c); if (hp) { s.cards[id].hp = hp; s.cards[id].c = x.hy ? hp.on : hp.off; s.cards[id].hy = 2; hyId.push([id, x.hy ? 1 : 0]); } // hy: 2＝盤面を決める間はZラッシュを働かせない
      if (x.seal && !/クリーチャー/.test(c.t || "")) (s.cards[id].seal = x.seal.map((u) => { const i = mk(u, "battle"); s.cards[i].up = false; return i; })), keep.push([id, [...s.cards[id].seal], x.st && x.st.cor]); else if (x.seal) seals.push([id, x.seal]);
      return id;
    };
    for (const [z, v] of Object.entries({ ...ZONES, ...o })) if (s.z[z]) for (const n of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) s.z[z].push(mk(n, z));
  });
  // 封印は後から付ける（いっしょに置くと、置いたコマンドで外れてしまう）
  const mk2 = (P0, s, n) => { const e = T.P.S[P0.k].e, id = "t" + ++uid, c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n); s.cards[id] = { id, n: c.n, c, up: false, tap: false, under: [] }; return id; };
  const seal = () => (seals.length || keep.length) && P.S().change("点検：封印を付ける", (s) => (keep.forEach(([id, l, cor]) => { if (!s.cards[id] || !s.z.battle.includes(id)) return; for (const z of Object.keys(s.z)) s.z[z] = s.z[z].filter((i) => !l.includes(i)); l.forEach((i) => (s.cards[i] = { ...s.cards[i], up: false })); s.cards[id] = { ...s.cards[id], seal: l, ...(cor ? { cor: [...cor] } : {}) }; }), seals).forEach(([id, l]) => s.cards[id] && (s.cards[id] = { ...s.cards[id], seal: l.map((n) => mk2(P, s, n)) })));
  (T.after = T.after || []).push(seal);
  if (hyId.length) P.S().change("点検：ハイパーモード", (s) => hyId.forEach(([id, on]) => (s.cards[id] = { ...s.cards[id], hy: on })));
}
const DEAD = /^(ターン終了|メニュー|元に戻す|やり直す|ログ|ドロー|\?|×|閉じる|自動|手札|墓地|マナ|山札|記録|投了|ループ|チャット)/;
const cloneSt = (s) => { const q = structuredClone({ ...s, cards: {} }); for (const [i, x] of Object.entries(s.cards)) q.cards[i] = { ...x, under: [...(x.under || [])] }; return q; };
export async function scene(o, V = 0) {
  if (o.nopay) o = { ...o, opt: undefined }; // nopay：マナの支払いは見ない場面（12-29 から、払えないカードは使えない。書いた理由＝見たい事が支払いではない）
  const dk = {}, gd = {};
  if (globalThis.__dmlogRooms && !(o.T && o.T.ok)) globalThis.__dmlogRooms.clear();
  if (process.env.QA_CPU) o = { ...o, cpu: true }; // QA_CPU=1：B をCPUが動かす（答えの b は使わない）
  // o.T：同じ2画面を続けて使う（tools/qa/combo.mjs。o.T.ok があれば、始めた時の盤面にもどしてから使う）
  const T = o.T && o.T.ok ? o.T.t : await two("q" + ++uid, { ...(o.cpu ? { cpu: true } : {}), ...(o.opt ? { opt: o.opt } : {}) });
  if (!(o.T && o.T.ok) && !(await T.start())) return { ng: "始まらない" };
  if (o.T && !o.T.ok) { o.T.t = T; o.T.p = { a: cloneSt(T.A.st()), b: cloneSt(T.B.st()) }; o.T.ok = true; }
  if (o.T) o.T.k = (o.T.k || 0) + 1; // 使い回すたびにターンの番号を進める（「このターンに引いた数」などの覚えが、前の場面から残らないように）
  if (o.T) for (const P of [T.A, T.B]) { const S = P.S(); S.clearUI(); S.setF(null); S.pendRef.current.length = 0; T.P.errs.length = 0; S.change("点検：はじめの盤面にもどす", (s) => { const p = cloneSt(o.T.p[P.k]); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, p); s.turn = (s.turn || 1) + 4 * o.T.k; }); }
  const { A, B } = T;
  setBoard(T, A, o.A || {}); setBoard(T, B, o.B || {});
  for (let q = 0, w = 0; q < 6 && w < 60; w++) { await T.run(0.5); q++; for (const P of [A, B]) if (P.fx()) { P.S().setF(null); q = 0; } } for (const P of [A, B]) { const S = P.S(); S.onceRef.current.clear(); S.allyOnceRef.current = {}; S.oppFreeRef.current = S.oppFreeCrRef.current = -1; S.oppEntRef.current = null; S.oppPaidRef.current = []; (T.after || []).splice(0).forEach((f) => f()); S.change("点検：出た数を0に", (s) => { s.entCnt = s.entElm = null; if (s.z.look && s.z.look.length) { s.z.deck = [...s.z.look, ...s.z.deck]; s.z.look = []; } /* 置いた時の効果を止めたら、見ていたカードは山札へもどす */ }); } await T.run(1); // 置いた時に誘発した物は消す
  if (o.T) { for (const P of [A, B]) P.S().change("点検：ターンを進める", (s) => { const t = s.turn; s.turn = t + 2; for (const i of s.z.battle) if (s.cards[i].bt === t) s.cards[i] = { ...s.cards[i], bt: t + 2 }; }); await T.run(0.5); } // 盤面を置いたことを、「このターンはじめて〜に置かれた時」に数えないように
  if (o.pre) { o.pre(T); await T.run(2); }
  const base = { a: new Set(A.bs().split("|")), b: new Set(B.bs().split("|")) };
  for (const P of [A, B]) base[P.k + "d"] = new Set(P.w.document.querySelectorAll("div").filter((e) => e.props.onClick && !e.closest("[data-zone]")).map((e) => { const im = e.querySelector("img"); return (im && im.getAttribute("alt")) || e.textContent.trim(); }));
  const h = { a: A.S().hist.entries.length, b: B.S().hist.entries.length };
  const Q = { a: [...(o.a || [])], b: [...(o.b || [])] }, log = [], idle = { a: 0, b: 0 }, last = { a: "", b: "" };
  const say = (P, m) => { log.push(`${P.k.toUpperCase()} ${m}`); };
  const doc = (P) => P.w.document;
  const oppN = (P, k) => { const sn = P.S().oppSnap || {}, st = P.step() || {}, z = sn[st.zone || "battle"] || []; const m = /^u:(\d+):(\d+)$/.exec(k); if (m) return `下:${((z[+m[1]] || {}).un || [])[+m[2]]}`; const x = z[+k]; return typeof x === "string" ? x : (x && x.n) || "?"; };
  const cands = (P) => {
    const s = P.st(), l = [], D = doc(P), nm = (i) => (s.cards[i] ? s.cards[i].n : "?"), seen = new Set(), add = (o) => { if (!seen.has(o.e)) { seen.add(o.e); l.push(o); } };
    { const ow = P.S().ownSel; if (ow) for (const k of ow.cands) if (!ow.sel.has(k)) add({ e: { click: () => P.S().ownSel && P.S().ownSel.toggle(k), dataset: {}, closest: () => null }, n: ow.opp ? oppN(P, k) : nm(k), id: ow.opp ? undefined : k }); } // 12-26：盤面で選ぶ（ハイパー化・代わりのコストなど）
    for (const e of D.querySelectorAll('[data-evocand="1"]')) if (e.dataset.evoid) add({ e, n: nm(e.dataset.evoid) });
    for (const e of D.querySelectorAll("[data-tk]")) { seen.add(e); if (e.props["data-ton"] !== "1" && e.props["data-tok"] === "1") { seen.delete(e); const k = e.props["data-tk"]; add({ e, n: e.props["data-tn"] || (s.cards[k] ? s.cards[k].n : /^(u:|\d)/.test(k) ? oppN(P, k) : k), k }); } }
    for (const e of D.querySelectorAll("[data-ocand]")) { if (e.dataset.osel) seen.add(e); else add({ e, n: oppN(P, e.dataset.ocand) }); }
    for (const e of D.querySelectorAll("[data-pcand]")) add({ e, n: nm(e.dataset.pcand), id: e.dataset.pcand });
    for (const e of D.querySelectorAll("[data-shpick]")) add({ e, n: "シールド" + e.dataset.shpick });
    // そのほかの押せる箱（カードの絵・選択肢）。場・手札などの、いつも出ているカードは除く
    for (const e of D.querySelectorAll("div")) if (e.props.onClick && !seen.has(e) && !e.closest("[data-zone]") && !e.closest("[data-tk]") && !e.querySelector("button")) { const im = e.closest("[data-quickask]") ? null : e.querySelector("img"), t = (im && im.getAttribute("alt")) || e.textContent.trim(); if (t && t.length < 400 && !/行動の制限/.test(t) && !base[P.k + "d"].has(t)) add({ e, n: t, g: 1 }); }
    return l;
  };
  const DCB = (y, s) => { const sp = /呪文/.test(s.cards[y.h].c.t || ""); return { invade: ["侵略する"], change: ["革命チェンジ"], chance: ["唱える"], ddd: y.a && y.a.alt ? ["代わりのコストで出す"] : [sp ? "唱える" : "召喚する"], ninja: ["召喚する"], nchange: ["入れ替える"], ninjaK: ["唱える"], gyaku: ["唱える"], oalt: ["出す"], mg: ["無月の門"] }[y.kind] || ["する", "使う", "見せる", "革命0トリガー"]; };
  const btns = (P) => doc(P).querySelectorAll("button").filter((b) => !b.disabled && b.textContent.trim() && !/いまは使えません/.test(b.textContent) && (!base[P.k].has(b.textContent.trim()) || /^この効果を処理する/.test(b.textContent.trim())) && (!DEAD.test(b.textContent.trim()) || /（マナはタップしない）$|[てで](?:唱える|出す)$|（相手は山札の上から/.test(b.textContent.trim()) || (/^山札の下へ$/.test(b.textContent.trim()) && (P.step() || {}).alt === "deckbottom")));
  const press = (P, re) => { const bl = btns(P), b = (re === DEC ? bl.reverse() : bl).find((x) => re.test(x.textContent.trim())) || (re !== DEC && [...P.w.document.querySelectorAll("[data-slot]")].find((x) => x.getAttribute("role") === "button" && !/いまは使えません/.test(x.textContent) && re.test(x.textContent.trim()))) /* 行き先の枠（SplitView） */; // 決定は後ろ（重なった画面）から
    if (b) { say(P, `［${b.textContent.trim().slice(0, 40)}］`); b.click(); return true; } return false; };
  const DEC = /^(決定(?!（0)|ブレイクする$|進化して出す|.{2,16}(唱える|出す)（マナはタップしない）|置く（|召喚する|この(カード|クリーチャー)に決める|これで決定|これで使う|.{2,40}[てで](?:唱える|出す)$|出す$)/;
  const act = async (P) => {
    if (P.S().nioW) return false; // 相手が答えを選んでいる間は、全部をおおう窓が出ていて、下のボタンは押せない
    { const q = P.S().nioQ; if (q) { // 12-26：相手の「かわりに〜してもよい」を使うか聞かれた："no"／"/使わない/" で使わない。名前か "使う" で使う。書いてなければ使う（答えの列は減らさない）
      const L = Q[P.k], a = L[0], off = /もう聞かない/.test(String(a || "")); let k = 0;
      if (off || a === "no" || a === "/使わない/" || a === "使わない") (k = -1), L.shift(); else if (a === "使う") L.shift(); else { const i = a ? q.names.findIndex((n) => norm(n).includes(norm(a))) : -1; if (i >= 0) (k = i), L.shift(); }
      say(P, `聞かれた《${q.by}》${q.names.join("・")}→ ${k < 0 ? "使わない" : "使う：" + q.names[k]}`); P.S().nioAnswer(q, k, off); return true; } }
    { // 12-26：宣言の画面：答えの列の先頭4つにある "/侵略する/"・"/革命チェンジ/"・"/唱える/"・"/召喚する/" などを、まとめて宣言する。宣言した物は、順番を選ぶ画面で同じ字の所へ来たら使う（"宣:種類:名前"）
      const ta = P.S().trigAskRef && P.S().trigAskRef.current, d = ta && ta.dc;
      if (d && !(d._n = (d._n || 0) + 1, d._n > 2)) return true;
      if (d) {
        const q = Q[P.k], on = [], s = P.st(); let used = 0; if ((P._dcN = (P._dcN || 0) + 1) > 1 && q.includes("次")) q.splice(0, q.indexOf("次") + 1); // "次"：ここから後は、次の宣言の画面で使う
        for (let i = 0; i < q.length && i < 4 + used && typeof q[i] === "string" && q[i] !== "次"; i++) {
          const a = q[i].replace(/^=/, ""); let hit = null;
          if (/^宣:/.test(a) && a.split(":").length === 2) { const n = a.slice(2); hit = d.items.find((y) => !on.includes(y.k) && norm(s.cards[y.h].n).includes(norm(n))); if (!hit) say(P, `　宣言できない：${n}`), q.splice(i, 1), i--; }
          else if (/^\/.*\/$/.test(a)) { const rx = new RegExp(a.slice(1, -1)); hit = d.items.find((y) => !on.includes(y.k) && DCB(y, s).some((l) => rx.test(l))); }
          if (hit) { on.push(hit.k); used++; q[i] = `宣:${hit.kind}:${s.cards[hit.h].n}`; }
        }
        if (o.dcl) for (const y of d.items) if (!on.includes(y.k) && o.dcl(y, P)) on.push(y.k); // combo：宣言を乱数で決める
        say(P, `宣言の画面〔${d.items.map((y) => `${y.kind}《${s.cards[y.h].n}》`).join("、")}〕→ ${on.length ? on.map((k) => s.cards[d.items.find((y) => y.k === k).h].n).join("・") : "使わない"}`);
        d.on = on; { const M = P.S().macRef && P.S().macRef.current, h = M && M.hum; if (M) M.hum = 1; try { P.S().trigDecide(); } finally { if (M) M.hum = h; } } /* 12-28：人が押した時と同じに、1周の手順へ残す */ return true;
      }
    }
    { const q = Q[P.k]; if (typeof q[0] === "function" && !P.S().pay && !(P.fx() && P.step() && !q[0].any) && (idle[P.k + "f"] = (idle[P.k + "f"] || 0) + 1) > 4) { idle[P.k + "f"] = 0; const g = q.shift(); if ((await g(P, x)) === false) q.unshift(g); else return true; } } // 答えの列に関数：選ぶ物がない時（待機の一覧か、何もない時）に動かす（tools/loops-web-test.mjs の1周の始めと終わり）
    let cs = cands(P); if (cs.some((y) => !/いまは使えません/.test(y.n))) cs = cs.filter((k) => !/いまは使えません/.test(k.n)); /* 12-29：使えない使い方は選ばない */ const bs = btns(P), q = Q[P.k], st = P.step(), f = P.fx();
    const see = `${f ? f.name + ":" + (st ? st.k + (st.cond ? "「" + String(st.cond).slice(0, 40) + "」" : "") : "待") : ""}〔${[...new Set(cs.map((c) => c.n))].slice(0, 12).join("、")}〕{${bs.map((b) => b.textContent.trim().slice(0, 26)).slice(0, 14).join("|")}}`;
    if ((cs.length || bs.length) && see !== last[P.k]) { last[P.k] = see; say(P, "　見える " + see); if (V > 4 && f && !st) doc(P).querySelectorAll("[data-opt]").forEach((e) => say(P, "　　列 " + e.textContent.replace(/\s+/g, " ").slice(0, 170))); idle[P.k] = 0; }
    if (!cs.length && !bs.length) return false;
    if (o.pol) { const r = await o.pol({ P, T, cs, bs, st, f, see, say, press, DEC, doc }); if (r != null) return r; } // combo：答えを決める人（乱数）
    // 答えの列から、いま使える最初の物
    for (let i = 0; i < (o.autoPay && P.S().pay ? 0 : Math.min(q.length, 4)); i++) {
      let a = q[i];
      if (a === "次" || typeof a === "function") break;
      if (/^宣:[^:]+:/.test(a)) { // 宣言した物
        const [, k, n] = a.split(":"), w = f && f.wait && f.wait.find((e) => e.name === n && ((e.steps[0] || {}).kind === k || (k === "oni" && e.kind === "onien") || (k === "rev0" && e.kind === "rev0") || (k === "hand" && e.dcl) || (k === "mg" && e.kind === "mugetsu")));
        if (!w) { if (!(f && f.name === n) && !P.S().pendRef.current.length && k !== "oni") { q.splice(i, 1); i--; } continue; } // もう使った（1つだけなので自動で進んだ）
        if (st || i) { if (st) continue; break; }
        const el = doc(P).querySelectorAll("[data-opt]").find((e) => e.dataset.opt === String(w.key)); if (!el) continue;
        el.click(); await T.run(0.2); press(P, /^この効果を処理する/); q.splice(i, 1); return true;
      }
      if (a[0] === "=") { if (i) break; a = a.slice(1); } // "=答え"：前の答えを全部使ってからでないと使わない
      if (/^~\d/.test(a)) { const n = +a.slice(1); if (i) break; if (n < 1) { q.splice(i, 1); return true; } q[i] = "~" + (n - 1); return true; } // "~5"：相手の画面が届くまで少し待つ（1で約0.2秒）
      if (a.startsWith("数:")) { const st = P.step(); if (!st || st.k !== "declare") { if (i) break; continue; } const el = doc(P).querySelectorAll("input").find((e) => e.props["data-num"] === "declare"); if (!el) return false; el.props.onChange({ target: { value: a.slice(2) } }); await T.run(0.2); q.splice(i, 1); say(P, `数字 ${a.slice(2)}`); press(P, /^(決定|OK|この数字|次へ|選ぶ|宣言)/); return true; } // 数字を選ぶ
      if (/^探:/.test(a)) { const st = P.step(); if (!st || st.k !== "modes") { if (i) break; continue; } const o = P.S().modeFind(st, a.slice(2))[0]; if (!o) return false; P.S().modeAdd(o); say(P, a); await T.run(0.2); q.splice(i, 1); const b = doc(P).querySelectorAll("button").find((e) => DEC.test(e.textContent.trim())); if (b) b.click(); return true; } // 一覧にない名前・種族を探して選ぶ
      if (/^＋\d$/.test(a)) { const st = P.step(); if (!st || st.k !== "modes") { if (i) break; continue; } const el = doc(P).querySelectorAll("button").filter((e) => e.textContent.trim() === "＋")[+a.slice(1) - 1]; if (!el) return false; el.click(); say(P, a); await T.run(0.2); q.splice(i, 1); return true; } // 「2回選ぶ。同じものを選んでもよい」：上から何番目の＋か
      if (a === "no") { if (press(P, /^(使わない|選ばない|しない|ブロックしない|宣言しない|引かない|0枚|出さない|唱えない|やめる)/)) { q.splice(i, 1); return true; } continue; }
      if (/^\/.*\/$/.test(a)) { const re = new RegExp(a.slice(1, -1).replace(/（マナ$/, "$")); if (press(P, re)) { q.splice(i, 1); return true; }
        const alias = /この能力を使う|唱える（コスト/.test(a) || (!!st && ["ocast", "sback", "borrow"].includes(st.k) && ["唱える", "使う", "する"].some((x) => re.test(x))), os = st && st.k === "modes" ? [] : doc(P).querySelectorAll("[data-opt]").filter((e) => !/いまは使えません/.test(e.textContent)), oe = os.length && (st || P.S().altPick || (f && f.wait && f.wait.length)) && os.find((e) => alias || re.test(e.textContent.replace(/\s+/g, " ").trim())); // 12-26：効果を選ぶ画面の1つ
        if (oe) { say(P, `［${oe.textContent.trim().slice(0, 40)}］`); oe.click(); q.splice(i, 1); await T.run(0.3); if (!st && f && f.wait && f.wait.length) press(P, /^この効果を処理する/); else press(P, DEC); return true; } continue; }
      if (a.startsWith("相:")) { if (press(P, /^相手(のクリーチャー|のカード|の場)?から選ぶ/)) { q[i] = a.slice(2); return true; } continue; }
      { const m = /^効果 (\d)$/.exec(a), q0 = m && doc(P).querySelectorAll("[data-quickask]")[0], e = q0 && q0.querySelectorAll("[data-opt]").find((y) => String(y.dataset.opt) === String(m[1] - 1)); if (e) { say(P, `［${e.textContent.trim().slice(0, 40)}］`); e.click(); q.splice(i, 1); await T.run(0.3); return true; } } // 12-26：1回で決まる窓
      const ura = a.startsWith("裏:"); if (ura) a = a.slice(2); // "裏:名"：超次元のカードを裏の面で出す
      const rv = a.startsWith("進:"); if (rv) a = a.slice(2); // "進:名"：重なって出た「進化元を選ぶ画面」の方から選ぶ（同じ名前が下の画面にもある時）
      const tp = a.startsWith("寝:"), tpOk = (c) => !tp || !!(c.id && (P.st().cards[c.id] || {}).tap); if (tp) a = a.slice(2); const lst = a.startsWith("末:"); if (lst) a = a.slice(2); /* "末:名"：同じ名前の最後の物 */ // "寝:名"：タップしている方を選ぶ
      const want = a.split("+"), used = new Set(), got = want.map((w) => { const cl = rv ? cs.filter((c) => !c.e.dataset.pcand).reverse() : lst ? cs.slice().reverse() : cs.filter(tpOk), c = (w.startsWith("＝") && cl.find((x) => !used.has(x) && norm(x.n) === norm(w.slice(1)))) || cl.find((x) => !used.has(x) && norm(x.n).includes(norm(w))); if (c) used.add(c); return c; });
      if (got.every(Boolean)) {
        say(P, `選ぶ ${a}（${st ? st.k : ""}）`); q.splice(i, 1);
        const cnt = {};
        for (const w of want) { const l = (rv ? cands(P).filter((c) => !c.e.dataset.pcand).reverse() : lst ? cands(P).reverse() : cands(P)).filter((x) => tpOk(x) && (w.startsWith("＝") ? norm(x.n) === norm(w.slice(1)) : norm(x.n).includes(norm(w))) && !(x.id && [...((P.fx() || {}).sel || []), ...((P.S().pay || {}).sel || [])].includes(x.id))), j = (cnt[w] = (cnt[w] || 0) + 1) - 1, c = (l[0] && l[0].g ? l[j] : l[0]) || got[0]; c.e.click(); await T.run(0.25); }
        if (ura) { const e = btns(P).find((b) => /^《.*》で出す/.test(b.textContent.trim()) && !norm(b.textContent).includes(norm(want[0]))); if (e) { say(P, `［${e.textContent.trim()}］`); e.click(); } await T.run(0.3); }
        const s1 = P.step(); if (!st && f && f.wait && f.wait.length) return press(P, /^この効果を処理する/), true; if ((s1 && s1 === st) || !s1) { if (!press(P, DEC) && s1) say(P, "　決めるボタンが見つからない " + (process.env.TXT ? JSON.stringify([s1, P.fx().sel, P.fx().evo]) + doc(P).body.textContent.slice(-(+process.env.TXT)) : "") + " {" + btns(P).map((b) => b.textContent.trim().slice(0, 30)).join("|") + "}"); }
        return true;
      }
      if (want.length === 1 && st && st.k === "modes") { const pl = bs.filter((b) => b.textContent.trim() === "＋"), oi = (st.options || []).findIndex((y) => norm(y.text).includes(norm(a))); if (pl.length && pl[oi]) { say(P, `［＋ ${a}］`); pl[oi].click(); q.splice(i, 1); await T.run(0.3); return true; } }
      if (want.length === 1) { const b = bs.find((x) => norm(x.textContent).includes(norm(a))); if (b) { say(P, `［${b.textContent.trim().slice(0, 40)}］`); b.click(); q.splice(i, 1); await T.run(0.3); if (P.step() === st) press(P, DEC); return true; } }
    }
    if (++idle[P.k] < (o.patience || 6)) return true;
    if (P.S().pay && o.opt) { // 支払いの画面：文明を満たすように、選べるマナから払う（o.opt = { payMana: true } の場面だけ）
      const S = P.S(), y = S.pay, k = S.payInfo(y).cost, s = P.st(), c0 = s.cards[y.id].c, c1 = y.mode === "spell" && !/呪文/.test(c0.t) ? (c0.b || []).find((f) => /呪文/.test(f.t || "")) || c0 : c0, cv = (y.reds || []).some((r) => r.free && y.on && y.on[r.key]) ? [] : (y.alt && y.alt.civs) || (c1.c || c0.c || []).filter((v) => v !== "無色");
      const M = P.z().mana.filter((m) => !s.cards[m].tap).concat(S.payView ? S.payView(y).usable.filter((m) => (y.sel || []).includes(m)) : []), cs0 = (m) => (S.mCivs ? S.mCivs(s, m) : s.cards[m].c.c || []), got = [];
      const rec = (i) => { if (i >= cv.length) return true; for (const m of M) if (!got.includes(m) && cs0(m).includes(cv[i])) { got.push(m); if (rec(i + 1)) return true; got.pop(); } return false; };
      const ok = rec(0), ch = [...got, ...M.filter((m) => !got.includes(m))].slice(0, Math.max(k, got.length));
      if (!y._qa && P === A && (o.pays || [])[(P.paid || []).length]) { const l = []; for (const w of o.pays[(P.paid || []).length]) { const m = M.find((i) => !l.includes(i) && s.cards[i].n.includes(w)); if (m) l.push(m); } if (l.length === o.pays[(P.paid || []).length].length) ch.splice(0, ch.length, ...l); else say(P, `支払いの指定が合わない（${o.pays[(P.paid || []).length].join()}）`); } // pays：何回目の支払いにどのマナを使うか
      if (!y._qa) { say(P, `支払い《${s.cards[y.id].n}》コスト${k}${ok ? "" : "（文明が足りない）"}`); (P.paid = P.paid || []).push(k); S.setPay({ ...y, chosen: ch, _qa: 1 }); return true; }
      if (press(P, /^実行$/)) { await T.run(0.4); if (P.S().pay) { say(P, "支払えない"); P.S().setPay(null); } return true; }
    } // 画面が落ち着くのを少し待つ（相手の答えを待つ時も）
    idle[P.k] = 0;
    if (st && st.k === "atkwait" && press(P, /の攻撃(する|した)時の効/)) return true;
    if (o.greedy && st && st.k === "top") for (let i = 9; i > 0; i--) if (press(P, new RegExp(`^${i}枚`))) return true;
    if (o.nay) { // 12-30：「〜してもよい」を断る（1 = 最初の窓から、2 = 選ぶ窓は後ろの選択肢を選んでから断る）。tools/qa/decline.mjs
      if (o.nay === 2 && st && st.k === "modes") { const l = doc(P).querySelectorAll("[data-quickask]").flatMap((q) => q.querySelectorAll("[data-opt]")), e = l[l.length - 1]; if (e) { say(P, `後ろ ${e.textContent.trim().slice(0, 60)}`); e.click(); await T.run(0.3); return true; } }
      if (press(P, /^(使わない|選ばない|しない|ブロックしない|宣言しない|引かない|0枚|出さない|唱えない|やめる|置かない)/)) return true;
    }
    if (o.greedy) { // 使えるものは全部使う（tools/qa/smoke.mjs：カードの効果を広く動かす時）
      if (P.S().evo && press(P, /^(重ねずに出す|進化せずに出す)/)) return true; // NEO：進化元を選ぶ窓が重なっている間は、下の画面の「する」を押さない
      if (press(P, /^(する|使う|はい|唱える|召喚|出す|[0-9]+枚まとめて引く|宣言する)/)) return true;
      if (st && st.k === "modes") { const e = doc(P).querySelectorAll("[data-quickask]").flatMap((q) => q.querySelectorAll("[data-opt]"))[0]; if (e) { say(P, `先頭 ${e.textContent.trim().slice(0, 60)}`); e.click(); await T.run(0.3); return true; } } // 12-30：「〜してもよい」の選ぶ窓も、1つ目を使う
      if (cs.length && st) { // 12-30：1度押した物はもう押さない（押し直すと外れる・入れ替わる）
        const g = (gd[P.k] = gd[P.k] && gd[P.k].st === st ? gd[P.k] : { st, i: 0, on: new Set() }), kk = (c) => c.k ?? c.id ?? (c.e.dataset && c.e.dataset.ocand) ?? c.n, k = g.i < 8 ? cs.find((c) => !g.on.has(kk(c))) : null;
        if (k) { g.i++; g.on.add(kk(k)); say(P, `全部 ${k.n}`); k.e.click(); await T.run(0.1); idle[P.k] = 9; return true; } if (press(P, DEC)) return true;
      }
    }
    if (press(P, /^宣言する（[1-9]/)) return true; // S・トリガーなど：書いてなければ全部宣言する（"no"か"/使わない/"で宣言しない）
    if (st && st.k === "modes") { const q = doc(P).querySelectorAll("[data-quickask]")[0], e = q && q.querySelectorAll("[data-opt]")[0]; if (e) { say(P, `先頭 ${e.textContent.trim().slice(0, 60)}`); e.click(); await T.run(0.3); return true; } } // 12-26：1回で決まる窓：答えが書いてなければ、前と同じく1つ目を使う
    if (!P.fx() && (P.st().oppAtk || {}).shA && press(P, /^攻撃を受ける/)) return true; // 12-28：シールドが選ばれた後の「使わない」（城・シールド・セイバーの切りかえ）より先
    if (press(P, /^(攻撃を受ける|この順で|今の並びで|ガチンコ・ジャッジする|攻撃を通す|ダイレクトアタック|おまかせで通す|(残りは)?おまかせ.{0,6}でブレイク|ブレイクせずに進む$|ブレイクする$|確認した|わかった|OK$|この効果を処理する|次へ|使わない|選ばない|しない|引かない|ブロックしない|宣言しない|出さない|唱えない|リンクしない|これで終わり|ブロックする$)/)) return true; // 「ブロックする」：必ずブロックする1体だけの時（はじめから選ばれている。ほかの時は選ぶまで押せない）
    if (st && st.k === "modes" && !bs.some((b) => DEC.test(b.textContent.trim())) && press(P, /^＋$/)) return true;
    if (!st && P.st().atk && press(P, /^攻撃を終える$/)) return true;
    if (st && st.k === "tuck" && !cs.length && press(P, /^置かない$/)) return true;
    if (st && st.k === "gstrike" && press(P, /^対象がいない$/)) return true;
    if (press(P, DEC)) return true;
    if (st && st.k === "draw" && st.n > 1 && !st.may && press(P, /まとめて引く/)) return true;
    if (press(P, /^使う$/)) return true;
    if (cs.length && !(cs[0].n.startsWith("シールド") && (!st || st.k !== "pick"))) { dk[P.k] = dk[P.k] && dk[P.k].st === st && st ? { st, i: dk[P.k].i + 1 } : { st, i: 0 }; const k = cs[dk[P.k].i % cs.length] /* 2枚以上選ぶ時は次の物へ */; say(P, `先頭 ${k.n}`); k.e.click(); await T.run(0.3); press(P, DEC); return true; }
    if (!(st && st.k === "modes") && press(P, /^(する|はい|このまま|払う|支払|マナを|召喚|唱える|使う)/)) return true;
    return false;
  };
  const x = { A, B, T, log, act, card: (n) => { const e = T.P.S[A.k].e; return e.findCard(e.cardsNow(), n); }, find: (P, n, zs = ["hand", "battle", "mana", "grave", "shield", "deck", "hyper"]) => { for (const z of zs) for (const i of P.z()[z] || []) if (norm(P.st().cards[i].n).includes(norm(n))) return i; throw new Error(`${P.k} に ${n} がない`); }, fx: (P, steps, name = "点検", kind = "spell", src = null) => { const S = P.S(); S.queue([S.mkEff(src, name, steps, kind)]); } };
  // 12-28（no-auto-advance）：QA_IDLE=秒 なら、A（人）が選ぶ所で、何も押さずにその秒数だけ待ち、選択が勝手に決まらないかを見る。違った時は「勝手に」と書く
  const IDLE = +process.env.QA_IDLE || 0, idled = new Set();
  const choice = () => {
    const S = A.S(), f = S.fxRef.current, x1 = f && f.steps && f.steps[f.i], oa = A.st().oppAtk, w = S.vsWaitRef && S.vsWaitRef.current;
    const v = [f ? `${f.key}:${f.i}:${(f.sel || []).join()}:${(f.wait || []).length}` : "", x1 ? x1.k : "", S.trigAskRef.current ? "宣言" : "", S.shSh ? `盾:${S.shSh.q}:${(S.shSh.pick || []).join()}` : "", S.nioQ ? "聞:" + S.nioQ.k : "", S.pay ? "払" : "", S.evo ? "進" : "", oa ? `守:${oa.by}:${oa.shq || ""}:${oa.shA || ""}:${(oa.brkIds || []).length}:${oa.blocked || ""}` : "", A.st().atk ? `攻:${(A.st().atk.pick || []).join()}` : "", w ? "待" : "", S.hist.idx].join("/");
    const open = !!((x1 && !["oppwait", "h2wait"].includes(x1.k) && !x1.ordOk) || (f && !x1 && (f.wait || []).length > 1) || S.trigAskRef.current || S.shSh || S.nioQ || S.pay || S.evo || (oa && !oa.shq && !oa.brkIds && oa.blocked == null) || (A.st().atk && !w));
    return open && btns(A).length + cands(A).length > 0 ? v : "";
  };
  const idleSee = async () => {
    const c0 = choice(); if (!c0 || idled.has(c0) || (A.S().vsResultRef.current)) return;
    await T.run(2.5); const c1 = choice(); if (c1 !== c0) return; idled.add(c0);
    const n = A.S().hist.entries.length, at = T.C.now;
    globalThis.__idleN = (globalThis.__idleN || 0) + 1;
    let t = 0; while (t < IDLE && choice() === c0) { await T.run(1); t++; }
    if (choice() !== c0) console.log(`勝手に ${o.q} ${o.t || ""}｜${t + 2.5}秒｜${c0} → ${choice() || "（なし）"}｜${A.S().hist.entries.slice(n).map((e) => e.label).join("／").slice(0, 300)}`);
    void at;
  };
  const settle = async (sec = o.sec || 40) => {
    let still = 0;
    for (let i = 0; i < sec * 5 && still < (o.still || 14) && !(o.max && log.length > o.max); i++) {
      await T.run(0.2);
      if (o.halt) return true;
      if (IDLE) await idleSee();
      for (const P of o.cpu ? [A] : [A, B]) await act(P);
      const over = A.S().vsResultRef.current && B.S().vsResultRef.current; // 勝ち負けが決まったら、残りの処理は待たない
      const free = over || !A.fx() && !A.st().atk && !B.fx() && !B.st().oppAtk && !B.st().atk && !A.st().oppAtk && !A.st().z.use?.length && !(o.opt && o.opt.payMana && (A.S().pay || B.S().pay));
      still = free ? still + 1 : 0;
    }
    return still >= (o.still || 14);
  };
  let stuck = "";
  if (o.ready) await o.ready(x);
  try {
    for (let g of o.go || []) {
      let P = A, O = B; if (typeof g === "string" && g.startsWith("b:")) { P = B; O = A; g = g.slice(2); }
      say(P, "▶ " + (typeof g === "string" ? g : "関数"));
      if (o.hum && g !== o.hum0) P.w.event = { type: "click" }; // 人が押した操作として覚えさせる（ループの1周の手順）
      if (typeof g === "function") await g(x);
      else {
        const [op, ...r] = g.split(" "), n = r.join(" "), S = P.S();
        if (op === "sum" && o.opt && S.payWhy(x.find(P, n), "creature")) say(P, `　払えない：${S.payWhy(x.find(P, n), "creature")}`);
        if (op === "sum") S.useCard(x.find(P, n), "battle", "creature");
        else if (op === "spell") S.useCard(x.find(P, n), "grave", "spell");
        else if (op === "use") { const id = x.find(P, n); if (o.opt) { const w = S.payWhy(id, /クリーチャー/.test(P.st().cards[id].c.t || "") ? "creature" : "spell"); if (w) say(P, `　払えない：${w}`); } S.useAny(id); }
        else if (op === "put") { if (n !== "*") Q[P.k].unshift(n); const id = x.find(P, n, ["hand", "grave", "mana", "deck"]), z = Object.keys(P.z()).find((k) => P.z()[k].includes(id)); x.fx(P, [{ k: "pick", from: z, n: 1, may: false, to: "battle", f: {}, only: [id], cond: "クリーチャー" }]); }
        else if (op === "atk") { const [me, tg] = n.split(" > "); const id = x.find(P, me, ["battle"]); if (S.canAttack && !S.canAttack(id)) { say(P, "　攻撃できない"); continue; } if (tg) S.attack(id, "creature", (S.oppSnap.battle || []).findIndex((y) => y && norm(y.n).includes(norm(tg)))); else S.attack(id, "player"); }
        else if (op === "act") { const [zn, l] = n.split(" > "), id = x.find(P, zn, ["battle"]), a = S.fieldActs(id).find((y) => !l || y.l.includes(l)); if (!a || a.ng) say(P, `　使えない：${a ? a.ng : "その能力がない"}`); else a.go(); } // 場のカードを押した時の能力（ステイ・バーストなど）："act 名 > 能力"
        else if (op === "zuse") { const [zn, tgt] = n.split(" > "), id = x.find(P, zn, ["grave", "mana", "hyper", "battle", "mg"]), z = Object.keys(P.z()).find((k) => P.z()[k].includes(id)), zo = S.zoneOpts(id, z).filter((o) => !tgt || o.title.includes(tgt)); if (!zo.length || S.zoneNg(zo[0], id)) say(P, "　使えない" + (zo.length ? S.zoneNg(zo[0], id) : "")); else { if (o.opt && zo[0].run) say(P, `　使い方：${zo[0].title}`); zo[0].run(); } } // 墓地・マナのカードの「使えます」のボタン
        else if (op === "end") S.endTurn();
        else if (op === "start") S.nextTurn(); // 自分のターンを始める（"end" のあとの "b:start"）
        else if (KILL[op]) { const cn = KILL[op], id = "t" + ++uid; if (n !== "*") Q[P.k].unshift(n); S.change("点検：呪文を手札に", (s) => { const e = T.P.S[P.k].e, c = e.findCard(e.cardsNow(), cn); s.cards[id] = { id, n: c.n, c, up: true, tap: false, under: [] }; s.z.hand.push(id); }); await T.run(0.4); P.S().useCard(id, "grave", "spell", o.opt && P.S().payWhy(id, "spell") ? { cost: 0, label: "点検" } : undefined); }
        else if (op === "wait") await T.run(+n || 1);
        else throw new Error("操作がわからない：" + op);
      }
      P.w.event = undefined;
      if (o.opt) { const m = String((P.w.document.body || {}).textContent || "").match(/《[^》]*》[^《。]{0,20}使えません：(?![^）]*）、)[^。《]{0,60}/); if (m) say(P, `　${m[0]}`); }
      await T.run(0.6);
      if (!(await settle())) { const w = (P) => { const f = P.fx(), st = P.step(); return `${P.k}:${f ? `${f.name}/${st ? st.k : "待"}${(f.wait || []).length}` : "-"}${P.st().atk ? "攻" : ""}${P.st().oppAtk ? "守" : ""}${(P.z().use || []).length ? "使" : ""}`; }; stuck = `${typeof g === "string" ? g : "関数"}（${w(A)} ${w(B)}）`; break; }
      if (o.each) await o.each(x, g);
    }
  } catch (e) { stuck = "例外 " + ((e && e.message) || e); if (process.env.STK) console.log(e.stack); }
  const view = (P) => { const s = P.st(), c = s.cards, z = s.z, nm = (i) => (c[i].tap ? "↷" : "") + c[i].n + ((c[i].under || []).length ? `{${c[i].under.map((u) => c[u].n).join(",")}}` : "") + ((c[i].seal || []).length ? "[封]" : ""); return { b: z.battle.map(nm), h: z.hand.map((i) => c[i].n), m: z.mana.map((i) => (c[i].tap ? "↷" : "") + c[i].n), g: z.grave.map((i) => c[i].n), s: z.shield.map((i) => (c[i].up ? "表" : "") + c[i].n), d: z.deck.map((i) => c[i].n), st: s, L: P.S().hist.entries.slice(h[P.k]).map((e) => e.label) }; };
  const a = view(A), b = view(B); a.has = b.has = null;
  const res = { log, a, b, stuck, left: [...Q.a.map((y) => "A:" + (y.name || y)), ...Q.b.map((y) => "B:" + (y.name || y))], errs: T.P.errs.slice(0, 2).map((e) => e.m || e) };
  try { res.ok = !stuck && !!(o.end ? o.end(a, b, { ...x, log: log.join("\n"), all: [...a.L, ...b.L].join("\n") }) : true); } catch (e) { res.ok = false; res.endErr = e.message; }
  return res;
}
const n1 = (l) => { const m = {}; for (const x of l) m[x] = (m[x] || 0) + 1; return Object.entries(m).map(([k, v]) => (v > 1 ? `${k}×${v}` : k)).join("、"); };
export const brief = (r) => [`　A 場:${n1(r.a.b)}／手:${n1(r.a.h)}／マ:${n1(r.a.m)}／墓:${n1(r.a.g)}／盾:${n1(r.a.s)}／山:${r.a.d.length}`, `　B 場:${n1(r.b.b)}／手:${n1(r.b.h)}／マ:${n1(r.b.m)}／墓:${n1(r.b.g)}／盾:${n1(r.b.s)}／山:${r.b.d.length}`].join("\n");
