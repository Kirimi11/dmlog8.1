// カードを探す道具（カードの仕分け表を引く。全カードの文を読む前に、必ずこれを使う）
//   node tools/find-card.mjs --tags [ことば]        札の一覧（名前・枚数・一行の説明）。自動の札は --tags k: / e: / fn:
//   node tools/find-card.mjs <条件…>               枚数と代表6枚だけ。条件は「同じ1行の中」で、かつ
//        ほかが離れた時 してもよい                    かつ
//        ほかが離れた時,自分が離れた時                 または（, でつなぐ）
//        -呪文                                     除く
//        文:/手札を捨て/  読:/"to":"cast"/            その場の探し方（文・読み取りの中身の正規表現）。よく使うなら札にする
//      --card … 「同じ1行」でなく「同じカード」の中で かつ
//      --names [上限]  名前を全部（ふつう100まで）　--text [上限]  文も（ふつう20まで・1行120字）　--read  代表の読み取りも出す
//      --rep N … 代表の枚数　--out <ファイル>  名前と文を全部ファイルへ（画面には出さない）
//      --seen <札> … 当たった行に「調べて正しかった」印を付ける（次からその札に出ない。文か読み取りが変わるとまた出る）。付けたら build.mjs --ok
//   node tools/find-card.mjs --of <カード名>         そのカードの行ごとの札と、同じ札の組のカードの枚数・例
import fs from "node:fs";
import { lines, tagAll, loadRead, textOf, srcHash, SEEN, seenKey, loadSeen } from "./cardidx/lib.mjs"; import { RULES, AUTO } from "./cardidx/rules.mjs";
const av = process.argv.slice(2), num = (k, d) => { const i = av.indexOf(k); if (i < 0) return 0; const v = /^\d+$/.test(av[i + 1] || "") ? +av.splice(i + 1, 1)[0] : d; av.splice(i, 1); return v; }, flag = (k) => { const i = av.indexOf(k); if (i >= 0) av.splice(i, 1); return i >= 0; }, val = (k) => { const i = av.indexOf(k); return i >= 0 ? av.splice(i, 2)[1] : null; };
const D = loadRead(), L = lines(D), M = tagAll(L, RULES), cut = (s, n) => (s.length > n ? s.slice(0, n) + "…" : s), one = (s) => s.replace(/\n/g, " ⏎ ");
const cards = (a) => new Set(a.map((i) => L[i].n)), desc = (k) => (RULES.find((q) => q.n === k) || {}).d || AUTO[k] || "";
if (D.src !== srcHash()) console.log("（表は今の src の読み取りより古い。読み取りの札が要る時は node tools/cardidx/build.mjs --read）");
const near = (w) => [...M.keys()].filter((k) => k.includes(w) || desc(k).includes(w) || [...w].filter((c) => k.includes(c)).length >= Math.max(2, w.length * 0.6)).slice(0, 8);
// 型：カード名・数を伏せた文。代表はちがう型から選ぶ
const tpl = (x) => x.T.replace(/《[^》]*》/g, "《》").replace(/[+\-−]?\d+/g, "#").replace(/光|水|闇|火|自然/g, "C").replace(/C(?:[、,\/]C)+/g, "C");
const outRead = (x) => cut(Object.entries(x.r).map(([k, v]) => k + "=" + JSON.stringify(v).replace(/"/g, "")).join(" "), 240);
if (av.includes("--tags")) {
  const w = av[av.indexOf("--tags") + 1] || "", au = /^(?:k|e|fn):/.test(w);
  if (au) console.log([...M].filter(([k]) => k.startsWith(w)).sort((a, b) => b[1].length - a[1].length).slice(0, 80).map(([k, a]) => `${k} ${cards(a).size}${AUTO[k] ? "（" + AUTO[k] + "）" : ""}`).join("・"));
  else { let g = ""; for (const q of RULES) { if (w && !(q.n + q.d + q.g).includes(w)) continue; if (g !== q.g) console.log(`■${(g = q.g)}`); console.log(`${q.n} ${cards(M.get(q.n)).size}｜${q.d}`); } if (!w) console.log(`自動の札：手順 k:${[...M.keys()].filter((k) => k.startsWith("k:")).length}種・きっかけ e:${[...M.keys()].filter((k) => k.startsWith("e:")).length}種・読み取りの関数 fn:${[...M.keys()].filter((k) => k.startsWith("fn:")).length}種（--tags k: で一覧）`); }
} else if (av.includes("--of")) {
  const q = av[av.indexOf("--of") + 1] || "", hit = [...new Set(L.filter((x) => x.n === q || x.n.split("／").includes(q)).map((x) => x.n))], nm = hit[0] || [...new Set(L.filter((x) => x.n.includes(q)).map((x) => x.n))][0];
  if (!nm) { console.log("？", q); process.exit(1); }
  const cardG = new Set(RULES.filter((r) => r.g === "カード").map((r) => r.n)), at = L.map(() => []); for (const { n } of RULES) if (!cardG.has(n)) for (const i of M.get(n)) at[i].push(n);
  console.log("◆" + nm);
  for (const x of L.filter((y) => y.n === nm)) {
    if (x.kw) continue; const me = at[x.i]; console.log(`${x.f ? "【下】" : ""}${cut(one(x.l), 120)}\n  札：${me.join("・") || "なし"}`); if (!me.length) continue;
    const all = L.filter((y) => y.n !== nm && me.every((k) => at[y.i].includes(k))), ex = all.filter((y) => at[y.i].length === me.length); const c = cards(all.map((y) => y.i)), e = cards(ex.map((y) => y.i));
    console.log(`  同じ札が全部付く行 ${c.size}枚（ちょうど同じ組 ${e.size}枚）${[...(e.size ? e : c)].slice(0, 6).map((n) => `《${n}》`).join("")}`);
    if (!c.size && me.length > 1) { const by = me.map((k) => [k, cards(L.filter((y) => y.n !== nm && me.every((z) => z === k || at[y.i].includes(z))).map((y) => y.i)).size]).filter((z) => z[1]).sort((a, b) => a[1] - b[1]).slice(0, 3); console.log(`  1つ外すと：${by.map(([k, n]) => `${k}を外す ${n}枚`).join("・") || "なし"}`); }
  }
} else {
  const byCard = flag("--card"), nN = num("--names", 100), nT = num("--text", 20), rep = num("--rep", 6) || 6, showR = flag("--read"), out = val("--out"), seenT = val("--seen");
  if (!av.length) { console.log(fs.readFileSync(import.meta.filename, "utf8").split("\nimport")[0]); process.exit(0); }
  const term = (t) => { const m = t.match(/^(文|読):\/(.*)\/$/s); if (m) { const re = new RegExp(m[2]); return L.filter((x) => re.test(m[1] === "文" ? x.T : x.j)).map((x) => x.i); } if (!M.has(t)) { console.log(`札「${t}」はない。近い札：${near(t).join("・") || "なし"}（一覧は --tags）`); process.exit(1); } return M.get(t); };
  const orOf = (a) => (/^(?:文|読):/.test(a) ? [a] : a.split(",")).flatMap(term);
  const key = (i) => (byCard ? L[i].n : i), neg = av.filter((a) => a[0] === "-"), pos = av.filter((a) => a[0] !== "-");
  let sets = pos.map((a) => new Set(orOf(a).map(key))), no = new Set(neg.flatMap((a) => orOf(a.slice(1))).map(key));
  let H = L.filter((x) => sets.every((s) => s.has(key(x.i))) && !no.has(key(x.i)));
  if (byCard && pos.length) { const any = new Set(pos.flatMap((a) => orOf(a))); H = H.filter((x) => any.has(x.i)); }
  const C = cards(H.map((x) => x.i)), g = new Map(); for (const x of H) { const k = tpl(x); (g.get(k) || g.set(k, []).get(k)).push(x); }
  console.log(`${av.join(" ")}：${C.size}枚・${H.length}行・文の型 ${g.size}（環境 ${[...cards(H.filter((x) => x.env).map((x) => x.i))].length}枚）`);
  if (!H.length) process.exit(0);
  if (seenT) { if (!RULES.some((q) => q.n === seenT)) { console.log(`札「${seenT}」はない`); process.exit(1); } const o = loadSeen(), a = new Set((o[seenT] || "").split(" ").filter(Boolean)), n0 = a.size; for (const x of H) a.add(seenKey(x)); o[seenT] = [...a].sort().join(" "); fs.writeFileSync(SEEN, JSON.stringify(o, null, 1) + "\n"); console.log(`「${seenT}」の印：${a.size - n0}行ふえて ${a.size}行。node tools/cardidx/build.mjs --ok で表に入れる`); process.exit(0); }
  if (out) { fs.writeFileSync(out, JSON.stringify([...C].map((n) => ({ n, l: H.filter((x) => x.n === n).map((x) => x.l) })), null, 0)); console.log("書き出した", out); }
  if (nN) { const a = [...C]; console.log(a.slice(0, nN).join("、") + (a.length > nN ? ` …ほか${a.length - nN}枚` : "")); }
  if (nT) { for (const x of H.slice(0, nT)) console.log(`《${x.n}》${cut(one(x.T), 120)}`); if (H.length > nT) console.log(`…ほか${H.length - nT}行`); }
  if (!nN && !nT && !out) {
    const G = [...g.values()].sort((a, b) => b.length - a.length), envFirst = (a) => a.find((x) => x.env) || a[0], E = G.filter((a) => a.some((x) => x.env));
    const pick = [...new Set([...G.slice(0, Math.ceil(rep / 2)), ...E, ...G])].slice(0, rep);
    for (const a of pick) { const x = envFirst(a); console.log(`《${x.n}》${a.length > 1 ? `×${a.length}` : ""}${x.env ? "★" : ""} ${cut(one(x.T), 90)}${showR ? `\n   ${outRead(x)}` : ""}`); }
    const cnt = [], hs = new Set(H.map((x) => x.i)); for (const q of RULES) { if (av.includes(q.n) || q.g === "カード") continue; const c = M.get(q.n).filter((i) => hs.has(i)).length; if (c && c < H.length) cnt.push([q.n, c]); }
    console.log("分けられる札（行）：" + cnt.sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x.join(" ")).join("・"));
  }
}
