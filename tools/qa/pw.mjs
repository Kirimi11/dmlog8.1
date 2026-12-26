// 「自分の〜のパワーを+N」と書いたカードを全部、当てはまるクリーチャーと並べて、ちょうど N だけ足されるかを見る（2重に足す・足さないを探す）：node tools/qa/pw.mjs
import fs from "node:fs"; import { scene } from "./lib.mjs";
const J = (f) => JSON.parse(fs.readFileSync(new URL("../../" + f, import.meta.url), "utf8")), L = J("public/cards.json"), tx = J("public/cards-text.json"), T = (n) => [].concat(tx[n] || []).join("\n").replace(/（[^）]*）|\([^)]*\)/g, "").normalize("NFKC").replace(/−/g, "-");
const jobs = [], races = [...new Set(L.flatMap((c) => c.r || []))].sort((a, b) => b.length - a.length), cr = L.filter((c) => /^クリーチャー|NEO/.test(c.t || "") && !/パワー|進化|できない|ブレイカー/.test(T(c.n)));
for (const c of L) { if (/^呪文|クロスギア|超次元|サイキック|ドラグハート|GR|禁断|零龍/.test(c.t || "")) continue;
  for (const l of T(c.n).split("\n")) { const m = l.match(/^(?:バトルゾーンにある)?自分の(他の)?([^、。]*?)(?:クリーチャー)?(?:すべて)?(?:のパワー(?:を|は)、?|は(?:すべて)?、?パワーを)([+-])(\d+)(?:する|される|し、|され、)/); if (!m || /このクリーチャー|につき|攻撃中|タップ|進化|バトル中/.test(m[2])) continue;
    const w = m[2].replace(/の$/, ""), nm = [...w.matchAll(/《(.+?)》/g)].map((x) => x[1]), civ = [..."火水光闇自然".matchAll(/自然|[火水光闇]/g)].map((x) => x[0]).filter((v) => w.replace(/ドラゴン.*/, "").includes(v)), rc = races.filter((r) => w.includes(r)).slice(0, 1), k = (w.match(/コスト(\d+)(以上|以下)/) || []);
    const t = cr.find((x) => x.n !== c.n && (!nm.length || nm.some((n) => x.n.includes(n))) && (!civ.length || civ.every((v) => (x.c || []).includes(v)) || (/または/.test(w) && civ.some((v) => (x.c || []).includes(v)))) && (!rc.length || (x.r || []).some((r) => r.includes(rc[0]))) && (!/ドラゴン/.test(w) || (x.r || []).some((r) => /ドラゴン$/.test(r))) && (!k[1] || (k[2] === "以上" ? +x.k >= +k[1] : +x.k <= +k[1])) && (!/多色/.test(w) || (x.c || []).length > 1));
    jobs.push({ c: c.n, t: t && t.n, w, n: (m[3] === "-" ? -1 : 1) * +m[4], l, only: (T(c.n).match(/パワー/g) || []).length }); } }
const pw = (P) => { const s = P.st(), b = P.S().boardStats(s); return s.z.battle.map((i) => [s.cards[i].n, (b[i] || {}).power]); };
const base = {}; let bad = 0, n = 0; const H = {}; console.log(jobs.length + "件", "相手がいない：" + jobs.filter((j) => !j.t).map((j) => `${j.c}（${j.w}）`).join("、"));
const get = async (bt) => { let r; const o = await scene({ q: 1, A: { battle: bt }, B: {}, go: [(x) => { r = pw(x.A); }], end: () => true, T: H }); if (!o.ok || ++n % 40 === 0) H.ok = false; return r || []; };
for (const j of jobs.filter((x) => x.t)) { try { base[j.t] ??= ((await get([j.t]))[0] || [])[1]; const d = ((await get([j.c, j.t])).find((x) => x[0] === j.t) || [])[1] - base[j.t]; if (d !== j.n) bad++, console.log(`ちがう ${j.c} → ${j.t}：${d}（文は ${j.n}）｜${j.l.slice(0, 90)}`); } catch (e) { console.log("落ちた", j.c, j.t, String(e.message).slice(0, 80)); H.ok = false; } }
console.log("ちがう", bad); process.exit(0);
