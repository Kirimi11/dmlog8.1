// 全カード点検 hd：一部だけ自動にならなかったカード（src/fx/hd.js）
import * as E from "../src/effects.js";
import { findCard as F } from "./cpu-cards.mjs";
import { s4Repl, s4CostText } from "../src/fx/s4.js";
import { askCostHD, answerFirstHD, tmpExtraHD, atkKillHD, linkFitHD, raceSetOkHD, exactSetHD, hdRun, ordRecvHD, MANUAL_KEEP, manualBtnHD } from "../src/fx/hd.js";
let ng = 0;
const ok = (c, t) => { if (!c) { ng++; console.log("NG", t); } };
const st = (n, m = "creature") => (E.effectsOf(F(n), m) || {}).steps || [];

// 「それがXなら出す（手札に加える）」は必ず、「〜してもよい」は選べる
ok(["アアルカイト ＜ペガサ.Star＞", "イミッシュ・イツァヤナ", "ボルシャック・モモキングNEX", "ガチャンコ ガチロボ", "れもんきー"].every((n) => st(n).some((x) => x.k === "pick" && x.from === "look" && x.force)), "必ず出す・加える");
ok(st("紅神龍バルガゲイザー", "attack")[0].may === true && st("紅神龍バルガゲイザー", "attack")[1].force, "表向きにするのは任意、出すのは必ず");
ok(!st("D2V2 禁断のギガトロン", "attack").some((x) => x.force), "出してもよい");
ok(!st("クール・ビューティー").some((x) => x.force), "関係ない効果には付けない");

// ライオネル：シールドは相手が選ぶ
{
  const e = s4Repl(F("獅子頂龍 ライオネル")).find((x) => x.cost);
  const s = askCostHD(e.cost, E.parseBody(s4CostText(e.cost)).map((y) => ({ ...y, src: 1 })));
  ok(s.length === 2 && s[0].op === "faAsk" && s[1].faAns && s[1].from === "shield", "ライオネル");
  const ask = { kind: "oppfx", steps: [{ k: "modes", options: [{ text: "1", steps: [{ k: "fxc7", op: "faTell", v: 0 }] }] }] };
  const r = answerFirstHD({ steps: [{ k: "draw" }, { k: "oppwait", sq: "a" }], i: 1, wait: [{ kind: "x", steps: [{ k: "draw" }] }, ask] });
  ok(r && r.steps[1].k === "modes" && r.steps[2].k === "oppwait" && r.wait.length === 1, "相手待ちの間に答える");
  ok(answerFirstHD({ steps: [{ k: "modes" }], i: 0, wait: [ask] }) === null, "選んでいる途中には割り込まない");
}

// お互いのクリーチャー
for (const [n, m] of [["ジョギラスタ・ガンランス", "spell"], ["スキャット・ハンド", "spell"], ["パトファール-P4／サイレント・サイレン", "creature"], ["予言者コーア", "creature"], ["冥土の絆", "spell"], ["暴龍警報", "spell"], ["究極防衛司令 コード777", "spell"], ["ジョギライド・ファイナルフィーバー", "spell"], ["邪桃臨界怒刀脚", "spell"]]) {
  const x = st(n, m)[0];
  ok(x && x.k === "modes" && x.options.some((o) => o.steps[0] && o.steps[0].k === "pick") && x.options.some((o) => o.steps[0] && o.steps[0].k === "oact" && o.steps[0].to === "tmp"), n);
}
ok(st("予言者コーア")[0].options.length === 3 && st("ジョギラスタ・ガンランス", "spell")[0].options.length === 2, "選ばないは「選んでもよい」だけ");
{
  const sc = st("スキャット・ハンド", "spell");
  const o = sc[0].options[1].steps[0];
  ok(sc.length === 1 && o.kws.includes("スレイヤー") && o.atkKill && sc[0].options[0].steps.some((y) => y.op === "a4tw"), "スキャット・ハンドの後半");
  const s = { turn: 5, atkL: [], cards: { 1: { n: "A", c: { r: ["X"] } } } };
  tmpExtraHD(s, [1], { atkKill: true, race: "Y" });
  ok(!atkKillHD(s, 1) && s.cards[1].c.r.includes("Y") && s.cards[1].cp.until === "turn", "種族を足す・攻撃していない");
  s.atkL = [1];
  ok(atkKillHD(s, 1), "攻撃していたら破壊");
  s.turn = 6;
  ok(!atkKillHD(s, 1), "次のターンには残らない");
}
ok(st("自分のクリーチャー") && st("怒号するグリンド・ホーン").length > 0, "他のクリーチャー");

// クール・ビューティー：リンクしているゴッドだけ
{
  const f = st("クール・ビューティー")[0].f;
  const god = { w: "ゴッド" }, evo = { w: "進化" };
  const fit = (g, c) => (g.word || g.type) === c.w;
  ok(linkFitHD(f, god, true, fit) && !linkFitHD(f, god, false, fit) && linkFitHD(f, evo, false, fit) && linkFitHD({}, god, false, fit), "リンク");
}

