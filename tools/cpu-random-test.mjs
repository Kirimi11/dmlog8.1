// CPU対戦の「ランダムな環境デッキ」（src/cpuRandom.js）：選び方と、対戦が始まるまでデッキの名前・カードが画面のどこにも出ないこと
import fs from "node:fs";
import { DECKS } from "./headless/resume.mjs";
import { newPair } from "./headless/match.mjs";
import { ROOT } from "./headless/hooks.mjs";
import { buildTier } from "../src/tierSamples.js";
import { isRealList, randPool, pickRand, randName, RAND_NAME } from "../src/cpuRandom.js";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };

// ---- 選び方 ----
{
  const d = (id, rate, q = 40, n = "a") => ({ id, rate, cards: [{ n, q }] }), zone = (n) => ({ a: "main", h: "hyper" })[n] || "";
  ok("候補：40枚でない・読めないカードがあるリストは入れない", randPool([d("x", 9), d("y", 9, 39), d("z", 9, 40, "？"), { id: "w", cards: [{ n: "a", q: 40 }, { n: "h", q: 8 }] }, null, { id: "v" }], zone).map((x) => x.id).join() === "x,w");
  const L = [d("a", 16), d("b", 4)], cnt = (even) => { let a = 0; for (let i = 0; i < 3000; i++) if (pickRand(L, { even, rnd: () => (i + 0.5) / 3000 }).id === "a") a++; return a / 3000; };
  ok("出やすさ：多いデッキほど少し・どれも同じ", Math.abs(cnt(false) - 2 / 3) < 0.01 && Math.abs(cnt(true) - 0.5) < 0.01, `${cnt(false)} ${cnt(true)}`);
  ok("予測しただけのリストは候補に入れない", randPool([{ ...d("p", 9), prov: true }, { ...d("g", 9), guess: true }, { ...d("i", 9), src: "ai" }, d("r", 1)], zone).map((x) => x.id).join() === "r" && !isRealList({ cards: [] }) && isRealList(d("o")));
  { const s = fs.readFileSync(`${ROOT}/src/SoloPlay.jsx`, "utf8"); ok("記録から名前を付けただけのデッキを、選ぶ欄に出さない", !s.includes("記録したデッキ（") && !s.includes('"rec:"')); }
  ok("候補がない時は選ばない", pickRand([]) === null);
}

// ---- 端末の置き場（IndexedDB）のかわり ----
const store = new Map();
let failPut = false;
const idb = { open() {
  const r = {}, req = (f) => { const q = {}; try { q.result = f(); } catch (e) { q.error = e; } return q; };
  r.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}; setTimeout(() => (failPut && tx.put ? tx.onerror && tx.onerror() : tx.oncomplete && tx.oncomplete()), 0); tx.objectStore = () => ({ get: (k) => req(() => store.get(k)), put: (v, k) => { tx.put = 1; return req(() => failPut || store.set(k, structuredClone(v))); }, delete: (k) => req(() => store.delete(k)) }); return tx; } };
  setTimeout(() => r.onsuccess(), 0);
  return r;
} };
const wait = () => new Promise((r) => setTimeout(r, 25));

