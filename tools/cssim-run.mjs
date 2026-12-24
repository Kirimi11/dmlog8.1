// CSシミュレーターを端末の外（GitHub Actions）で回す道具（2026-12-23）。アプリと同じ計算（src/csSim.js）・同じリストの当て方・同じ本物のCPU対戦。
//   node tools/cssim-run.mjs gather <分布.json>                      → リストを集めて DECKS 行に出す（DUEL HUB は api/dhub.js と同じ読み方）
//   node tools/cssim-run.mjs games <分布.json> <shard> <shards> <数> → 人数の積の大きい組から、shard 番目の組を1試合ずつ（GAME 行）。先に npx vite build と playwright
//   node tools/cssim-run.mjs sim <分布.json> <ログ…>                → ログの DECKS・GAME 行から相性を作り、CS を回して表にする＋相手のデッキ読みの当たり方
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { matchArch, simulate, hashSig, addCsGame, recOf, winProb, coverage, swissRounds, defaultCut, parseDist } from "../src/csSim.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const [mode, distF, ...rest] = process.argv.slice(2);
const dist = parseDist(fs.readFileSync(distF, "utf8"));
const normCard = (s) =>
  (s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s《》「」『』〈〉＜＞<>・･·•∙=＝\-‐－ー―〜~、。,.!！?？'‘’"“”〝〟´`()（）[\]【】{}/／\\:：;；#＃&＆★☆♪…‥*＊+＋_|｜]/g, "");
const sig = (cards) => [...cards].map((c) => `${c.n}×${+c.q || 0}`).sort().join("|"); // buildReal.js の deckSig と同じ
const tot = (cs) => cs.reduce((n, x) => n + x.q, 0);

async function gather() {
  const cards = JSON.parse(fs.readFileSync(path.join(root, "public/cards.json"), "utf8"));
  const by = new Map(cards.map((c) => [normCard(c.n), c.n]));
  const resolve = (list) => {
    const agg = new Map();
    list.forEach(({ n, q }) => {
      let hit = by.get(normCard(n));
      if (!hit) {
        const k = normCard(String(n).split(/[/／]/)[0]);
        const hs = k.length >= 3 ? cards.filter((c) => normCard(c.n).startsWith(k)) : [];
        if (hs.length === 1) hit = hs[0].n;
      }
      if (hit) agg.set(hit, Math.min(4, (agg.get(hit) || 0) + q));
    });
    const cs = [...agg].map(([n, q]) => ({ n, q }));
    let t = tot(cs);
    for (const x of [...cs].sort((a, b) => b.q - a.q)) while (t < 40 && x.q < 4) x.q++, t++;
    return t === 40 ? cs : null;
  };
  const tier = JSON.parse(fs.readFileSync(path.join(root, "public/tier-lists.json"), "utf8"));
  const cands = tier.decks.map((d) => ({ name: d.archetype, cards: d.cards, pri: 2, src: "tier", slug: d.key }));
  const out = dist.decks.map((d) => {
    const m = matchArch(d.name, cands);
    return { ...d, list: m ? { name: m.cand.name, cards: m.cand.cards, src: "tier" } : null };
  });
  const miss = out.filter((d) => !d.list).map((d) => d.name);
  const { default: handler } = await import("../api/dhub.js");
  for (let i = 0; i < miss.length; i += 8) {
    let j = null;
    await handler({ query: { names: miss.slice(i, i + 8).join(",") } }, { setHeader() {}, status: () => ({ json: (x) => (j = x) }) });
    Object.entries((j && j.found) || {}).forEach(([n, f]) => {
      const cs = resolve(f.cards.filter((c) => c.zone === "main").map((c) => ({ n: c.name, q: c.q })));
      const d = out.find((x) => x.name === n);
      if (cs && d) d.list = { name: f.arch, cards: cs, src: "dhub", from: f.from };
    });
  }
  console.log("DECKS " + JSON.stringify(out));
  return out;
}

async function games(decks, shard, shards, limit) {
  const ts = decks.filter((d) => d.list);
  const pairs = [];
  for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) if (sig(ts[i].list.cards) !== sig(ts[j].list.cards)) pairs.push([ts[i], ts[j], ts[i].count * ts[j].count]);
  pairs.sort((a, b) => b[2] - a[2]);
  // FOCUS：そのデッキを含む組だけ・PER：1組の試合数（先後を入れかえる）
  const focus = process.env.FOCUS || "";
  const per = +(process.env.PER || 1);
  const oppRe = process.env.OPP ? new RegExp(process.env.OPP) : null; // 担当 sousei3：OPP：相手のデッキの名前（正規表現）で組を絞る（確かめる用）
  const sel = pairs.filter((p) => !focus || p[0].name.includes(focus) || p[1].name.includes(focus)).filter((p) => !oppRe || oppRe.test(p[0].name.includes(focus) ? p[1].name : p[0].name)).flatMap((p) => Array.from({ length: per }, () => p));
  const mine = sel.filter((_, k) => k % shards === shard).slice(0, limit);
  // GUIDE=1：realGame と同じく、TopTier の動画のまとめに合うデッキの回し方を入れてから戦う（ブラウザの localStorage に入れる）
  let guideLs = {};
  if (process.env.GUIDE) {
    const mem = new Map();
    globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
    globalThis.window = globalThis;
    globalThis.dispatchEvent = () => {};
    const { learnGuide } = await import("../src/cpuGuide.js");
    for (const d of ts) await learnGuide({ name: d.name, cards: d.list.cards }, { builtinOnly: true });
    guideLs = Object.fromEntries(mem);
    console.log("GUIDES " + JSON.stringify(Object.keys(JSON.parse(guideLs.dmlog_cpu_guide || "{}")).length));
  }
  fs.writeFileSync(
    path.join(root, "dist/bot.html"),
    `<!doctype html><meta charset="utf-8"><body style="margin:0;display:flex"><script>
window.__botStart = async (id, a, b) => {
  const add = (deck, pid) => { localStorage.setItem("dmlog_cpu_job", JSON.stringify({ pass: "cpu:" + id, cards: deck.cards, deckName: "CPU：" + deck.name })); const f = document.createElement("iframe"); f.src = "/?cpu=1&cpupid=" + pid + "&cpufast=1"; f.style.cssText = "width:390px;height:844px;border:0"; document.body.appendChild(f); };
  add(a, id + "a");
  for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 500)); const r = window.__dmlogCpuRooms && window.__dmlogCpuRooms.get("cpu-" + id); if (r && r.seats.p1) break; }
  add(b, id + "b");
};
window.__botEnd = (id) => { const r = window.__dmlogCpuRooms && window.__dmlogCpuRooms.get("cpu-" + id); const R = window.__dmlogCpuResults || {}; const ra = R["cpu-" + id + "|" + id + "a"]; const rb = R["cpu-" + id + "|" + id + "b"]; return { n: (r ? r.log.length : 0) + ((window.__dmlogCpuLoopKit || {}).act || 0), done: !!(ra || rb), aWin: ra ? !!ra.win : rb ? !rb.win : null, why: (ra || rb || {}).reason || "" }; };
</script></body>`
  );
  const port = 4180 + shard;
  const srv = spawn(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((ok) => (srv.stdout.on("data", (d) => /Local/.test(String(d)) && ok()), setTimeout(ok, 8000)));
  const { chromium } = await import("playwright");
  try {
    for (let g = 0; g < mine.length; g++) {
      const [x, y] = mine[g];
      const [a, b] = g % 2 ? [y, x] : [x, y];
      const br = await chromium.launch({ headless: true });
      const pg = await (await br.newContext({ viewport: { width: 800, height: 900 } })).newPage();
      for (let k = 0; ; k++) {
        try {
          await pg.goto(`http://127.0.0.1:${port}/bot.html`, { waitUntil: "domcontentloaded", timeout: 90000 });
          break;
        } catch (e) {
          if (k >= 5) throw e;
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
      const id = "cs" + g + Date.now().toString(36);
      await pg.evaluate((ls) => Object.entries(ls).forEach(([k, v]) => localStorage.setItem(k, v)), guideLs);
      if (process.env.DECKLOG) await pg.evaluate(() => (window.__dmlogLab = {}));
      await pg.evaluate(([id, a, b]) => window.__botStart(id, a, b), [id, { name: a.name, cards: a.list.cards }, { name: b.name, cards: b.list.cards }]);
      const t0 = Date.now();
      let st = null;
      let last = -1;
      let lastAt = Date.now();
      let staged = !process.env.STAGE; // 担当 sousei：STAGE=1 なら、始まって少ししたら創世竜の側の盤面をループの部品がそろった形にする（確かめる用）
      while (Date.now() - t0 < (+process.env.GAMESEC || 360) * 1000) {
        await pg.waitForTimeout(2000);
        if (!staged && Date.now() - t0 > 12000) {
          const ok = (await Promise.all(pg.frames().map((f) => f.evaluate((k) => (window.__dmlogCpuStage ? window.__dmlogCpuStage(k) : false), process.env.STAGE).catch(() => false)))).some(Boolean);
          if (ok) staged = true;
        }
        st = await pg.evaluate((id) => window.__botEnd(id), id).catch(() => null);
        if (!st) continue;
        if (st.n !== last) (last = st.n), (lastAt = Date.now());
        if (st.done || Date.now() - lastAt > 75000) break;
      }
      // 勝ち負けは CPU の画面が window.top.__dmlogCpuResults に書く（buildReal.js の realGame と同じ読み方）
      const win = st && st.done ? (st.aWin ? "a" : "b") : null;
      // 担当 sousei：創世竜ループを回した数（CPUの画面が window.top.__dmlogCpuLoopKit に書く）
      const lk = await pg.evaluate(() => window.__dmlogCpuLoopKit || null).catch(() => null);
      const loop = lk ? { cycles: lk.cycles, bounces: lk.bounces, turns: lk.turns, max: lk.max, k2turns: lk.k2turns || 0, k2sparks: lk.k2sparks || 0, k2max: lk.k2max || 0, k2decl: lk.k2decl || 0 } : null; // 担当 sousei2：k2＝ユーザーの手順のループ（担当 sousei3：k2decl＝1周を見せて回数を宣言した数）
      console.log(`GAME ${JSON.stringify({ a: a.name, b: b.name, ha: hashSig(sig(a.list.cards)), hb: hashSig(sig(b.list.cards)), win, why: st ? st.why || (st.done ? "" : "時間切れか止まり") : "", sec: Math.round((Date.now() - t0) / 1000), loop })}`);
      // 担当 sousei3：山札切れで終わった試合は、両方の盤面（枚数・名前）と最後の通信を出す（DECKLOG=1。自分の山札切れの原因を見る）
      if (process.env.DECKLOG && st && /deckout/.test(st.why || "")) {
        const dl = await pg.evaluate((id) => { const r = window.__dmlogCpuRooms && window.__dmlogCpuRooms.get("cpu-" + id); if (!r) return null; const sum = (x) => (x ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Array.isArray(v) ? (v.length > 12 ? v.length : v.map((o) => (o && typeof o === "object" ? o.n : o))) : v])) : null); return { seats: r.seats, snap: Object.fromEntries(Object.entries(r.snap || {}).map(([k, v]) => [k, sum(v)])), log: r.log.slice(-40).map((m) => [m.from, m.t, m.by || "", String(m.text || m.n || "").slice(0, 60)]) }; }, id).catch(() => null);
        console.log("DECKOUT " + JSON.stringify(dl).slice(0, 6000));
        const lab = await pg.evaluate((k) => (window.__dmlogLab || {})[k] || [], id + (a.name.includes("創世竜") ? "a" : "b")).catch(() => []);
        console.log("DECKLAB " + JSON.stringify(lab));
      }
      if (lk && (process.env.STAGE || process.env.LOOPLOG)) {
        console.log("KITLOG " + JSON.stringify(lk.log || []));
        console.log("KITLAB " + JSON.stringify(lk.lab || []));
        const esc = (await Promise.all(pg.frames().map((f) => f.evaluate(() => window.__dmlogCpuEsc || null).catch(() => null)))).filter(Boolean);
        console.log("KITESC " + JSON.stringify(esc));
      }
      await br.close().catch(() => {});
    }
  } finally {
    srv.kill();
  }
}

