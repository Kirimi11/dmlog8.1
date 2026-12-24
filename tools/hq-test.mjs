// 全カード点検：ユーザーに決めてもらった処理（質問3〜6）のテスト（node tools/hq-test.mjs）
import { effectsOf, selfReductions } from "../src/effects.js";
import * as E from "../src/effects.js";
import { oppUntapHQ, topOffHQ, joMarkHQ, joDueHQ, joCleanHQ, joStepsHQ, colorlessAllHQ, hqRun, marsStepsHQ } from "../src/fx/hq.js";
import { redCountFC } from "../src/fx/fc.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => { const c = findCard(n); if (!c) { ng++; console.log("NG カードがない", n); } return c || {}; };
void effectsOf;
const mk = (battle, z = {}) => { // battle：[[上, 下, 下…]…]
  const s = { turn: 3, z: { battle: [], hand: [], grave: [], mana: [], shield: [], deck: [], ...z }, cards: {} };
  let id = 0;
  for (const st of battle) { const ids = st.map((n) => { id++; s.cards[id] = { n, c: C(n), up: true, tap: false }; return id; }); s.z.battle.push(ids[0]); s.cards[ids[0]].under = ids.slice(1); }
  return s;
};
const place = (keep) => (s, id, to) => { if (keep && keep.includes(id)) return; for (const k in s.z) s.z[k] = s.z[k].filter((x) => x !== id); (s.cards[id].under || []).forEach((u) => s.z[to].push(u)); s.cards[id] = { ...s.cards[id], under: [] }; s.z[to].push(id); };
const JO = "未来王龍 モモキングJO", TOP = "アルカディアス・モモキング", K = "3:me";