// 種族選別（公式Q&A 31894・45077）
{
  const c = (...r) => ({ r });
  ok(raceSetOkHD([c("ドラゴンギルド", "メタリカ"), c("ドラゴンギルド", "ムートピア"), c("ドラゴンギルド", "ビートジョッキー")]), "異なる種族がまざる");
  ok(!raceSetOkHD([c("ドリームメイト・ドラゴン"), c("ドリームメイト・ドラゴン")]), "同じ種族だけ");
  ok(raceSetOkHD([c("ドリームメイト・ドラゴン"), c("ドリームメイト")]), "一部分は別の種族");
  ok(!raceSetOkHD([c("A", "B"), c("A", "B"), c("A", "B")]) && raceSetOkHD([c("A", "B"), c("A", "B")]), "割り当て");
  ok(st("偽りの名 13／種族選別", "spell")[1].difRace, "種族選別");
}

// グレイテスト・グレート：ちょうど7
ok(exactSetHD([{ id: 1, cost: 3 }, { id: 2, cost: 5 }, { id: 3, cost: 4 }, { id: 4, cost: 7 }], 7).sort().join() === "1,3", "ちょうど7・多く出す");
ok(exactSetHD([{ id: 1, cost: 3 }, { id: 2, cost: 5 }], 7).length === 0, "作れなければ出さない");

// 絶十・ガード・ビジョン・ハタモチ・チョウハツ
{
  const api = (o) => { const L = { ins: null, act: [], ch: 0 }; return { L, s0: { z: { shield: [1, 2], battle: [], deck: [], look: [] }, cards: { 1: { n: "表", up: true }, 2: { n: "裏" } } }, vs: true, oppSnap: { shield: ["相手の表", null], battle: [{ n: "城", ft: 1 }, { n: "獣" }] }, insert: (s) => ((L.ins = s), []), change: (t, f) => (L.ch++, f({})), place: (s, id, to) => (L.pl = [id, to]), vsOact: (x, by, ix) => L.act.push([x, ix]), flash: () => {}, ...o }; };
  ok(st("堕天ノ黒帝 絶十")[0].op === "hdUp", "絶十");
  const a = api({});
  hdRun({ op: "hdUp" }, a);
  ok(a.L.ins[0].options.map((o) => o.text).join() === "相手の《相手の表》,相手の《城》,選ばない,自分の《表》", "表向きのカードの一覧");
  const b = api({});
  hdRun({ op: "hdUp", end: true, sel: [{ z: "os", i: 0 }, { z: "ob", i: 0 }, { z: "me", i: 1 }] }, b);
  ok(b.L.act.length === 2 && b.L.act[0][1][0] === 0 && b.L.pl[0] === 1, "合計3枚を墓地に");
  const c = api({ peek: () => ["A", "B", "C"] });
  hdRun({ op: "hdOrd" }, c);
  ok(c.L.ins[0].options.length === 6 && !c.L.ins[0].options[0].steps.length, "6とおりの順序");
  const s = { z: { deck: [1, 2, 3, 4] }, cards: { 1: { n: "A" }, 2: { n: "B" }, 3: { n: "C" }, 4: { n: "D" } } };
  ordRecvHD({ ord: [2, 0, 1], ons: ["C", "A", "B"] }, { s0: s, change: (t, f) => f(s) });
  ok(s.z.deck.join() === "3,1,2,4", "並べ替え");
  ordRecvHD({ ord: [1, 0], ons: ["X", "Y"] }, { s0: s, change: (t, f) => f(s) });
  ok(s.z.deck.join() === "3,1,2,4", "山札が変わっていたら何もしない");
  ok(st("ハタモチ・チュリス")[1].op === "hdPayUse", "ハタモチ");
  const d = api({ isCreature: () => true, spellOf: () => null, payable: () => 4 });
  d.s0.z.look = [1];
  d.s0.cards[1].c = {};
  hdRun({ op: "hdPayUse" }, d);
  ok(d.L.ins[0].options.length === 2 && /コスト4/.test(d.L.ins[0].options[0].text), "支払って召喚する");
  ok(/^可能なら攻撃する（相手プレイヤーを/.test(st("チョウハツ・チュリス／ロンゲスト・ウェイ")[0].text), "チョウハツ");
}
// 手動ボタン：自動にできない14枚だけ
ok(MANUAL_KEEP.size === 14 && [...MANUAL_KEEP].every((n) => { const c = F(n); return c && ["creature", "spell", "leave", "brk"].some((m) => /"k":"manual"/.test(JSON.stringify(E.effectsOf(c, m) || {}))); }), "14枚は手で処理する手順が残っている");
ok(manualBtnHD(F("母なるパック"), true) && !manualBtnHD(F("スキャット・ハンド"), true) && manualBtnHD(F("スキャット・ハンド"), false), "ボタンを出すカード");
console.log(ng ? `hd NG ${ng}` : "hd ALL OK");
if (ng) process.exit(1);