// ---- 自分の画面（CpuResume）とCPUの画面（iframe の代わりに b の窓）をつなぐ ----
const P = await newPair("h", { look: false });
const A = P.S.a, B = P.S.b, C = P.C;
const mod = (n, f) => import(`file://${ROOT}/src/${f}?s=${n}`.replace("//src", "/src"));
const K = await mod("ha", "cpuKeep.js"), { default: CpuResume } = await mod("ha", "CpuResume.jsx");
P.stop(); P.rooms.clear();
for (const s of [A, B]) s.w.indexedDB = idb;
A.w.localStorage.setItem("dmlog_lab", "1");
const tier = buildTier(JSON.parse(fs.readFileSync(`${ROOT}/public/tier-lists.json`, "utf8")), null).value;
A.w.localStorage.setItem("dmlog_tier_samples", JSON.stringify(tier));
A.w.localStorage.setItem("dmlog_cpu_rand", JSON.stringify({ on: true }));
A.w.confirm = A.w.__dmAsk = () => true;
let rec = 0, exits = 0, picked = [];
const find = A.e.findCard, db = A.e.cardsNow();
const props = (d = DECKS[1], id = "d1", ver = "v1") => ({ rows: d.cards.map((x) => ({ ...x, c: find(db, x.n) })), onZoom() {}, cpuStart: true, deckId: id, deckName: "ぼくのデッキ", deckVer: ver, deckChoices: DECKS.map((x, j) => ({ id: "d" + j, name: "ぼくの" + j, total: 40, main: 40, preview: [] })), onPickDeck: (x) => picked.push(x), onExit: () => exits++, onRecord: () => rec++, onVsChange() {}, onSoloTurn() {} });
const all = (s) => A.w.document.querySelectorAll(s), txt = () => A.w.document.body.textContent;
const btn = (re) => all("button").find((b) => re.test(b.textContent) && !b.disabled);
const run = async (sec, until = () => false) => { const t = C.now + sec * 1000; while (C.now < t) { frame(); if (until()) return true; if (!(await C.step())) return until(); } return until(); };
let job = "";
let spy = null; // 始まる前の画面の字を、毎回見る
const frame = () => {
  if (spy) spy(txt()); // iframe が出たら、CPUの画面を開く
  const f = all('iframe[title="CPU"]')[0], src = f ? f.getAttribute("src") : "";
  if (src === job) { if (f) f.contentWindow = B.w; return; }
  if (B.root) { B.root.unmount(); B.root = null; B.e.reset(); }
  job = src;
  if (!f) return;
  f.contentWindow = B.w;
  delete B.w.__dmlogKeep;
  B.w.__dmlogKeepTest = 1;
  B.w.top = A.w;
  B.w.location.search = src.replace("/", "") + "&cpufast=1";
  B.w.localStorage.setItem("dmlog_cpu_job", A.w.localStorage.getItem("dmlog_cpu_job"));
  B.w.document.body.kids = [];
  B.root = B.e.createRoot(B.w.document.body);
  B.root.render(B.e.createElement(B.e.CpuHost));
};
const open = async (p = props()) => { A.w.document.body.kids = []; A.root = A.e.createRoot(A.w.document.body); A.root.render(A.e.createElement(CpuResume, p)); await run(1); await wait(); await wait(); await run(1); };
const close = () => { if (A.root) A.root.unmount(); A.root = null; if (B.root) B.root.unmount(); B.root = null; job = ""; A.e.reset(); B.e.reset(); C.reset.keep = C.now; const n = C.now; C.reset(); C.now = n + 7200000; P.rooms.clear(); delete A.w.__dmlogCpuBoot; delete A.w.__dmlogCpuClock; };
const board = () => { const k = A.w.__dmlogKeep; const v = K.unpack(k.pack().j).vals; const h = v.find((x) => x[1] && x[1].entries)[1]; const s = h.entries[h.idx].st; return { s, sig: JSON.stringify([s.turn, s.z, Object.values(s.cards).map((c) => [c.id, c.n, c.tap, c.up])]), n: h.entries.length }; };
const click = (re) => { const b = btn(re); if (b) b.click(); return !!b; };
const begin = async () => { // 「このCPUと対戦する」→ 待合画面 → 対戦開始 → 対戦が始まるまで
  await run(3, () => btn(/^このCPUと対戦する/)); click(/^このCPUと対戦する/);
  await run(5, () => btn(/^対戦開始/)); click(/^先攻$/); await run(1); click(/^対戦開始/);
  return run(60, () => A.w.__dmlogKeep && /あなたのターン|ターン終了/.test(txt()) && board().s.turn > 0);
};
// 人のかわり：出てきた画面を閉じ、攻撃を受け、自分の番が来たら何もせずターンを終える
const play = async (sec, until) => { const t = C.now + sec * 1000; while (C.now < t) { if (until && until()) return true; click(/^攻撃を受ける/) || click(/^(使わない|選ばない|しない|この効果を使わない)/) || click(/^(確認|OK|閉じる|決定)/) || click(/^ターン終了/); await run(1.5); } return !!(until && until()); };
const saved = () => store.get("last");
const settle = async () => { await run(4); await wait(); await wait(); };
const over = () => /対戦ルーム/.test(txt()) && !/ターン終了/.test(txt());


