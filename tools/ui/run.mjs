import fs from "node:fs";
import path from "node:path";
const { JSDOM } = await import(process.env.JSDOM || "jsdom");
const REPO = process.env.REPO || new URL("../..", import.meta.url).pathname;
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window;
for (const k of ["window","document","navigator","localStorage","sessionStorage","HTMLElement","Node","Event","CustomEvent","MouseEvent","KeyboardEvent","PointerEvent","getComputedStyle","requestAnimationFrame","cancelAnimationFrame","DOMParser","Image","HTMLCanvasElement","File","FileReader","Blob","URL","MutationObserver","Option","location","history","matchMedia","innerWidth","innerHeight","screen","devicePixelRatio","self"]) { try { if (!(k in globalThis) || ["navigator","window","document","location","self"].includes(k)) Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch {} }
globalThis.window.matchMedia = globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
globalThis.ResizeObserver = w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.IntersectionObserver = w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.PointerEvent = w.PointerEvent || w.MouseEvent;
w.HTMLElement.prototype.scrollIntoView = function () {};
w.HTMLCanvasElement.prototype.getContext = () => null;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
{ let seed = 12345; Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); } // 毎回同じシャッフルにする
const pub = path.join(REPO, "public");
const realFetch = globalThis.fetch;
globalThis.fetch = w.fetch = async (u) => {
  const p = String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "");
  const f = path.join(pub, p);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { const t = fs.readFileSync(f, "utf8"); return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t }; }
  return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
};
const errs = [];
w.addEventListener("error", (e) => errs.push("window error: " + (e.error && e.error.stack || e.message)));
const ce = console.error; console.error = (...a) => { errs.push("console.error: " + a.map(String).join(" ").slice(0, 600)); };
const log = (...a) => process.stderr.write(a.join(" ") + "\n");
log("import bundle");
const { run, act } = await import(process.env.BUNDLE || "./bundle.mjs");
log("imported");
// デッキ：手札に来るカードを選べるよう、同じ数枚で40枚
const cards = JSON.parse(fs.readFileSync(path.join(pub, "cards.json"), "utf8"));
const texts = JSON.parse(fs.readFileSync(path.join(pub, "cards-text.json"), "utf8"));
const list = Array.isArray(cards) ? cards : cards.list || Object.values(cards);
const names = (process.env.CARDS || "ボルシャック・ドラゴン,天災 デドダム,ジョジョジョ・ジョーカーズ,ゲット・レディ,予言者ファルシ").split(",");
const rows = names.map((n) => { const c = list.find((x) => x.n === n); const t = texts[n] || []; if (c) { c.e = t[0] || ""; (c.b || []).forEach((b, i) => (b.e = t[i + 1] || "")); } return { n, q: 8, c }; });
log("rows ready");
const t0 = Date.now();
setTimeout(() => { log("TIMEOUT 60s; errs:", errs.slice(0,5).join("\n")); process.exit(2); }, 60000).unref();
const { el } = await run(globalThis.__REPLAY || { rows }); // __REPLAY：報告の盤面から（tools/report-replay.mjs）
await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
log("mounted ms", Date.now() - t0, "errs", errs.length);
const btns = () => [...el.querySelectorAll("button")].map((b) => b.textContent.trim()).filter(Boolean);
log("buttons:", btns().slice(0, 40).join(" | "));
const handEls = [...el.querySelectorAll("[data-cid]")];
log("data-cid els", handEls.length);

log(errs.slice(0, 8).join("\n"));
if (!process.env.KEEP) process.exit(0);
export { el, act, errs, btns };
