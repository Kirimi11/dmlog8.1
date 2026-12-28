// 12-28（move-behind）：カードの移動が、選ぶ画面の後ろで見えるか・相手の動きの知らせがすぐ消えるか（本物のブラウザ・CPU対戦の画面）。
//   PW=/tmp/pw node tools/pvp/behind.mjs --dir V|H [--dist 別の版のdist] [--shot フォルダ] [--only 場面]
// 動いているカードが、選ぶ画面・選べるカード・ボタンと重なった所で、どちらが手前かを毎コマ数える。front（移動が手前）は 0 が正しい
import fs from "node:fs"; import * as L from "./lib.mjs";
const av = process.argv, opt = (k, d) => { const i = av.indexOf("--" + k); return i > 0 ? av[i + 1] : d; };
const DIR = opt("dir", "V"), DIST = opt("dist", ""), SHOT = opt("shot", ""), ONLY = opt("only", ""), Z = DIR === "H" ? { w: 956, h: 440 } : { w: 440, h: 956 };
if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const S = await L.serve(DIST ? { dist: DIST } : {}), b = await L.browser(), c = (n, q = 4) => ({ n, q });
const SG = "絶望神サガ", BD = "ボルシャック・ドラゴン", J = "解体人形ジェニー", HD = "デーモン・ハンド";
const P = await L.person(b, S.url, { name: "A", deck: { name: "見本A", cards: [c(SG, 8), c(BD, 16), c(J, 8), c(HD, 8)] }, ...Z, seed: 7 }), g = P.g, W = (m) => g.waitForTimeout(m);
await g.addInitScript(() => { for (const k of ["dmlog_deck_on", "dmlog_lab", "dmlog_build_on", "dmlog_train_on"]) localStorage.setItem(k, "1"); window.__dmlogSweepOn = true; window.__dmlogSweepBy = {}; });
await g.goto(S.url); await W(1000);
const hit = (re) => g.evaluate(([r]) => { const R = new RegExp(r), e = [...document.querySelectorAll("button")].filter((x) => x.offsetWidth && !x.disabled && getComputedStyle(x).visibility !== "hidden" && R.test((x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").trim())).pop(); if (e) e.click(); return !!e; }, [re.source]).catch(() => false);
await hit(/^デッキ$/); await W(500); await g.locator("text=CPUと対戦").first().click(); await W(2000); await hit(/^このCPUと対戦する$/); await W(2000);
for (let i = 0; i < 60 && !(await hit(/^対戦開始$/)); i++) await W(300);
const mine = () => g.evaluate(() => { const s = Object.values(window.__dmlogSweepBy || {})[0]; return !!s && s.vsPhase === "game" && s.vsTurn === "me" && s.live.current.turn > 0 && !s.fxRef.current; });
for (let i = 0; i < 80 && !(await mine()); i++) { await hit(/^(マリガンしない|このまま|攻撃を受ける.*|何も使わない|使わない|確認した|手札に加える|次へ)$/); await W(400); }
if (!(await mine())) { await g.screenshot({ path: "/tmp/shots/behind-ng.png" }); console.log("始まらない"); process.exit(1); }
// 見張り
await g.evaluate(() => {
  const T = (window.__bh = { front: 0, back: 0, note: null, hits: new Set(), pause: false, paused: false });
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 4 && r.height > 4 && s.visibility !== "hidden" && +s.opacity > 0.1; };
  const see = () => {
    const mv = [...document.querySelectorAll("[data-flylayer] > div, [data-discshow] span, [data-breakshow] span, [data-bigplay] > span")].filter(vis);
    const up = [...document.querySelectorAll('[data-tray],[data-opttray],[data-shpickview],[data-showtray],[data-twinpick],[data-quickask],[data-win="dim"],[data-choosetop] b,[data-choosebar] button,[data-atkmark]')].filter(vis);
    const box = document.querySelector("[data-choosetop]") && !document.querySelector("[data-tray]") ? [...document.querySelectorAll("[data-oppc],[data-zone=battle] [data-cid]")].filter((e) => vis(e) && !/grayscale/.test(getComputedStyle(e).filter) && +getComputedStyle(e).opacity > 0.9) : [];
    if (mv.length && up.length) {
      mv.forEach((m) => { m.style.pointerEvents = "auto"; m.querySelectorAll("*").forEach((x) => (x.style.pointerEvents = "auto")); });
      for (const m of mv) for (const u of [...up, ...box]) {
        const a = m.getBoundingClientRect(), d = u.getBoundingClientRect(), x0 = Math.max(a.left, d.left, 0), x1 = Math.min(a.right, d.right, innerWidth), y0 = Math.max(a.top, d.top, 0), y1 = Math.min(a.bottom, d.bottom, innerHeight);
        if (x1 - x0 < 4 || y1 - y0 < 4) continue;
        const e = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2), f = !!e && mv.some((q) => q === e || q.contains(e));
        T[f ? "front" : "back"]++; T.hits.add([...u.attributes].map((q) => q.name).find((q) => /^data-/.test(q)) || u.parentElement.getAttributeNames().find((q) => /^data-/.test(q)));
        if (T.pause && !T.paused && a.width > 30 && a.left > 0 && (m.getAnimations()[0] || { currentTime: 999 }).currentTime > 180) { T.paused = true; document.getAnimations().forEach((q) => q.pause()); }
      }
    }
    const n = [...document.querySelectorAll("div")].find((e) => e.childElementCount === 0 && e.textContent === "相手のカードが移動") || document.querySelector("[data-pickshow],[data-repl]"), now = performance.now();
    if (n && vis(n)) { if (!T.note) T.note = { a: now }; T.note.z = now; }
    requestAnimationFrame(see);
  };
  see();
});
const S0 = (f, a) => g.evaluate(([f, a]) => new Function("s", "a", f)(Object.values(window.__dmlogSweepBy)[0], a), [f, a]);
const put = (o) => S0(`try { s.clearUI(); s.fxStop(); } catch {} s.setFx(null); s.setOppMove(null); s.setOppPick(null);
  s.change("点検：盤面", (st) => { const all = Object.keys(st.cards).filter((i) => !["hyper", "gr"].some((z) => (st.z[z] || []).includes(i))); for (const z of Object.keys(st.z)) if (!["hyper", "gr"].includes(z)) st.z[z] = []; st.atk = null; st.oppAtk = null;
    const take = (n) => { const k = all.findIndex((i) => st.cards[i].n === n); if (k < 0) throw new Error("ない " + n); return all.splice(k, 1)[0]; };
    for (const z of Object.keys(a)) for (const n of a[z]) { const i = take(n); st.z[z].push(i); st.cards[i] = { ...st.cards[i], up: z !== "shield", tap: false, under: [], bt: 0 }; }
    for (const i of all) { st.z.deck.push(i); st.cards[i] = { ...st.cards[i], up: false, tap: false, under: [] }; } });`, o);
const fx = (steps, k = 0) => S0(`const id = s.live.current.z.battle[a.k]; s.queue([s.mkEff(id, s.live.current.cards[id].n, a.steps, "creature")]);`, { steps, k });
const clr = (pause) => g.evaluate((p) => { const T = window.__bh; T.front = T.back = 0; T.note = null; T.hits = new Set(); T.pause = p; T.paused = false; }, pause);
const get = () => g.evaluate(() => { const T = window.__bh; return { 手前: T.front, 後ろ: T.back, 重なった物: [...T.hits].join(" "), 知らせ: T.note ? Math.round(T.note.z - T.note.a) / 1000 : 0 }; });
const board = { battle: [SG, BD, J], hand: [BD, J, HD], grave: [SG, J, BD, J], mana: Array(6).fill(BD), shield: Array(5).fill(BD) };
const SAGA = [{ k: "draw", n: 1 }, { k: "pick", from: "hand", n: 1, to: "grave", f: {}, cond: "" }, { k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "battle", f: { max: 5, any: [{ word: "ゴッド" }, { max: 5, word: "オリジン" }] }, cond: "コスト5以下のゴッドまたはコスト5以下のオリジン" }, { k: "self", to: "grave", may: false, ifPrev: true }];
const shot = async (n) => { if (!SHOT) return; for (let i = 0; i < 25 && !(await g.evaluate(() => window.__bh.paused)); i++) await W(40); await g.screenshot({ path: `${SHOT}/${DIR}-${n}.png` }); await g.evaluate(() => document.getAnimations().forEach((q) => { try { q.play(); } catch { /**/ } })); };
const tap1 = () => g.evaluate(() => { const e = document.querySelector('[data-tcard="1"]'); if (e) e.click(); return !!e; });
const mvs = (n) => S0(`s.setOppMove({ key: Date.now(), items: Array.from({ length: a }, (_, i) => ({ n: ["${BD}", "${J}", "${HD}"][i % 3], from: "battle", to: "grave" })) });`, n);
const GO = /^(決定|捨てる|出す|場に出す|バトルゾーンに出す|手札に戻す|手札に加える)$/;
const SC = {
  async saga() { await fx(SAGA); await shot("saga1"); await W(1300); await tap1(); await W(300); await clr2(); await hit(GO); await shot("saga2"); await W(1500); const q = await g.evaluate(() => (document.querySelector("[data-choosetop]") || {}).innerText || ""); await tap1(); await W(300); await hit(GO); await W(1500); const z = await S0("const z = s.live.current.z; return [z.battle.length, z.grave.length, !!s.fxRef.current]"); console.log(DIR, "  蘇生の画面：", q.replace(/\s+/g, " "), "　終わり：場", z[0], "墓地", z[1], z[2] ? "（まだ途中）" : ""); },
  async board() { await fx([{ k: "draw", n: 2 }, { k: "pick", from: "battle", n: 1, to: "grave", f: {}, cond: "クリーチャー" }]); await shot("board"); await W(1500); },
  async opts() { await fx([{ k: "draw", n: 2 }, { k: "modes", n: 1, text: "次の中から1つ選ぶ", options: [{ text: "カードを1枚引く", steps: [{ k: "draw", n: 1 }] }, { text: "自分のマナゾーンにあるカードを1枚手札に戻す", steps: [{ k: "draw", n: 1 }] }] }]); await shot("opts"); await W(1500); },
  async note1() { await mvs(1); await W(700); if (SHOT) await g.screenshot({ path: `${SHOT}/${DIR}-note1.png` }); await W(4600); },
  async note3() { await mvs(3); await W(7000); },
  async chain() { for (let i = 0; i < 4; i++) { await mvs(1); await W(500); } await W(4500); },
  async pick() { await S0(`s.setOppPick({ key: Date.now(), n: "${J}", kind: "効果", items: [{ t: "相手のクリーチャーを1体選び、持ち主の手札に戻す。その後、カードを1枚引いてもよい。", c: 1 }] });`); await W(7000); },
  async noteAsk() { await mvs(1); await W(100); await fx([{ k: "pick", from: "grave", n: 1, may: true, to: "hand", f: {}, cond: "" }]); await W(1200); const st = await get(); if (SHOT) await g.screenshot({ path: `${SHOT}/${DIR}-noteask.png` }); await tap1(); await W(300); await clr(false); await hit(GO); await W(4200); console.log(DIR, "  選ぶ画面の前まで", st.知らせ, "秒"); },
};
let keep = null; const clr2 = async () => { keep = await get(); await clr(!!SHOT); };
let ng = 0;
for (const [n, f] of Object.entries(SC)) {
  if (ONLY && !ONLY.split(",").includes(n)) continue;
  await put(board); await W(1000); keep = null; await clr(!!SHOT && !/^note|chain|^pick$/.test(n)); await f();
  const r = await get(); if (keep) (r.手前 += keep.手前), (r.後ろ += keep.後ろ), (r.重なった物 = `${keep.重なった物} ${r.重なった物}`);
  if (r.手前) ng++; console.log(DIR, n, JSON.stringify(r));
}
if (P.errs.length) { ng++; console.log("エラー", P.errs.slice(0, 3)); }
console.log(ng ? `NG ${ng}` : "OK"); await b.close(); S.srv.close(); process.exit(ng ? 1 : 0);
