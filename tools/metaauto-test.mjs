// 田園補完計画の週間使用率の自動の取り込み（src/metaAuto.js）と、CSシミュレーターの「この使用率で始める」（csSim.js distFromShares）
import fs from "node:fs";
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) };
const { checkWeek, cleanWeeks, newWeekEntries, loadMetaWeeks, loadDone, saveDone, META_AUTO_URLS } = await import("../src/metaAuto.js");
const { distFromShares } = await import("../src/csSim.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const data = JSON.parse(fs.readFileSync("public/meta-shares.json", "utf8"));
const weeks = cleanWeeks(data);
ok(weeks.length === data.weeks.length && weeks.length >= 4, `控えのファイルの週がすべて使える（${weeks.length}週）`);
const w0 = data.weeks.find((w) => w.weekKey === "2026-12-14");
const err = (p) => checkWeek({ ...w0, ...p }).errors.length > 0;
ok(!err({}), "正しい週は通る");
ok(err({ weekKey: "2026-12-15" }) && err({ total: 400 }) && err({ url: "https://example.com/blog-entry-1.html" }) && err({ rows: w0.rows.slice(1) }), "月曜でない・母数と合わない・別のサイト・行の抜けは入れない");
ok(err({ rows: [["<b>x</b>", 60], ...w0.rows.slice(1)] }) && err({ rows: [w0.rows[1], w0.rows[0], ...w0.rows.slice(2)] }), "名前のおかしい行・順番のおかしい行は入れない");
ok(err({ total: 336 }) && !err({ total: 336, note: "記事の側のずれ" }) && err({ total: 380, note: "x" }), "小さなずれは、わけを書いた時だけ通す");
// 手で入れた週は変えない・消した週は戻さない
const mine = [{ id: "m1", weekKey: "2026-11-30", deckType: "手で入れた", percentage: 10 }, { id: "m2", weekKey: "2026-11-16", deckType: "トリーヴァ創世竜", percentage: 10.4 }];
const r = newWeekEntries(weeks, { meta: mine, profiles: [{ deckType: "赤零ジョーカーズ", aliases: [] }], done: ["2026-12-07"] });
ok(!r.added.includes("2026-11-30") && !r.added.includes("2026-12-07") && r.added.includes("2026-12-14"), "まだない週だけ足す（手で入れた週・一度足して消した週は触らない）");
const dec = r.entries.filter((e) => e.weekKey === "2026-12-14");
ok(dec.find((e) => e.deckType === "赤零ジョーカーズ").percentage === 17.9 && dec.some((e) => e.deckType === "トリーヴァ創世竜" && e.src === "創世竜"), "割合を出し、名前を自分の名前に寄せる");
ok(new Set(r.entries.map((e) => e.id)).size === r.entries.length && dec[0].id === "em_auto_2026-12-14_0", "id は端末がちがっても同じ");
ok(!newWeekEntries(weeks, { meta: [...mine, ...r.entries], done: r.added }).added.includes("2026-12-14"), "2回目は何も足さない");
saveDone(["b", "a", "a"]);
ok(loadDone().join() === "a,b", "足した週を覚える");
// 読む場所：枝がだめなら控え
const asked = [];
const got = await loadMetaWeeks(async (u) => (asked.push(u), u === META_AUTO_URLS[0] ? { ok: false } : { ok: true, json: async () => data }));
ok(got.length === weeks.length && asked.length === 2, "枝のファイルが読めなければ、一緒に公開した控えを使う");
ok((await loadMetaWeeks(async () => { throw new Error("x"); })) === null, "どちらも読めなければ何もしない");
const last = data.weeks.map((w) => w.weekKey).sort().pop(); // 毎週ふえる
const d = distFromShares(r.entries, 64);
ok(d.players === 64 && d.date === last && d.decks.reduce((n, x) => n + x.count, 0) === 64 && d.decks[0].name === "赤零ジョーカーズ", `いちばん新しい週の使用率を64人に割りふる（${d.decks.length}種類）`);
ok(distFromShares([], 64) === null, "使用率がなければ出さない");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
