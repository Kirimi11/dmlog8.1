// CPUの学習のバックアップと復元（src/learnBackup.js・learnKeys.js）のテスト：node tools/learn-backup-test.mjs [CPUの書き出しファイル]
import { register } from "node:module";
register("./screens/hooks.mjs", import.meta.url);
import fs from "node:fs";
let ng = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) ng++; };
const J = JSON.stringify, U = (p) => new URL("../" + p, import.meta.url);

// ---- 端末のまね ----
const mem = new Map();
let lsMax = Infinity;
const total = () => [...mem].reduce((a, [k, v]) => a + k.length + v.length, 0);
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem(k, v) { const old = mem.get(k); mem.set(k, String(v)); if (total() > lsMax) { old == null ? mem.delete(k) : mem.set(k, old); const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; } },
  removeItem: (k) => void mem.delete(k), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear(),
};
const L = {}, fired = [];
globalThis.window = globalThis;
globalThis.addEventListener = (t, f) => (L[t] = [...(L[t] || []), f]);
globalThis.removeEventListener = () => {};
globalThis.dispatchEvent = (e) => (fired.push(e.type), (L[e.type] || []).forEach((f) => f(e)), true);
globalThis.document = { hidden: false, visibilityState: "visible", addEventListener() {}, removeEventListener() {}, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), documentElement: { style: {} }, head: { appendChild() {} }, body: { style: {}, appendChild() {} }, querySelector: () => null, querySelectorAll: () => [] };
globalThis.location = { search: "", href: "http://x/", pathname: "/" };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
let net = true;
const shipped = JSON.parse(fs.readFileSync(U("public/cpu-model.json"), "utf8"));
globalThis.fetch = async (u) => (net && String(u).includes("cpu-model") ? { ok: true, json: async () => structuredClone(shipped) } : { ok: false, json: async () => null });
// IndexedDB のまね（1つの取引ごとに、全部入るか何も入らないか）
const store = new Map();
let max = Infinity, broken = false;
const sz = () => { let n = 0; store.forEach((v, k) => String(k).startsWith("d:") && (n += J(v).length)); return n; };
globalThis.indexedDB = { open() {
  const r = {};
  r.result = { createObjectStore() {}, close() {}, transaction() {
    const tx = {}, back = new Map(store), q = (f) => { const x = {}; x.result = f(); return x; };
    tx.objectStore = () => ({ get: (k) => q(() => structuredClone(store.get(k))), put: (v, k) => q(() => void store.set(k, structuredClone(v))), delete: (k) => q(() => void store.delete(k)) });
    setTimeout(() => { if (sz() > max && sz() > [...back].reduce((n, [k, v]) => n + (String(k).startsWith("d:") ? J(v).length : 0), 0) - 1) { store.clear(); back.forEach((v, k) => store.set(k, v)); tx.error = new Error("いっぱい"); tx.onabort(); } else tx.oncomplete(); }, 0);
    return tx;
  } };
  setTimeout(() => (broken ? ((r.error = new Error("使えない")), r.onerror()) : r.onsuccess()), 0);
  return r;
} };
console.error = () => {};

const K = await import(U("src/learnKeys.js").href);
const B = await import(U("src/learnBackup.js").href);
const RL = await import(U("src/cpuRL.js").href);
const C = await import(U("src/cpu.js").href);
const N = await import(U("src/cardNick.js").href);
const P = await import(U("src/cpuPrinciples.js").href);
const IM = await import(U("src/importMerge.js").href);
const S = await import(U("src/cloud/syncCore.js").href);