const lsJob = () => JSON.parse(A.w.localStorage.getItem("dmlog_cpu_job"));
const mine = new Set(DECKS[1].cards.map((x) => x.n));
const secret = [...new Set([...tier.decks.flatMap((d) => [randName(d), d.name]), ...tier.decks.flatMap((d) => d.cards.map((x) => x.n)).filter((n) => !mine.has(n)).flatMap((n) => [n, ...n.split("／")])])].filter((n) => n.length > 2 && ![...mine].some((m) => m.includes(n)));
const leaks = new Set();
let looks = 0;
const watch = () => { spy = (t) => { if (A.w.__dmlogKeep && /ターン終了/.test(t)) return; looks++; for (const n of secret) if (t.includes(n)) leaks.add(n + "：" + t.slice(Math.max(0, t.indexOf(n) - 30), t.indexOf(n) + 40)); }; };
const inGame = () => /ターン終了|相手のターン/.test(txt()) && !/対戦ルーム/.test(txt()) && board().s.turn > 0;
const start = async (re) => { click(re); return run(60, inGame); };
const pool = randPool(tier.decks, (n) => { const c = find(db, n); return c ? (/サイキック|ドラグハート|GR/.test([].concat(c.t || "").join()) ? "x" : "main") : ""; });
ok("今週のサンプルは全部、候補に入る", pool.length === tier.decks.length && pool.length >= 5, `${pool.length}/${tier.decks.length}`);

