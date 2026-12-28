// 「払えないカードは使えない」（src/SoloPlay.jsx の payPlan・payStop・payWhy）が、正しく払えるのに止めていないかを、全カードで機械で見る（12-29）
//   node tools/qa/scan-pay.mjs base        書かれたコストと文明ちょうどのマナ（とツインパクトの両面）で、止めないか
//   node tools/qa/scan-pay.mjs self        自分のコストを変える文があるカード：条件をそろえた盤面で、軽減の行が1つでも出るか（出ない物を並べる。人が文を見て決める）
//   node tools/qa/scan-pay.mjs ally        場にいる時に、ほかのカードのコストを変える文があるカード：合うカードを手札に並べて、軽減の行が出るか
//   node tools/qa/scan-pay.mjs alt         書かれた別のコスト（[火(3)] など）で使う時の、支払いの画面のコスト・文明が、カードの文と合うか
import fs from "node:fs"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), [, , kind = "base", sh] = process.argv, NP = +(process.env.N || 4);
if (sh == null) {
  const out = await Promise.all(Array.from({ length: NP }, (_, i) => new Promise((ok) => { const p = spawn(process.execPath, [me, kind, String(i)], { stdio: ["ignore", "pipe", "inherit"] }); let t = ""; p.stdout.on("data", (d) => (t += d)); p.on("close", () => ok(t)); })));
  const l = out.join("").split("\n").filter((x) => /^[#=]/.test(x)); console.log(l.filter((x) => x[0] === "#").sort().join("\n")); console.log(`見た数 ${l.filter((x) => x[0] === "=").reduce((n, x) => n + +x.slice(1), 0)}`); process.exit(0);
}
process.env.QA_FLASH = "1";
const { scene } = await import("./lib.mjs"), nz = (s) => String(s || "").normalize("NFKC"), CIV = ["光", "水", "闇", "火", "自然"];
const T = JSON.parse(fs.readFileSync(new URL("../../public/cards-text.json", import.meta.url), "utf8")), C = JSON.parse(fs.readFileSync(new URL("../../public/cards.json", import.meta.url), "utf8"));
const MONO = { 光: "予言者クルト", 水: "アクア・ハルカス", 闇: "解体人形ジェニー", 火: "凶戦士ブレイズ・クロー", 自然: "青銅の鎧" };
let uid = 0, seen = 0;
const put = (x, P, z) => P.S().change("点検", (s) => { for (const k of ["hand", "mana", "battle", "grave", "shield", "hyper"]) if (z[k]) { s.z[k] = z[k].map((o) => { const c = x.card(o.n || o); if (!c) throw new Error("ない：" + (o.n || o)); const id = "p" + ++uid; s.cards[id] = { id, n: c.n, c: o.c || c, up: k === "shield" ? !!o.up : true, tap: !!o.tap, under: [], bt: -5 }; return id; }); } });
const HAND = (c) => !/サイキック|ドラグハート|GR|禁断の|零龍|ドルマゲドン|セル|フォートレス|ウエポン/.test(c.t || "") && +c.k >= 0;
const paying = (cs, k) => { const m = cs.map((v) => MONO[v]); while (m.length < k) m.push(MONO[cs[0] || "光"]); return m; };
async function base(x) {
  const L = C.filter((c) => HAND(c)).filter((_, i) => i % NP === +sh);
  for (const c0 of L) {
    const c = x.card(c0.n); if (!c) continue;
    const isC = (f) => /クリーチャー/.test(f.t || ""), isS = (f) => /呪文/.test(f.t || "");
    const md = (f) => (isS(f) && !isC(f) ? "spell" : "creature"), faces = [[c, md(c)], ...(c.b || []).map((f) => [f, md(f), md(f) === md(c) ? { side: true } : undefined])]; // c.b：ツインパクトのもう片方の面
    for (const [f, mode, al] of faces) {
      const cs = ((f.c && f.c.length ? f.c : c.c) || []).filter((v) => CIV.includes(v)), k = parseInt(f.k ?? c.k, 10); if (!(k > 0)) continue;
      put(x, x.A, { hand: [{ n: c.n }], mana: paying(cs, k) }); seen++;
      const id = x.A.z().hand[0], w = x.A.S().payWhy(id, mode, al);
      if (w) console.log(`#${c.n}【${mode}${k}${cs.join("")}】${w}`);
      if (seen % 400 === 0) await x.T.run(0.1);
    }
  }
}
const RACES = [...new Set(C.flatMap((c) => c.r || []))].sort((a, b) => b.length - a.length);
const COSTRE = /この(クリーチャー|呪文|カード|クロスギア|D2フィールド|フィールド|オーラ|タマシード|城|進化)[^。\n]*コスト[^。\n]*(少な|になる)/;
async function self(x) {
  const L = Object.keys(T).filter((n) => { const c = C.find((y) => y.n === n); return c && HAND(c) && T[n].some((t) => COSTRE.test(nz(t).replace(/\s*[（(](?!\d+[）)])[^）)]*[）)]/g, ""))); }).filter((_, i) => i % NP === +sh);
  const pickR = (r) => C.filter((c) => (c.r || []).some((q) => q.includes(r)) && /^(クリーチャー|NEOクリーチャー)/.test(c.t || "") && !(c.n.includes("／")) && !/コスト|出た時|出す/.test((T[c.n] || []).join())).slice(0, 3).map((c) => c.n);
  for (const n of L) {
    const tx = nz(T[n].join("\n")), li = tx.split("\n").filter((l) => /コスト/.test(l)).join("。"), rs = RACES.filter((r) => li.includes(nz(r))).slice(0, 3).flatMap(pickR), nms = [...li.matchAll(/《([^》]+)》/g)].flatMap((m) => C.filter((c) => nz(c.n).includes(m[1]) && /クリーチャー/.test(c.t || "")).slice(0, 2).map((c) => c.n));
    const five = Object.values(MONO), add = [...rs, ...nms].slice(0, 6), many = [...add, ...five], c = x.card(n), sp = /呪文/.test(c.t || "") && !(c.b || []).length;
    let hit = null;
    for (const v of [0, 1, 2]) {
      const mine = { hand: [{ n }, ...(v === 1 ? [] : many.slice(0, 6))], mana: [...many, ...five, ...five].slice(0, 12), battle: v === 2 ? add.slice(0, 1) : [...many, ...five].slice(0, 9), grave: v === 1 ? [] : [...many, "デーモン・ハンド", "ホーリー・スパーク", "スパイラル・ゲート", ...five], shield: v === 1 ? [] : [...five.slice(0, 4), { n: add[0] || five[0], up: v === 2 }] };
      put(x, x.A, mine); put(x, x.B, { hand: v === 1 ? five : [], mana: [...five, ...five], battle: v === 2 ? [] : [...add.slice(0, 3), ...five], grave: v === 1 ? [] : five, shield: v === 1 ? [] : five }); await x.T.run(0.6);
      const id = x.A.z().hand[0], S = x.A.S(), modes = (c.b || []).length ? ["creature", "spell"] : [sp ? "spell" : "creature"];
      for (const m of modes) { const r = S.redsFor(id, m); if (r.length) hit = r; }
      if (!hit && S.altOptions(id).some((o) => o.s6alt || (o.cpuAlt && o.cpuAlt.alt))) hit = "alt" + v;
      if (hit) break;
    }
    seen++;
    if (!hit || typeof hit === "string") console.log(`#${hit ? "別の払い方だけ" : "軽減なし"}｜${n}｜${li.slice(0, 170)}`);
  }
}
// 場のカードが、ほかのカードのコストを変える文：合いそうなカードを手札に並べて、軽減の行がどれかに出るか
async function ally(x) {
  const RE = /(自分|相手)の[^。\n]*コスト[^。\n]*(少な|多く|になる)/, clean = (t) => nz(t).replace(/\s*[（(](?!\d+[）)])[^）)]*[）)]/g, "");
  const lines = (n) => T[n].flatMap((t) => clean(t).split("\n")).filter((l) => RE.test(l) && !COSTRE.test(l) && !/(出た|出した|唱えた|攻撃する|離れた|破壊された|アンタップした|始め|はじめ|終わり)時?に?[、,]|相手の[^。]*(少な|多く)|このターン、?次|合計/.test(l));
  const L = Object.keys(T).filter((n) => { const c = C.find((y) => y.n === n); return c && !/呪文/.test((c.t || "").slice(0, 3)) && lines(n).length; }).filter((_, i) => i % NP === +sh);
  const inR = (r, re) => C.filter((c) => (!r || (c.r || []).some((q) => q.includes(r))) && re.test(c.t || "") && !c.n.includes("／") && +c.k >= 3 && HAND(c)).sort((a, b) => b.k - a.k);
  const gen = ["サイバー・N・ワールド", "デーモン・ハンド", "ホーリー・スパーク", "ナチュラル・トラップ", "地獄スクラッパー", "聖霊王アルカディアス", "超竜バジュラ", "ボルシャック・ドラゴン", "バジュラズ・ソウル", "凶戦士ブレイズ・クロー", "アクア・サーファー", "青銅の鎧", "解体人形ジェニー", "予言者クルト", "ボルバルザーク・エクス"];
  for (const n of L) {
    const li = lines(n).join("。"), rs = RACES.filter((r) => li.includes(nz(r))).slice(0, 4), five = Object.values(MONO);
    const ty = [/^クリーチャー/, /進化/, /呪文/, /クロスギア/, /フィールド/, /タマシード/, /オーラ/].flatMap((re) => inR(null, re).slice(0, 2).concat(CIV.flatMap((v) => inR(null, re).filter((c) => (c.c || []).join() === v).slice(3, 4)))).map((c) => c.n);
    const nms = [...li.matchAll(/《([^》]+)》/g)].flatMap((m) => C.filter((c) => nz(c.n).includes(m[1]) && HAND(c)).slice(0, 4).map((c) => c.n));
    const word = [...li.matchAll(/「([^」]+)」/g)].flatMap((m) => Object.keys(T).filter((y) => { const c = C.find((z) => z.n === y); return c && HAND(c) && nz(T[y].join()).includes(m[1]); }).slice(0, 4));
    const hand = [...new Set([...rs.flatMap((r) => [...inR(r, /クリーチャー/).slice(0, 4), ...inR(r, /進化/).slice(0, 2), ...inR(r, /./).filter((c) => !/クリーチャー/.test(c.t)).slice(0, 2)].map((c) => c.n)), ...nms, ...word, ...gen, ...ty])].slice(0, 60);
    let hit = false;
    for (const v of [0, 1, 2]) {
      const al = rs.flatMap((r) => inR(r, /^クリーチャー/).slice(-2)).map((c) => c.n).slice(0, 5);
      put(x, x.A, { hand: v === 1 ? hand.slice(0, 1) : hand, mana: [...al, ...five, ...five], battle: [{ n }, ...(v === 2 ? [] : [...al, ...five])], grave: v === 1 ? [] : [...five, "デーモン・ハンド", "ホーリー・スパーク", "スパイラル・ゲート", "ボルシャック・ドラゴン"], shield: v === 1 ? [] : [...five.slice(0, 4), { n: five[0], up: v === 2 }] });
      put(x, x.B, { hand: [], mana: [...five, ...five], battle: v === 2 ? [] : five, grave: five, shield: v === 1 ? [] : five }); await x.T.run(0.6);
      const S = x.A.S(), src = x.A.z().battle[0];
      hit = x.A.z().hand.some((id) => ["creature", "spell"].some((m) => { try { return S.redsFor(id, m).some((r) => r.src === src || String(r.key).includes(src) || String(r.label || "").includes(x.A.st().cards[src].n)); } catch { return false; } }));
      if (hit) break;
    }
    seen++;
    if (!hit) console.log(`#行が出ない｜${n}｜${li.slice(0, 170)}`);
  }
}
// 書かれた別のコスト（[火(3)] など）：使う方法を1つずつ押して、支払いの画面のコスト・文明が、カードの文か、そのカードのもとのコスト・文明と合うか
async function alt(x) {
  const five = Object.values(MONO), rich = Array.from({ length: 7 }, () => five).flat(), BR = /\[(無色|[光水闇火自然\/]+)\s*\((\d+)\)\]/g;
  const L = Object.keys(T).filter((n) => { const c = C.find((y) => y.n === n); return c && T[n].some((t) => nz(t).match(BR)) && (!process.env.ONLY || n.includes(process.env.ONLY)); }).filter((_, i) => i % NP === +sh);
  for (const n of L) {
    const c = x.card(n), tx = nz(T[n].join("\n")), br = [...tx.matchAll(BR)].map((m) => [m[1] === "無色" ? "" : m[1].split("/").sort().join(""), +m[2]]), own = [...(c.b || []), c].map((f) => [(f.c && f.c.length ? f.c : c.c || []).filter((v) => CIV.includes(v)).sort().join(""), +(f.k ?? c.k)]);
    const zs = !HAND(c) ? ["hyper"] : ["hand", ...(/墓地から|リサイクル|フシギバース|ナイトラッシュ|リサイタル|ムゲンクライム/.test(tx) ? ["grave"] : []), ...(/超次元ゾーンから/.test(tx) ? ["hyper"] : []), ...(/マナゾーンから/.test(tx) ? ["mana"] : [])], got = [];
    for (const z of zs) for (const v of [0, 1, 2]) { // 2：引いたカード・タップしている自分のクリーチャー・相手のシールド1つ・相手の超次元ゾーン
      const al = (c.r || []).slice(0, 2).flatMap((r) => C.filter((y) => (y.r || []).includes(r) && /^クリーチャー/.test(y.t) && !y.n.includes("／")).slice(0, 7).map((y) => y.n));
      const set = async () => { const S = x.A.S(); S.clearUI(); S.setF(null); S.pendRef.current.length = 0; const o = { hand: v ? [] : five, mana: rich, battle: v ? [] : [...al, ...five, ...five], grave: [...five, "デーモン・ハンド"], shield: five.slice(v ? 3 : 0), hyper: [] }; o[z] = [n, ...(o[z] || [])]; S.change("点検", (s) => (s.z.hyper = [])); if (v === 2) o.battle = five.map((n) => ({ n, tap: 1 })), (o.shield = five), (o.hand = z === "hand" ? [n] : []); put(x, x.A, o); S.change("点検", (s) => o[z].slice(0, 1).forEach(() => (s.cards[s.z[z][0]] = { ...s.cards[s.z[z][0]], vdT: s.turn }))); put(x, x.B, { battle: v === 1 ? [] : five, mana: five, shield: v === 1 ? [] : v === 2 ? five.slice(0, 1) : five, hyper: v === 2 ? ["時空の英雄アンタッチャブル"] : [] }); await x.T.run(0.3); };
      await set(); const id0 = () => x.A.z()[z][0], os = x.A.S().altOptions(id0()).map((o) => o.title);
      for (const t of os) {
        await set(); const S = x.A.S(), o = S.altOptions(id0()).find((y) => y.title === t); if (!o) continue; globalThis.__fl = [];
        try { S.altRun(id0(), o); } catch (e) { console.log(`#止まった｜${n}｜${t}｜${e.message}`); continue; } await x.T.run(0.3); seen++; x.T.P.errs.length = 0;
        const p = x.A.S().pay; const no = (globalThis.__fl || []).filter((f) => /使えません/.test(f));
        if (no.length) console.log(`#使えない｜${n}｜${t}｜${no[0].slice(0, 120)}`);
        if (!p) { got.push(t); continue; }
        const w = x.A.S().payView(p), civ = w.civs.slice().sort().join(""), fit = [...br, ...own].some(([a, k]) => a === civ && (k === w.base || k === w.cost)), nk = /フシギバース/.test(t) || (/バズレンダ/.test(t) && own.some(([a, k]) => a === civ && br.some(([, q]) => q > 0 && (w.base - k) % q === 0)));
        const same = br.filter(([, q]) => q === w.base); if (!nk && same.length && !same.some(([a]) => a === civ)) console.log(`#文明が違うかも｜${n}｜${t}｜画面 ${civ || "無色"}${w.base}｜文 ${br.map(([a, k]) => (a || "無色") + k).join("・")}`);
        got.push(t); if (!fit && !(nk && (/バズレンダ/.test(t) || br.some(([a]) => a === civ)))) console.log(`#違うかも｜${n}｜${t}｜画面 ${civ || "無色"}${w.base}→${w.cost}｜文 ${br.map(([a, k]) => (a || "無色") + k).join("・")}`);
      }
    }
    if (!got.length) console.log(`#方法が出ない｜${n}｜${(tx.match(/[^\n]{0,30}\[(?:無色|[光水闇火自然\/]+)\s*\(\d+\)\]/) || [""])[0]}`);
  }
}
const r = await scene({ q: 1, opt: { payMana: true }, A: { hand: ["アクア・ハルカス"], mana: 5 }, B: { battle: ["青銅の鎧"] }, go: [async (x) => { await ({ base, self, ally, alt })[kind](x); }], end: () => true });
if (r.ng || r.stuck || r.errs.length || r.endErr) console.log("#エラー " + [r.ng && (r.ng.stack || r.ng), r.stuck, r.errs.slice(0, 3).join("／"), r.endErr].filter(Boolean).join("｜").slice(0, 900));
console.log("=" + seen); process.exit(0);