// 質問3：お互いのアンタップしたクリーチャーを数える
{
  const a = { battle: [{ n: "A", tap: true }, { n: "B", tap: true }] }, b = { battle: [{ n: "A", tap: false }, { n: "B", tap: true }] };
  const r = oppUntapHQ(null, K, a, b);
  ok(r.ids.length === 1 && oppUntapHQ(r, K, b, { battle: [{ n: "A", tap: false }, { n: "B", tap: false }] }).ids.length === 2, "相手のアンタップも数える");
  ok(oppUntapHQ(r, "4:me", b, b).ids.length === 0, "次のターンは0から");
  for (const n of ["アクア・ツヴァイソード", "ネオ・アルティメット・ドラゴン", "光器カタリナ", "深淵の瘴炉 インシネ＝ロウ", "緑神龍デアラブル・ボルス"]) { const x = selfReductions(C(n)).find((y) => y.k === "fcT"); ok(x && x.by === "untap" && x.red === 2 && redCountFC(x, { z: { battle: [] }, cards: {}, untapT: [] }, 1, { utN: 3 }) === 3, `${n}：お互いの数`); }
  const h = selfReductions(C("熱線と照射の決断")).find((y) => y.k === "fcT"); ok(h && h.by === "untap0" && redCountFC(h, { z: { battle: [] }, cards: {}, untapT: [1, 2] }, 1, { utN: 5 }) === 2, "熱線と照射の決断：ターンのはじめの自分の分だけ");
}
// 質問4：モモキングJO（攻撃のたびに、破壊→アンタップをくり返せる）
{
  const w = (E.evoPowers ? E.evoPowers(C(JO)) : [])[0]; ok(!w || JSON.stringify(w).includes("hqJoMark"), "シンカパワーで印を付ける");
  const s = mk([[TOP, JO]]); s.cards[1].tap = true;
  ok(joMarkHQ(s, 1, K) === 2 && joDueHQ(s, 1, K)[0].n === 1, "1回目の攻撃の終わりに使える");
  topOffHQ(s, 1, { untap: true, place: place() });
  ok(s.z.battle.join() === "2" && !s.cards[2].tap && s.z.grave.join() === "1", "一番上が墓地へ・JO がアンタップして残る");
  s.joT = joCleanHQ(s);
  ok(joDueHQ(s, 2, K)[0].n === 1 && joDueHQ(s, 2, "3:opp").length === 0, "2回目の攻撃の終わりにも使える（このターンだけ）");
  // もう一度進化して攻撃：2回分（公式Q&A 40623）
  s.cards[9] = { n: TOP, c: C(TOP), up: true, tap: true, under: [2] }; s.z.battle = [9];
  joMarkHQ(s, 9, K); ok(joDueHQ(s, 9, K)[0].n === 2, "2回進化したら2回使える");
  // 耐性で一番上が残る（公式Q&A 43746）：重なりはそのまま・アンタップする → 何度でも
  const r = mk([["超轟速 マッハ55", JO], ["ボルシャック・ドラゴン"]]); joMarkHQ(r, 1, K); r.atk = { id: 1 };
  for (let i = 0; i < 3; i++) {
    r.cards[1].tap = true; ok(joDueHQ(r, 1, K)[0].n === 1, `耐性：${i + 1}回目の攻撃の終わり`);
    topOffHQ(r, 1, { untap: true, place: place([1]) });
    ok(r.z.battle.join() === "1,3" && !r.cards[1].tap && r.cards[1].under.join() === "2" && r.atk.id === 1, `耐性：${i + 1}回目もアンタップして残る`);
  }
  // 手順：聞く → 破壊してアンタップ → 1枚引く
  let ins = null; const api = { s0: r, change: (_, f) => f(r), place: place([1]), insert: (x) => ((ins = x), []), flash: () => {}, turnKey: K };
  const y = joStepsHQ(2); r.cards[1].tap = true; hqRun(y[1], api); ok(y[0].k === "ask" && y[1].ig === y[0].g && !r.cards[1].tap && ins[0].k === "draw", "手順");
  // JO が場を離れたら終わり
  const q = mk([[JO]]); joMarkHQ(q, 1, K); place()(q, 1, "hand"); ok(joCleanHQ(q) === null, "離れたら忘れる");
  // 覇帝なき侵略 レッドゾーンF も同じ関数
  const z = mk([["覇帝なき侵略 レッドゾーンF", "轟速 ザ・レッド"]]); topOffHQ(z, 1, { untap: true, place: place() }); ok(z.z.battle.join() === "2", "レッドゾーンF");
}
// 質問5：ディス・アル・マーズ（見た後に選ぶ）
{
  const c = C("飛翔の守護者ディス・アル・マーズ");
  const all = JSON.stringify(["creature", "attack", "sc", "spacecharge"].map((m) => { try { return effectsOf(c, m); } catch { return null; } })) + JSON.stringify(E.scOf ? E.scOf(c) : "");
  void all;
  const t = marsStepsHQ(); ok(t[0].to === "view" && t[1].k === "oshv" && !t[1].grave && t[1].mark && t[2].op === "hqMars", "お互いのを見てから選ぶ");
  const s = mk([["ボルシャック・ドラゴン"]]); s.cards[5] = { n: "青銅の鎧", c: C("青銅の鎧") }; s.z.shield = [5];
  let ins = null; const api = { s0: s, cur: { moved: [5], oshvM: { i: 2, n: "デーモン・ハンド" } }, insert: (x) => ((ins = x), []) };
  hqRun({ op: "hqMars", src: 1 }, api);
  ok(ins[0].options.length === 3 && ins[0].options[0].text.includes("青銅の鎧") && ins[0].options[1].text.includes("デーモン・ハンド") && !ins[0].options[2].steps.length, "見たシールドの名前が出て、どちらも置かないも選べる");
  const sent = []; hqRun({ op: "hqOshDown", i: 2, src: 1 }, { ...api, vsOact: (x, by, ix) => sent.push([x.to, ix]) }); ok(sent[0][0] === "deck" && sent[0][1][0] === 2 && sent[1][0] === "shield", "見たその1枚を山札の下へ・相手は1枚足す");
}
// 質問6：リベルラ（無色のマナだけをすべての文明として扱う）
{
  const s = mk([["偽りの名 リベルラ"]]); for (let i = 10; i < 14; i++) (s.cards[i] = { n: "x", c: C("青銅の鎧"), up: false }), s.z.mana.push(i);
  s.cards[20] = { n: "y", c: C("青銅の鎧"), up: true }; s.z.mana.push(20);
  ok(colorlessAllHQ(s, 10, "spell", []) && colorlessAllHQ(s, 20, "spell", ["無色"]) && !colorlessAllHQ(s, 20, "spell", ["自然"]) && !colorlessAllHQ(s, 10, "creature", []), "裏向き・無色だけ。色のあるマナはそのまま・呪文だけ");
  s.cards[13].up = true; ok(!colorlessAllHQ(s, 10, "spell", []), "裏向きが4枚なければ効かない");
}
console.log(ng ? `NG ${ng}件` : "hq OK");
process.exit(ng ? 1 : 0);
