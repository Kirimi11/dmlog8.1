// 《アルカディア・スパーク》で決める創世竜のループを、2人の画面で動かす道具（tools/loop-spark-test.mjs から使う）
import { two } from "./two.mjs";
export const SO = "創世竜 Drache der'Zen", SC = "轟廻！グランドスラム・スコーピオン", AT = "アトランティスの海幻", SP = "アルカディア・スパーク", PE = "パーリ騎士の心絵", GB = "グレートブルーの海幻", GN = "フェアリー・ライフ", LI="予言者クルト", WA="アクア・ガード";
const NO = /^(選ばない|置かない|使わない|しない|次へ|どれも選ばない)$/;
export const kit = async (tag, o = {}) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two(tag, { opt: { payMana: true }, ...o }); if (o.solo) { await T.solo1(); T.A.S().change("点検", (s) => void (s.turn = 5)); } else if (!(await T.start())) throw new Error("始まらない");
  const A = T.A, S = () => A.S(), q = (s) => A.w.document.querySelectorAll(s), nm = (i) => A.st().cards[i].n, id = (z, n) => A.z()[z].find((i) => nm(i) === n), un = (i) => (A.st().cards[i].under || []).map(nm);
  const hum = (f) => { A.w.event = { type: "click" }; try { return f(); } finally { A.w.event = undefined; } }, so = () => A.z().battle.filter((i) => nm(i) === SO), freeL = () => A.z().mana.filter((m) => !A.st().cards[m].tap);
  const clk = (re) => { const b = q("button").filter((x) => re.test(x.textContent.trim()) && !x.disabled).pop(); if (b) b.click(); return !!b; };
  const D = process.env.D, dump = (t) => { if (!D) return; const f = A.fx(), x = A.step(); console.log(`  [${t}]`, "場", A.z().battle.map((i) => nm(i).slice(0, 2) + "(" + un(i).map((u) => u.slice(0, 2)) + ")").join(" "), "手", A.names("hand").map((n) => n.slice(0, 4)).join(), "墓", A.names("grave").map((n) => n.slice(0, 3)).join(), "山", A.names("deck").map((n) => n.slice(0, 3)).join(), "free", freeL().length, "|", f && f.name, x && `${x.k}>${x.from || ""}>${x.to || ""}`, "待", f && f.wait.map((e) => e.name.slice(0, 3) + "/" + e.kind).join()); };
  const board = async ({ mana = 12, deck = [GN, GN, GN], hand = [], opp = [], oppDeck = 6, tapped = 0, battle = [], oshield = 5 } = {}) => {
    if (T.B && T.B.set) T.B.set({ battle: opp, hand: 3, mana: 3, deck: oppDeck, shield: oshield }), T.B.S().change("点検：ターン", (s) => void (s.turn = s.turn || 1));
    const M = [LI, WA, GN, WA, LI, GN, GN, WA, GN, GN, GN, GN, GN, GN, GN, GN]; A.set({ battle: [SO, SO, PE, GB, ...battle], hand: [SP, SC, AT, ...hand], mana: M.slice(0, mana), deck, shield: 3 }); await T.run(1);
    if (tapped) S().change("点検：タップ", (s) => s.z.mana.slice(-tapped).forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true })));
    for (let k = 0; k < 4; k++) { await T.run(0.6); if (A.fx() || S().pendRef.current.length) { S().pendRef.current.length = 0; S().setF(null); k = 0; } } S().clearUI(); S().onceRef.current.clear(); await T.run(0.5);
  };
  const civ = (i) => A.st().cards[i].c.c || [];
  const pay = async (n, cost, civs) => { const fr = freeL(), ch = []; for (const c of civs) { const m = fr.find((i) => !ch.includes(i) && civ(i).includes(c)); if (m) ch.push(m); } for (const m of fr) if (ch.length < cost && !ch.includes(m) && !(n === SP && civ(m).includes("自然") && fr.filter((y) => civ(y).includes("自然") && !ch.includes(y)).length <= 1)) ch.push(m); S().setPay({ ...S().pay, chosen: ch.slice(0, cost) }); await T.run(0.4); hum(() => S().payExec(true)); await T.run(1.5); };
  const settle = async (host, aim) => {
    for (let g = 0; g < 60 && A.fx(); g++) {
      const f = A.fx(), x = A.step(), s = A.st();
      if (!x) { const e = f.wait.find((e) => e.name === SO && (() => { const t = e.steps[0].that; return [SC, AT].includes(nm(t)); })()) || f.wait.find((e) => e.kind === "evopower") || f.wait[0]; hum(() => S().fxResolve(e.key)); await T.run(1); dump("始 " + e.name.slice(0, 3) + e.kind); continue; }
      if (x.k === "tuck") { const t = nm(x.that); if ([SC, AT].includes(t)) { const e = [...q("[data-pcand]")].find((y) => y.getAttribute("data-pcand") === host) || [...q("[data-tuckhost]")].find((y) => y.getAttribute("data-tuckhost") === host); e.click(); await T.run(0.3); clk(/^決定$/); } else clk(NO); await T.run(1); }
      else if (x.k === "modes") { const o = [...q("[data-opt]")][0]; if (o) o.click(); await T.run(0.3); clk(/^(決定|OK|この効果)/) || console.log("modes?", A.bs().slice(0, 200)); await T.run(1); }
      else if (x.k === "oact") { const n = ((S().oppSnap || {}).battle || []).length; hum(() => S().fxDo(n ? [0] : [])); await T.run(2.5); }
      else if (x.k === "plsel") { clk(/^自分$/); await T.run(1); }
      else if (x.k === "pick" && x.to === "untap") { const t = A.z().mana.filter((i) => s.cards[i].tap), r = (i) => (civ(i).includes("水") ? 0 : civ(i).includes("自然") ? 2 : 1), l = t.slice().sort((a, b) => r(a) - r(b)); const g1 = t.find((i) => civ(i).includes("自然")); const ids = [...new Set([...(g1 ? [g1] : []), ...l, ...A.z().mana])].slice(0, 4); hum(() => S().fxDo(ids)); await T.run(1); }
      else if (x.k === "pick" && x.from === "battle" && x.to === "hand") { hum(() => S().fxDo([host])); await T.run(1); }
      else if (x.k === "pick" && x.from === "battle" && x.to === "grave") { const i = aim && id("battle", aim); hum(() => (i ? S().fxDo([i]) : clk(NO))); await T.run(1); }
      else if (x.k === "pick" && x.from === "grave") { hum(() => S().fxDo([id("grave", aim)])); await T.run(1); }
      else if (x.k === "pick" && x.from === "look") { if (D) console.log("look", JSON.stringify(x.f), A.names("look")); const i = A.z().look.find((y) => nm(y) === SP); if (i && x.f.notType) hum(() => S().fxDo([i])); else hum(() => S().fxDo([])); await T.run(1); }
      else if (x.k === "rest") { if (T.B) T.B.click(/^確認した/); await T.run(1.5); if (A.step() && A.step().k === "rest") { clk(/今の並びで.*戻す/) || clk(/今の並び/); await T.run(1); if (T.B) T.B.click(/^確認した/); await T.run(0.5); } }
      else if (/wait/.test(x.k)) await T.run(1);
      else { console.log("知らない", JSON.stringify(x).slice(0, 200), A.bs().slice(0, 150)); break; }
      dump("後 " + x.k);
    }
  };
  const use = async (n, cost, civs, mode, host, aim) => { hum(() => S().useCard(id("hand", n), mode === "spell" ? "grave" : "battle", mode)); await T.run(1); await pay(n, cost, civs); dump("使 " + n.slice(0, 4)); await settle(host, aim); };
  const lap = async (h = 0, full = true) => { const host = so()[h], f0 = freeL().length;
    await use(SP, 8, ["光", "水"], "spell", host); await use(SC, 1, ["自然"], "creature", host); await use(AT, 1, ["水"], "creature", host, PE);
    for (let c = 0; c < 9 && (!A.names("hand").includes(SP) || (full && freeL().length < Math.min(f0, A.z().mana.length - 1))); c++) { await use(SC, 1, ["自然"], "creature", host); await use(AT, 1, ["水"], "creature", host, A.names("hand").includes(SP) ? null : GB); } };
  const begin = async () => { const e = q('[aria-label="メニュー"]')[0]; if (e) e.click(); await T.run(0.4); const m = q('[data-menu="loopstart"]')[0]; if (m) m.click(); await T.run(0.4); const w = q("[data-loopnew]")[0]; if (w) { w.click(); await T.run(0.4); } };
  const end = async () => { const b = clk(/^1周終わり$/); await T.run(1); return S().loopHit; };
  return { T, A, B: T.B, S, q, nm, id, un, hum, so, freeL, clk, dump, board, use, lap, begin, end, settle };
};