function sim(decks, logs) {
  let bench = { pairs: {} };
  logs.forEach((l) => {
    const g = JSON.parse(l.slice(5));
    bench = addCsGame(bench, g.ha, g.hb, g.win);
  });
  const types = decks.map((d) => ({ name: d.name, count: d.count, cards: d.list ? d.list.cards : null, h: d.list ? hashSig(sig(d.list.cards)) : "" }));
  const pm = (a, b) => (!types[a].h || !types[b].h || types[a].h === types[b].h ? 0.5 : winProb(recOf(bench, types[a].h, types[b].h)));
  const rows = simulate(types, pm, { runs: 3000, cut: dist.finalists || defaultCut(dist.players), rounds: swissRounds(dist.players) });
  const cov = coverage(types, bench, 1);
  console.log(`相性：${cov.games}試合・測った組 ${cov.pct}%（人数の重みつき）`);
  rows.forEach((r, k) => console.log(`${k + 1}. ${r.name}（${r.count}人）優勝${r.champ}回・1人あたり${r.rate}%・決勝進出${Math.round((r.top / 3000) * 10) / 10}人・実際の決勝${decks[r.i].finals}人`));
  // 相手のデッキ読み：見えたカード k 枚から型を当てられるか（今週のサンプルだけ ↔ CSのリストも入れる）。cpu.js の predictType と同じ点のつけ方
  const tier = JSON.parse(fs.readFileSync(path.join(root, "public/tier-lists.json"), "utf8")).decks.map((d) => ({ type: d.archetype, names: new Set(d.cards.map((x) => x.n)) }));
  const cs = decks.filter((d) => d.list).map((d) => ({ type: d.name, names: new Set(d.list.cards.map((x) => x.n)), sig: sig(d.list.cards) }));
  const guess = (seen, ds) => {
    const r = ds.map((d) => {
      const hits = seen.filter((n) => d.names.has(n)).length;
      return { d, hits, score: hits / seen.length + hits * 0.05 };
    }).sort((a, b) => b.score - a.score)[0];
    return r && r.hits ? r.d : null;
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  [3, 5].forEach((k) => {
    let base = 0;
    let more = 0;
    let n = 0;
    decks.filter((d) => d.list).forEach((d) => {
      const pool = d.list.cards.flatMap((x) => Array(x.q).fill(x.n));
      for (let t = 0; t < 200; t++) {
        const seen = [...pool].sort(() => rnd() - 0.5).slice(0, k);
        const truth = sig(d.list.cards);
        const g1 = guess(seen, tier.map((x) => ({ ...x, sig: "" })));
        const g2 = guess(seen, [...cs]);
        // 正解：同じリスト（CS）か、サンプルの同じ型（名前が当たる）
        const okTier = g1 && matchArch(d.name, [{ name: g1.type, cards: [{ n: "x", q: 1 }] }]);
        base += okTier ? 1 : 0;
        more += g2 && g2.sig === truth ? 1 : 0;
        n++;
      }
    });
    console.log(`相手のデッキ読み（見えたカード${k}枚）：サンプルだけ ${Math.round((base / n) * 1000) / 10}% → CSのリストも入れる ${Math.round((more / n) * 1000) / 10}%（${n}回）`);
  });
}

if (mode === "gather") await gather();
else if (mode === "games") {
  const decks = await gather();
  await games(decks, +rest[0], +rest[1], +rest[2]);
} else if (mode === "sim") {
  const text = rest.map((f) => fs.readFileSync(f, "utf8")).join("\n");
  const dl = text.split("\n").find((l) => l.includes("DECKS "));
  const decks = JSON.parse(dl.slice(dl.indexOf("DECKS ") + 6));
  sim(decks, text.split("\n").filter((l) => l.includes("GAME ")).map((l) => l.slice(l.indexOf("GAME "))));
}
