// 担当 sousei：創世竜ループ（src/cpuLoopKit.js）の手順のテスト。盤面を簡単にまねて、kitNext の選んだ順に回すとマナが増え、相手のカードを戻し、上限で止まるか
import { kitNext, kitReady, kitWaitRank, KIT, KIT_CAP } from "../src/cpuLoopKit.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } else console.log("OK", m); };

// 盤面：創世竜（下なし）、マナ：スコーピオン2・トラップ2・アトランティス1・ほか5（ほかの3枚はタップ）、相手のカード3つ
const mk = () => {
  let id = 0;
  const m = [KIT.untap, KIT.untap, KIT.reset, KIT.reset, KIT.bounce, "a", "b", "c", "d", "e"].map((n) => ({ id: ++id, n, tap: ["a", "b", "c"].includes(n) }));
  return { b: [{ id: 99, n: KIT.host, up: true, under: [] }], m, opp: 3, kit: { cycles: 0, bounces: 0 } };
};
const COST = { [KIT.untap]: 3, [KIT.reset]: 1, [KIT.bounce]: 3 };
// 1手をまねる：マナから出す→支払い（アンタップのものから）→下に置く→出た時
const step = (s, x) => {
  const c = s.m.find((y) => y.id === x.id);
  s.m = s.m.filter((y) => y !== c);
  let k = (s.cost || COST)[c.n];
  s.m.forEach((y) => { if (k > 0 && !y.tap) { y.tap = true; k--; } });
  const host = s.b[0];
  host.under.push(c.n);
  host.ids = [...(host.ids || []), c];
  if (c.n === KIT.untap) { let u = 4; s.m.forEach((y) => { if (u > 0 && y.tap) { y.tap = false; u--; } }); }
  if (c.n === KIT.bounce && s.opp > 0) s.opp--;
  if (c.n === KIT.reset) { host.ids.forEach((y) => s.m.push({ ...y, tap: false })); host.ids = []; host.under = []; }
};
{
  const s = mk();
  ok(kitReady(s.b, s.m), "部品がそろっている");
  const free0 = s.m.filter((y) => !y.tap).length;
  let n = 0;
  let stop = null;
  while (n++ < 200) {
    const x = kitNext({ ...s, allowRepeat: true });
    if (!x || x.stop) { stop = x && x.stop; break; }
    if (x.start) { s.kit.lastFree = x.free; s.kit.lastOpp = x.opp; }
    if (x.why === "reset") s.kit.cycles++;
    if (x.why === "bounce") s.kit.bounces++;
    step(s, x);
  }
  const free1 = s.m.filter((y) => !y.tap).length;
  ok(s.kit.cycles >= 3 && stop === "done", `相手のカードがなくなるまで回る（${s.kit.cycles}周、止まった理由 ${stop}）`);
  ok(s.opp === 0 && s.kit.bounces === 3, `相手のカードを3つとも戻す（戻した ${s.kit.bounces}）`);
  ok(free1 >= free0 - 3, `使えるマナはほとんど減らない（${free0}→${free1}。アトランティス3回ぶんを払っても）`);
  ok(s.kit.cycles <= KIT_CAP, "上限より多くは回らない");
  ok(s.b[0].under.length === 0, "最後はトラップで下のカードがマナに戻っている");
}
// 創世竜が2体（タマシードはすべて1で実行できる）：1周ごとに相手のカードを1つ戻し、使えるマナも減らない
{
  const s = mk();
  s.cost = { [KIT.untap]: 1, [KIT.reset]: 1, [KIT.bounce]: 1 };
  s.m.forEach((y) => ["d", "e"].includes(y.n) && (y.tap = true)); // タップしているマナを多めに（アンタップする先）
  const free0 = s.m.filter((y) => !y.tap).length;
  let n = 0;
  let stop = null;
  while (n++ < 200) {
    const x = kitNext({ ...s, allowRepeat: true });
    if (!x || x.stop) { stop = x && x.stop; break; }
    if (x.start) { s.kit.lastFree = x.free; s.kit.lastOpp = x.opp; }
    if (x.why === "reset") s.kit.cycles++;
    if (x.why === "bounce") s.kit.bounces++;
    step(s, x);
  }
  const free1 = s.m.filter((y) => !y.tap).length;
  ok(stop === "done" && s.opp === 0 && s.kit.cycles === 3, `創世竜2体：1周に1つ戻して3周で終わる（${s.kit.cycles}周・${stop}）`);
  ok(free1 > free0, `創世竜2体：使えるマナが増える（${free0}→${free1}）`);
}
// 部品がない：トラップがなければ始めない
{
  const s = mk();
  s.m = s.m.filter((y) => y.n !== KIT.reset);
  ok(kitNext({ ...s, allowRepeat: true }) === null, "トラップがなければループしない");
}
// 下に何もない時はトラップを実行しない（創世竜そのものがマナへ行くので）
{
  const s = mk();
  s.m = s.m.filter((y) => y.n !== KIT.untap && y.n !== KIT.bounce);
  s.b[0].under = [];
  ok(kitNext({ ...s, allowRepeat: true }) === null, "下にカードがない時はトラップを実行しない");
}
// 戻せない相手のカード（戻しても減らない）：1周でやめる
{
  const s = mk();
  s.opp = 1;
  let n = 0, stop = null;
  while (n++ < 200) {
    const x = kitNext({ ...s, allowRepeat: true });
    if (!x || x.stop) { stop = x && x.stop; break; }
    if (x.start) { s.kit.lastFree = x.free; s.kit.lastOpp = x.opp; }
    if (x.why === "reset") s.kit.cycles++;
    const o = s.opp; step(s, x); s.opp = o; // 戻らない
  }
  ok(stop === "noprog" && s.kit.cycles <= 3, `戻せないカードを戻し続けない（${s.kit.cycles}周・${stop}）`);
}
// 誘発の順番：下に置くが先
ok(kitWaitRank({ steps: [{ k: "tuck" }] }) < kitWaitRank({ kind: "creature", steps: [{ k: "pick" }] }), "下に置くのが出た時より先");
console.log(ng ? `NG ${ng}` : "ALL OK");
// 担当 untaploop：創世竜1体につき各ターン1つまでの決まりでは成り立たないので、ふだん（allowRepeat なし）は狙わない
{
  const { kitNext: kn } = await import(new URL("../src/cpuLoopKit.js", import.meta.url).href);
  ok(kn({ b: [{ id: 1, n: "創世竜 Drache der'Zen", under: [] }], m: [{ id: 2, n: "轟廻！グランドスラム・スコーピオン" }, { id: 3, n: "トラップの地版" }], opp: 2 }) === null, "ふだんはトラップの組を狙わない（創世竜1体につき各ターン1つまで）");
}
process.exit(ng ? 1 : 0);

