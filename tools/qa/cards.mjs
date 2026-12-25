// カードの文を短く出す：node tools/qa/cards.mjs 名前…（番号を書くと、その質問に出てくるカード全部）
import fs from "node:fs"; import path from "node:path";
const R = path.join(import.meta.dirname, "../.."), J = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
const Q = J("public/qa.json"), db = J("public/cards.json"), tx = J("public/cards-text.json"), names = new Set();
for (const a of process.argv.slice(2)) if (/^\d{5}$/.test(a)) { const i = Q.q.findIndex((x) => x[0] === +a); for (const [n, l] of Object.entries(Q.by)) if (l.includes(i)) names.add(n); } else names.add(a);
const list = Array.isArray(db) ? db : Object.values(db), done = new Set();
for (const n of names) { const c = list.find((x) => x.n === n) || list.find((x) => x.n.split("／").includes(n)) || list.find((x) => x.n.includes(n)); if (!c) { console.log("？", n); continue; } if (done.has(c.n)) continue; done.add(c.n);
  [c, ...(c.b || [])].forEach((f, i) => console.log(`${i ? "　＋" : "◆"}${f.n || c.n} [${(f.c || []).join("")}${f.k ?? ""} ${f.t || ""}${f.p ? " P" + f.p : ""} ${(f.r || []).toString()}] ${String([].concat(tx[c.n] || [])[i] || "").replace(/（[^）]{25,}）/g, "").replace(/\s*\n\s*/g, "｜")}`)); }
