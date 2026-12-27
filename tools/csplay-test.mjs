// CSに自分でプレイして参加（src/csPlay.js）：組み合わせ・ほかの卓・順位・決勝・3位決定戦・2本先取・時間切れ・途中でやめる・閉じて開く
import { newPlay, putGame, quitPlay, again, decide, gameId, sceneOf, placeText, record, newsText, loadPlay, savePlay, probOf } from "../src/csPlay.js";
import { ruleOf } from "../src/csRules.js";
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const mk = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const C = (n) => [{ n, q: 40 }];
const types = [{ name: "甲", count: 4, cards: C("甲"), h: "a" }, { name: "乙", count: 2, cards: C("乙"), h: "b" }, { name: "丙", count: 1, cards: null, h: "" }, { name: "自分：試作", count: 1, cards: C("自"), h: "z", me: true }];
const mkR = (rule, n = 8) => ruleOf({ players: n, decks: [], rule }, n);
const start = (rule, seed = 3, t = types) => newPlay({ name: "みほん", types: t, prob: () => 0.5, R: mkR(rule, t.reduce((n, x) => n + x.count, 0)), rnd: mk(seed), id: "T" });
// 台本の人：f(ev) → 結果。閉じて開く（保存 → 読む）を毎回はさむ
const play = (e, f, rnd = mk(7)) => {
  let n = 0;
  while (e.phase !== "done" && n++ < 60) {
    savePlay(e);
    e = loadPlay();
    const id = gameId(e), k = e.cur.games.length;
    e = putGame(e, k, f(e), rnd);
    if (gameId(e) === id) throw new Error("進まない");
  }
  return e;
};
const W = { win: true, reason: "direct", turn: 5 }, L = { win: false, reason: "direct", turn: 6 };
const S = { rounds: 3, cut: 2 };
let e = start(S);
ok(e.pl.length === 8 && e.swap === 1 && !e.pl.includes(2) && e.cur.label === "予選1回戦" && e.cur.opp > 0, "8人・リストのない人は、リストのあるデッキに入れ替える");
const sc = sceneOf(e);
ok(sc.cs.id === gameId(e) && sc.first === e.cur.first && sc.job.first === !sc.first && sc.cpuCards.length && !sc.name.includes(sc.cpuName), "対戦の画面に渡す中身（先攻は逆・試合の名前に相手のデッキを出さない）");
let w = play(e, () => W);
ok(w.phase === "done" && placeText(w) === "優勝" && record(w).w === 4 && w.log.map((x) => x.label).join() === "予選1回戦,予選2回戦,予選3回戦,決勝戦", "全部勝てば優勝（予選3回戦＋決勝戦）");
ok(w.S.wins.reduce((a, b) => a + b, 0) === 12 && new Set(w.S.opps[0]).size === 3, "予選は毎回4卓・同じ相手とは当たらない");
let l = play(e, () => L);
ok(l.phase === "done" && l.log.length === 3 && l.place.t === "swiss" && l.place.n >= 7 && l.champ > 0 && l.top.length === 2 && !l.top.includes(0), "全部負ければ予選落ち（残りは計算で終わる）");
const places = Array.from({ length: 40 }, (_, i) => play(start(S, i + 2), (x) => (x.cur.kind === "swiss" ? W : L), mk(i + 50)));
ok(places.every((x) => placeText(x) === "準優勝"), "決勝で負ければ準優勝");
ok(places.every((x) => x.log.every((y) => y.rank === undefined || y.rank >= 1)) && newsText(places[0]).every((t) => t.length > 3), "回戦ごとの順位・ほかの卓の様子");
// 同じ結果を2回入れない
const e1 = putGame(e, 0, W, mk(1));
ok(putGame(e1, 1, W) === e1 && e1.log.length === 1 && gameId(e1) !== gameId(e), "同じ結果は1回だけ入る");
// 準決勝・3位決定戦
const semi = (third) => play(start({ rounds: 3, cut: 4, third }, 5), (x) => (x.cur.label === "準決勝" ? L : W), mk(9));
ok(placeText(semi(false)) === "ベスト4" && placeText(semi(true)) === "3位" && semi(true).log.slice(-1)[0].label === "3位決定戦", "準決勝で負けたらベスト4・3位決定戦ありなら戦う");
// 決勝なし・決勝の人数が半端（不戦勝）
ok(["優勝", "予選2位"].includes(placeText(play(start({ rounds: 3, cut: 1 }), () => W))), "決勝なし");
const c3 = Array.from({ length: 20 }, (_, i) => play(start({ rounds: 3, cut: 3 }, i + 2), () => W, mk(i + 3)));
ok(c3.every((x) => placeText(x) === "優勝") && c3.some((x) => x.log.some((y) => y.label === "準決勝" && y.res === "bye")), "決勝が3人なら、上位は不戦勝");
// 奇数：不戦勝
const od = Array.from({ length: 20 }, (_, i) => play(start({ rounds: 3, cut: 2 }, i + 2, [{ ...types[0], count: 6 }, types[3]]), () => L, mk(i + 3)));
ok(od.some((x) => x.log.some((y) => y.res === "bye")) && od.every((x) => x.phase === "done" && x.log.length === 3), "奇数の時の不戦勝");
// 2敗でやめる
const dr = play(start({ rounds: 5, drop: 2, maxLoss: 1 }), () => L);
ok(dr.log.length === 2 && dr.phase === "done", "2敗でやめる：2敗したら終わり");
// 2本先取
const b3 = start({ ...S, boQ: 3, boL: 3 }, 4);
let g = putGame(b3, 0, L, mk(2));
ok(b3.cur.bo === 3 && g.cur.games.length === 1 && g.cur.first === true && g.log.length === 0 && sceneOf(g).name.includes("2本目"), "2本先取：1本では決まらず、次は負けた方が先攻");
g = putGame(g, 1, W, mk(2));
ok(g.cur.first === false, "2本先取：勝ったら次は後攻");
g = putGame(g, 2, W, mk(2));
ok(g.log[0].res === "win" && g.log[0].sc === "2-1", "2本先取：2勝1敗で勝ち");
ok(putGame(start({ ...S, boQ: 3, next: "random" }, 4), 0, L, () => 0.9).cur.first === false, "次の先攻をランダムにもできる");
// 時間切れ・両方負け
const cur = (o) => ({ kind: "swiss", bo: 1, hi: false, games: [], ...o });
const T = { win: false, draw: true, reason: "time" };
ok(decide(cur({ games: [T] })) === "draw" && decide(cur({ bo: 3, games: [W, T] })) === "win" && decide(cur({ bo: 3, games: [L, T] })) === "lose" && decide(cur({ bo: 3, games: [W, L, T] })) === "draw", "予選の時間切れ：両者負け（2本先取で勝ち越していれば勝ち）");
ok(decide(cur({ kind: "final", games: [{ win: true, reason: "time" }] })) === "win" && decide(cur({ kind: "final", bo: 3, hi: true, games: [W, { win: false, reason: "time" }] })) === "win", "決勝の時間切れ：シールドの多い方・同じ本数なら予選の上位");
ok(decide(cur({ kind: "final", games: [{ win: false, draw: true, reason: "bothdeck" }] })) === null && decide(cur({ games: [{ win: false, draw: true, reason: "bothdeck" }] })) === "draw", "両方の山札切れ：予選は両者負け・決勝はもう1本");
const t1 = putGame(e, 0, T, mk(1));
ok(t1.log[0].res === "draw" && t1.S.losses[0] === 1 && t1.S.losses[e.cur.opp] === 1, "両者負けは2人とも負けに数える");
// 決勝の先攻
const ff = Array.from({ length: 30 }, (_, i) => { let x = start({ ...S, firstF: "rank" }, i + 2); const r = mk(i + 9); while (x.cur && x.cur.kind === "swiss") x = putGame(x, 0, W, r); return x; });
ok(ff.every((x) => x.cur.first === (x.rank.indexOf(0) < x.rank.indexOf(x.cur.opp))), "決勝の先攻は予選の上位");
// 途中でやめる・もう一度
const q = quitPlay(e, mk(4)), q2 = quitPlay(e1, mk(4));
ok(q.phase === "done" && placeText(q) === "途中でやめました" && !q.top.includes(0) && q2.log.length === 1 && q.champ > 0, "途中でやめる：残りは計算で終わり、自分は決勝に出ない");
const qf = quitPlay(ff[0], mk(4));
ok(qf.phase === "done" && placeText(qf) === "準優勝" && qf.champ === ff[0].cur.opp, "決勝戦でやめたら準優勝");
const ag = again(w, mk(8), "U");
ok(ag.phase === "swiss" && ag.log.length === 0 && ag.id === "U" && ag.S.wins.every((x) => x <= 1) && ag.pl.length === 8, "もう一度参加：同じ大会を最初から");
// 相性の強さがほかの卓に効く・こわれた保存
const st = Array.from({ length: 300 }, (_, i) => play(newPlay({ name: "", types, prob: (i2, j) => (i2 === 1 ? 0.95 : j === 1 ? 0.05 : 0.5), R: mkR(S), rnd: mk(i + 2), id: "x" }), () => L, mk(i + 77)));
const by = st.filter((x) => x.pl[x.champ] === 1).length;
ok(by > 200, `ほかの卓は相性どおり（強いデッキの優勝 ${by}/300）`);
ok(probOf([{ h: "a" }, { h: "" }, { h: "b" }], { pairs: { "a|b": { w: 3, l: 0, n: 0 } } }, null)(0, 2) === 0.8 && probOf([{ h: "a" }, { h: "" }], { pairs: {} }, null)(0, 1) === 0.5, "測っていない組は五分");
localStorage.setItem("dmlog_cs_play", "{こわれた");
ok(loadPlay() === null && newPlay({ types: [types[2], types[3]], prob: () => 0.5, R: mkR({}, 2) }) === null, "こわれた保存・相手のリストが1つもない時");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
