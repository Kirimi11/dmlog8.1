// 12-28：行き先の枠（splitPlan.js）を、全カードで確かめる道具。node tools/split-all.mjs [--run 番号/組]：--run で、まとめて分ける物を本物の画面で1枚ずつ動かす
import { lines, loadRead } from "./cardidx/lib.mjs";
import { planOf, aheadOf, destOf } from "../src/splitPlan.js";
const lists = (r, out = []) => { if (Array.isArray(r)) { if (r.some((s) => s && typeof s.k === "string")) out.push(r); r.forEach((y) => lists(y, out)); } else if (r && typeof r === "object") for (const k in r) if (k !== "f") lists(r[k], out); return out; };
const plan = new Map(), one = new Set(), restS = new Set(), noDest = new Set(), many = new Set(), alt = new Set();
for (const x of lines(loadRead())) for (const a of lists(x.r)) a.forEach((y, i) => {
  if (!y || y.k !== "pick") return;
  const A = aheadOf(a, i), P = planOf(a, i), first = !(i && a[i - 1] && a[i - 1].k === "pick" && a[i - 1].from === y.from);
  if (y.from === "look") { one.add(x.n); if (!destOf(y)) noDest.add(`${x.n}:${y.to}`); if (A.rest) restS.add(x.n); if (A.next.length) many.add(x.n); if (y.alt) alt.add(x.n); }
  if (P && first && !plan.has(x.n)) plan.set(x.n, { a, i });
});
console.log(`見て選ぶカード ${one.size}枚／残りの行き先が出る ${restS.size}枚／2回以上選ぶ ${many.size}枚／行き先を選べる ${alt.size}枚／まとめて分ける ${plan.size}枚／行き先の名前がない ${noDest.size}：${[...noDest].slice(0, 8).join("、")}`);
const rn = process.argv.indexOf("--run");
if (rn > 0) {
  const [me, all] = process.argv[rn + 1].split("/").map(Number), { two } = await import("./pvp/two.mjs"), T = await two("all" + me), L = [...plan].filter(([n], k) => (process.env.ONLY ? n.includes(process.env.ONLY) : k % all === me));
  await T.start(); const { A, B } = T, q = (s) => A.w.document.querySelectorAll(s); let ok = 0, ng = 0; const skip = [];
  const D = ["ボルシャック・ドリーム・ドラゴン", "フェアリー・ギフト", "天災 デドダム", "予言者クルト", "S.Q.QX／5.S.U.", "“LES”のスパナ", "A・ザラシー", "お宝猫ニャンジロー"];
  for (const [n, { a, i }] of L) {
    let g = a; if (!(i && a.slice(0, i).some((y) => y && y.k === "look")) && a[i].from === "look") g = [{ k: "look", n: 5 }, ...a.slice(i)]; else if (a[i].from === "look") g = a.slice(a.findIndex((y) => y && y.k === "look"));
    const e9 = Math.max(g.findIndex((y) => y && y.k === "rest"), g.findLastIndex((y) => y && y.k === "pick" && y.from === a[i].from)); g = g.slice(0, e9 + 1).filter((y) => y && (y.k === "look" || y.k === "pick" || y.k === "rest"));
    A.set({ battle: ["予言者クルト"], mana: a[i].from === "mana" ? D.slice(0, 5) : 2, hand: a[i].from === "hand" ? D.slice(0, 4) : 1, deck: [...D, ...D, ...D] }); await T.run(1);
    { const id = A.z().battle[0]; A.S().queue([A.S().mkEff(id, n, g.map((y) => (y.k === "look" ? { k: "look", n: typeof y.n === "number" ? y.n : 5 } : y.k === "rest" ? { ...y, src: id } : y)), "creature")]); } await T.run(2);
    if (process.env.DBG) console.log(n, JSON.stringify(g), A.fx() && A.fx().i, A.bs().slice(0, 200)); const N = q("[data-slot]").length; if (!N || !A.step() || A.step().k !== "pick") { skip.push(n); if (A.fx()) A.S().fxStop(); await T.run(1); continue; }
    for (let k = 0; k < 8 && !(A.btn(/^決定$/) && !/まで選べます|好きな/.test(A.txt())); k++) { const e = q('[data-tcard="1"]').find((y) => !y.querySelectorAll("[data-dest]").length); if (!e) break; e.click(); await T.run(0.2); }
    const want = q('[data-slot]').filter((e) => /^s/.test(e.getAttribute("data-slot"))).map((e) => [e.getAttribute("data-slotto"), e.querySelectorAll("[data-slotcard]").length]), z0 = { hand: A.z().hand.length, mana: A.z().mana.length, grave: A.z().grave.length, shield: A.z().shield.length };
    if (!A.click(/^(決定|どれも選ばない)$/)) { ng++; console.log("NG 決定が押せない", n, A.bs().slice(0, 120)); A.S().fxStop(); await T.run(1); continue; }
    await T.run(2.5); for (let k = 0; k < 6 && A.fx(); k++) { if (A.step() && A.step().k === "pick" && !/決めたとおりに動かします/.test(A.txt())) break; A.click(/^今の並び/); B.click(/^(確認した|確認|OK|閉じる)/); await T.run(1.5); }
    const bad = Object.keys(z0).filter((z) => { const w = want.filter(([d]) => d === z).reduce((s, [, c]) => s + c, 0), got = A.z()[z].length - z0[z]; return a[i].from === z ? false : g.some((y) => y.k === "rest" && y.to === z) ? got < w : got !== w; });
    if (bad.length || (A.step() && A.step().k === "pick")) { ng++; console.log("NG", n, JSON.stringify({ want, bad, step: A.step() && { k: A.step().k, to: A.step().to } })); } else ok++;
    if (A.fx()) A.S().fxStop(); await T.run(0.5);
  }
  console.log(`本物の画面で ${ok}枚OK・NG ${ng}・枠が出ず ${skip.length}${skip.length ? "：" + skip.slice(0, 12).join("、") : ""}・例外 ${T.P.errs.length} ${String(T.P.errs[0] || "").slice(0, 200)}`); process.exit(ng ? 1 : 0);
}
