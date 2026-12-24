// 担当 tsweep：点検の結果（OUTDIR/part-*.jsonl）をまとめる：node tools/sweep/summarize.mjs [OUTDIR]
// ok＝1回（呪文の途中唱えは「その場で手順が入った」も ok）。zero＝読めた能力があるのに誘発しない。multi＝2回以上。err＝例外
import fs from "node:fs";
import path from "node:path";
const D = process.argv[2] || "/tmp/sweep";
const rows = fs.readdirSync(D).filter((f) => /^part-.*\.jsonl$/.test(f)).flatMap((f) => fs.readFileSync(path.join(D, f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)));
const R = new URL("../..", import.meta.url).pathname;
const texts = JSON.parse(fs.readFileSync(path.join(R, "public/cards-text.json"), "utf8"));
const res = { cards: rows.length, tested: 0, untested: 0, ok: 0, zero: [], multi: [], err: [], byKey: {} };
for (const r of rows) {
  const ks = Object.keys(r.t || {});
  if (!ks.length) { res.untested++; if (r.err) res.err.push({ n: r.n, k: "-", v: r.err }); continue; }
  res.tested++;
  // 「自分が呪文を唱えた時」は、働く場所（バトルゾーン・墓地・手札）のどれかで1回なら ok
  const cm = ["castme", "castmeG", "castmeH"].filter((k) => k in r.t);
  if (cm.length > 1 && cm.some((k) => r.t[k] === 1)) cm.forEach((k) => (r.t[k] = r.t[k] === 0 ? "zone" : r.t[k]));
  let bad = false;
  const tx = (texts[r.n] || []).join("\n");
  for (const k of ks) {
    let v = r.t[k];
    if (v === "cond" || v === "untest") { res.skip = res.skip || {}; (res.skip[k + ":" + v] = res.skip[k + ":" + v] || []).push(r.n); continue; } // 条件つき・目当てのカードを作れない：試せない
    // 召喚の時だけの出た時（ヨビニオン・「召喚によって出た時」など）は、召喚で1つ多くてよい
    if (k === "summon" && typeof v === "number" && v === ((r.e && r.e[k]) || 1) + 1 && /召喚によって|ヨビニオン|召喚した時|手札から(?:バトルゾーンに)?出た時/.test(tx)) v = (r.e && r.e[k]) || 1;
    // 出る時に選ぶもの（シールド・フォース・G・リンク・連鎖）は「出た時」と同じ効果の組に入る（abilParts には数えない）
    if (/^(?:summon|put|mek|strig)$/.test(k) && typeof v === "number" && v === ((r.e && r.e[k]) || 1) + 1 && /シールド・フォース|G・リンク|(?:^|\n)連鎖/.test(tx)) v = (r.e && r.e[k]) || 1;
    // P能力（S・トリガー・プラスの条件：相手のターン・シールドが2つ以上ブレイク）は、点検の盤面では使えない
    if (k === "strig" && typeof v === "number" && /(?:^|\n)[PS][−-]/.test(tx)) v = Math.min(((r.e && r.e[k]) || 1), v + (tx.match(/(?:^|\n)[PS][−-]/g) || []).length); // S能力（スーパー・S・トリガー：シールドが0の時だけ）も同じ
    // 攻撃できないクリーチャー（相手プレイヤーを攻撃できない・ほかが攻撃していなければ攻撃できない など）は攻撃を試せない
    if (k === "attack" && v === 0 && /攻撃できない/.test(tx)) { res.skip = res.skip || {}; (res.skip["attack:cantattack"] = res.skip["attack:cantattack"] || []).push(r.n); continue; }
    const ex = (r.e && r.e[k]) || 1;
    if (typeof v === "number" && ex > 1) v = v === ex ? 1 : v < ex ? 0 : v; // 能力が2つ（別々の出た時）なら2回で ok
    const b = (res.byKey[k] = res.byKey[k] || { ok: 0, zero: 0, multi: 0, err: 0 });
    if (v === 1 || v === "ended" || v === "zone") b.ok++;
    else if (v === 0) { b.zero++; res.zero.push({ n: r.n, k, got: r.t[k], ex, btn: (r.b || {})[k] }); bad = true; }
    else if (typeof v === "number") { b.multi++; res.multi.push({ n: r.n, k, v: r.t[k], ex }); bad = true; }
    else { b.err++; res.err.push({ n: r.n, k, v }); bad = true; }
  }
  if (!bad) res.ok++;
}
fs.writeFileSync(path.join(D, "summary.json"), JSON.stringify(res, null, 1));
console.log(`cards ${res.cards} tested ${res.tested} untested ${res.untested} allok ${res.ok} zero ${res.zero.length} multi ${res.multi.length} err ${res.err.length}`);
console.log(JSON.stringify(res.byKey));
console.log("skip", JSON.stringify(Object.fromEntries(Object.entries(res.skip || {}).map(([k, v]) => [k, v.length]))));