// ---- 1. 一覧の漏れ：コードの中の dmlog_cpu_… は、必ずどちらかに ----
const used = new Set();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) => { const p = d + "/" + f.name; if (f.isDirectory()) return walk(p); if (/\.jsx?$/.test(p) && !p.endsWith("learnKeys.js")) (fs.readFileSync(p, "utf8").match(/["'`]dmlog_cpu_[a-z0-9_]+/g) || []).forEach((x) => used.add(x.slice(1))); });
walk(U("src").pathname);
const miss = [...used].filter((k) => !K.LEARN_KEYS.includes(k) && !K.NOT_LEARN.includes(k));
ok(!miss.length, `CPUの置き場${used.size}個が、learnKeys.js の LEARN か NOT_LEARN にある ${miss.join(" ")}`);
ok(!K.LEARN_KEYS.some((k) => K.NOT_LEARN.includes(k)), "両方に入っている物はない");

// ---- 学習した端末を作る ----
const file = process.argv[2];
if (file) { C.importCpuData(JSON.parse(fs.readFileSync(file, "utf8"))); }
const ME = C.ALL_ME;
await RL.ensureRL();
let m = RL.loadRL();
for (let i = 0; i < 12; i++) m = RL.rlLearnGame(m, [{ k: "atk", f: RL.featAtk({ p: 3000 }, { turn: i, oshield: 3 }, 0.5), p: 0.6, act: i % 2 === 0 }], i % 3 ? 1 : 0);
RL.saveRL(m);
C.teachCpu("序盤はマナを伸ばすのが大事", { keys: [ME], cards: [] });
C.teachCpu("《天災 デドダム》は3ターン目に出したい", { keys: [ME], cards: ["天災 デドダム"] });
N.learnNick("てすと旅路", ["ジョギラゴン＆ジョニー 〜Jの旅路〜"]);
P.teachPrinciple("コントロール相手にはむやみにシールドを割らない");
localStorage.setItem("dmlog_cpu_flags", '{"cost":1}');
localStorage.setItem("dmlog_cpu_deck", '{"name":"触らない"}');
const learn = () => Object.fromEntries(K.LEARN_KEYS.map((k) => [k, localStorage.getItem(k)]));
const noEp = (s) => { const o = JSON.parse(s); delete o.ep; return J(o); };
const eq = (a, b) => K.LEARN_KEYS.filter((k) => (k === "dmlog_cpu_rl" ? noEp(a[k]) !== noEp(b[k]) : a[k] !== b[k]));
// CPUの手：いろいろな盤面で、マナに置くカードと攻撃の点
const mk = (n, cost, tags = {}, o = {}) => ({ id: n, n, cost, tags: { creature: 1, ...tags }, civ: ["火"], playable: true, dup: 0, power: 3000, brk: 1, ...o });
const moves = () => {
  const p = C.buildCpuProfile(ME), rl = RL.loadRL(), out = [];
  for (let t = 1; t <= 10; t++) for (let s = 0; s <= 5; s++) {
    const ctx = { turn: t, mana: t, hand: 4, shield: s, oshield: 5 - s, board: 2, oboard: s % 3, free: t, rl };
    const h = [mk("天災 デドダム", 3, { draw: 1 }), mk("A", 2, {}, { newCiv: true }), mk("C", 8, { removal: 1 }), mk("D", 5, { blocker: 1, trigger: 1 })];
    out.push(J(C.rankCharge(p, h.map((x) => ({ ...x })), ctx)), RL.rlScore(rl, "atk", RL.featAtk({ p: 5000, brk: 2 }, ctx, 0.5)));
  }
  return J(out);
};
const d0 = learn(), m0 = moves();
ok(RL.loadRL().games === 12 && K.learnSum(d0).length >= 4, `学習した端末：${K.learnSum(d0).map((x) => x.join(" ")).join("・")}`);

// ---- 2. リセット → 元に戻す ----
let r = await B.resetLearn();
const d1 = learn();
ok(!r.error && r.b && RL.loadRL().games === 0 && moves() !== m0, "リセットで、強化学習が最初の状態になり、手が変わる");
ok(J(eq(d0, d1)) === '["dmlog_cpu_rl"]', "リセットで変わるのは強化学習だけ（教えたこと・呼び名などはそのまま）");
let li = await B.listBackups();
ok(li.length === 1 && li[0].why === "reset" && li[0].sum[0][1].startsWith("12"), "リセットの前のバックアップが自動で入る");
r = await B.restoreBackup(li[0].id);
ok(r.ok && !eq(d0, learn()).length && moves() === m0, "元に戻すと、中身も手もまったく同じ");
li = await B.listBackups();
ok(li.length === 1 && li[0].used, "まっさらな状態は増やさない・戻した印が付く");

// ---- 3. 全部のバックアップ → 別の教え → 戻す → さらに元へ ----
const hand = await B.takeBackup();
const dA = learn();
C.teachCpu("《天災 デドダム》はマナに置いてほしい", { keys: [ME], cards: ["天災 デドダム"] });
N.dropNick("てすと旅路");
N.learnNick("てすと新", ["A"]);
P.editPrinciple(Object.keys(P.loadPrincEdits())[0], "off");
localStorage.setItem("dmlog_cpu_flags", "{}");
localStorage.setItem("dmlog_cpu_guide", '{"x":{"at":1}}');
RL.saveRL(RL.rlLearnGame(RL.loadRL(), [], 1));
const dB = learn(), mB = moves();
ok(eq(dA, dB).length >= 6, `新しく教えた後：${eq(dA, dB).length}か所がちがう`);
fired.length = 0;
r = await B.restoreBackup(hand.id);
const dC = learn();
const at = (s) => J(JSON.parse(s), (k, v) => (k === "at" ? 0 : v));
ok(r.ok && eq(dA, dC).every((k) => k === "dmlog_cpu_princ" && at(dA[k]) === at(dC[k])) && moves() === m0, "全部の復元：中身も手も、取った時と同じ（直した考え方は、直した日時だけ今）");
ok(["dmlog-cpu-chat", "dmlog-cpu-nick", "dmlog-cpu-rl", "dmlog-cpu-proposals"].every((e) => fired.includes(e)), "画面に知らせる");
ok(localStorage.getItem("dmlog_cpu_guide") == null, "取った時になかった物は消える");
ok(localStorage.getItem("dmlog_cpu_deck") === '{"name":"触らない"}', "学習でない物には触らない");
r = await B.restoreBackup(r.b.id);
ok(r.ok && eq(dB, learn()).every((k) => at(dB[k]) === at(learn()[k])) && moves() === mB, "復元の前のバックアップで、復元そのものも元に戻せる");

// ---- 4. 閉じて開き直しても戻せる（モジュールを読み直す） ----
await B.resetLearn();
const B2 = await import(U("src/learnBackup.js").href + "?again");
const l2 = await B2.listBackups();
const u = l2.find((x) => x.why === "reset" && !x.used);
ok(u && (await B2.restoreBackup(u.id)).ok && RL.loadRL().games === 13, "開き直した後でも元に戻せる");

// ---- 5. 残す数・同じ中身・場所がない時 ----
const same = await B.takeBackup(), same2 = await B.takeBackup();
ok(!same.dup && same2.dup, "同じ中身のバックアップは増やさない");
for (let i = 0; i < 8; i++) { RL.saveRL(RL.rlLearnGame(RL.loadRL(), [], 1)); await B.takeBackup(); }
li = await B.listBackups();
ok(li.filter((x) => x.why === "hand").length === 5 && li.some((x) => x.why !== "hand") && li.every((x, i) => !i || li[i - 1].at > x.at), `手で取った分は5つまで。自動の分は押し出されない（${li.length}）`);
ok([...store.keys()].filter((k) => k.startsWith("d:")).length === li.length, "消えた分の中身は残らない");
max = sz() + 10;
RL.saveRL(RL.rlLearnGame(RL.loadRL(), [], 1));
ok((await B.takeBackup()) && sz() <= max, "いっぱい：古い物を消して入れる");
const keepD = learn(), stN = store.size;
max = 100;
r = await B.resetLearn();
ok(r.error === "save" && !eq(keepD, learn()).length && store.size === stN, "バックアップが入らない時は、リセットしない（学習も前のバックアップも残る）");
max = Infinity; broken = true;
r = await B.resetLearn();
ok(r.error === "save" && J(keepD) === J(learn()), "置き場が使えない時も、リセットしない");
broken = false;
// 復元の途中で端末がいっぱい：元のまま
li = await B.listBackups();
localStorage.setItem("dmlog_cpu_chat", J([{ id: "big", at: 1, t: "あ".repeat(200000) }]));
await B.takeBackup();
const bigId = (await B.listBackups())[0].id;
localStorage.setItem("dmlog_cpu_chat", "[]");
const before = learn();
lsMax = total() + 1000;
r = await B.restoreBackup(bigId);
ok(r.error === "write" && J(before) === J(learn()), "復元が端末に入りきらない時は、何も変えない");
lsMax = Infinity;

// ---- 6. 動いている学習が、後から古いモデルを書かない ----
const old = RL.loadRL();
await B.resetLearn();
RL.saveRL({ ...old, games: 999 });
ok(RL.loadRL().games === 0, "リセットの後に届いた、前の学習の保存は捨てる");
RL.saveRL(RL.rlLearnGame(RL.loadRL(), [], 1));
ok(RL.loadRL().games === 1, "リセットの後の学習は、ふつうに保存する");

// ---- 7. ほかの端末・書き出しとのまとめ ----
const k = "dmlog_cpu_rl";
const resetS = localStorage.getItem(k);
const other = J({ ...old, games: 50, ep: undefined, at: Date.now() + 5000 }); // リセットの前の学習を続けていた、ほかの端末
ok(S.mergeValue(k, resetS, other) === resetS && S.mergeValue(k, other, resetS) === resetS, "リセットした学習は、ほかの端末・古い書き出しから戻らない（どちら向きでも）");
const rb = (await B.listBackups()).find((x) => x.why === "reset");
await B.restoreBackup(rb.id);
const backS = localStorage.getItem(k);
ok(S.mergeValue(k, backS, resetS) === backS && S.mergeValue(k, resetS, backS) === backS, "元に戻した学習は、ほかの端末に残る前のリセットで消えない");
ok(S.decide(k, backS, resetS, S.hashOf(resetS)).act === "push" && S.decide(k, resetS, backS, S.hashOf(resetS)).act === "pull", "引き継ぎコード：戻した学習が、もう1台にも届く");
ok(RL.mergeRL(resetS, backS).games === RL.loadRL().games, "mergeRL も同じ決まり");
const e0 = J({ ...old, ep: undefined, games: 5 }), e1 = J({ ...old, ep: undefined, games: 9 });
ok(IM.mergeLocalExtra(k, e0, e1) === e1 && IM.mergeLocalExtra(k, e1, e0) === e1, "リセットしていない端末どうしは、今までどおり多いほう");
// 考え方の直し：戻した後に、もう1台の古い直しに負けない
const pk = "dmlog_cpu_princ", key = Object.keys(P.loadPrincEdits())[0];
P.editPrinciple(key, "on");
const hb = await B.takeBackup();
await new Promise((z) => setTimeout(z, 5));
P.editPrinciple(key, "off");
const offS = localStorage.getItem(pk);
await new Promise((z) => setTimeout(z, 5));
await B.restoreBackup(hb.id);
ok(!JSON.parse(S.mergeValue(pk, localStorage.getItem(pk), offS))[key].off, "戻した考え方の直しは、ほかの端末の前の直しに負けない");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
