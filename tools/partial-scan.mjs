// 中途半端に自動化されたカードの一覧を作る（担当 中途半端の点検・2026-12-23）
// 使い方：
//   1) node tools/silent-check.mjs --all --json /tmp/silent.json   （約9分）
//   2) node tools/verb-check.mjs --json /tmp/verb.json               （約5分）
//   3) node tools/partial-scan.mjs /tmp/silent.json /tmp/verb.json [--md docs/reports/partial-cards.md] [--json 出力先]
// しくみ：
//   silent（どの読み取りにも使われていない行）・showOnly（制限として一覧に出るのに止めていない行）・verb（文にある動きが手順にない）を集め、
//   s7Handled／s7Auto（SoloPlay が文を直接見て処理すると印をつけた文）で処理済みのものを除く。
//   さらにソースの正規表現（日本語8文字以上・見本の行に5回以上当たる広すぎるものは除く）が行の7割以上に当たれば「要確認」に、当たらなければ「確度が高い」に分ける。
//   冗談・パック・会場のカードの行は数えない。
import fs from "node:fs";
import { createRequire } from "node:module";
const R = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [SJ, VJ] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const { s7Handled, s7Auto } = await import(R + "src/fx/s7.js");
const { p1Handled } = await import(R + "src/fx/p1.js"); // 点検で直した・確かめた文
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const S = JSON.parse(fs.readFileSync(SJ, "utf8"));
const V = VJ ? JSON.parse(fs.readFileSync(VJ, "utf8")) : [];
const JOKE = /ジャンケン|会場|ガチャ|カワイさ|ブースター|パック|上下逆さ|秒以内|松本|大先生|コレクション|雨が降|カラオケ|読めたら|声に出|写真|握手|拍手|スリーブ/;
const handled = (card, s) => { const t = String(s || "").trim(); const cands = [t, t.replace(/。$/, ""), ...t.split("。").map((x) => x.trim()).filter(Boolean)]; return cands.some((x) => { try { return s7Handled(card, x) || s7Auto(card, x); } catch { return false; } }); };
// ソースの正規表現
const req = createRequire(R + "package.json");
const P = req("@babel/parser");
const files = [R + "src/SoloPlay.jsx", R + "src/effects.js", R + "src/versus.js", ...fs.readdirSync(R + "src/fx").filter((f) => f.endsWith(".js")).map((f) => R + "src/fx/" + f)];
const rxs = [];
for (const f of files) {
  let ast; try { ast = P.parse(fs.readFileSync(f, "utf8"), { sourceType: "module", plugins: ["jsx"], errorRecovery: true }); } catch { continue; }
  const st = [ast.program];
  while (st.length) {
    const n = st.pop(); if (!n || typeof n !== "object") continue;
    if (Array.isArray(n)) { st.push(...n); continue; }
    if (n.type === "RegExpLiteral" && (n.pattern.match(/[\u3040-\u30ff\u4e00-\u9fff]/g) || []).length >= 8) { try { rxs.push([new RegExp(n.pattern, n.flags.replace("g", "")), f.replace(R, "") + ":" + n.loc.start.line]); } catch {} }
    for (const k in n) { if (k === "loc" || /Comments$/.test(k)) continue; const v = n[k]; if (v && typeof v === "object") st.push(v); }
  }
}
const ks = Object.keys(texts); const samp = [];
for (let i = 0; i < ks.length; i += 25) for (const l of texts[ks[i]][0].split("\n")) if (l.length >= 12) samp.push(l.normalize("NFKC"));
const cover = (r, x) => { const m = x.match(r); return m && m[0].length >= x.length * 0.7; };
for (let i = rxs.length - 1; i >= 0; i--) { let c = 0; for (const x of samp) if (cover(rxs[i][0], x) && ++c > 4) break; if (c > 4) rxs.splice(i, 1); }
const hit = (line) => { const n = String(line).normalize("NFKC").trim(); const L = [n, n.replace(/。$/, ""), ...n.split("。").map((s) => s.trim()).filter((s) => s.length >= 8)]; for (const [r, w] of rxs) for (const x of L) if (x.length >= 8 && cover(r, x)) return w; return null; };
const KIND = [
  ["クロスギア", /クロス(?:した|している|され|する)/],
  ["TT能力・タップして使う", /TT能力|攻撃する(?:かわり|代わり)に/],
  ["パワーの計算", /パワー(?:は|を)[^。]*(?:につき|2倍|合計|持つ)|のパワーは[+＋\-−]/],
  ["バトルの結果", /バトルに勝|バトルに負け|バトルの後|すべてのバトル/],
  ["コストの増減", /コスト[^。]*(?:少なく|多く|[+＋]\d|[-−]\d)|支払うコスト/],
  ["置きかえ（かわりに）", /かわりに|代わりに/],
  ["山札の上・超次元から使う", /山札の上から[^。]*(?:召喚|唱え|使って|実行)|いつでも見て|超次元ゾーンから(?:唱え|実行)/],
  ["各ターン1度・はじめての時", /各ターン|ターンに[1一]度/],
  ["ゲームの始め・勝ち負け", /ゲームを開始|ゲームに(?:勝|負)|デッキの枚数/],
  ["制限（攻撃・ブロック・出せない など）", /できない|られない|出せない|攻撃できる|ブロック/],
  ["見張り（〜した時）", /時、|とき、|たび、/],
  ["そのほか", /./],
];
const kindOf = (t) => KIND.find(([, re]) => re.test(t))[0];
const rows = []; // {n, t, src, kind, sure}
const seen = new Set();
const add = (n, t, src) => {
  if (!texts[n] || JOKE.test(t) || JOKE.test(n)) return;
  const key = n + "|" + t; if (seen.has(key)) return; seen.add(key);
  const card = { ...(byName.get(n) || {}), n, e: texts[n][0] };
  if (p1Handled(t)) return;
  if (src !== "showOnly" && handled(card, t)) return;
  const w = src === "showOnly" ? null : hit(t);
  rows.push({ n, t: String(t).trim(), src, kind: kindOf(t), sure: !w, w });
};
for (const [n, t] of S.silent || []) add(n, t, "silent");
for (const [n, t] of S.showOnly || []) add(n, t, "showOnly");
// 要確認（maybe）のうち、キーワードや「名前：」で始まる能力（ソースが名前で処理している）は除く
const KWLINE = /^[^、。（(：:\[［]{2,16}(?:$|[（(：:\[［])/;
for (const [n, t] of S.maybe || []) { const l = String(t).normalize("NFKC").trim(); if (KWLINE.test(l) && !/時、|たび、/.test(l.split(/[（(]/)[0].slice(0, 20))) continue; if (!hit(t)) add(n, t, "maybe"); }
for (const [n, k, f] of V) { if (/^[^、。]{2,10}進化[:：]/.test(String(f))) continue; /* マナ進化・シールド進化などは進化の処理が名前で見る */ const ln = (texts[n]?.[0] || "").split("\n").find((l) => l.includes(String(f).slice(0, 20))) || f; add(n, ln, "verb:" + k); }
const SEV = (r) => (r.src === "showOnly" || (r.src === "silent" && r.sure) ? "高" : r.src.startsWith("verb") && r.sure ? "中" : "要確認");
const WHAT = (r) => r.src === "showOnly" ? "制限として表示するが、実際には止めていない" : r.src === "silent" ? "この文を読んでいない（動かない）" : r.src === "maybe" ? "ソースに似た所はあるが、この文に当たる処理が見つからない" : `文の「${r.src.slice(5)}」が手順にない（一部だけ動く）`;
const J = opt("--json"); if (J) fs.writeFileSync(J, JSON.stringify(rows));
const nC = (a) => new Set(a.map((r) => r.n)).size;
const by = { 高: [], 中: [], 要確認: [] }; rows.forEach((r) => by[SEV(r)].push(r));
console.log(`候補 ${rows.length}行（${nC(rows)}枚）：高 ${by.高.length}行（${nC(by.高)}枚）・中 ${by.中.length}行（${nC(by.中)}枚）・要確認 ${by.要確認.length}行（${nC(by.要確認)}枚）`);
const M = opt("--md");
if (M) {
  const old = fs.existsSync(M) ? fs.readFileSync(M, "utf8") : "";
  const fixed = (old.match(/## 直したもの[\s\S]*?(?=\n## 残り|$)/) || ["## 直したもの（新しい順）\n- （まだなし）\n"])[0].trimEnd();
  const out = [`# 中途半端に自動化されたカードの点検（tools/partial-scan.mjs で作る）`, ``,
    `最終更新：${new Date().toISOString().slice(0, 16).replace("T", " ")}（UTC）。冗談・パック・会場のカードは対象外。`,
    `- 高：その文がまったく動かない、または制限を表示するだけで止めていない`,
    `- 中：文の一部（引く・手札へ・出す など）が手順に入っていない`,
    `- 要確認：道具では処理が見つからないが、盤面の処理が直接見ている可能性があるもの（直すときに1枚ずつ確かめる）`, ``,
    `いまの数：高 ${by.高.length}行（${nC(by.高)}枚）・中 ${by.中.length}行（${nC(by.中)}枚）・要確認 ${by.要確認.length}行（${nC(by.要確認)}枚）`, ``,
    fixed, ``, `## 残り（重さ → 型 → カード名の順）`];
  for (const sev of ["高", "中", "要確認"]) {
    out.push(``, `### ${sev}`);
    const g = {}; by[sev].forEach((r) => (g[r.kind] = g[r.kind] || []).push(r));
    for (const [k] of KIND) { const a = g[k]; if (!a) continue; out.push(``, `#### ${k}（${a.length}行）`); a.sort((x, y) => x.n.localeCompare(y.n, "ja")).forEach((r) => out.push(`- 《${r.n}》${r.t.replace(/\s+/g, " ").slice(0, 110)} → ${WHAT(r)}`)); }
  }
  fs.writeFileSync(M, out.join("\n") + "\n");
}
