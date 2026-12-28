// 12-25：S・トリガーなどを同時に2つ以上使う時は、まとめて1回で宣言し、相手にも一度に見せてから、好きな順で1つずつ使う（総合ルール 509.5a〜e）
// 人どうし・CPU対戦・一人回しを、ブラウザなしの2画面（tools/pvp/two.mjs）で動かす。使い方：node tools/trigger-declare-test.mjs（ONLY=ことば・V=1）
import { two } from "./pvp/two.mjs";
import { declText, declOf, declCut, declTake } from "../src/strigOrder.js";
let ng = 0, uid = 0, T, A, B; const V = process.env.V, ONLY = process.env.ONLY, F = "予言者クルト";
const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 700)}`); };
{
  const t = declText({ st: ["甲", "乙"], gs: ["乙"] });
  ok(t === "宣言：S・トリガー《甲》《乙》・G・ストライク《乙》", "宣言の記録の字", t);
  ok(JSON.stringify(declOf(t)) === JSON.stringify([{ n: "甲", l: "S・トリガー" }, { n: "乙", l: "S・トリガー" }, { n: "乙", l: "G・ストライク" }]), "記録の字から、宣言したものを読める", declOf(t));
  ok(declOf("宣言：数字「5」") === null && declOf("S・トリガーなどを使わない") === null && declText({}) === "S・トリガーなどを使わない", "ほかの記録と取りちがえない");
  ok(declCut("宣言：S・トリガー《甲》") === null && declCut(t).list.length === 3, "2つ以上の時だけ、まとめて見せる");
  const l = declCut(t).list; ok(declTake(l, "乙", "G・ストライク") && !declTake(l, "乙", "G・ストライク") && l.length === 2, "見せたものは1つずつ減る");
}
const put = (P, o) => P.S().change("点検：盤面を決める", (s) => {
  s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = [];
  for (const [z, v] of Object.entries({ deck: 20, hand: 0, shield: 5, mana: 0, ...o })) for (const n of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) {
    const id = "t" + ++uid, e = T.P.S[P.k].e, c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n);
    s.cards[id] = { id, n, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}) }; s.z[z].push(id);
  }
});
const id = (P, n) => Object.values(P.st().cards).filter((c) => c.n === n && Object.values(P.z()).some((q) => q.includes(c.id))).map((c) => c.id);
const labs = (P, h0) => P.S().hist.entries.slice(h0).map((e) => e.label);
const cut = (P) => P.w.document.querySelectorAll("[data-declcut]")[0];
const YES = /^(攻撃を受ける|おまかせで通す|おまかせでブレイク|攻撃を通す|確認した|わかった|宣言する（|使う（[1-9]|決定(?!（0)|する$)/, NO = /^(使わない|選ばない|しない|ブロックしない)/;
// 宣言の画面が出た回数・中のカードを数えながら進める
const watch = () => { const w = { a: 0, b: 0, big: { a: 0, b: 0 }, small: { a: 0, b: 0 }, was: {}, txt: {} }; w.look = () => { for (const P of [A, B]) { if (!P) continue; const c = cut(P), t = P.w.document.querySelectorAll("[data-trigcut]")[0]; if (c && !w.was[P.k]) { w[P.k]++; w.txt[P.k] = c.textContent; } w.was[P.k] = !!c; if (t && !w.was["t" + P.k]) w.big[P.k]++; w.was["t" + P.k] = !!t; const g = P.w.document.querySelectorAll("[data-bigplay]")[0]; if (g && !w.was["g" + P.k] && !c) w.small[P.k]++; w.was["g" + P.k] = !!g; } }; return w; };
const scene = async (name, o) => {
  if (ONLY && !name.includes(ONLY)) return;
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  T = await two("td" + ++uid, o.cpu ? { cpu: true } : {}); if (!(await T.start())) return ok(false, name, "対戦が始まらない"); ({ A, B } = T);
  put(A, o.A || {}); put(B, o.B || {}); await T.run(3);
  for (let i = 0; i < 12 && (A.fx() || B.fx()); i++) { for (const P of [A, B]) if (P.fx()) P.S().fxStop(); await T.run(0.5); }
  const ha = A.S().hist.entries.length, h0 = B.S().hist.entries.length, w = watch();
  await o.go({ A, B });
  let menu = null, tray = 0, still = 0;
  for (let i = 0; i < (o.sec || 40) * 5; i++) {
    await T.run(0.2); w.look();
    for (const P of o.cpu ? [A] : [A, B]) {
      const f = P.fx(), st = P.step(), tr = P.w.document.querySelectorAll("[data-breaktray]")[0];
      if (P === B && tr && !tray) { tray = +tr.props["data-breaktray"]; if (o.tray) await o.tray({ A, B }); }
      if (f && !f.steps.length && f.wait.length && f.only) { if (P === B && !menu) menu = f.wait.filter((e) => f.only.includes(e.key)).map((e) => e.name); const e = f.wait.find((e) => f.only.includes(e.key) && (!o.first || o.first.includes(e.name))) || f.wait.find((e) => f.only.includes(e.key)); P.S().fxDo && P.w.document.querySelectorAll("[data-opt]").filter((x) => x.getAttribute("data-opt") === String(e.key)).forEach((x) => x.click()); await T.run(0.1); P.click(/^この効果を処理する|^OK$/); continue; }
      if (f && !f.steps.length && f.wait.length && P.click(/^この効果を処理する|^OK$/)) continue;
      const cs = P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand"));
      if (o.evo && P.S().evoNow && (await o.evo({ P }))) continue;
      if (o.step && st && (await o.step({ P, st, f }))) continue;
      if (st && st.k === "pick" && cs.length && !st.upTo) { P.S().fxDo(cs.slice(0, st.n || 1)); continue; }
      if (st && ["oact", "gstrike"].includes(st.k) && P.S().setF && !(f.sel || []).length && P.w.document.querySelectorAll("[data-oppc]").length) { P.S().setF({ ...f, sel: [st.k === "gstrike" ? 0 : 0] }); await T.run(0.2); }
      const b = P.btn(/まとめて引く/) || P.btn(/^おまかせで通す/) || P.btn(YES) || P.btn(NO); if (b) { if (V > 1) console.log("  押す", P.k, b.textContent.trim().slice(0, 60)); b.click(); }
    }
    const idle = !A.fx() && !B.fx() && !A.st().atk && !B.st().oppAtk && !B.btn(/^宣言する/); still = idle ? still + 1 : 0; if (still > 15 && i > 25) break;
  }
  const L = labs(B, h0); if (V > 1) console.log(name, labs(A, ha), L, w, menu);
  ok(still > 15, `${name}：止まらずに終わる`, [A.step(), B.step(), A.bs().slice(0, 200), B.bs().slice(0, 200)]);
  await o.end({ A, B, L, w, menu, tray, uses: L.filter((x) => /^S・トリガー：/.test(x)).map((x) => x.match(/《([^》]+)》/)[1]) });
  ok(!T.P.errs.length, `${name}：エラーなし`, T.P.errs.slice(0, 1));
};
const HAND = "デーモン・ハンド", SURF = "アクア・サーファー／ボイル・チャージャー", TB = process.env.TB || "ボルメテウス・ホワイト・ドラゴン", BR = "サイバー・ブレイン", KIBA = "冥王の牙";
const hit = ({ A }) => A.S().attack(A.z().battle[0], "player");
export const one = (L) => L.filter((x) => declOf(x));
const T3 = "暴龍事変 ガイグレン"; // 点検では、ブレイクする数を盤面の足し算で3にする
const tri = (P) => P.S().change("点検：T・ブレイカー", (s) => { const b = s.z.battle[0]; s.tmp = [...(s.tmp || []), { id: b, text: "点検", turn: s.turn, until: "turn", kws: ["T・ブレイカー"] }]; });
const go3 = async (x) => { tri(x.A); await T.run(1); hit(x); };
for (const cpu of [false, true]) await scene(`${cpu ? "CPU対戦" : "人どうし"}：3枚ブレイクで2枚がS・トリガー`, {
  cpu, A: { battle: [F, F, F] }, B: { shield: [HAND, BR, F] }, first: [BR], go: go3,
  end: ({ A, B, L, w, menu, tray, uses }) => {
    const d = one(L); ok(d.length === 1 && declOf(d[0]).length === 2, "宣言は1回で2枚", d);
    ok(w.a === 1 && /2つ同時に宣言/.test(w.txt.a || ""), "攻撃した側にも、2枚が1つの画面で1回出る", w); ok(w.big.a === 0, "見せたカードの「発動！」をくり返さない", w); ok(w.small.a >= 1, "使った時は、小さく見せる", w);
    ok(uses.length === 2 && L.indexOf(d[0]) < L.findIndex((x) => /^S・トリガー：/.test(x)), "宣言のあとで2枚とも使う", L);
    if (!cpu) { ok(tray === 3 && w.b === 1, "宣言する側の画面も1回", [tray, w]); ok(menu && menu.length === 2 && uses[0] === BR, "使う順を選べる（後ろのカードから）", [menu, uses]); }
    ok(A.names("battle").length === 2 && B.names("hand").length >= 4, "2枚とも効果が処理された", [A.names("battle"), B.names("hand")]);
  },
});
await scene("人どうし：1枚だけのS・トリガーは今までどおり", { A: { battle: [F, F] }, B: { shield: [BR] }, go: hit, end: ({ L, w, menu, uses }) => { ok(one(L).length === 1 && !w.a && !w.b && w.big.a === 1 && w.big.b === 1, "「発動！」が1回", w); ok(!menu && uses.length === 1, "順番は聞かない", [menu, uses]); } });
await scene("人どうし：1枚を「使わない」にする", { A: { battle: [F, F, F] }, B: { shield: [HAND, BR, F] }, go: go3, tray: async ({ B }) => { const b = B.w.document.querySelectorAll("[data-trig]").find((x) => x.getAttribute("data-trig") === "st:" + id(B, HAND)[0]); b.click(); await T.run(0.2); }, end: ({ B, L, uses, w }) => ok(declOf(one(L)[0]).length === 1 && uses.join() === BR && B.names("hand").includes(HAND) && !w.a, "宣言しなかったカードは手札に残る", [L, uses]) });
for (const cpu of [false, true]) await scene(`${cpu ? "CPU対戦" : "人どうし"}：スーパー・S・トリガー2枚（Q&A 42645）`, {
  cpu, A: { battle: [F, F, F] }, B: { shield: [KIBA, KIBA], grave: ["うごめく者ボーン・グール", "うごめく者ボーン・グール"] }, go: go3,
  tray: () => {}, step: async ({ P, st }) => { if (P !== B) return false; if (B.names("grave").includes(KIBA) && !P.once) { P.once = 1; P.S().change("点検：シールドが1つ増えた", (s) => { const x = s.z.deck.shift(); s.z.shield.push(x); s.cards[x].up = false; }); } return false; },
  end: ({ B, L, w, uses }) => { ok(uses.length === 2 && w.a === 1, "2枚とも宣言して使う", [uses, w]); if (!cpu) ok(B.once, "点検：1枚目のあとでシールドを増やした"); ok(B.names("battle").length === 2, "宣言した時に0枚なら、途中でシールドが増えても2枚目のS能力が使える", [B.names("battle"), L]); },
});
await scene("人どうし：S・トリガーとG・ストライク", { A: { battle: [F, F, F] }, B: { shield: [HAND, "フェアリー・Re:ライフ", F] }, go: go3, end: ({ L, w, menu }) => { const d = declOf(one(L)[0]) || []; ok(new Set(d.map((x) => x.l)).size === 2, "両方を1回で宣言する", L); ok(w.a === 1 && menu && menu.length >= 2, "相手に1回で見せ、順番を選べる", [w, menu]); } });
await scene("人どうし：S・トリガーとS・バック", { A: { battle: [F, F, F] }, B: { hand: ["秩序の意志"], shield: [BR, "うごめく者ボーン・グール", F] }, go: go3,
  tray: async ({ B }) => { const b = B.w.document.querySelectorAll("[data-trig]").find((x) => /^sb:/.test(x.getAttribute("data-trig"))); if (b) b.click(); await T.run(0.2); }, step: async ({ st, P }) => { if (st.k !== "sback") return false; const o = P.w.document.querySelectorAll("[data-opt]")[0]; if (!o) return false; o.click(); await T.run(0.3); return P.click(/^決定|^使う$|^呪文側$/) || true; },
  end: ({ B, L, w, menu }) => { const d = declOf(one(L)[0]) || []; ok(d.length === 2 && d.some((x) => x.l === "S・バック") && w.a === 1 && menu && menu.length === 2, "両方を1回で宣言し、順番を選べる", [L, menu, w]); ok(B.names("grave").includes("秩序の意志"), "S・バックの呪文も使い終わる", [L, B.names("grave")]); } });
// ── 公式の順番（12-25 ユーザー「公式通りの正しい処理にして」）：処理の途中で新しく割れたS・トリガーが、必ず先（101.4g・Q&A 49146・49147・40961・40962・42667）
const GATE = "ペテンズ・ゲート", TUNE = "サイバー・チューン", LINK = "スパイラル・ゲート";
const at = (L, re) => L.findIndex((x) => re.test(x));
const useAt = (L, n) => L.findIndex((x) => x.startsWith(`S・トリガー：《${n}`));
const seq = (L, ...xs) => xs.every((x) => x >= 0) && xs.every((x, i) => !i || xs[i - 1] < x);
const eff = (P, steps) => P.S().queue([P.S().mkEff(P.z().battle[0], "点検", steps, "creature")]);
const ownBrk = (n = 1) => ({ k: "all", from: "shield", to: "hand", brk: true, may: false, f: {} }), DRAW = { k: "top", n: 1, up: true, tap: false, to: "mana", may: false };
for (const cpu of [false, true]) {
  const w0 = cpu ? "CPU対戦" : "人どうし";
  await scene(`${w0}：新しく割れた分が先（Q&A 49146）`, { cpu, A: { battle: [F, F] }, B: { shield: [TUNE, GATE, BR, F] }, first: [GATE], go: async ({ A, B }) => { A.S().change("点検：W・ブレイカー", (s) => { s.tmp = [{ id: s.z.battle[0], text: "点検", turn: s.turn, until: "turn", power: 0, kws: ["W・ブレイカー"] }]; }); await T.run(1); hit({ A }); },
    end: ({ L }) => { if (useAt(L, GATE) >= 0 && useAt(L, GATE) < useAt(L, TUNE)) ok(seq(L, useAt(L, GATE), useAt(L, BR), useAt(L, TUNE)), "ゲート → 新しく割れたブレイン → 前に宣言したチューン", L); else ok(cpu && useAt(L, BR) >= 0, "CPUはチューンを先に使った（どちらでもよい）", L); } });
  await scene(`${w0}：自分の効果の途中で割れた分は、効果の続きより先（Q&A 40961）`, { cpu, A: { battle: [F] }, B: { battle: [F], shield: [BR] }, go: ({ B }) => eff(B, [ownBrk(), DRAW]), end: ({ L }) => ok(seq(L, useAt(L, BR), at(L, /マナ/)), "ブレイン → 効果の続き", L) });
  await scene(`${w0}：途中で出たクリーチャーの「出た時」は、効果の続きのあと（Q&A 40962）`, { cpu, A: { battle: [F, F] }, B: { battle: [F], shield: ["終末の時計 ザ・クロック", "アクア・サーファー／ボイル・チャージャー"] }, step: async ({ st, P, f }) => { if (st.k === "modes" && st.face) { P.S().setF({ ...f, sel: [st.options.findIndex((o) => /クリーチャー/.test(o.text))] }); await T.run(0.2); return P.click(/^決定|^この効果を処理する|^OK|^使う/); } return false; }, go: ({ B }) => eff(B, [ownBrk(), DRAW]), end: ({ L }) => { if (V) console.log(L.join(" / ")); ok(seq(L, useAt(L, "アクア"), at(L, /マナ/)) && useAt(L, "終末") >= 0 && useAt(L, "終末") < at(L, /マナ/), "2体とも出してから、効果の続き", L); } });
  await scene(`${w0}：相手の効果で割れた分は、相手の効果の続きより先（Q&A 40961）`, { cpu, A: { battle: [F], shield: [F, F, F] }, B: { battle: [F], shield: [BR] }, go: ({ A }) => { T.t0 = A.S().hist.entries.length; eff(A, [{ k: "oact", who: "all", zone: "shield", n: 9, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: "相手のシールドをすべてブレイクする。" }, DRAW]); }, end: ({ A, B, L }) => { const ta = A.S().hist.entries.slice(T.t0), x = ta.find((e) => /マナ/.test(e.label)), y = B.S().hist.entries.find((e) => /^S・トリガー/.test(e.label)), z = B.S().hist.entries.filter((e) => /引/.test(e.label)).pop(); ok(x && y && y.at < x.at && (!z || z.at <= x.at), "相手のブレイン → 自分の効果の続き", [ta.map((e) => e.label), L, x && x.at, y && y.at]); } });
  await scene(`${w0}：待機中のほかの効果より、相手のS・トリガーが先（Q&A 42667）`, { cpu, A: { battle: [F], shield: 3 }, B: { battle: [F], shield: [BR] }, go: ({ A }) => { T.t0 = A.S().hist.entries.length; A.S().queue([A.S().mkEff(A.z().battle[0], "点検1", [{ k: "oact", who: "all", zone: "shield", n: 9, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: "相手のシールドをすべてブレイクする。" }], "spell"), A.S().mkEff(A.z().battle[0], "点検2", [DRAW], "creature")]); }, end: ({ A, B, L }) => { const ta = A.S().hist.entries.slice(T.t0), x = ta.find((e) => /マナ/.test(e.label)), y = B.S().hist.entries.find((e) => /^S・トリガー/.test(e.label)); ok(x && y && y.at < x.at, "相手のブレイン → 待っていた効果", [ta.map((e) => e.label), L]); } });
}
const KEN = "宝魂剣と獄門盾の決断";
for (const cpu of [false, true]) await scene(`${cpu ? "CPU対戦" : "人どうし"}：相手のS・トリガー → 唱えている途中の呪文の続き → 前に宣言した分（Q&A 49147）`, { cpu, A: { battle: ["ボルシャック・ドラゴン"], shield: [KEN, TUNE] }, B: { shield: [BR, F, F] }, first: [KEN],
  go: ({ A }) => { T.t0 = A.S().hist.entries.length; eff(A, [{ ...ownBrk(), k: "all" }]); },
  step: async ({ st, P, f }) => { if (P === A && st.k === "modes" && !st.face) { P.S().setF({ ...f, sel: [2, 2] }); await T.run(0.2); return P.click(/^決定|^この効果を処理する|^使う|^OK/); } if (P === A && st.k === "oact" && st.zone === "shield") { if (!(f.sel || []).length) { P.S().setF({ ...f, sel: [0] }); await T.run(0.1); } return P.click(/^決定|^ブレイク/); } return false; },
  end: ({ A, B, L }) => { const ta = A.S().hist.entries.slice(T.t0), la = ta.map((e) => e.label), by = B.S().hist.entries.filter((e) => /^S・トリガー：/.test(e.label))[0], tune = ta.find((e) => e.label.startsWith(`S・トリガー：《${TUNE}`)), brks = B.S().hist.entries.filter((e) => e.at >= ta[0].at && e.label.startsWith(`相手の《${KEN}》の効果：シールド`)).slice(0, 2); if (V > 1) console.log(cpu, "時刻", ta.map((e) => [e.at % 1e6, e.label.slice(0, 22)]).join(" "), "｜", B.S().hist.entries.slice(-9).map((e) => [e.at % 1e6, e.label.slice(0, 22)]).join(" ")); ok(by && tune && by.at < tune.at && brks.length === 2 && brks[0].at <= by.at && by.at < brks[1].at && brks[1].at < tune.at, "1回目のブレイク → 相手のブレイン → 2回目のブレイク → チューン", [la, L]); } });
// 3段・4段：相手の返事を待っている効果にも、新しく割れたS・トリガーが割り込む（101.4g・49146・49147）
// 人どうし：A の効果が B のシールドをブレイク → B の決断が A のシールドを1つブレイク → A の決断が B のシールドを1つブレイク → B のブレイン
const deep = async ({ st, P, f }) => {
  if (st.k === "modes" && !st.face) { P.S().setF({ ...f, sel: [2, 2] }); await T.run(0.2); return P.click(/^決定|^この効果を処理する|^使う|^OK/); }
  if (st.k === "oact" && st.zone === "shield" && st.who === "me") { if (!(f.sel || []).length) { P.S().setF({ ...f, sel: [0] }); await T.run(0.1); } return P.click(/^決定|^ブレイク/); }
  return false; };
const BRK1 = { k: "oact", who: "me", zone: "shield", n: 1, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: "相手のシールドを1つブレイクする。" }, BOL = "ボルシャック・ドラゴン";
const evs = ({ A, B }) => [["A", A], ["B", B]].flatMap(([k, P], i) => P.S().hist.entries.slice(T.t0[i]).map((e) => [k, e.at, e.label])).filter((e) => /^S・トリガー：|シールド.*(ブレイク|手札)|マナ|引/.test(e[2])).sort((a, b) => a[1] - b[1]);
const tm = (ev, k, re, n = 0) => (ev.filter((e) => e[0] === k && re.test(e[2]))[n] || [])[1];
const start = ({ A, B }) => { T.t0 = [A.S().hist.entries.length, B.S().hist.entries.length]; };
await scene("人どうし：おたがいのS・トリガーが4段重なる", { A: { battle: [BOL], shield: [KEN, F, F] }, B: { battle: [BOL], shield: [KEN, BR, F] }, sec: 60, step: deep, go: (x) => { start(x); eff(x.A, [BRK1, DRAW]); },
  end: (x) => { const ev = evs(x), l = [tm(ev, "B", /^S・トリガー：《宝/), tm(ev, "A", /^S・トリガー：《宝/), tm(ev, "B", /^S・トリガー：《サイバー・ブレイン/), tm(ev, "B", /^相手の《宝.*シールド/, 1), tm(ev, "A", /^相手の《宝.*シールド/, 1), tm(ev, "A", /マナ/)]; if (V) console.log(ev.map((e) => `${e[1] % 1e6} ${e[0]} ${e[2].slice(0, 50)}`).join("\n")); const ix = (re) => ev.findIndex((e) => e[0] === "A" && e[1] >= l[4] && re.test(e[2])); ok(seq(null, ...l.slice(0, 5)) && l[5] >= l[4] && ix(/^相手の《宝.*シールド/) < ix(/マナ/) /* 2つの知らせが1回の通信でいっしょに届くと、同じ時刻になる */, "B決断 → A決断 → Bブレイン → A決断の2回目 → B決断の2回目 → Aの続き", [l, ev]); } });
for (const cpu of [false, true]) await scene(`${cpu ? "CPU対戦" : "人どうし"}：待っている側のシールドが割れた時の3段`, { cpu, A: { battle: [BOL], shield: [KEN] }, B: { battle: [BOL], shield: [BR, F, F] }, sec: 60, step: deep, go: (x) => { start(x); eff(x.B, [{ ...BRK1, who: "all", n: 9 }, DRAW]); },
  end: (x) => { const ev = evs(x), l = [tm(ev, "A", /^S・トリガー：《宝/), tm(ev, "B", /^S・トリガー：《サイバー・ブレイン/), tm(ev, "B", /^相手の《宝.*シールド/, 1), tm(ev, "B", /マナ/)]; if (V) console.log(ev.map((e) => `${e[1] % 1e6} ${e[0]} ${e[2].slice(0, 50)}`).join("\n")); ok(seq(null, ...l), "A決断 → Bブレイン → A決断の2回目 → Bの続き", [l, ev]); } });
// ── 進化との組み合わせ（12-25 夜の公開）：宣言したS・トリガーが進化クリーチャーの時も、進化元を選んでから、残りの宣言した物を使う
const NEO = "リッチーモア＝アンゴルモア", STAR = "ジョパンダ大佐 ＜ケンジ.Star＞", FAIRY = "ハラグロX☆行っくよー！", BASE = "邪魂のジャシン帝";
const evoStep = async ({ P, n = 1, host = BASE }) => { const e = P.S().evoNow; if (!e) return false; P.evoN = (P.evoN || 0) + 1; P.evoBs = P.bs(); const g = n && [...P.z().battle, ...P.z().grave].find((i) => P.st().cards[i].n === host); P.S().evoPick(g ? [g] : []); await T.run(1); return true; };
const underOf = (P, n) => { const i = P.z().battle.find((x) => P.st().cards[x].n === n); return i ? (P.st().cards[i].under || []).map((u) => P.st().cards[u].n) : null; };
for (const cpu of [false, true]) {
  const w0 = cpu ? "CPU対戦" : "人どうし";
  for (const [n, l] of [[NEO, "NEO進化"], [STAR, "スター進化"]]) await scene(`進化 ${w0}：宣言した2枚のうち1枚が${l}`, { cpu, A: { battle: [F, F, F] }, B: { battle: [BASE], shield: [n, BR, F] }, first: [n], go: async (x) => { x.B.S().change("点検：ブロックしない", (s) => { s.cards[s.z.battle[0]].tap = true; }); await go3(x); },
    evo: ({ P }) => evoStep({ P }), end: ({ B, L, uses, w }) => { ok(one(L).length === 1 && uses.includes(BR) && L.some((x) => x.includes(`《${n}》`) && /から進化/.test(x)) && w.a === 1, "1回の宣言で2枚とも使う", [uses, L]); ok((underOf(B, n) || []).join() === BASE, "場のクリーチャーに重ねて出る", [B.names("battle"), L]); if (!cpu) ok(B.evoN === 1 && !/進化元なしで出す/.test(B.evoBs), "進化元を1回だけ聞く", [B.evoN, B.evoBs]); } });
  await scene(`進化 ${w0}：進化元のないスター進化のS・トリガー`, { cpu, A: { battle: [F, F, F] }, B: { battle: [], shield: [STAR, BR, F] }, first: [STAR], go: go3, evo: ({ P }) => evoStep({ P }), end: ({ B, L, uses }) => { ok(uses.includes(BR), "もう1枚は使える", [uses, L]); ok(!B.names("battle").includes(STAR), "進化元なしでは出ない", [B.names("battle"), L]); } });
}
if (!ONLY || "一人回し".includes(ONLY)) {
  T = await two("td" + ++uid); await T.solo1(); A = T.A; B = null; put(A, { battle: [F], shield: [BR, "スパイラル・ゲート", F] }); await T.run(1); const w = watch(), h0 = A.S().hist.entries.length;
  A.S().queue([A.S().mkEff(A.z().battle[0], "点検", [{ k: "pick", from: "shield", n: 3, upTo: false, may: false, to: "hand", brk: true, f: {}, cond: "点検" }], "point")]); await T.run(1); A.S().fxDo(A.z().shield.slice());
  await T.run(1); ok(A.click(/^宣言する（2枚）$/), "一人回し：2枚まとめて宣言できる", A.bs()); let menu = 0;
  for (let i = 0; i < 60; i++) { await T.run(0.2); w.look(); const f = A.fx(); if (f && !f.steps.length && f.only) { menu++; A.click(/^この効果を処理する|^OK$/); } else A.click(/まとめて引く/) || A.click(YES) || A.click(NO); }
  const L = labs(A, h0); ok(one(L).length === 1 && w.a === 1 && menu === 1 && L.filter((x) => /^S・トリガー：/.test(x)).length === 2 && !A.fx(), "一人回し：1回の宣言のあと、順を選んで2枚とも使い終わる", [L, w, menu]); ok(!T.P.errs.length, "一人回し：エラーなし", T.P.errs[0]);
}
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
