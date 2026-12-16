// a21：長い試合・続けて遊んだときの重さと安定さのテスト：node tools/a21-long-test.mjs
// ①cleanText を覚えて使い回しても、結果は覚えないときと同じ ②操作の記録の上限（histTrim.js）③保存容量がいっぱいのとき（lsSafe.js）
import fs from "node:fs";
const { cleanText, cleanTextRaw } = await import(new URL("../src/effects.js", import.meta.url).href);
const { pushHist, histNo } = await import(new URL("../src/histTrim.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };

// ① すべてのカードの文で、覚えた結果 = 覚えない結果（2回目も同じ）
{
  const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
  const all = Object.values(tx).flatMap((v) => [].concat(v)).filter((x) => typeof x === "string");
  let bad = 0;
  for (const t of all) if (cleanText(t) !== cleanTextRaw(t) || cleanText(t) !== cleanTextRaw(t)) bad++;
  ok(bad === 0, `cleanText の覚えた結果が、覚えないときと同じ（${all.length}文・違い ${bad}）`);
  ok(cleanText(null) === cleanTextRaw(null) && cleanText("") === "", "空の文");
  const t0 = performance.now();
  for (let k = 0; k < 20; k++) for (const t of all.slice(0, 500)) cleanText(t);
  const t1 = performance.now();
  for (let k = 0; k < 2; k++) for (const t of all.slice(0, 500)) cleanTextRaw(t);
  const t2 = performance.now();
  ok((t1 - t0) / 20 < (t2 - t1) / 2, `覚えたほうが速い（500文あたり ${((t1 - t0) / 20).toFixed(2)}ms ← ${((t2 - t1) / 2).toFixed(1)}ms）`);
}

// ② 操作の記録：上限を超えたら、ゲーム開始は残して古い操作から消す。通し番号と old
{
  let h = { entries: [{ label: "ゲーム開始", turn: 0, st: {} }], idx: 0 };
  const start = h.entries[0];
  for (let i = 1; i <= 50; i++) h = pushHist(h, { label: "op" + i, turn: Math.ceil(i / 5), st: { i }, at: i }, 20);
  ok(h.entries.length === 20 && h.idx === 19, "上限の数だけ残る");
  ok(h.entries[0] === start, "ゲーム開始（entries[0]）は残る（ゲームの見分けが変わらない）");
  ok(h.entries[1].label === "op32" && h.entries[19].label === "op50", "新しい操作が残る");
  ok(h.off === 31 && histNo(h, 19) === 50 && histNo(h, 1) === 32 && histNo(h, 0) === 0, "通し番号 = off + 位置（消してもずれない）");
  ok(h.old.length === 31 && h.old[0].label === "op1" && h.old[30].label === "op31" && !("st" in h.old[0]), "消した操作はログの文だけ old に残る（盤面は持たない）");
  // 戻してから操作すると、戻した先より後は消える（off・old はそのまま）
  const h2 = pushHist({ ...h, idx: 10 }, { label: "new", turn: 9, st: {}, at: 99 }, 20);
  ok(h2.entries.length === 12 && h2.entries[11].label === "new" && h2.off === 31 && histNo(h2, 11) === 42, "戻してからの操作");
  // 上限より少ないときは今までどおり
  const h3 = pushHist({ entries: [start], idx: 0 }, { label: "a", turn: 1, st: {} }, 20);
  ok(h3.entries.length === 2 && !h3.off && !h3.old, "少ないときは何も消さない");
  // old も上限がある
  let h4 = { entries: [start], idx: 0 };
  for (let i = 1; i <= 3400; i++) h4 = pushHist(h4, { label: "x" + i, turn: 1, st: {} }, 20);
  ok(h4.old.length === 3000 && h4.old[2999].label === "x3381", "old は 3000 行まで");
}

// ③ 保存容量がいっぱい：一時データを消してもう一度試す・だめなら知らせる
{
  const store = new Map();
  let cap = 100;
  const size = () => [...store.values()].reduce((a, v) => a + v.length, 0);
  const quota = () => Object.assign(new Error("exceeded the quota"), { name: "QuotaExceededError", code: 22 });
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { const old = store.get(k) || ""; if (size() - old.length + String(v).length > cap) throw quota(); store.set(k, String(v)); },
    removeItem: (k) => store.delete(k),
  };
  const got = [];
  globalThis.window = { dispatchEvent: (e) => got.push(e), top: null };
  globalThis.window.top = globalThis.window;
  globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
  const { lsSet, STORAGE_FULL_EVENT } = await import(new URL("../src/lsSafe.js", import.meta.url).href);
  ok(lsSet("a", "x".repeat(30), "テスト") && store.get("a").length === 30, "ふつうに保存できる");
  store.set("dmlog_cpu_cand", "c".repeat(40));
  store.set("dmlog_cpu_plan", "p".repeat(20));
  ok(lsSet("dmlog_cpu_prof", "y".repeat(50), "CPUの学習") && !store.has("dmlog_cpu_cand") && store.get("dmlog_cpu_prof").length === 50 && got.length === 0, "いっぱいなら一時データ（CPUの候補・計画）を消して保存する");
  ok(!lsSet("dmlog_cpu_prof", "z".repeat(200), "CPUの学習") && store.get("dmlog_cpu_prof").length === 50, "それでも入らないときは false（前のデータは残る）");
  ok(got.length === 1 && got[0].type === STORAGE_FULL_EVENT && got[0].detail.what === "CPUの学習", "いっぱいのことを画面に知らせる（dmlog-storage-full）");
  lsSet("dmlog_cpu_prof", "z".repeat(200), "CPUの学習");
  ok(got.length === 1, "続けて何度も知らせない");
  cap = 1000;
  ok(lsSet("dmlog_cpu_prof", "z".repeat(200), "CPUの学習"), "空いたらまた保存できる");
  // cpu.js の学習の保存も lsSet を通る（いっぱいでも落ちない）
  const C = await import(new URL("../src/cpu.js", import.meta.url).href);
  cap = 10;
  let threw = false;
  try { C.recordLog("自分：テスト", [{ k: "g:1", l: "《テスト》を手札からマナゾーンへ", t: 1 }], new Set(), true); } catch { threw = true; }
  ok(!threw, "CPUの学習の保存が、いっぱいでも止まらない（例外を出さない）");
}

if (fail) { console.log(`NG ${fail}`); process.exit(1); } else console.log("ALL OK");
