// 12-28（no-auto-advance）：せっかちに同じ所を続けて押す人のまね（本物のブラウザ・CPU対戦）。
//   PW=/tmp/pw node tools/pvp/tap.mjs --dir V|H [--dist 別の版のdist] [--sec 45] [--mode mash|calm|idle|turn|hide]
// 数える物：画面が出てから 250ミリ秒より前に置いた指で決まった選択（前の画面を押した指）と、だれも押していないのに決まった選択。どちらも 0 が正しい
import * as L from "./lib.mjs";
const av = process.argv, opt = (k, d) => { const i = av.indexOf("--" + k); return i > 0 ? av[i + 1] : d; };
const DIR = opt("dir", "V"), SEC = +opt("sec", "45"), MODE = opt("mode", "mash"), DIST = opt("dist", ""), Z = DIR === "H" ? { w: 956, h: 440 } : { w: 440, h: 956 };
const S = await L.serve(DIST ? { dist: DIST } : {}), b = await L.browser(), c = (n, q = 4) => ({ n, q });
const BD = "ボルシャック・ドラゴン", DD = "天災 デドダム", J = "解体人形ジェニー", HO = "閃光の守護者ホーリー";
const P = await L.person(b, S.url, { name: "A", deck: { name: "見本A", cards: [c(BD, 12), c(DD, 12), c(J, 8), c(HO, 8)] }, ...Z, seed: +opt("seed", "7") }), g = P.g, W = (m) => g.waitForTimeout(m);
await g.addInitScript(() => { for (const k of ["dmlog_deck_on", "dmlog_lab", "dmlog_build_on", "dmlog_train_on"]) localStorage.setItem(k, "1"); window.__dmlogSweepOn = true; window.__dmlogSweepBy = {}; });
await g.goto(S.url); await W(1200);
const hit = (re) => g.evaluate(([r]) => { const R = new RegExp(r), e = [...document.querySelectorAll("button")].filter((x) => x.offsetWidth && !x.disabled && getComputedStyle(x).visibility !== "hidden" && R.test((x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").trim())).pop(); if (e) e.click(); return !!e; }, [re.source]).catch(() => false);
await hit(/^デッキ$/); await W(500); await g.locator("text=CPUと対戦").first().click(); await W(2500); await hit(/^このCPUと対戦する$/); await W(2500);
for (let i = 0; i < 60 && !(await hit(/^対戦開始$/)); i++) await W(300);
const mine = () => g.evaluate(() => { const s = Object.values(window.__dmlogSweepBy || {})[0]; return !!s && s.vsPhase === "game" && s.vsTurn === "me" && s.live.current.turn > 0 && !s.live.current.ended && !s.fxRef.current; });
for (let i = 0; i < 60 && !(await mine()); i++) { await hit(/^(マリガンしない|このまま|攻撃を受ける.*|何も使わない|使わない|確認した|手札に加える|次へ)$/); await W(500); }
if (!(await mine())) { await g.screenshot({ path: "/tmp/shots/tap-ng.png" }); console.log("始まらない"); process.exit(1); }
// 見張り：いま何を聞かれているか・いつ出たか・指を置いた時刻
await g.evaluate(() => {
  const T = (window.__tap = { q: "", at: 0, sig: "", downs: [], bad: [], none: [], n: 0 });
  const D = (e) => e.isTrusted && (T.downs.push(performance.now()), T.ev && T.ev.push(`${Math.round(performance.now()) % 100000} 指`)); window.addEventListener("pointerdown", D, true);
  T.tool = -1e9; window.addEventListener("click", (e) => { if (!e.isTrusted) T.tool = performance.now(); }, true); // 道具が答えた物は数えない
  T.hits = []; document.addEventListener("click", (e) => { const b = e.target.closest && (e.target.closest("button") || e.target); T.hits.push(`${e.isTrusted ? "指" : "道具"}:${String(b.innerText || b.tagName).trim().slice(0, 14)}`); }, true);
  const top = Object.getOwnPropertyDescriptor(window, "__dmlogSweepBy") && (() => Object.values(window.__dmlogSweepBy)[0]);
  const see = () => {
    const s = top(); if (s) {
      const f = s.fxRef.current, x = f && f.steps && f.steps[f.i], sh = s.shSh && document.querySelector("[data-shpickview]") ? s.shSh : null /* 画面に出ているか */, ta = s.trigAskRef.current;
      const q = sh ? "盾:" + sh.q : ta ? "宣言" : s.nioQ ? "聞:" + s.nioQ.k : x && !["oppwait", "h2wait"].includes(x.k) ? `効果:${f.key}:${f.i}:${x.k}` : s.pay ? "払:" + s.pay.id : "";
      const v0 = !!document.querySelector("[data-shpickview]"); T.ev = T.ev || []; const es = `${s.shSh ? "q" + s.shSh.q.slice(-3) : "-"}|${s.shRdy ? "r" + s.shRdy.slice(-3) : "-"}|${v0 ? "見" : "-"}|${sh ? (sh.pick || []).join() : ""}|${f ? "fx" : ""}`; if (es !== T.es) T.ev.push(`${Math.round(performance.now()) % 100000} ${es}`), (T.es = es);
      const sel = sh ? (sh.pick || []).join() : f ? (f.sel || []).join() : "", now = performance.now();
      if (q !== T.q || sel !== T.sel) {
        const same = T.q.startsWith("盾:") && q !== T.q && s.shSh && T.q === "盾:" + s.shSh.q; if (same) { const q0 = T.q, a0 = T.at; setTimeout(() => { const s2 = top(); if (!(s2.shSh && "盾:" + s2.shSh.q === q0) && T.tool < a0) T.none.push(`${q0}決まった 0ms`); }, 500); } // 相手の盤面が届いて一瞬隠れただけの時は、決まっていない
        if (!same && T.q && T.tool < T.at && now - T.tool > 600 && (q !== T.q || sel.length > (T.sel || "").length)) { // 決まった・選ばれた
          T.n++; const d = T.downs.filter((t) => t > now - 700).pop(), what = q !== T.q ? "決まった" : "選ばれた";
          if (d == null) (T.dump = T.dump || []).push(T.ev.slice(-14).join("  ")), T.none.push(`${T.q}${what} ${Math.round(now - T.at)}ms`), (T.why = T.why || []).push(s.live.current.atk ? 1 : 0, s.hist.entries.slice(-3).map((e) => e.label).join("／").slice(0, 200)); else if (d - T.at < 250) (T.dump = T.dump || []).push(T.ev.slice(-14).join("  ")), T.bad.push(`${T.q}${what} 指は出てから${Math.round(d - T.at)}ミリ秒`);
        }
        if (q !== T.q) T.at = now;
        T.q = q; T.sel = sel;
      }
    }
    requestAnimationFrame(see);
  };
  see();
});
const board = () => g.evaluate(([BD, DD, J]) => {
  window.__tap.tool = performance.now() + 1500; // 盤面を置き直したのは、選択ではない
  const put = (w, o) => { const s = Object.values(w.__dmlogSweepBy)[0]; try { s.clearUI(); } catch { /**/ } s.change("点検：盤面", (st) => { const all = Object.keys(st.cards).filter((i) => !["hyper", "gr"].some((z) => (st.z[z] || []).includes(i))); for (const z of Object.keys(st.z)) if (!["hyper", "gr"].includes(z)) st.z[z] = []; st.atk = null; st.oppAtk = null; const take = (n) => { let k = n ? all.findIndex((i) => st.cards[i].n === n) : 0; if (k < 0) k = 0; return all.splice(k, 1)[0]; }; for (const [z, l] of Object.entries(o)) for (const n of l) { const i = take(n); st.z[z].push(i); st.cards[i] = { ...st.cards[i], up: z !== "shield", tap: false, under: [], bt: 0 }; } for (const i of all) { st.z.deck.push(i); st.cards[i] = { ...st.cards[i], up: false, tap: false, under: [] }; } }); };
  put(window, { battle: [BD, BD, J, BD], hand: [DD, J, DD], mana: Array(6).fill(BD), shield: [BD, BD, BD, BD, BD] });
  const f = document.querySelector('iframe[title="CPU"]'); put(f.contentWindow, { battle: [], hand: [null, null], mana: [null, null, null], shield: [null, null, null, null, null] });
}, [BD, DD, J]);
const act = (i) => g.evaluate((i) => { const s = Object.values(window.__dmlogSweepBy)[0], st = s.live.current, id = st.z.battle[i]; if (id == null) return; if (i === 9) return; const look = [{ k: "draw", n: 1, may: true, text: "カードを1枚引く" }, { k: "pick", from: "hand", to: "grave", n: 1, may: true, text: "手札を1枚捨てる" }, { k: "draw", n: 1, may: true, text: "カードを1枚引く" }]; if (i === 2) s.queue([s.mkEff(id, "点検A", [{ k: "pick", from: "hand", to: "mana", n: 1, may: true, text: "手札を1枚マナゾーンに置く" }, { k: "draw", n: 1, may: true, text: "カードを1枚引く" }, { k: "pick", from: "mana", to: "hand", n: 1, may: true, text: "マナゾーンから1枚手札に戻す" }], "creature"), s.mkEff(id, "点検B", look, "creature")]); else s.attack(id, "player"); }, i);
const t0 = Date.now(), pts = DIR === "V" ? [[220, 500], [220, 880], [330, 880], [110, 480], [330, 500]] : [[478, 220], [800, 410], [600, 410], [300, 220], [650, 220]];
const calm = { all: 0, ok: 0 }; let k = 0, rounds = 0, last = pts[0];
const seen = new Set();
while (Date.now() - t0 < SEC * 1000) {
  if (!(await mine())) { await hit(/^(攻撃を受ける.*|何も使わない|使わない|確認した|手札に加える|次へ|知らせを閉じる)$/); await W(400); if (!(await mine()) && ++k % 12 === 11) { await hit(/^(おまかせでブレイク|残りはおまかせでブレイク|ブレイクする|決定|選ばない|しない|引かない)$/); } if (k > 25) { console.log("続けられない", JSON.stringify(await g.evaluate(() => { const s = Object.values(window.__dmlogSweepBy)[0], f = s.fxRef.current, st = s.live.current; return { turn: s.vsTurn, ph: s.vsPhase, end: st.ended, res: !!s.vsResultRef.current, hits: window.__tap.hits.filter((x, i, a) => x !== a[i - 1]).slice(0, 60), fx: f && [f.name, f.i, (f.steps || []).map((y) => y.k), (f.wait || []).length], b: [...document.querySelectorAll("button")].filter((x) => x.offsetWidth).map((x) => x.innerText.trim()).filter(Boolean).slice(0, 14).join("|") }; }))); break; } continue; } k = 0;
  await board(); await W(900); rounds++;
  for (const i of [0, 2, 1, 3]) {
    await act(i);
    if (MODE === "mash") { // 押せる答え（ボタン・カード・シールド）の1つを選んで、同じ所を約0.12秒おきに押し続ける。出ていなければ前と同じ所
      for (let r = 0; r < 3; r++) {
        const p = (await g.evaluate((n) => { const l = [...document.querySelectorAll("[data-shpick],[data-tcard],[data-pcand],[data-opt],[data-choosebar] button,button")].filter((e) => { const q = e.getBoundingClientRect(); if (q.width < 8 || e.disabled || !/^(おまかせでブレイク|残りはおまかせでブレイク|ブレイクする|攻撃を通す|おまかせで通す|決定(?!（0).*|選ばない|しない|引かない|する|引く|次へ|この効果を処理する)$/.test(e.innerText.trim()) && !e.matches("[data-shpick],[data-tcard],[data-pcand],[data-opt]")) return false; const h = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!h && (h === e || e.contains(h)); }); if (!l.length) return null; const q = l[n % l.length].getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, (rounds * 7 + i * 3 + r * 5) % 11)) || pts[0];
        last = p; for (let j = 0; j < 6; j++) { await g.touchscreen.tap(...p); await W(60); }
      }
      await g.evaluate(() => { const e = [...document.querySelectorAll("button")].filter((x) => x.offsetWidth && x.innerText.trim() === "閉じる" && document.querySelector("[data-zonepage],[data-zv]")).pop(); if (e) e.click(); });
    }
    else if (MODE === "calm") { // ふつうの速さ：画面が変わってから 0.5秒で1回押す。受けてもらえた数を見る
      for (let r = 0; r < 7; r++) {
        const p = await g.evaluate(() => { const l = [...document.querySelectorAll("[data-choosebar] button,button")].filter((e) => { const q = e.getBoundingClientRect(); if (q.width < 8 || e.disabled || !/^(おまかせでブレイク|ブレイクする|する|引く|選ばない|しない|次へ|この効果を処理する)$/.test(e.innerText.trim())) return false; const h = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!h && (h === e || e.contains(h)); }); if (!l.length) return null; const q = l[0].getBoundingClientRect(); window.__tap.hits.length = 0; return [q.left + q.width / 2, q.top + q.height / 2]; });
        if (!p) { await W(350); continue; }
        await W(500); await g.touchscreen.tap(...p); await W(60); calm.all++; if (await g.evaluate(() => window.__tap.hits.some((x) => x.startsWith("指")))) calm.ok++; await W(200);
      }
    }
    else if (MODE === "idle") await W(6000);
    else if (MODE === "turn") { for (let j = 0; j < 4; j++) { await W(900); await g.setViewportSize(j % 2 ? { width: Z.w, height: Z.h } : { width: Z.h, height: Z.w }); } }
    else { await W(1200); await g.evaluate(() => { for (const h of [true, false]) { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event(h ? "blur" : "focus")); } }); await W(2500); }
    const q = await g.evaluate(() => window.__tap.q); if (q) seen.add(q.replace(/[^:]*$/, "").slice(0, 3));
    for (let j = 0; j < 10 && (await g.evaluate(() => { const s = Object.values(window.__dmlogSweepBy)[0], st = s.live.current; return !!(s.fxRef.current || st.atk || s.shSh || s.trigAskRef.current || s.pay || st.oppAtk); })); j++) { await W(250); await hit(/^(おまかせでブレイク|残りはおまかせでブレイク|ブレイクする|攻撃を通す|おまかせで通す|決定(?!（0)|選ばない|しない|引かない|使わない|次へ|この効果を処理する|キャンセル)$/); await W(200); }
  }
}
const r = await g.evaluate(() => ({ n: window.__tap.n, bad: window.__tap.bad, none: window.__tap.none, why: window.__tap.dump }));
console.log(`${DIST ? "前の版" : "いまの版"} ${DIR} ${MODE}：${rounds}回・見た選択 ${r.n}　前の画面の指で決まった ${r.bad.length}　押していないのに決まった ${r.none.length}　エラー ${P.errs.length}${calm.all ? `　ふつうの速さの指 ${calm.all}回のうち受けた ${calm.ok}` : ""}`);
const tally = (l) => { const m = {}; for (const x of l) { const y = x.replace(/:[^:決選指]*?(?=:\d+:|決|選)/, "").replace(/\d+ms/, ""); m[y] = (m[y] || 0) + 1; } return Object.entries(m).map(([a, n]) => `${a}×${n}`).join(" ／ "); };
if (r.bad.length) console.log("　指 " + tally(r.bad).slice(0, 700)); if (r.none.length) console.log("　押さず " + tally(r.none).slice(0, 700)); if (r.why) console.log("　記録 " + r.why.slice(0, 3).join("\n　　")); if (P.errs.length) console.log(P.errs.slice(0, 3).join("\n"));
await g.screenshot({ path: `/tmp/shots/tap-${DIST ? "old" : "new"}-${DIR}-${MODE}.png` }); process.exit(0);
