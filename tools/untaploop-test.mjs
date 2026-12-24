// 担当 untaploop（2026-12-24）：スコーピオン＋アトランティスのマナアンタップのループ：node tools/untaploop-test.mjs
// ユーザー「最終的に青1マナをタップしてアトランティスのビジョンで手札に戻した状態を最終盤面にするため、最後にタップした状態にする青マナを1枚選択してループを証明する形にしたい」
const LP = await import(new URL("../src/loopFind.js", import.meta.url).href);
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } else console.log("OK", m); };
const D = "創世竜 Drache der'Zen", SC = "轟廻！グランドスラム・スコーピオン", AT = "アトランティスの海幻";
// ユーザーの盤面：創世竜2体・パーリ騎士の心絵・グレートブルーの海幻。手札にスコーピオン・アトランティス。マナ10枚（自然1枚だけアンタップ、ほかはタップ）
const civ = { g1: ["自然"], g2: ["自然"], b1: ["水"], b2: ["水"], f1: ["火"], f2: ["火"], l1: ["光"], l2: ["光"], d1: ["闇"], d2: ["闇"] };
const s = { turn: 7, z: { battle: ["dA", "dB", "pe", "gb"], hand: ["sc", "at"], mana: Object.keys(civ), grave: [], deck: [] }, cards: {} };
s.cards.dA = { n: D, under: [] }; s.cards.dB = { n: D, under: [] }; s.cards.pe = { n: "パーリ騎士の心絵" }; s.cards.gb = { n: "グレートブルーの海幻" };
s.cards.sc = { n: SC, c: { n: SC, c: ["自然"] } }; s.cards.at = { n: AT, c: { n: AT, c: ["水"] } };
Object.keys(civ).forEach((id) => (s.cards[id] = { n: "マナ" + id, tap: id !== "g1" }));
let q = 0;
const snaps = [], labels = [];
const snap = () => snaps.push({ sig: LP.boardSigN(s), lsig: LP.boardSigLoose(s), res: LP.resOf(s), q: ++q, stk: {}, opp: 0, oe: 0 });
const use = (t) => labels.push({ q: q + 0.5, label: t });
const tapOne = (want) => { const id = s.z.mana.find((m) => !s.cards[m].tap && civ[m].includes(want)); s.cards[id].tap = true; };
const untap4 = () => { let n = 0; ["g1", "b1", "b2", "g2", "f1", "f2", "l1", "l2", "d1", "d2"].forEach((m) => { if (n < 4 && s.cards[m].tap) { s.cards[m].tap = false; n++; } }); };
const cycle = () => {
  use(`《${SC}》を使う`); tapOne("自然"); s.z.hand = s.z.hand.filter((x) => x !== "sc"); s.cards.dA.under = ["sc"]; untap4(); snap();
  use(`《${AT}》を使う`); tapOne("水"); s.z.hand = s.z.hand.filter((x) => x !== "at"); s.cards.dA.under = ["sc", "at"];
  s.cards.dA.under = []; s.z.hand.push("sc", "at"); snap(); // シンカパワーで創世竜Aを手札へ → G-NEO：下のスコーピオンとアトランティスが手札へ
};
snap();
cycle();
const r = LP.findCycle(snaps, labels, []);
ok(r && r.untap === 2, `1周でアンタップのマナが増える周をループとして見つける（untap ${r && r.untap}）`);
ok(r && /アンタップしているマナ\+2/.test(LP.cycleText(r)), "1周の結果に「アンタップしているマナ+2」と書く");
const m = LP.manualCycle(snaps[0], snaps[snaps.length - 1], labels, []);
ok(m.untap === 2, "手で区切った1周でも、アンタップの増えた分を数える");
// 候補：最後に手札へ戻ったアトランティスの文明（水）を出せるマナだけ
const cands = LP.untapKeepCands(s.z.mana, (id) => civ[id], ["水"]);
ok(cands.join() === "b1,b2", `最後にタップで残す候補は青マナだけ（${cands.join()}）`);
ok(LP.lastUsedName(labels.map((x) => x.label)) === AT, "1周の最後に使ったカードはアトランティス");
ok(LP.untapKeepCands(s.z.mana, (id) => civ[id], ["無"]).length === 10, "出せるマナがなければ、マナすべてを候補にする");
// 青マナ（b2）を選ぶ → 最終盤面
const tappedBefore = s.z.mana.filter((id) => s.cards[id].tap && id !== "b2").length;
const more = LP.untapMore(tappedBefore, r.untap);
ok(more === Math.ceil(tappedBefore / 2), `残りの周：タップしているほかのマナ${tappedBefore}枚 ÷ 2 ＝ ${more}周`);
LP.untapFinish(s, "b2");
const tapped = s.z.mana.filter((id) => s.cards[id].tap);
ok(tapped.join() === "b2", `最終盤面：選んだ青マナ1枚だけタップ（${tapped.join()}）、ほかのマナはアンタップ`);
ok(s.z.hand.includes("at") && s.z.hand.includes("sc"), "最終盤面：アトランティス（とスコーピオン）は手札");
ok(s.z.battle.length === 4 && !s.cards.dA.under.length, "最終盤面：創世竜2体・心絵・海幻はバトルゾーンのまま");
// ふつうの操作（何も増えない）は知らせない
const s2 = [{ ...snaps[0] }, { ...snaps[0], q: 9 }];
ok(!LP.findCycle(s2, [{ q: 1, label: "《A》を使う" }, { q: 2, label: "《B》を使う" }], []), "増えないくり返しは知らせない（前と同じ）");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
