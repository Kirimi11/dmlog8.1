// 12-25：バトルの決まり（総合ルール 115・701.13）。攻撃によるバトルと、効果によるバトルで、勝った時・負けた時・スレイヤー・バトル中の決まり・待機の順番が同じに働くか
// 使い方：node tools/fight-test.mjs（ONLY=ことば・V=1）
import { fightCalc, slaysBy, fightPri, fightHold, fightFree, bmPack, bmOpen, batWord } from "../src/fx/fight.js";
import { batBusy } from "../src/fx/turnwait.js";
import { scene, ok, split, finish, F } from "./pvp/scene.mjs";
const S = (p, m, slay) => ({ p, m, slay }), j = JSON.stringify;
if (process.env.SHARD == null || process.env.SHARD === "0") {
  const two = (r) => [r.a, r.b].map((x) => (x.win ? "勝" : "負") + (x.dies ? "破" : "") + (x.sl ? "ス" : "") + (x.end ? "後" : "")).join("");
  const T = [
    ["大きい方が勝つ", S(5, {}), S(3, {}), "勝負破"], ["同じなら相打ち", S(5, {}), S(5, {}), "負破負破"],
    ["スレイヤーはバトルの後", S(5, {}), S(3, {}, true), "勝ス負破"], ["すべてのバトルに勝つもスレイヤーで破壊（36220）", S(0, { win: true }), S(9, {}, true), "勝ス負破"],
    ["すべてのバトルに勝つどうしは両方勝ち（33421）", S(1, { win: true }), S(9, { win: true }), "勝勝"],
    ["バトル中破壊されない：負けは負け・スレイヤーでは破壊（39134・45573・36460）", S(1, { immune: true }), S(9, {}, true), "負ス勝"],
    ["攻撃中・いつも破壊されないは、スレイヤーでも残る（42369・36428）", S(1, { immune: true, keep: true }), S(9, {}, true), "負勝"],
    ["相手は破壊されない（36291）", S(9, { foeSafe: true }), S(1, {}, true), "勝ス負"], ["勝ってもバトルの後に破壊", S(9, { selfDie: true }), S(1, {}), "勝後負破"], ["∞", S(1, { inf: true }), S(99, {}), "勝負破"],
  ];
  T.forEach(([n, a, b, w]) => ok(two(fightCalc(a, b)) === w, n, two(fightCalc(a, b))));
  ok(j(fightCalc(S(5, {}), S(0, {}), { zero: true }).a) === j({ win: false, lost: false, dies: false, sl: false, end: false }), "パワー0以下は、バトルの前に破壊");
  { const r = fightCalc(S(1, {}), S(-3, {}, true), { zero: true }); ok(r.a.sl && r.b.dies, "35818：パワー0で先に破壊されても、スレイヤーはバトルの後に働く"); }
  { const r = fightCalc(S(1, {}), S(-1, { immune: true }), { zero: true }); ok(!r.b.dies && r.b.lost && r.a.win, "40644：バトル中破壊されないなら、パワー0以下でも残る"); }
  ok(slaysBy(["自然・光スレイヤー"], { c: ["光"] }, (c) => c.c, () => false) && !slaysBy(["自然・光スレイヤー"], { c: ["闇"] }, (c) => c.c, () => false), "文明スレイヤー");
  const w0 = [{ key: 1 }, { key: 2, decl: 1 }], w = [...fightHold(w0), { key: 3 }, { key: 4, ab: true }, { key: 5, ab: true, abw: true }, { key: 6, kind: "atkend" }], base = (e) => (e.decl ? 3 : 0), o = w.slice().sort((a, b) => fightPri(b, base(b)) - fightPri(a, base(a))).map((e) => e.key);
  ok(o.join() === "3,5,4,6,2,1", "順番：バトルの結果 → バトルの後 → 攻撃の終わり → 前から待っていた物（701.13e）", o); ok(fightFree(fightHold(w0)).every((e) => !e.pb), "バトルの処理が終わったら、元の順番に戻す");
  const m = { bonus: 3000, win: true, immune: false, keep: false, inf: false, foeSafe: false, foeLossSafe: false, selfDie: true, mul: 1 }; ok(j(bmOpen(bmPack(m))) === j(m) && bmPack({ bonus: 0 }) === null, "相手に送る形"); ok(!batWord("バトルゾーンに出す") && batWord("すべてのバトルに勝つ"), "バトルの字");
  ok(batBusy({ key: 9, steps: [{}], wait: [{ key: 3 }] }, [], new Set([9])) && !batBusy({ key: 9, steps: [{}], wait: [{ key: 3, ab: true }] }, [], new Set([9])), "返事は、バトルの結果の誘発が終わってから。「バトルの後」どうしは待ち合わない");
}
const yes = (foe) => async ({ P, st, f, T, A, B }) => {
  if (st.k === "oact" && st.zone === "battle" && st.who === "me") { const l = (P === A ? B : A).names("battle"), i = foe ? l.indexOf(foe) : 0; if (i >= 0 && !(f.sel || []).length) { P.S().setF({ ...f, sel: [i] }); await T.run(0.2); } return P.click(/^決定(?!（0)/); }
  if (st.k === "pick" && !(f.sel || []).length) { const c = P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")); if (c.length) return P.S().fxDo(c.slice(0, st.n || 1)), true; }
  return P.click(/^(する|引く|次へ|.*枚引く)$/);
};
const tapB = async ({ B, T }, i) => { B.S().change("点検：タップ", (s) => { const x = s.z.battle[i]; s.cards[x] = { ...s.cards[x], tap: true }; }); await T.run(2); };
const put = (P, n = 1) => P.S().queue([P.S().mkEff(P.z().battle[0], "点検", [{ k: "pick", from: "hand", n, may: false, to: "battle", f: {}, cond: "点検" }], "creature")]);
const at = (L, ...re) => re.every((r, i) => L.findIndex((x) => r.test(x)) >= 0 && (!i || L.findIndex((x) => re[i - 1].test(x)) < L.findIndex((x) => r.test(x))));
await split(import.meta.url, "バトルの決まり");
const DRA = "ボルシャック・ドラゴン", OU = "王闘竜皇 ボルシャック・ドラゴン", FLG = "“FLG”レフェリー", TAMA = "玉男", KUZU = "屑男";
for (const cpu of [false, true]) {
  const w = cpu ? "CPU対戦" : "人どうし", o = { cpu, sec: 40 };
  await scene(`${w}：効果のバトルに勝った時（46490）`, { ...o, A: { battle: [OU], mana: [DRA, DRA] }, B: { battle: [F, "アクア・ハルカス"] }, step: yes("アクア・ハルカス"), go: ({ A }) => A.S().attack(A.z().battle[0], "player"), end: ({ A, B, L }) => { ok(A.names("battle").length === 2, "マナから出せる", L); ok(B.names("grave").includes("アクア・ハルカス"), "負けた相手は破壊", B.names("grave")); } });
  await scene(`${w}：効果のバトルの順番（49151）`, { ...o, A: { battle: ["ボルシャック・ガラワルド", KUZU] }, B: { battle: [TAMA, F] }, step: yes(TAMA), go: ({ A }) => A.S().attack(A.z().battle[0], "player"), end: ({ A, B, L }) => { ok(at(L, /^バトル：/, /1枚引く/, /玉男》の効果/, /^バトルの後/), "勝った時 → 破壊された時 → スレイヤー", L); ok(A.names("grave").includes("ボルシャック・ガラワルド") && B.names("grave").includes(TAMA) && L.filter((x) => /1枚引く/.test(x)).length === 3, "屑男は2回働く", L); } });
  await scene(`${w}：攻撃のバトルでもスレイヤーは最後（43948）`, { ...o, A: { battle: [DRA, KUZU], hand: 1 }, B: { battle: [F, TAMA] }, step: yes(), go: async (x) => { await tapB(x, 1); x.A.S().attack(x.A.z().battle[0], "creature", 1); }, end: ({ A, L }) => { ok(at(L, /玉男》の効果/, /^バトルの後/), "破壊された時 → スレイヤー", L); ok(A.names("grave").includes(DRA), "スレイヤーで破壊", A.names("grave")); } });
  await scene(`${w}：効果のバトルで、相手の側の「勝った時」（36442）`, { ...o, A: { battle: [FLG], hand: [FLG] }, B: { battle: [OU], mana: ["凶戦士ブレイズ・クロー"] }, step: yes(), go: ({ A }) => put(A), end: ({ A, B, LB }) => { ok(B.names("battle").length === 2, "相手がマナから出す", LB); ok(A.names("grave").length === 1, "負けたこちらは破壊", A.names("grave")); } });
  await scene(`${w}：効果のバトルで、相手の「すべてのバトルに勝つ」`, { ...o, A: { battle: [F], hand: [FLG] }, B: { battle: [F, "切札縫合 零災"] }, step: yes("切札縫合 零災"), go: ({ A }) => put(A), end: ({ A, B, L }) => ok(A.names("grave").length === 1 && B.names("battle").length === 2, "パワー0でも勝つ", L) });
  await scene(`${w}：負けた時、バトルした相手だけを動かす`, { ...o, A: { battle: ["矢毒の面 イロケロ"] }, B: { battle: [F, DRA] }, step: yes(), go: async (x) => { await tapB(x, 1); x.A.S().attack(x.A.z().battle[0], "creature", 1); }, end: ({ B, L }) => ok(B.names("mana").join() === DRA && B.names("battle").join() === F, "選ばずに、バトルした相手がマナへ", [B.names("mana"), L]) });
  await scene(`${w}：守る側の負けた時（32420・32419）`, { ...o, A: { battle: [F, DRA] }, B: { battle: [F, "モック・ザメシュ"] }, step: yes(), go: async (x) => { await tapB(x, 1); x.A.S().attack(x.A.z().battle[1], "creature", 1); }, end: ({ A, L }) => ok(A.names("hand").join() === DRA && A.names("battle").join() === F, "攻撃した相手が手札へ", [A.names("hand"), L]) });
}
await scene("人どうし：1枚の効果で続けてバトル（45543）", { sec: 40, A: { battle: [F, DRA], hand: ["範丸の超人"] }, B: { battle: [F, F, F], shield: 5 }, step: yes(), go: ({ A }) => put(A), end: ({ B, L }) => ok(L.filter((x) => /^バトル：/.test(x)).length === 3 && B.names("battle").length === 0, "3回バトルしてから、勝った時", L) });
await scene("人どうし：前から待っていた「出た時」は、バトルの処理のあと（49150）", { sec: 40, A: { battle: [F], hand: ["炎龍覇 グレンアイラ／「助けて！モルト!!」", KUZU, "アクア・ハルカス"] }, B: { battle: [F, "轟速 ジャ・レッド"] }, step: yes("轟速 ジャ・レッド"), go: ({ A }) => put(A, 3), end: ({ A, L, tl }) => { const g = tl.map((x) => x.tag); ok(g.findIndex((x) => /:slay:/.test(x)) >= 0 && g.findIndex((x) => /:slay:/.test(x)) < g.findIndex((x) => /creature:アクア・ハルカス/.test(x)), "バトルの後まで済ませてから、ほかの「出た時」", g); ok(A.names("grave").some((n) => /グレンアイラ/.test(n)), "スレイヤーで破壊", A.names("grave")); } });
finish();
