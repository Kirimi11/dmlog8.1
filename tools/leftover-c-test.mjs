// 担当 leftover-c：CPUが「どちらのクリーチャーでもよい」効果で、誰のクリーチャーを選ぶかのテスト（node tools/leftover-c-test.mjs）
import fs from "node:fs";
import { eitherPlanC, ownInfoC, eitherMustC, oppLegalC } from "../src/fx/leftoverC.js";
const { effectsOf } = await import(new URL("../src/effects.js", import.meta.url).href);
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const card = (n) => { const c = db.find((x) => x.n === n); return c && tx[n] ? { ...c, e: tx[n].join("\n") } : c; };
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };

// 《アクア・サーファー》の効果は「どちらのクリーチャーでもよい」（either）
const aq = (effectsOf(card("アクア・サーファー")) || {}).steps || [];
eq("アクア・サーファー：どちらでもよい手札に戻す", aq.map((y) => [y.k, y.to, !!y.either, !!y.may]), [["pick", "hand", true, true]]);
const ae = ownInfoC(card("アクア・サーファー"));
eq("アクア・サーファー：出た時がある", ae.cip, true);

// 相手のクリーチャーがいれば、相手のを選ぶ
eq("相手がいる：相手のを戻す", eitherPlanC({ to: "hand", opp: [{ tap: false }], own: [{ id: "a", cip: true, cost: 5, src: true }] }), { who: "opp" });
// 相手がいない・自分には効果のもとしかいない：選ばない（前は自分の《アクア・サーファー》を戻していた）
eq("相手がいない：自分の効果のもとは戻さない", eitherPlanC({ to: "hand", opp: [], own: [{ id: "a", cip: true, cost: 5, src: true }], free: 9, myTurn: true }), { who: "skip" });
// 相手のクリーチャーが条件に合わない：選ばない
eq("相手が条件に合わない：選ばない", eitherPlanC({ to: "hand", opp: [{ tap: false, ok: false }], own: [{ id: "b", cip: false, cost: 2 }], myTurn: true, free: 5 }), { who: "skip" });
// 相手がいない・自分に出た時のクリーチャーがあり、このターンにもう一度出せる：戻して使い直す
eq("マナに置く：下のカードだけが動くもの（stay）が2枚以上ならそれを選ぶ", eitherPlanC({ to: "mana", may: false, opp: [], own: [{ id: "a", src: true, cost: 3 }, { id: "g", bad: true, stay: 3 }], myTurn: true }), { who: "self", id: "g" });
eq("マナに置く：下が1枚なら前と同じ・相手に選べるものがあれば相手", [eitherPlanC({ to: "mana", may: false, opp: [], own: [{ id: "g", bad: true, stay: 1 }], myTurn: true }), eitherPlanC({ to: "mana", opp: [{ tap: false }], own: [{ id: "g", bad: true, stay: 3 }], myTurn: true })], [{ who: "any" }, { who: "opp" }]);
eq("出た時を使い直す", eitherPlanC({ to: "hand", opp: [], own: [{ id: "a", cip: true, cost: 5, src: true }, { id: "b", cip: true, cost: 3 }], free: 3, myTurn: true }), { who: "self", id: "b" });
eq("マナが足りないなら戻さない", eitherPlanC({ to: "hand", opp: [], own: [{ id: "b", cip: true, cost: 3 }], free: 2, myTurn: true }), { who: "skip" });
eq("相手のターンには戻さない", eitherPlanC({ to: "hand", opp: [], own: [{ id: "b", cip: true, cost: 3 }], free: 5, myTurn: false }), { who: "skip" });
eq("GR・進化などは戻さない", eitherPlanC({ to: "hand", opp: [], own: [{ id: "b", cip: true, cost: 3, bad: true }], free: 5, myTurn: true }), { who: "skip" });
// 除去（破壊・マナ・山札・シールド化）：相手がいれば相手、いなければ選ばない（自分のは選ばない）
for (const to of ["grave", "mana", "deck", "shield", "hyper"]) {
  eq(`${to}：相手のを選ぶ`, eitherPlanC({ to, opp: [{ tap: true }], own: [{ id: "b", cost: 3 }] }), { who: "opp" });
  eq(`${to}：相手がいなければ選ばない`, eitherPlanC({ to, opp: [], own: [{ id: "b", cip: true, cost: 3 }], free: 9, myTurn: true }), { who: "skip" });
}
// タップ：相手のアンタップしているもの。タップ済みしかいなければ選ばない
eq("タップ：相手のアンタップ", eitherPlanC({ to: "tap", opp: [{ tap: false }], own: [{ id: "b" }] }), { who: "opp" });
eq("タップ：相手がタップ済みだけ", eitherPlanC({ to: "tap", opp: [{ tap: true }], own: [{ id: "b" }] }), { who: "skip" });
// アンタップ：自分のタップしているもの（コストの大きいもの）。なければ選ばない（相手のは起こさない）
eq("アンタップ：自分のタップ済み", eitherPlanC({ to: "untap", opp: [{ tap: true }], own: [{ id: "a", tap: true, cost: 2 }, { id: "b", tap: true, cost: 6 }, { id: "c", tap: false, cost: 9 }] }), { who: "self", id: "b" });
eq("アンタップ：自分にタップ済みなし", eitherPlanC({ to: "untap", opp: [{ tap: true }], own: [{ id: "c", tap: false }] }), { who: "skip" });
// 選ばなければならない（may でない）：相手がいなければ、ふつうの選び方
eq("必ず選ぶ：相手がいなければふつう", eitherPlanC({ to: "grave", may: false, opp: [], own: [{ id: "b" }] }), { who: "any" });
// ほかの「どちらでもよい」カードも同じ形（either）で読めている
const eitherOf = (n) => { const r = effectsOf(card(n)) || {}; const all = [...(r.steps || []), ...(r.abil || []).flatMap((a) => a.steps || [])]; return all.some((y) => y && y.either); };
for (const n of ["アクア・バウンサー", "オッケーBros.", "レディゴ・カリ・ゲルス", "由緒正しき独弾 パルサー"]) eq(`${n}：どちらでもよい`, eitherOf(n), true);
// 「〜してもよい」「まで」でない「どちらでもよい」効果は必ず選ぶ（may:false）。前はすべて「選ばなくてよい」になっていた
const ei = (n) => { const r = [effectsOf(card(n)), effectsOf(card(n), "spell")]; const out = []; const walk = (o) => { if (o && typeof o === "object") { if (o.either && o.k === "pick") out.push(o); Object.values(o).forEach(walk); } }; walk(r); return out[0] || null; };
const mo = (n) => { const y = ei(n); return y ? [y.to, !!y.may, !!y.upTo] : null; };
eq("アウゼスの天黒筺：破壊は必ず", mo("アウゼスの天黒筺"), ["grave", false, false]);
eq("S級原始 サンマッド：マナに置くは必ず", mo("S級原始 サンマッド"), ["mana", false, false]);
eq("ウェーブ・ランス：手札に戻すは必ず", mo("ウェーブ・ランス"), ["hand", false, false]);
eq("エターナル・スパーク：シールド化は必ず", mo("エターナル・スパーク"), ["shield", false, false]);
eq("カダブランプー：アンタップは必ず", mo("カダブランプー"), ["untap", false, false]);
eq("アクア・サーファー：してもよい", mo("アクア・サーファー"), ["hand", true, false]);
eq("アクア・バウンサー：してよい", mo("アクア・バウンサー"), ["hand", true, false]);
eq("アクア・スナイパー：2体まで", mo("アクア・スナイパー"), ["hand", false, true]);
eq("由緒正しき独弾 パルサー：してもよい", mo("由緒正しき独弾 パルサー"), ["hyper", true, false]);
// 必ず選ぶ効果は、自分か相手に選べるものがあれば「選ばない」で飛ばせない（一人回しでは相手がいないので飛ばせる）
const must = { either: true, may: false, upTo: false };
eq("必ず：自分にある", eitherMustC(must, true, 1, 0), true);
eq("必ず：相手にだけある", eitherMustC(must, true, 0, 2), true);
eq("必ず：どちらにもない", eitherMustC(must, true, 0, 0), false);
eq("必ず：一人回し", eitherMustC(must, false, 1, 1), false);
eq("してもよい", eitherMustC({ ...must, may: true }, true, 1, 1), false);
eq("まで", eitherMustC({ ...must, upTo: true }, true, 1, 1), false);
// 相手の選べるもの：選ばれない（ns・nx）・クリーチャーでない（nc）・条件・タップの条件
const oc = (n) => ({ n, cr: n !== "F" });
const snap = { battle: [{ n: "A", tap: false }, { n: "B", tap: true, ns: 1 }, { n: "F", nc: 1 }, { n: "C", tap: true }, null] };
const legal = (x) => oppLegalC(x, snap, oc, (c) => c.cr, (f, c) => !f.notN || c.n !== f.notN);
eq("相手の選べる数", legal({ f: { type: "クリーチャー" } }), 2);
eq("相手の選べる数（条件）", legal({ f: { type: "クリーチャー", notN: "A" } }), 1);
eq("相手の選べる数（アンタップのもの）", legal({ f: { type: "クリーチャー" }, tapf: "untapped" }), 1);
// CPU：必ず選ぶ・相手に選べるものがない → ふつうの選び方（自分のいちばん価値の低いもの。SoloPlay の ownPickVal）
eq("CPU：必ず・相手なし", eitherPlanC({ to: "grave", may: false, opp: [{ tap: false, ok: false }], own: [{ id: "a" }] }), { who: "any" });
eq("CPU：必ず・相手あり", eitherPlanC({ to: "grave", may: false, opp: [{ tap: false }], own: [{ id: "a" }] }), { who: "opp" });
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
