// 担当 sousei2：創世竜ループ（ユーザーのループ証明の手順：src/cpuLoopKit.js の kit2Next）のテスト。盤面を簡単にまねて、選んだ順に回すと
// 相手が1周に1枚ずつ引いて山札がなくなるか・自分の山札は減らないか・部品が足りない時は始めないか
import fs from "node:fs";
import { kit2Next, KIT2, kit2Snap, kit2Proven, kit2Times } from "../src/cpuLoopKit.js";
import { effectsOf } from "../src/effects.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } else console.log("OK", m); };
const civ = { [KIT2.spark]: ["光", "水"], [KIT2.untap]: ["自然"], [KIT2.bounce]: ["水"] };
// 初めの盤面（ユーザーの証明）：創世竜2・心絵・海幻、手札にスコーピオン・アトランティス・スパーク、マナ10（8＋自然1はアンタップ、水1はタップ）
const mk = (o = {}) => {
  let id = 100;
  const m = [...Array(8)].map((_, i) => ({ id: ++id, n: "x" + i, tap: false, civ: i % 2 ? ["光"] : ["水"] }));
  m.push({ id: ++id, n: "g", tap: false, civ: ["自然"] }, { id: ++id, n: "w", tap: true, civ: ["水"] });
  const deck = [...Array(o.deck || 24)].map((_, i) => "d" + i);
  return {
    b: [{ id: 1, n: KIT2.host, up: true, under: [] }, { id: 2, n: KIT2.host, up: true, under: [] }, { id: 3, n: KIT2.pearl, up: true, under: [] }, { id: 4, n: KIT2.blue, up: true, under: [] }],
    hand: [{ id: 11, n: KIT2.untap }, { id: 12, n: KIT2.bounce }, { id: 13, n: KIT2.spark }],
    m, grave: [], deck, opp: { deck: o.odeck || 20, cre: o.ocre || 0 }, cost: { [KIT2.untap]: 1, [KIT2.bounce]: 1, [KIT2.spark]: 8, [KIT2.pearl]: 1, [KIT2.blue]: 1 }, kit: { sparks: 0, acts: 0 },
  };
};
// 1手をまねる（支払いはアンタップのもの・文明はなるべく残す）
const pay = (s, n, k) => {
  const need = civ[n] || [];
  const fr = s.m.filter((x) => !x.tap);
  const order = [...fr].sort((a, b) => (need.some((v) => b.civ.includes(v)) ? 1 : 0) - (need.some((v) => a.civ.includes(v)) ? 1 : 0) || (a.civ.includes("自然") ? 1 : 0) - (b.civ.includes("自然") ? 1 : 0));
  order.slice(0, k).forEach((x) => (x.tap = true));
};
const step = (s, x) => {
  const K = s.kit;
  K.acts = (K.acts || 0) + 1;
  s.hand = s.hand.filter((y) => y.id !== x.id);
  pay(s, x.n, s.cost[x.n]);
  if (x.why === "spark") {
    s.grave.push(KIT2.spark);
    if (s.opp.cre) s.opp.cre--; else s.opp.deck--;
    K.sparks = (K.sparks || 0) + 1; K.lastM = x.m; K.looks = 0; K.pure = 0;
    return;
  }
  if (x.why === "untap") {
    K.host = 1;
    s.b[0].under.push(KIT2.untap);
    const pr = (y) => (y.civ.includes("自然") ? 2 : y.civ.includes("水") ? 1 : 0);
    s.m.filter((y) => y.tap).sort((a, b) => pr(b) - pr(a)).slice(0, 4).forEach((y) => (y.tap = false));
    if (s.hand.some((y) => y.n === KIT2.spark)) K.pure = (K.pure || 0) + 1;
    return;
  }
  if (x.why === "bounce") {
    s.b[0].under = [];
    s.hand.push({ id: 11, n: KIT2.untap }, { id: 12, n: KIT2.bounce });
  }
  const aim = x.aim;
  if (aim === "pearl") { s.deck.push(...s.grave); s.grave = []; }
  if (aim === "blue") {
    K.looks = (K.looks || 0) + 1;
    const top = s.deck.splice(0, 3);
    const hit = top.indexOf(KIT2.spark);
    if (hit >= 0) { top.splice(hit, 1); s.hand.push({ id: 13, n: KIT2.spark }); }
    s.deck.push(...top);
  }
};
const run = (s, lim = 3000) => {
  let n = 0;
  let stop = null;
  while (n++ < lim) {
    const x = kit2Next(s);
    if (!x || x.stop) { stop = x && x.stop; break; }
    step(s, x);
  }
  return stop;
};
{
  const s = mk();
  const x0 = kit2Next(s);
  ok(x0 && x0.why === "spark", `はじめはスパーク（${x0 && x0.why}）`);
  const d0 = s.deck.length;
  const stop = run(s);
  ok(s.opp.deck === 0 && stop === "win", `相手の山札がなくなるまで回る（相手の山札 ${s.opp.deck}・止まった理由 ${stop}・スパーク ${s.kit.sparks}回）`);
  ok(s.deck.length === d0, `自分の山札は減らない（${d0}→${s.deck.length}）`);
}
{
  const s = mk({ ocre: 3, odeck: 10 });
  const stop = run(s);
  ok(s.opp.cre === 0 && s.opp.deck === 0 && stop === "win", `相手のクリーチャーを山札に戻してから引かせ切る（クリーチャー ${s.opp.cre}・山札 ${s.opp.deck}・${stop}）`);
}
{
  const s = mk();
  s.m.pop(); s.m.pop(); // マナ8：スパークのあとに続けられない
  ok(kit2Next(s) === null, "マナが10枚より少なければ始めない");
}
{
  const s = mk();
  s.b = s.b.filter((x) => x.id !== 2);
  s.cost = { ...s.cost, [KIT2.untap]: 3, [KIT2.bounce]: 3 };
  ok(kit2Next(s) === null, "創世竜が1体（コスト3ずつ）なら始めない");
}
{
  const s = mk();
  s.b = s.b.filter((x) => x.n !== KIT2.blue);
  run(s);
  ok(s.kit.sparks === 0, `海幻がなく相手のクリーチャーもいなければ唱えない（相手に1枚引かせるだけ。${s.kit.sparks}）`);
  const s2 = mk({ ocre: 2 });
  s2.b = s2.b.filter((x) => x.n !== KIT2.blue);
  run(s2);
  ok(s2.kit.sparks === 1, `海幻がなくても相手のクリーチャーがいれば1回（除去として）で止まる（${s2.kit.sparks}）`);
}
{
  // スパークが山札の上にある・心絵と海幻：海幻で探して手札に加えてから唱える
  const s = mk();
  s.hand = s.hand.filter((x) => x.n !== KIT2.spark);
  s.deck.splice(5, 0, KIT2.spark);
  const x = kit2Next(s);
  ok(x && x.why === "untap" && x.aim === "blue", `山札のスパークは海幻で探しに行く（${x && x.why} ${x && x.aim}）`);
  const stop = run(s);
  ok(stop === "win", `探してから相手の山札がなくなるまで（${stop}）`);
}
{
  // 相手の山札が減らない（止める効果など）：2回目のスパークの前にやめる
  const s = mk();
  const orig = s.opp;
  let n = 0;
  while (n++ < 500) {
    const x = kit2Next(s);
    if (!x || x.stop) { ok(x && x.stop === "noprog" && s.kit.sparks === 1, `相手が減らないならやめる（${x && x.stop}・${s.kit.sparks}回）`); break; }
    step(s, x);
    s.opp = orig; orig.deck = 20;
  }
}
{
  // 心絵が手札（バトルゾーンにない）：スパークのあと残りの自然1枚で心絵を出さず、先にスコーピオンで増やしてから出す
  const s = mk();
  s.b = s.b.filter((x) => x.n !== KIT2.pearl);
  s.hand.push({ id: 14, n: KIT2.pearl });
  const x0 = kit2Next(s);
  step(s, x0);
  const x1 = kit2Next(s);
  ok(x1 && x1.why === "untap", `スパークのあとはスコーピオンが先（${x1 && x1.why}）`);
}
{
  // 担当 sousei3：ループの省略。1周回してスパークの直前の形に戻ったら「証明できた」とし、残りの回数で相手の山札が0になる
  const s = mk({ odeck: 20, ocre: 2 });
  let proof = null;
  let proven = null;
  let n = 0;
  while (n++ < 3000) {
    const x = kit2Next(s);
    if (!x || x.stop) break;
    if (x.why === "spark") {
      const sn = kit2Snap(s);
      if (proof && kit2Proven(proof, sn)) { proven = { sparks: s.kit.sparks, opp: { ...s.opp }, deck: s.deck.length }; break; }
      proof = sn;
    }
    step(s, x);
  }
  ok(proven && proven.sparks === 1, `1周（スパーク1回）で証明できる（${proven && proven.sparks}）`);
  const tm = proven && kit2Times({ ...proven.opp, allCre: proven.opp.cre });
  ok(tm && tm.more === proven.opp.deck + proven.opp.cre && tm.rounds * tm.draw >= tm.more && tm.all === proven.opp.cre > 0, `残りの回数＝相手の山札＋クリーチャー（${JSON.stringify(tm)}）`);
  // 証明のあと宣言せずに最後まで回した結果と同じ：相手の山札0・自分の山札は減らない
  const d1 = s.deck.length;
  run(s);
  ok(s.opp.deck === 0 && s.deck.length >= d1, `回し切った時も相手の山札0（宣言の回数と同じ結果：${s.kit.sparks}回）`);
  ok(s.kit.sparks === proven.sparks + tm.more, `宣言の合計回数＝実際に回した回数（${proven.sparks}+${tm.more}=${s.kit.sparks}）`);
  // 宣言しない形
  ok(!kit2Times({ deck: 10, cre: 1, allCre: 2 }), "選べない相手のクリーチャーがいる時は省略しない");
  ok(!kit2Times({ deck: null, cre: 0 }), "相手の山札の枚数が分からない時は省略しない");
  const t2 = kit2Times({ deck: 90, cre: 0 }, 40);
  ok(t2 && t2.draw === 3 && t2.rounds === 30, `40回より多い時は1回で引く枚数を増やす（${JSON.stringify(t2)}）`);
  const a = kit2Snap(mk());
  const sh = mk();
  sh.deck.pop();
  ok(!kit2Proven(a, { ...kit2Snap(sh), m: a.m - 1 }), "自分の山札が減る周はループにしない");
  ok(!kit2Proven(a, kit2Snap(mk())), "相手が減っていない周はループにしない");
  const sm = mk();
  sm.hand = sm.hand.filter((x) => x.n !== KIT2.untap);
  ok(!kit2Proven(a, { ...kit2Snap(sm), m: a.m - 1 }), "手札の部品がちがう（マナから実行した）周は比べ直す");
  const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
  ok(src.includes("kit2Proven(K.proof, snap)") && src.includes("loopApply({ labels"), "SoloPlay：1周を見せたらループの宣言（相手の画面にも送る）");
  ok(src.includes("!(s0.z.deck.length <= 10 && s0.z.hand.length >= 3) && press(/^1枚引く"), "SoloPlay：山札10枚以下・手札3枚以上なら「N枚まで引く」を引かない（山札切れを防ぐ）");
}
{
  // アルカディア・スパークの1つ目の効果：相手は山札に加えてシャッフルし、1枚引く（選べるクリーチャーがいなくても引く。SoloPlay の「飛ばす」はこの形を飛ばさない）
  const T = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
  const C = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
  const c = { ...C.find((x) => x.n === KIT2.spark), e: (T[KIT2.spark] || [])[0] || "" };
  const md = (effectsOf(c, "spell").steps || []).find((x) => x.k === "modes");
  const o = md && md.options[0] && md.options[0].steps[0];
  ok(o && o.k === "oact" && o.to === "deck" && o.draw === 1 && o.shuf, "スパークの1つ目は「山札に加えてシャッフル・1枚引く」");
  const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
  ok(src.includes('!anyOk && !(x.draw && x.to === "deck")'), "選べるクリーチャーがいなくても、引く効果の手順は飛ばさない");
}
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
