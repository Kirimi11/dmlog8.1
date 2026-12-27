// 覚えた呼び名（略称）でカードを探す：node tools/nick-search-test.mjs（12-27）
// ①一番上に全部出る・ほかの条件も効く ②今までの結果が1枚も消えず、順番もそのまま ③覚え直し・消すとすぐ変わる ④速さ ⑤画面（jsdom がある時だけ。JSDOM=…/api.js）
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const eb = path.join(R, "node_modules/.bin/esbuild");
if (!fs.existsSync(eb)) { console.log("（esbuild がないので飛ばす）"); process.exit(0); }
const out = path.join(os.tmpdir(), `dmlog-nick-${process.pid}.mjs`);
const b = spawnSync(eb, ["tools/ui/nickSearch.jsx", "--bundle", "--format=esm", "--platform=node", `--outfile=${out}`, "--jsx=automatic", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", "--define:import.meta.env={}", '--define:process.env.NODE_ENV="development"', "--banner:js=import{createRequire}from'module';const require=createRequire(import.meta.url);"], { cwd: R, encoding: "utf8" });
ok(b.status === 0, `まとめられる${b.status ? "：" + (b.stderr || "").slice(0, 600) : ""}`);
if (b.status) process.exit(1);

let JSDOM = null;
try { ({ JSDOM } = await import(process.env.JSDOM || "jsdom")); } catch { /* なし */ }
if (JSDOM) {
  const d = new JSDOM("<!doctype html><body></body>", { url: "https://example.test/", pretendToBeVisual: true });
  for (const k of ["window", "document", "localStorage", "sessionStorage", "HTMLElement", "Element", "Node", "Event", "MouseEvent", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) globalThis[k] = k === "window" ? d.window : typeof d.window[k] === "function" && /^(get|req|can)/.test(k) ? d.window[k].bind(d.window) : d.window[k];
  Object.defineProperty(globalThis, "navigator", { value: d.window.navigator, configurable: true });
  d.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  d.window.Element.prototype.scrollIntoView = () => {};
  globalThis.IntersectionObserver = globalThis.ResizeObserver = d.window.ResizeObserver = d.window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
} else {
  const m = new Map();
  globalThis.localStorage = globalThis.sessionStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  globalThis.window = Object.assign(new EventTarget(), { localStorage });
}
globalThis.fetch = async (u) => {
  const f = path.join(R, "public", String(u).split("/").pop().split("?")[0]);
  return fs.existsSync(f) ? { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(f, "utf8")) } : { ok: false, status: 404, json: async () => ({}) };
};
const M = await import(out);
fs.unlinkSync(out);
const { Cards: C, Nick: N, matchHit } = M;
const db = await C.loadCards();
const S = (q, o = {}) => C.searchCards(db, q, { limit: 0, sort: "match", ...o }).map((c) => c.n);
// 呼び名なしの結果（「カードの話じゃない」と覚えた言葉は、今までの検索と同じになる）
const old = (q, o) => { const keep = localStorage.getItem(N.NICK_KEY); N.learnNick(q, []); const r = S(q, o); keep == null ? localStorage.removeItem(N.NICK_KEY) : localStorage.setItem(N.NICK_KEY, keep); return r; };
const starts = (a, b) => b.every((n, i) => a[i] === n);
const DED = "天災 デドダム", JAO = ["CRY-S-MAX ジャオウガ", "鬼ヶ大王 ジャオウガ"], TABI = "ジョギラゴン＆ジョニー 〜Jの旅路〜";

// ---- ① ----
for (const [s, n] of N.NICKS) ok(S(s)[0] === n || N.NICKS.some(([t, m]) => N.fold(t) === N.fold(s) && S(s)[0] === m), `表：${s} → ${n}`);
ok(S("ＰＰＰ")[0] === "PP-「P」" && S("ざぜぜーん")[0] === "楯教の求道者 ザゼ・ゼーン", "全角・ひらがなでも同じ");
ok(JAO.every((n) => db.list.some((c) => c.n === n)), "テストに使うカードがある");
N.learnNick("じゃお", JAO);
ok(starts(S("じゃお"), JAO) && starts(S("ジャオ"), JAO), "何枚も当てはまる呼び名は、全部を覚えた順に上へ");
ok(starts(S("ジャオ", { sort: "cost" }), JAO) && starts(S("ジャオ", { sort: "name" }), JAO), "並べ替えを選んでいても上");
const civ = (n) => db.list.find((c) => c.n === n).c;
ok(!civ(TABI).includes("闇") && S("旅路", { civs: ["闇"] }).every((n) => n !== TABI) && S("旅路", { civs: [civ(TABI)[0]] })[0] === TABI, "文明の条件に合わない時は出さない");
ok(!S("旅路", { costMax: "1" }).includes(TABI) && !S("旅路", { type: "呪文" }).includes(TABI), "コスト・種類の条件も効く");
ok(JSON.stringify(S("旅路を")) === JSON.stringify(old("旅路を")) && JSON.stringify(S("ジャオウガ")) === JSON.stringify(old("ジャオウガ")), "呼び名がまるごとでない時は、今までと同じ");
N.learnNick("旅路", [DED]);
ok(S("旅路")[0] === DED && S("旅路").includes(TABI), "覚えた呼び名は表より先。表のカードも今までの一致で残る");
N.dropNick("旅路");
ok(S("旅路")[0] === TABI, "消すとすぐ表にもどる");
N.learnNick("ないカード", ["この名前のカードはない"]);
ok(S("ないカード").length === old("ないカード").length, "カードデータにない正式名は出さない");
localStorage.setItem(N.NICK_KEY, "{こわれた");
ok(S("デドダム")[0] === old("デドダム")[0] && S("旅路")[0] === TABI, "覚えた物がこわれていても探せる");
localStorage.removeItem(N.NICK_KEY);

// ---- ② 今までの結果：1枚も消えない・順番も同じ ----
const qs = [...N.NICKS.map((x) => x[0]), "ドラゴン", "ボルシャック", "a", "ア", "天災", "デドダム", "クロック", "竜 創世", "ああ", "constructor", "7777777"];
let bad = 0;
for (const q of qs) for (const o of [{}, { sort: "" }, { sort: "cost" }, { sort: "new" }, { civs: ["火"] }, { limit: 60 }]) {
  const lim = o.limit || 0, was = old(q, { ...o, limit: 0 }), now = S(q, { ...o, limit: 0 });
  const top = new Set(N.nickNames(q)), same = (l) => l.filter((n) => !top.has(n)).join("|");
  if (was.some((n) => !now.includes(n)) || same(was) !== same(now) || (lim && S(q, o).length > lim)) bad++;
}
ok(!bad, `今までの結果はそのまま後ろに続く（${qs.length}語×6通り）`);

// ---- デッキのまとめ貼り・記録の検索 ----
ok(C.nickOne(db, "ザゼゼーン") === "楯教の求道者 ザゼ・ゼーン" && C.nickOne(db, DED) === DED && C.nickOne(db, "なぞのカード") === "なぞのカード", "まとめ貼り：1枚に決まる呼び名だけ正式名に");
N.learnNick("じゃお", JAO);
ok(C.nickOne(db, "じゃお") === "じゃお", "まとめ貼り：何枚もある呼び名は決めつけない");
const rec = { opponent: "見本", opponentDeck: "青単", keyCards: [TABI] };
ok(matchHit(rec, "見本 旅路", "x") && matchHit({ ...rec, keyCards: ["PP-「P」"] }, "ppp", "x") && !matchHit(rec, "ppp", "x"), "記録の検索：相手が使ったカードを呼び名で");

// ---- 対戦中の「カード名を1つ言う」（SoloPlay の modeFind を取り出して動かす） ----
const solo = fs.readFileSync(path.join(R, "src/SoloPlay.jsx"), "utf8"), i0 = solo.indexOf("const modeFind = "), src = solo.slice(i0, solo.indexOf("const modeAdd = ", i0));
const modeFind = new Function("cardsNow", "nickCards", "ignNameNg", `${src}\nreturn modeFind;`)(() => db, C.nickCards, () => false);
const say = (q, more = {}) => modeFind({ options: [{ text: "PP-「P」" }], more: { k: "name", not: [], src: 1, ...more } }, q).map((x) => x.text);
ok(say("旅路")[0] === TABI && !say("ppp").includes("PP-「P」") && !say("旅路", { not: [TABI] }).includes(TABI) && !say("旅路", { k: "race" }).includes(TABI), "カード名を言う効果：呼び名で先頭に。もう並んでいる物・言えない物・種族の時は出さない");

// ---- ④ 速さ ----
const time = (f) => { const t = []; for (let i = 0; i < 40; i++) { const a = performance.now(); f(); t.push(performance.now() - a); } return t.sort((x, y) => x - y)[20]; };
for (let i = 0; i < 100; i++) N.learnNick(`よびな${i}`, [DED]);
const tn = time(() => S("旅路")), t0 = time(() => S("旅路の")), td = time(() => S("ドラゴン"));
console.log(`    1回の検索：呼び名 ${tn.toFixed(1)}ms・呼び名でない言葉 ${t0.toFixed(1)}ms・「ドラゴン」 ${td.toFixed(1)}ms（${db.list.length}枚）`);
ok(tn < t0 * 2 + 5, "呼び名を引いても、検索はほとんど遅くならない");
localStorage.removeItem(N.NICK_KEY);

// ---- ⑤ 画面 ----
if (!JSDOM) console.log("（jsdom がないので画面は飛ばす）");
else {
  const { act, createRoot, createElement: h } = M;
  const styles = new Proxy({}, { get: () => ({}) }), P = C.palette();
  const nap = (ms) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
  const type = async (el, v) => { await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, v); el.dispatchEvent(new window.Event("input", { bubbles: true })); }); await nap(60); };
  const press = async (el) => { await act(async () => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }))); await nap(20); };
  const show = async (el) => { const box = document.body.appendChild(document.createElement("div")), root = createRoot(box); await act(async () => root.render(el)); await nap(60); return { box, end: () => act(async () => { root.unmount(); box.remove(); }) }; };
  const input = (box, ph) => [...box.querySelectorAll("input,textarea")].find((x) => (x.placeholder || "").includes(ph));
  const pics = (box) => [...box.querySelectorAll("img[alt],[title],[aria-label]")].map((x) => x.getAttribute("alt") || x.getAttribute("title") || x.getAttribute("aria-label"));

  let got = [];
  let v = await show(h(C.CardPicker, { styles, onPick: (n) => got.push(n) }));
  await type(input(v.box, "検索"), "旅路");
  const btn1 = () => [...v.box.querySelectorAll("button")][1];
  ok(btn1().textContent.includes("Jの旅路"), "カードを選ぶ欄：一番上に出る");
  await act(async () => N.learnNick("旅路", [DED])); await nap(20);
  ok(btn1().textContent.includes("デドダム"), "カードを選ぶ欄：入れたまま覚え直すと、すぐ変わる");
  await act(async () => N.dropNick("旅路")); await nap(20);
  await press(v.box.querySelector("button"));
  ok(got[0] === TABI, "カードを選ぶ欄：「追加」で正式名が入る");
  await v.end();

  v = await show(h(C.CardBrowserScreen, { styles, deckProfiles: [], deckLists: [], matches: [], onAddToDeck() {}, onClose() {}, embedded: true }));
  await type(input(v.box, "カード名"), "ザゼゼーン");
  ok(/ザゼ・ゼーン/.test(pics(v.box).find((t) => db.byName.has(C.normCard(t))) || ""), "カード図鑑・デッキ作成の検索：呼び名のカードが先頭");
  await v.end();

  const list = [{ id: "d1", name: "赤い山", cards: [{ n: TABI, q: 4 }] }, { id: "d2", name: "青い山", cards: [{ n: DED, q: 4 }] }];
  v = await show(h(C.DeckBuilder, { styles, lists: list, onSave() {}, deckProfiles: [], matches: [] }));
  await type(input(v.box, "デッキ名・カード名・メモ"), "メラベンチャー");
  ok(v.box.textContent.includes("0件／2件"), "保存したデッキ：入っていない呼び名は0件");
  await type(input(v.box, "デッキ名・カード名・メモ"), "旅路");
  ok(v.box.textContent.includes("1件／2件") && v.box.textContent.includes("赤い山"), "保存したデッキ：呼び名のカードが入ったデッキ");
  await act(async () => N.learnNick("ででど", [DED])); await nap(20);
  await type(input(v.box, "デッキ名・カード名・メモ"), "ででど");
  ok(v.box.textContent.includes("1件／2件") && v.box.textContent.includes("青い山"), "保存したデッキ：覚えた呼び名でも");
  await v.end();

  const side = (cards) => ({ deck: { id: "x", name: "x", cards }, fill: {}, hand: [], mana: [], battle: [], grave: [], shield: [], turn: 1 });
  v = await show(h(M.BoardEdit, { P, db, board: { name: "b", who: "me", first: "me", me: side([[DED, 4], [TABI, 4]]), cpu: side([[DED, 4]]) }, onStart() {}, onBack() {} }));
  const add = [...v.box.querySelectorAll("button")].find((x) => /手札.*(足|置)/.test(x.getAttribute("aria-label") || "") || x.getAttribute("data-be") === "add");
  if (add) await press(add);
  const nm = () => [...v.box.querySelectorAll('[data-be="pick"]')].map((x) => x.getAttribute("data-name"));
  ok(!!input(v.box, "名前でさがす"), "盤面を作る：カードを足す画面が開く");
  if (input(v.box, "名前でさがす")) {
    await type(input(v.box, "名前でさがす"), "ででど");
    ok(nm()[0] === DED, "盤面を作る：デッキのカードを覚えた呼び名で");
    await type(input(v.box, "名前でさがす"), "ザゼゼーン");
    ok(nm()[0] === "楯教の求道者 ザゼ・ゼーン", "盤面を作る：デッキにないカードも呼び名で");
    await type(input(v.box, "名前でさがす"), "");
    ok(nm().join() === [DED, TABI].join(), "盤面を作る：何も入れない時は今までどおり");
  }
  await v.end();

  localStorage.setItem("deck_lists", JSON.stringify(list));
  v = await show(h(M.DeckPick, { P, db, title: "x", onPick() {}, onClose() {} }));
  const dn = () => [...v.box.querySelectorAll('[data-deckpick] b')].map((x) => x.textContent).join();
  ok(/赤い山/.test(dn()) && /青い山/.test(dn()), "デッキを選ぶ画面：何も入れない時は全部");
  await type(input(v.box, "さがす"), "ででど");
  ok(dn() === "青い山", "デッキを選ぶ画面：呼び名で");
  await v.end();
  const ctx = M.makeCtx({ list: db.list, find: (n) => C.findCard(db, n), races: db.races });
  v = await show(h(M.EditPanel, { P, c: { cards: [{ n: DED, q: 4 }] }, ctx, pool: [], onDone() {}, onCancel() {} }));
  await type(input(v.box, "入れるカード"), "ザゼゼーン");
  ok([...v.box.querySelectorAll("button")].some((x) => /ザゼ/.test(x.textContent)), "CPUと構築する：入れるカードを呼び名で");
  await v.end();
}
console.log(ng ? `${ng} NG` : "ALL OK");
process.exit(ng ? 1 : 0);
