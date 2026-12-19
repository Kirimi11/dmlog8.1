// データの読み込み「いまのデータにまとめる」のテスト：node tools/import-merge-test.mjs [CPUの書き出しファイル]
import { readFileSync } from "node:fs";
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const M = await import(new URL("../src/importMerge.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---- 全体のデータ ----
const m = (id, date, opp, res, extra = {}) => ({ id, date, opponent: opp, opponentDeck: "赤単", myDeck: "青黒", tournament: "CS", turnOrder: "first", result: res, note: "", ...extra });
const normal = {
  matches: [m("m1", "2026-12-01T12:00:00.000Z", "Aさん", "win"), m("m2", "2026-11-20T12:00:00.000Z", "Bさん", "lose")],
  deckLists: [{ id: "dl1", name: "青黒", cards: [{ n: "X", q: 4 }], updatedAt: "2026-11-01T00:00:00Z" }, { id: "dl2", name: "共通", cards: [], updatedAt: "2026-11-01T00:00:00Z" }],
  deckProfiles: [{ id: "dp1", deckType: "赤単", finish: "", photos: [{ id: "ph1", dataUrl: "a" }], cards: [] }],
  links: [{ id: "lk1", title: "x", url: "https://a" }],
  tournamentPoints: [{ id: "pt1", tournament: "CS", date: "2026-12-01", points: 3 }],
  externalMetaShares: [{ id: "em1", weekKey: "2026-11-30", deckType: "赤単", percentage: 20 }],
  externalMatchups: [],
  forecastSnapshots: [{ weekKey: "2026-12-07", madeAt: "2026-12-01T00:00:00Z", rows: [] }],
  cardKeywords: ["ドロー"],
  cardKeywordDefs: { 自作: { words: ["a"] } },
  tournamentPhotos: { "CS|2026-12-01": [{ id: "p1", dataUrl: "img1" }] },
  periodOverrides: { "2026-11": { reflected: 1 } },
};
const test = {
  matches: [
    m("m1", "2026-12-01T12:00:00.000Z", "Aさん", "win"), // 同じ id
    m("t9", "2026-11-20T12:00:00.000Z", "Bさん", "lose"), // id はちがうが中身が同じ（コピー）
    m("t1", "2026-12-10T12:00:00.000Z", "テスト相手", "win"),
    m("t2", "2026-12-11T12:00:00.000Z", "テスト相手", "lose"),
  ],
  deckLists: [{ id: "dl1", name: "青黒(新)", cards: [{ n: "X", q: 3 }], updatedAt: "2026-12-01T00:00:00Z" }, { id: "dl9", name: "共通", cards: [] }, { id: "dl3", name: "テスト", cards: [] }],
  deckProfiles: [{ id: "dpX", deckType: "赤単", finish: "速攻", photos: [{ id: "ph2", dataUrl: "b" }], cards: [{ n: "Y", q: 4 }] }, { id: "dp2", deckType: "緑", photos: [] }],
  links: [{ id: "lkX", title: "y", url: "https://a" }, { id: "lk2", title: "z", url: "https://b" }],
  tournamentPoints: [{ id: "ptX", tournament: "CS", date: "2026-12-01", points: 9 }, { id: "pt2", tournament: "テスト大会", date: "2026-12-10", points: 1 }],
  externalMetaShares: [{ id: "emX", weekKey: "2026-11-30", deckType: "緑", percentage: 30 }, { id: "em2", weekKey: "2026-12-07", deckType: "緑", percentage: 10 }],
  externalMatchups: [{ id: "xm1", myDeck: "a", opponentDeck: "b", win: 1, lose: 0, draw: 0 }],
  forecastSnapshots: [{ weekKey: "2026-12-07", madeAt: "2026-12-02T00:00:00Z", rows: [1] }, { weekKey: "2026-12-14", madeAt: "2026-12-09T00:00:00Z", rows: [] }],
  cardKeywords: ["ドロー", "除去"],
  cardKeywordDefs: { 自作: { words: ["b"] }, 別: { words: ["c"] } },
  tournamentPhotos: { "CS|2026-12-01": [{ id: "p1", dataUrl: "img1" }, { id: "p2", dataUrl: "img2" }], "T|1": [{ id: "p3", dataUrl: "img3" }] },
  periodOverrides: { "2026-11": { reflected: 5 }, "2026-12": { excluded: 2 } },
};
const before = clone(normal);
const { data: d, stats } = M.mergeBoardData(normal, test);
ok(JSON.stringify(normal) === JSON.stringify(before), "いまのデータ（元の値）は直接変えない");
const ids = d.matches.map((x) => x.id);
ok(d.matches.length === 4 && ["m1", "m2", "t1", "t2"].every((x) => ids.includes(x)), "対戦記録：両方残る（4件）");
ok(new Set(ids).size === ids.length && !ids.includes("t9"), "対戦記録：同じ id・同じ中身のコピーは1つ");
ok(stats.matches.added === 2 && stats.matches.same === 2, "対戦記録の数え：+2・同じもの2");
ok(ids[0] === "t2" && ids[ids.length - 1] === "m2", "対戦記録：新しい順");
const dl = Object.fromEntries(d.deckLists.map((x) => [x.id, x]));
ok(d.deckLists.length === 3 && dl.dl3 && !dl.dl9, "デッキリスト：足す・同じ名前と中身は1つ");
ok(dl.dl1.name === "青黒(新)", "デッキリスト：同じ id は直した日時が新しい方");
ok(d.deckProfiles.length === 2 && d.deckProfiles[0].id === "dp1" && d.deckProfiles[0].finish === "速攻" && d.deckProfiles[0].photos.length === 2 && d.deckProfiles[0].cards.length === 1, "デッキ図鑑：同じデッキ名は1つ（空いている所と写真を足す）");
ok(d.links.length === 2, "リンク：同じ URL は1つ");
// デッキの「自分で並べた順」（order）：並びだけ違う同じデッキは、新しく保存したほうの並びを残す
{
  const deck = (id, order, at) => ({ id, name: "並び", cards: [{ n: "A", q: 4 }, { n: "B", q: 4 }], ...(order ? { order } : {}), updatedAt: at });
  const run = (cur, inc) => { const r = M.mergeBoardData({ deckLists: [cur] }, { deckLists: [inc] }); return (r.data.deckLists || [cur]); };
  let L = run(deck("o1", ["A", "B"], "2026-12-01T00:00:00Z"), deck("o1", ["B", "A"], "2026-12-05T00:00:00Z"));
  ok(L.length === 1 && JSON.stringify(L[0].order) === '["B","A"]', "並び：同じ id は新しく保存したファイル側の並び");
  L = run(deck("o1", ["A", "B"], "2026-12-09T00:00:00Z"), deck("o1", ["B", "A"], "2026-12-05T00:00:00Z"));
  ok(L.length === 1 && JSON.stringify(L[0].order) === '["A","B"]', "並び：いまの端末のほうが新しければいまの並び");
  L = run(deck("o1", ["A", "B"], "2026-12-01T00:00:00Z"), deck("o2", ["B", "A"], "2026-12-05T00:00:00Z"));
  ok(L.length === 1 && JSON.stringify(L[0].order) === '["B","A"]', "並び：id がちがっても名前とカードが同じなら1つにして、新しいほうの並び");
  L = run(deck("o1", null, "2026-12-01T00:00:00Z"), deck("o1", ["B", "A"], "2026-12-05T00:00:00Z"));
  ok(JSON.stringify(L[0].order) === '["B","A"]', "並び：並びのなかったデッキに、新しいほうの並びが入る");
}
ok(d.tournamentPoints.length === 2 && d.tournamentPoints[0].points === 3, "ポイント：同じ大会・同じ日はいまの方");
ok(d.externalMetaShares.length === 2 && !d.externalMetaShares.some((e) => e.id === "emX"), "環境の割合：いまある週はそのまま、ない週を足す");
ok(d.externalMatchups.length === 1, "デッキ相性：足す");
ok(d.forecastSnapshots.length === 2 && d.forecastSnapshots[0].rows.length === 1, "予想の履歴：週ごとに新しい方");
ok(JSON.stringify(d.cardKeywords) === JSON.stringify(["ドロー", "除去"]), "キーワード：両方");
ok(d.cardKeywordDefs.自作.words[0] === "a" && d.cardKeywordDefs.別, "キーワードの中身：同じ名前はいまの方");
ok(d.tournamentPhotos["CS|2026-12-01"].length === 2 && d.tournamentPhotos["T|1"].length === 1, "写真：両方（同じ写真は1枚）");
ok(d.periodOverrides["2026-11"].reflected === 1 && d.periodOverrides["2026-12"], "集計の手入力：同じ月はいまの方");
// もう一度同じファイルをまとめても増えない
const after = { ...normal, ...d };
const again = M.mergeBoardData(after, test);
ok(!again.data.matches && again.stats.matches.added === 0 && !again.data.deckLists && !again.data.deckProfiles && !again.data.tournamentPhotos, "同じファイルを2回まとめても増えない");

// ---- CPUの記録 ----
const blankP = (name, lines, games, card, n) => ({
  name, me: true, games, lines, decisions: lines, charge: { [card]: n }, use: { [card]: { c: n, t: n * 3 } }, atk: { pl: 2, cr: 1 }, atkT: { 3: 2 }, turnT: { 1: games },
  order: { atkFirst: 0, useFirst: 1, chargeFirst: 2, chargeLater: 0 }, myAtk: 0, blk: 1, trig: 0, fxFirst: {}, fxSeen: {}, pickPref: {}, combo: {}, vs: {}, seenCards: {}, dl: null,
  notes: { roles: { [card]: "fin" }, why: {}, free: [], caution: 0, burst: 0, arch: "", policy: [], memo: [{ id: "memo-" + card, text: card }], ex: [] }, at: 1,
});
const K = C.ALL_ME;
localStorage.setItem("dmlog_cpu_prof", JSON.stringify({ [K]: blankP(K, 100, 3, "ふだん", 5) }));
const fileA = { type: "dmlog-cpu", v: 1, at: 1, prof: { [K]: blankP(K, 40, 2, "テスト", 4), "相手：X": blankP("相手：X", 10, 1, "Z", 1) }, deck: null, chat: [] };
let r = C.importCpuData(clone(fileA));
let P = C.loadProfiles();
ok(r.added === 1 && r.merged === 1, "CPU：新しい記録1件・足した記録1件");
ok(P[K].lines === 140 && P[K].games === 5 && P[K].charge.ふだん === 5 && P[K].charge.テスト === 4 && P[K].use.テスト.t === 12 && P[K].atk.pl === 4 && P[K].order.chargeFirst === 4 && P[K].turnT[1] === 5, "CPU：プレーの数を足す（行数・対戦数・マナ・使用・攻撃・順番・ターン）");
ok(P[K].notes.roles.ふだん && P[K].notes.roles.テスト && P[K].notes.memo.length === 2, "CPU：教えたこと（役わり・メモ）は両方");
r = C.importCpuData(clone(fileA));
P = C.loadProfiles();
ok(P[K].lines === 140 && P[K].games === 5 && r.same === 2 && r.merged === 0, "CPU：同じファイルを2回読んでも二重に足さない");
// 同じ元の記録の新しい版（あとから遊んで増えた）：増えた分だけ足す
const fileA2 = clone(fileA);
fileA2.prof[K].lines = 60;
fileA2.prof[K].games = 3;
fileA2.prof[K].charge.テスト = 6;
// 書き出し側も uid を持つ版（元の端末で uid が付いた後）として：旧版の uid（内容から決まる値）と同じにする
fileA2.prof[K].uid = M.cpuUid(K, fileA.prof[K]);
C.importCpuData(clone(fileA2));
P = C.loadProfiles();
ok(P[K].lines === 160 && P[K].games === 6 && P[K].charge.テスト === 6, "CPU：同じ元の新しい版は増えた分だけ足す");
// まとめた記録を元の端末に戻しても二重にならない
const merged = clone(P);
for (const k of Object.keys(mem)) delete mem[k];
localStorage.setItem("dmlog_cpu_prof", JSON.stringify({ [K]: fileA2.prof[K] }));
C.importCpuData({ prof: merged });
P = C.loadProfiles();
ok(P[K].lines === 160 && P[K].games === 6 && P[K].charge.ふだん === 5 && P[K].charge.テスト === 6, "CPU：まとめた記録を元の端末に戻しても、元の分は二重にならない");
// 全体の書き出しファイルの形（localExtras）でも読める
for (const k of Object.keys(mem)) delete mem[k];
localStorage.setItem("dmlog_cpu_prof", JSON.stringify({ [K]: blankP(K, 100, 3, "ふだん", 5) }));
r = C.importCpuData({ localExtras: { dmlog_cpu_prof: JSON.stringify(fileA.prof) } });
ok(r && C.loadProfiles()[K].lines === 140, "CPU：全体の書き出しファイルのCPU部分も足す");


// ---- 端末に置いているほかのデータ（localExtras）をまとめる：担当 ui7 ----
{
  const L = (k, a, b, opt) => JSON.parse(M.mergeLocalExtra(k, JSON.stringify(a), JSON.stringify(b), opt));
  const g = L("dmlog_cpu_games", [{ at: 1, turn: 5 }, { at: 3, turn: 7 }], [{ at: 1, turn: 5 }, { at: 2, turn: 6 }, { at: 2, turn: 6 }]);
  ok(g.length === 3 && g.map((x) => x.at).join() === "1,2,3", "端末：試合のまとめは両方（同じ試合は1つ・古い順）");
  const pr = L("dmlog_cpu_princ", { a: { d: 0.1, at: 5 }, b: { d: 0.3, at: 9 } }, { a: { d: -0.2, at: 8 }, b: { off: true, at: 2 }, c: { d: 0.15, at: 1 } });
  ok(pr.a.at === 8 && pr.b.at === 9 && pr.c, "端末：考え方の直しは、考え方ごとに新しいほう（ないものは足す）");
  const ch = L("dmlog_cpu_chat", [{ id: "x1", at: 10 }, { id: "x3", at: 30 }], [{ id: "x1", at: 10 }, { id: "x2", at: 20 }]);
  ok(ch.map((x) => x.id).join() === "x1,x2,x3", "端末：チャットは両方・時間の順");
  const many = Array.from({ length: 200 }, (_, i) => ({ id: "o" + i, at: i }));
  const ch2 = L("dmlog_cpu_chat", [{ id: "new", at: 9999 }], many);
  ok(ch2.length === 200 && ch2[ch2.length - 1].id === "new", "端末：チャットが200をこえても、新しい話は消えない");
  const us = L("dmlog_card_usage", { A: 3, B: 1 }, { A: 2, B: 5, C: 1 });
  ok(us.A === 3 && us.B === 5 && us.C === 1, "端末：よく使う順はカードごとに多いほう（二重に足さない）");
  ok(JSON.stringify(L("dmlog_card_usage", us, us)) === JSON.stringify(us), "端末：同じよく使う順を2回読んでも変わらない");
  const ar = L("dmlog_card_art", { A: "i1" }, { A: "i2", B: "i3" });
  ok(ar.A === "i1" && ar.B === "i3", "端末：絵柄は両方（同じカードはいまの端末）");
  const vp = L("dmlog_vs_passes", ["a", "b"], ["b", "c", "d", "e", "f"]);
  ok(vp.join() === "a,b,c,d,e", "端末：合言葉は両方（5つまで・いまの端末が先）");
  const lp = L("dmlog_loops", [{ id: "l1", at: 1, name: "古い" }, { id: "l2", at: 5 }], [{ id: "l1", at: 9, name: "新しい" }, { id: "l3", at: 3 }]); // 担当 loop2
  ok(lp.length === 3 && lp.find((x) => x.id === "l1").name === "新しい", "端末：保存したループは両方（同じループは新しいほう）");
  const di = L("dmlog_cpu_deckinfo", { k1: { at: 1, roles: { A: "fin" }, combos: [{ id: "c1" }] } }, { k1: { at: 2, roles: { B: "draw" }, combos: [{ id: "c2" }] }, k2: { at: 1 } }, { mergeDeckInfo: (await import(new URL("../src/cpuDeck.js", import.meta.url).href)).mergeDeckInfo });
  ok(di.k1.roles.A && di.k1.roles.B && di.k1.combos.length === 2 && di.k2, "端末：デッキの理解はデッキごとにまぜる");
  const di2 = L("dmlog_cpu_deckinfo", { k1: { at: 1 } }, { k2: { at: 1 } });
  ok(di2.k1 && di2.k2, "端末：デッキの理解（まぜ方なし）でも、ないデッキは足す");
  ok(M.mergeLocalExtra("dmlog_solo_opt", '{"auto":false}', '{"auto":true}') === '{"auto":false}', "端末：設定はいまの端末のまま");
  ok(M.mergeLocalExtra("dmlog_lab", null, "1") === "1" && M.mergeLocalExtra("dmlog_cpu_games", null, "[1]") === "[1]", "端末：この端末にないものは入れる");
  ok(M.mergeLocalExtra("dmlog_card_art", "{}", undefined) === "{}", "端末：ファイルにないものは変えない");
  // CPUだけの読み込み：全体の書き出しファイルからも、デッキの理解・試合のまとめ・考え方の直しを入れる
  for (const k of Object.keys(mem)) delete mem[k];
  localStorage.setItem("dmlog_cpu_princ", JSON.stringify({ a: { d: 0.1, at: 5 } }));
  localStorage.setItem("dmlog_cpu_games", JSON.stringify([{ at: 1, turn: 4 }]));
  const r2 = C.importCpuData({ localExtras: { dmlog_cpu_prof: JSON.stringify({}), dmlog_cpu_games: JSON.stringify([{ at: 2, turn: 6 }]), dmlog_cpu_princ: JSON.stringify({ a: { d: -0.4, at: 9 } }), dmlog_cpu_deckinfo: JSON.stringify({ kk: { at: 1 } }) } });
  ok(r2 && JSON.parse(mem.dmlog_cpu_games).length === 2 && JSON.parse(mem.dmlog_cpu_princ).a.at === 9 && JSON.parse(mem.dmlog_cpu_deckinfo).kk, "CPU：全体の書き出しファイルのデッキの理解・試合のまとめ・考え方の直しも入れる（直しは新しいほう）");
  const e = C.exportCpuData();
  ok(e.games.length === 2 && e.princ.a && e.deckinfo.kk, "CPU：書き出しに試合のまとめ・考え方の直し・デッキの理解が入る");
}

// ---- 実際のCPUの書き出しファイル ----
const real = process.argv[2];
if (real) {
  const U = JSON.parse(readFileSync(real, "utf8"));
  const name = Object.keys(U.prof)[0];
  const u = U.prof[name];
  for (const k of Object.keys(mem)) delete mem[k];
  const mine = blankP(name, 500, 7, "ふだんのカード", 9);
  localStorage.setItem("dmlog_cpu_prof", JSON.stringify({ [name]: mine }));
  C.importCpuData(clone(U));
  P = C.loadProfiles();
  const sumCharge = (p) => Object.values(p.charge).reduce((s, v) => s + v, 0);
  ok(P[name].lines === 500 + u.lines && P[name].games === 7 + u.games && P[name].decisions === 500 + u.decisions, `実データ：「${name}」の行数・対戦数・判断数を足す（${P[name].lines}行・${P[name].games}戦）`);
  ok(sumCharge(P[name]) === 9 + sumCharge(u) && P[name].trig === u.trig && P[name].blk === 1 + u.blk, "実データ：マナ・トリガー・ブロックの数を足す");
  const pol = (u.notes.policy || []).length;
  ok(P[name].notes.free.length === Math.min(50, (u.notes.free || []).length) && P[name].notes.policy.length === pol && P[name].notes.roles.ふだんのカード, "実データ：教えたこと（感想・方針・役わり）も両方");
  C.importCpuData(clone(U));
  ok(C.loadProfiles()[name].lines === 500 + u.lines, "実データ：同じファイルを2回読んでも二重にならない");
  ok(JSON.stringify(JSON.parse(readFileSync(real, "utf8"))) === JSON.stringify(U), "実データのファイルは変えていない");
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
