// アプリを閉じている間の自己対戦（src/cpuSelfCloud.js・tools/selfplay/run.mjs）
import fs from "node:fs";
import { cleanCloud, loadCloud, cloudLine, knobProp, knobKeys, judge, confirmed } from "../src/cpuSelfCloud.js";
import { plan, nextOf, add, readState } from "./selfplay/run.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const good = { v: 1, at: 5, games: 56, rec: { "flag:rules1": { w: 36, l: 20, n: 56, st: "run" } } };
const F = (body, o = {}) => async () => ({ ok: true, text: async () => body, ...o });
// 読めない・壊れている時は null（アプリは今までどおり）
for (const [n, f] of [["圏外", async () => { throw new Error("x"); }], ["まだない（404）", F("", { ok: false })], ["壊れた中身", F("{")], ["ちがう形", F('{"v":2}')], ["中身が空", F("null")], ["大きすぎる", F(JSON.stringify(good) + " ".repeat(300000))]])
  ok((await loadCloud(f)) === null, `${n}：何も出さない`);
ok(cleanCloud({ ...good, rec: { "flag:x": { w: 5, l: 9, n: 3, st: "run" }, "<b>": good.rec["flag:rules1"], "knob:zzz+": { w: 1, l: 1, n: 2 }, "flag:y": { w: "9", l: 1, n: 10 } } }) && !Object.keys(cleanCloud({ ...good, rec: { "<b>": good.rec["flag:rules1"], "flag:x": { w: 5, l: 9, n: 3 } } }).rec).length, "おかしな行は捨てる");
const d = await loadCloud(F(JSON.stringify(good)));
ok(cloudLine(d.rec["flag:rules1"]) === "36勝20敗。まだ途中", cloudLine(d.rec["flag:rules1"]));
const k = knobKeys()[0];
ok(knobProp(k, { w: 9, l: 1, n: 10, st: "check" }) === null && knobProp(k, { w: 2100, l: 1900, n: 4000, st: "good" }).kind === "knob", "確かめ終わった調整だけ提案になる");
// 進め方：強い物は 確かめ中 → 勝ち越し、同じ強さの物は 差なし、まぐれは確かめで落ちる
const st = { v: 1, games: 0, rec: {}, odd: [], runs: [] };
let sd = 7; const rnd = () => ((sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648);
const play = (key, up, down) => { let r, g = 0; do { const pairs = Array.from({ length: 28 }, () => { const x = rnd(); return x < up ? 1 : x < up + down ? -1 : 0; }); const w = pairs.reduce((a, x) => a + 1 + x, 0); r = add(st, key, { w, l: 56 - w, n: 56, pairs }); g += 56; } while (!["good", "none"].includes(r.st) && g < 40000); return [r.st, g]; };
const a = play("flag:A", 0.3, 0.1), b = play("flag:B", 0.15, 0.15);
ok(a[0] === "good" && b[0] === "none", `強い物 ${a}試合・同じ強さ ${b}試合`);
let miss = 0; for (let i = 0; i < 60; i++) if (play("flag:N" + i, 0.13, 0.13)[0] === "good") miss++;
ok(miss <= 1, `同じ強さの物60個のうち、まちがって勝ち越しにした物 ${miss}`);
ok(judge({ p: 50, s: 50, s2: 50 }) === "" && confirmed({ p: 999, s: 500, s2: 500 }) === "", "少ない試合では決めない");
const L = plan({ rec: {} });
ok(L[0].key === "flag:rules1" && !Object.keys(L[0].base).length && L.find((c) => c.key === "flag:guide").base.decl === 1 && !L.find((c) => /^knob/.test(c.key)).base.infer, "土台は、その前までの強くなった提案だけ");
ok(nextOf({ rec: { "flag:rules1": { st: "good" } } }, L).key === "flag:decl", "答えの出た物はとばす");
fs.writeFileSync("/tmp/self-broken.json", "{");
ok(readState("/tmp/self-broken.json").games === 0 && readState("/tmp/no-such.json").games === 0, "これまでの結果がない・壊れている時は最初から");
// ほかの Actions・公開に影響しない
const y = fs.readFileSync(new URL("../.github/workflows/self-play.yml", import.meta.url), "utf8");
ok(/group: self-play\n/.test(y) && (y.match(/git push/g) || []).length === 1 && /git push -q origin HEAD:refs\/heads\/self-data\n/.test(y) && /persist-credentials: false/.test(y) && !/update-cards|update-tierlists/.test(y), "書く先は枝 self-data だけ。順番待ちの組も別");
const v = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8")).git.deploymentEnabled;
ok(v["*"] === false && v.main === true && /deploymentEnabled":false/.test(y), "枝 self-data への書きこみで公開は起きない");
const run = fs.readFileSync(new URL("./selfplay/run.mjs", import.meta.url), "utf8");
ok(!/user-data|deck_lists|\/api\//.test(run), "本人のデッキ・記録は読まない");
process.exit(ng ? 1 : 0);
