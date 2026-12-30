// 「出た時」「唱えた時」「攻撃する時」「破壊された時」があるのに、にぎやかな盤面で動かしても何も起きないカードを探す（12-30。正しいかは人が見る：条件つきの物も出る）
//   node tools/qa/silent.mjs 一覧.json [始め] [件数]   … 一覧は [[名前, きっかけ（出・唱・攻・破）, 文], …]。--list で一覧を作る
import fs from "node:fs";
const R = new URL("../../public/", import.meta.url), T = JSON.parse(fs.readFileSync(new URL("cards-text.json", R))), C = JSON.parse(fs.readFileSync(new URL("cards.json", R)));
if (process.argv[2] === "--list") {
  const S = fs.readdirSync(new URL(".", import.meta.url)).filter((f) => /^s-/.test(f)).map((f) => fs.readFileSync(new URL(f, import.meta.url), "utf8")).join("\n"), o = [];
  for (const c of C) {
    const n = c.n, t = c.t || ""; if (S.includes(n.split("／")[0]) || /サイキック|ドラグハート|GR|禁断|零龍|オーラ|セル/.test(t) || (/進化/.test(t) && !/NEO/.test(t))) continue;
    const L = [].concat(T[n] || "").join("\n").normalize("NFKC").split("\n").map((x) => x.trim()).filter(Boolean);
    if (/^(?:.*)呪文$/.test(t) && !/／/.test(n)) { o.push([n, "唱", L.join(" ")]); continue; }
    if (!/クリーチャー|クロスギア|フィールド|タマシード|城/.test(t)) continue;
    const g = (re) => L.find((x) => re.test(x)); let x;
    if ((x = g(/^この(?:クリーチャー|タマシード|フィールド|D2フィールド|クロスギア)が(?:バトルゾーンに)?出た時/))) o.push([n, "出", x]);
    if (/クリーチャー/.test(t) && (x = g(/^このクリーチャーが(?:攻撃する時|出た時または攻撃する時|攻撃する時または)/))) o.push([n, "攻", x]);
    if (/クリーチャー/.test(t) && (x = g(/^このクリーチャーが(?:破壊された時|離れた時|バトルゾーンを離れた時)/))) o.push([n, "破", x]);
  }
  if (process.argv[4] === "st") { // 3回目：S・トリガー（相手の攻撃でブレイクされて使う形。ST=1 で動かす）
    o.length = 0;
    for (const c of C) { const n = c.n, e = [].concat(T[n] || "").join("\n").normalize("NFKC"); if (!S.includes(n.split("／")[0]) && /(?:^|\n)\s*S・トリガー/.test(e) && !/進化/.test(c.t || "")) o.push([n, "S", e.split("\n").filter((x) => !/^S・トリガー$/.test(x)).join(" ").replace(/\([^()]*\)/g, "")]); }
  }
  if (process.argv[4] === "2") { // 2回目：進化クリーチャー（下に1枚ある形）と、ハイパーモードの時の能力
    o.length = 0;
    for (const c of C) {
      const n = c.n, t = c.t || "", e = [].concat(T[n] || "").join("\n").normalize("NFKC"), hy = /ハイパー化/.test(e), evo = /進化/.test(t) && !/NEO/.test(t); if (S.includes(n.split("／")[0]) || !/クリーチャー/.test(t) || !(hy || evo) || /サイキック|GR|禁断/.test(t)) continue;
      const L = (hy ? e.split(/ハイパーモード/)[1] || "" : e).split("\n").map((x) => x.trim()), g = (re) => L.find((x) => re.test(x)); let x;
      if ((x = g(/^このクリーチャーが(?:攻撃する時|出た時または攻撃する時|攻撃する時または)/))) o.push([n, "攻", x, hy ? "h" : "e"]);
      if ((x = g(/^このクリーチャーが(?:破壊された時|離れた時|バトルゾーンを離れた時)/))) o.push([n, "破", x, hy ? "h" : "e"]);
    }
  }
  fs.writeFileSync(process.argv[3], JSON.stringify(o)); console.log(o.length); process.exit(0);
}
const { scene } = await import("./lib.mjs");
const V = ["アクア・ハルカス", "解体人形ジェニー", "ボルシャック・ドラゴン", "青銅の鎧", "天災 デドダム", "フェアリー・ライフ", "デーモン・ハンド", "暗黒の騎士ザガーン", "スパイラル・ゲート", "予言者マリテバナス"], D = [...V, ...V, ...V];
const van = (re) => C.filter((c) => re.test(c.t || "") && !(c.b || []).length).slice(0, 400).filter((c) => [].concat(T[c.n] || "").join("").length < 40).slice(0, 6).map((c) => c.n), GRS = van(/^GRクリーチャー$/), HYS = [...van(/^サイキック・クリーチャー$/), ...C.filter((c) => /サイキック・クリーチャー/.test(c.t || "") && +c.k <= 7).slice(0, 10).map((c) => c.n)];
const L = JSON.parse(fs.readFileSync(process.argv[2])).slice(+process.argv[3] || 0, (+process.argv[3] || 0) + (+process.argv[4] || 1e9));
for (const [n, k, s, w] of L) {
  const A = { battle: ["解体人形ジェニー", { n: "アクア・ハルカス", tap: 1 }, "ボルシャック・ドラゴン", "予言者マリテバナス", "青銅の鎧"], hand: ["フェアリー・ライフ", "ボルシャック・ドラゴン", "青銅の鎧"], mana: V.slice(0, 9), grave: V, deck: D, shield: 5, gr: ["The ジョラゴンシスターズ", "ポクタマたま"].filter((x) => C.some((c) => c.n === x)).concat(GRS), hyper: HYS }, B = { battle: ["アクア・ハルカス", "解体人形ジェニー", { n: "ボルシャック・ドラゴン", tap: 1 }, "アクア・ガード"], hand: ["デーモン・ハンド", "解体人形ジェニー", "ボルシャック・ドラゴン"], mana: V.slice(0, 7), grave: V.slice(0, 6), deck: D, shield: ["予言者クルト", "予言者クルト", "予言者クルト", "予言者クルト"] };
  if (process.env.ST) { A.shield = [n]; B.battle.unshift("凶戦士ブレイズ・クロー"); }
  else (k === "攻" || k === "破" ? A.battle : A.hand).push(w === "h" ? { n, hy: 1 } : w === "e" ? { n, under: ["アクア・ハルカス", "解体人形ジェニー"] } : n);
  let r; try { r = await scene({ greedy: 1, sec: +(process.env.SEC || 25), ...(process.env.ST ? { A: B, B: A } : { A, B }), go: process.env.ST ? ["atk 凶戦士", "wait 1"] : [k === "唱" ? "spell " + n : k === "出" ? "put " + n : k === "攻" ? "atk " + n : (x) => x.fx(x.A, [{ k: "self", to: "grave", src: x.find(x.A, n, ["battle"]) }]), "wait 1"] }); } catch (x) { r = { ng: String(x && x.message).slice(0, 140) }; }
  if (r.ng) { console.log(`NG ${n}｜${k}｜${r.ng}`); continue; }
  const l = [...r.a.L, ...r.b.L].filter((x) => !/を唱える$|の効果を解決|を手札からバトルゾーンへ|をバトルゾーンから墓地へ$|の攻撃：|で相手プレイヤーを攻撃|が攻撃$|ブロックしない|ブレイクされた|シールドを\d枚ブレイク$|^相手のターン|に(?:重ね|進化)|S・トリガー|宣言|シールドを手札へ/.test(x) || (k !== "破" && /から墓地へ/.test(x)));
  if (r.stuck || r.errs.length || !l.length) console.log(`${r.stuck ? "止 " : r.errs.length ? "誤 " : "無 "}${n}｜${k}｜${s.slice(0, 230)}${r.stuck ? "｜" + r.stuck.slice(0, 120) : ""}${r.errs.length ? "｜" + r.errs.join(",").slice(0, 200) : ""}`);
}
console.log("== " + L.length); process.exit(0);
