// 担当 tsweep：点検の結果（OUTDIR/part-*.jsonl）をまとめる：node tools/sweep/summarize.mjs [OUTDIR]
// ok＝1回（呪文の途中唱えは「その場で手順が入った」も ok）。zero＝読めた能力があるのに誘発しない。multi＝2回以上。err＝例外
import fs from "node:fs";
import path from "node:path";
const D = process.argv[2] || "/tmp/sweep";
const readDir = (d) => (d && fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /^part-.*\.jsonl$/.test(f)).flatMap((f) => fs.readFileSync(path.join(d, f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))) : []);
// 2つ目の場所（RERUN）：引っかかったカードだけ1本で流し直した結果。同じカードはこちらで置きかえる（4本並べると時間で数えそこねることがある）
const re2 = new Map(readDir(process.argv[3]).map((r) => [r.n, r]));
const rows = readDir(D).map((r) => re2.get(r.n) || r);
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
    // ターンの終わり・はじめの能力で、場以外（手札・マナ・シールド・墓地）で働くもの、条件つきのもの（〜あれば・〜ていたら）は、点検の盤面（場に置いただけ）では起きない
    if (/^t(?:end|start)$/.test(k) && v === 0) {
      const ls = tx.split("\n").filter((l) => /ターンの(?:はじめ|終わり)に/.test(l));
      if (ls.length && ls.every((l) => /(?:手札|マナゾーン|シールドゾーン|墓地|山札)(?:にあれば|から)|あれば|いれば|ていたら|なら、|場合、|かわりに/.test(l))) { res.skip = res.skip || {}; (res.skip[k + ":zonecond"] = res.skip[k + ":zonecond"] || []).push(r.n); continue; }
    }
    const sk = (why) => { res.skip = res.skip || {}; (res.skip[k + ":" + why] = res.skip[k + ":" + why] || []).push(r.n); };
    if (k === "summon" && v === 0 && /このクリーチャーは、?召喚できない/.test(tx)) { sk("cantsummon"); continue; }
    if (/^(?:summon|mek)$/.test(k) && v === 0 && ((r.b || {})[k] || []).includes("進化して出す") && !((r.b || {})[k] || []).some((b) => /重ねず/.test(b))) { sk("needbase"); continue; } // 進化元がいないと出せない
    if (/^t(?:end|start)$/.test(k) && v === 0 && tx.split("\n").filter((l) => /ターンの(?:はじめ|終わり)に/.test(l)).every((l) => /アンタップされない|アンタップしない/.test(l))) { sk("static"); continue; } // 「ターンのはじめにアンタップされない」は誘発ではない
    // 条件つきの誘発（マナ武装・〜あれば・〜でなければ など）は、点検の盤面で条件を満たさないことがある
    if (/^(?:attack|summon|put|mek|destroy|leave)$/.test(k) && v === 0) {
      const KW = { attack: /攻撃する(?:時|とき)/, summon: /出た時/, put: /出た時/, mek: /出た時/, destroy: /破壊された時/, leave: /離れた時/ }[k];
      const ls = tx.split("\n").filter((l) => KW.test(l));
      if (ls.length && ls.every((l) => /あれば|いれば|でなければ|なら、|場合、|ていたら|マナ武装|はじめての/.test(l))) { sk("cond"); continue; }
    }
    // 足した型（ほかのクリーチャー・引いた時・墓地に置かれた時・タップした時）：条件つき・場以外で働く・相手の行動のもの
    if (/^(?:oSummon|oDestroy|oAttack|oLeave|draw|toGrave|toMana|shLeave|tapped)$/.test(k) && v === 0) {
      const KW = { oSummon: /出た時/, oDestroy: /破壊された時/, oAttack: /攻撃する時/, oLeave: /離れた時/, draw: /引いた時/, toGrave: /墓地に置かれた時/, toMana: /マナゾーンに置かれた時/, shLeave: /シールドゾーンを離れた時/, tapped: /タップ(?:した|された)時/ }[k];
      const ls = tx.replace(/（[^）]*）/g, "").split("\n").filter((l) => KW.test(l));
      if (k === "tapped" && /攻撃できない/.test(tx)) { sk("cantattack"); continue; }
      if (ls.length && ls.every((l) => /あれば|なら、|場合、|ていて|であれば|の間、|SS[−-]|直前に|リンク|手札にあり|墓地から|相手は|体目|度目|使ってもよい/.test(l))) { sk("cond"); continue; }
    }
    // 攻撃できないクリーチャー（相手プレイヤーを攻撃できない・ほかが攻撃していなければ攻撃できない など）は攻撃を試せない
    if (k === "attack" && v === 0 && /攻撃できない/.test(tx)) { res.skip = res.skip || {}; (res.skip["attack:cantattack"] = res.skip["attack:cantattack"] || []).push(r.n); continue; }
    const ex = r.e && r.e[k] != null ? r.e[k] : 1;
    if (ex === 0 && v === 0) { const b0 = (res.byKey[k] = res.byKey[k] || { ok: 0, zero: 0, multi: 0, err: 0 }); b0.ok++; continue; } // 読めた能力がその盤面で0なら、0回で合っている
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
fs.writeFileSync(path.join(D, "flagged.json"), JSON.stringify([...new Set([...res.zero, ...res.multi, ...res.err].map((x) => x.n))]));
console.log(`cards ${res.cards} tested ${res.tested} untested ${res.untested} allok ${res.ok} zero ${res.zero.length} multi ${res.multi.length} err ${res.err.length}`);
console.log(JSON.stringify(res.byKey));
console.log("skip", JSON.stringify(Object.fromEntries(Object.entries(res.skip || {}).map(([k, v]) => [k, v.length]))));