await open(); watch();
await run(3, () => btn(/^このCPUと対戦する/)); click(/^このCPUと対戦する/);
await run(5, () => btn(/^対戦開始/));
ok("待合画面：中身は「お楽しみ」", /？/.test(txt()) && txt().includes(RAND_NAME) && /お楽しみ/.test(txt()), txt().slice(-300));
ok("始める前は、保存にもデッキが入っていない", !lsJob().tier && lsJob().cards.every((x) => mine.has(x.n)) && lsJob().deckName === "CPU：" + RAND_NAME, JSON.stringify(lsJob()).slice(0, 300));
click(/^チャット/); await run(2); const chat = txt(); for (const t of ["デッキ", "教えたこと"]) { const b = all("button").find((x) => x.textContent.startsWith(t)); if (b && !/変える/.test(b.textContent)) { b.click(); await run(1); } }
ok("チャットを開いても出ない", chat.length > 50 && !leaks.size, [...leaks].slice(0, 3).join("|"));
click(/^閉じる/); await run(0.5); if (!btn(/^対戦開始/)) { click(/^(もどる|閉じる|×)/); await run(0.5); }
click(/^先攻$/); await run(1);
click(/^対戦開始/); await run(0.2); // 選んだあとで取り消して、もう一度
{ const x = lsJob().tier; const c = btn(/準備|まもなく/); if (c && !inGame()) { c.click(); await run(2); } ok("押した直後・取り消しでも出ない", !!x && !leaks.size && (!/対戦ルーム/.test(txt()) || /お楽しみ/.test(txt())), [...leaks].slice(0, 3).join("|") + txt().slice(0, 200)); }
ok("取り消しを押しても、止まらずに対戦が始まる", await start(/^対戦開始/), txt().slice(-300));
ok(`始まるまで、画面の字にデッキの名前もカードの名前も出ない（${looks}回見た）`, looks > 20 && !leaks.size, [...leaks].slice(0, 5).join("|"));
spy = null;
const cpuCards = () => { const v = K.unpack(B.w.__dmlogKeep.pack().j).vals; const h = v.find((x) => x[1] && x[1].entries)[1]; return Object.values(h.entries[h.idx].st.cards).map((c) => c.n); };
{ const j = lsJob(), d = tier.decks.find((x) => x.id === j.tier), c = cpuCards(); ok("CPUは、選んだ環境デッキで戦う", !!d && c.length >= 40 && d.cards.every((x) => c.filter((n) => n === x.n).length === x.q), `${j.tier} ${c.length}`); }
const name = () => lsJob().deckName.replace(/^CPU：/, "");
ok("始まった後も、名前は自分からは出さない", !txt().includes(name()));
await play(40, () => board().s.turn >= 2); await settle();
ok("続きから用の控えには、本当のデッキが入る", saved() && JSON.parse(saved().ls.dmlog_cpu_job).tier === lsJob().tier);
const n1 = name(), t1 = lsJob().tier;
close(); await open();
ok("「続きから」の画面にも名前は出ない", /途中の対戦があります/.test(txt()) && txt().includes(RAND_NAME) && !txt().includes(n1), txt().slice(-200));
click(/^続きから/); await wait(); await run(2); await wait(); await run(8, () => A.w.__dmlogKeep && all("button").length > 5);
ok("続きから：同じデッキのまま", lsJob().tier === t1 && tier.decks.find((x) => x.id === t1).cards.every((x) => cpuCards().includes(x.n)));
all("button").find((b) => /メニュー/.test(b.textContent + b.getAttribute("aria-label"))).click(); await run(0.5);
const tile = all('[data-menu="cpudeck"]')[0]; ok("メニュー：押すまでは名前が出ない", !!tile && !txt().replace(/《[^》]*》/g, "").includes(n1) /* 12-26：デッキ名が「ジョーカーズ」の時、相手が使った《ジョジョジョ・ジョーカーズ》の名前に当たって、たまに NG になっていた */); tile.click(); await run(0.5);
ok("メニュー：押すと名前が出る", txt().includes("CPUのデッキ：" + n1));
click(/^閉じる/); await run(0.5);
const resign = async () => { all("button").find((b) => /メニュー/.test(b.textContent + b.getAttribute("aria-label"))).click(); await run(0.5); if (!click(/^投了/)) return false; return run(20, () => !!btn(/^CPUだけ別のランダムなデッキにする/)); };
let endSeen = false; spy = (t) => { if (t.includes("CPUのデッキ：" + n1) && /待合画面に戻ります/.test(t)) endSeen = true; };
const room = () => !!btn(/^CPUだけ別のランダムなデッキにする/);
const fin = (await play(30, room)) || (await resign()) || (await run(20, room)); // 人のかわりは簡単な動きしかしないので、少し進めたら投了する
await wait(); await wait(); spy = null;
ok("終わったら、結果にデッキ名が出る", fin && endSeen && txt().includes(`対 ${n1}`) && all("input").some((x) => (x.value || x.getAttribute("value")) === "CPU：" + n1) , `${fin} ${endSeen} ${txt().slice(0, 500)}`);
ok("リプレイに本当のデッキ名が残る", store.get("index").some((x) => x.end && x.cpu === n1), JSON.stringify(store.get("index")));
ok("次は「もう一戦」（同じデッキ）と、別のランダムなデッキを選べる", !!btn(/^もう一戦$/) && !!btn(/^CPUだけ別のランダムなデッキにする/) && txt().includes("さっきと同じ：" + n1));
// 2戦目：同じデッキ
ok("さっきと同じデッキで始まる", (await start(/^もう一戦$/)) && lsJob().tier === t1 && name() === n1);
A.w.confirm = A.w.__dmAsk = () => true;
ok("投了しても、結果に進む", await resign(), txt().slice(-300));
// 3戦目：ランダムに戻る。前のデッキ以外の名前・カードは、始まるまで出ない（乱数を決めて、必ず違うデッキにする）
leaks.clear(); looks = 0; const old = new Set([n1, "【サンプル】", ...tier.decks.find((x) => x.id === t1).cards.flatMap((x) => [x.n, ...x.n.split("／")])]);
A.rnd = A.rnd || Math.random; const keepRnd = A.rnd; { const i = tier.decks.findIndex((x) => x.id === t1); A.rnd = () => (i < 4 ? 0.999 : 0); }
spy = (t) => { if (inGame()) return; looks++; for (const n of secret) if (!old.has(n) && ![...old].some((o) => o.includes(n)) && t.includes(n)) leaks.add(n + "：" + t.slice(Math.max(0, t.indexOf(n) - 60), t.indexOf(n) + 60)); };
click(/^CPUだけ別のランダムなデッキにする/); await run(0.3);
if (btn(/^お互いのデッキリスト/) && !inGame()) { click(/^お互いのデッキリスト/); await run(1); }
A.rnd = keepRnd; const s3 = await run(60, inGame); spy = null;
ok(`3戦目：またランダム（違うデッキ）・始まるまで出ない（${looks}回見た）`, s3 && lsJob().tier !== t1 && looks > 3 && !leaks.size && cpuCards().some((n) => !old.has(n)), `${s3} ${lsJob().tier} ${[...leaks].slice(0, 4).join("|")}`);
ok("3戦目：始まった後も出ない", !txt().includes(name()));
close();
// ---- 12-27：CPUのデッキも、自分のデッキと同じ一覧から選ぶ（押したらすぐ変わる・部屋と戦績はそのまま） ----
{
  const own = [0, 2].map((i) => ({ id: "s" + i, name: "ためし" + i, cards: DECKS[i].cards.map((x) => ({ n: x.n, q: x.q })) }));
  A.w.localStorage.setItem("deck_lists", JSON.stringify([...own, { id: "few", name: "少ないデッキ", cards: DECKS[0].cards.slice(0, 1).map((x) => ({ n: x.n, q: 1 })) }, { id: "ai", name: "予測のデッキ", prov: true, cards: own[0].cards }]));
  store.delete("last"); // 前の試合の「続きから」は出さない
  await open(); await run(3, () => btn(/^このCPUと対戦する/)); click(/^このCPUと対戦する/); await run(5, () => btn(/^対戦開始/));
  const sheet = async () => { const b = all("button").find((x) => x.getAttribute("aria-label") === "CPUのデッキを変える"); if (b) b.click(); await run(0.5); return all("[data-deckrow]").map((x) => x.getAttribute("data-deckrow")); };
  const take = async (id) => { await sheet(); const r = all("[data-deckrow]").find((x) => x.getAttribute("data-deckrow") === id); const b = r && [...r.querySelectorAll("button")][0]; if (b && !b.disabled) b.click(); await run(1.5); return !!b && !b.disabled && !/CPUのデッキを選ぶ/.test(txt()); };
  const same = (c, d) => c.filter((n) => d.cards.some((x) => x.n === n)).length === d.cards.reduce((n, x) => n + x.q, 0);
  const ids = await sheet();
  ok("一覧：ランダム・自分と同じ・保存したデッキ・サンプルが1つの一覧に並ぶ（予測だけの物は出さない）", ids[0] === "rand" && ids.includes("mine") && ids.includes("list:s0") && ids.includes("list:s2") && ids.includes("list:" + tier.decks[0].id) && !ids.includes("list:ai"), ids.join());
  ok("10枚未満のデッキは選べない（自分のデッキと同じ）", !(await take("list:few")));
  click(/^閉じる/); await run(0.5);
  const room0 = job;
  ok("押したらすぐ変わる・部屋はそのまま", (await take("list:s0")) && lsJob().deckName === "CPU：ためし0" && !lsJob().rand && job === room0 && txt().includes("ためし0"), JSON.stringify(lsJob()).slice(0, 200) + txt().slice(-200));
  ok("選んだデッキのCPUと対戦が始まる", (await start(/^対戦開始/)) && same(cpuCards(), own[0]), cpuCards().slice(0, 4).join());
  const lobby = async () => { all("button").find((b) => /メニュー/.test(b.textContent + b.getAttribute("aria-label"))).click(); await run(0.5); click(/^投了/); const see = () => all("button").some((x) => x.getAttribute("aria-label") === "CPUのデッキを変える"); let r = await run(25, () => see() || !!btn(/^(もう一戦|待合画面)/)); await wait(); if (!see()) { click(/待合画面/); r = await run(25, see); } return r; };
  ok("1戦目が終わる", await lobby(), txt().slice(-300));
  ok("2戦目の前に変えても、戦績が残る", (await take("list:s2")) && /1戦目/.test(txt()) && job === room0 && lsJob().deckName === "CPU：ためし2", txt().slice(0, 300));
  ok("変えたデッキで2戦目が始まる", (await start(/^もう一戦$/)) && same(cpuCards(), own[1]), cpuCards().slice(0, 4).join());
  await lobby();
  ok("戦績の相手のデッキ名も、変えた後の名前", all("input").some((x) => (x.value || x.getAttribute("value")) === "CPU：ためし2") || txt().includes("ためし2"));
  ok("自分と同じデッキ・ランダムにも戻せる", (await take("mine")) && lsJob().deckName === "CPU：ぼくのデッキ" && lsJob().cards.every((x) => mine.has(x.n)) && (await take("rand")) && lsJob().rand === 1 && !lsJob().tier && /お楽しみ/.test(txt()) && JSON.parse(A.w.localStorage.getItem("dmlog_cpu_rand")).on === true);
  ok("ランダムに戻しても始まる", (await start(/^もう一戦$/)) && !!lsJob().tier && same(cpuCards(), tier.decks.find((x) => x.id === lsJob().tier)));
  close();
}
// 実験機能を開いていない端末には見せない
{ const s = fs.readFileSync(`${ROOT}/src/SoloPlay.jsx`, "utf8"); ok("今までのCPU対戦と同じ端末だけに出す", /const canRand = labOn\(\) && loadTier/.test(s)); }
ok("例外が出ていない", !P.errs.length, JSON.stringify(P.errs.slice(0, 3)));
process.exit(ng ? 1 : 0);
