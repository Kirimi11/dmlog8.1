// 「〜してもよい。そうしたら、…」を断った時に、「そうしたら」の後ろが動いてしまうカードを探す（12-30。《タイフン＝フインタ》で見つけた形）
//   node tools/qa/decline.mjs --list 一覧.json ／ node tools/qa/decline.mjs 一覧.json [始め] [件数]
import fs from "node:fs";
const R = new URL("../../public/", import.meta.url), T = JSON.parse(fs.readFileSync(new URL("cards-text.json", R))), C = JSON.parse(fs.readFileSync(new URL("cards.json", R)));
if (process.argv[2] === "--list") {
  const o = [], OK = /^[^。]*てもよい。\s*(?:$|そうしたら|そうした場合|こうして)/;
  for (const c of C) {
    const n = c.n, t = c.t || ""; if (/サイキック|ドラグハート|GR|禁断|零龍|オーラ|セル/.test(t)) continue;
    const e0 = [].concat(T[n] || "").join("\n").normalize("NFKC").replace(/\([^()]*\)/g, ""), hy = /ハイパー化/.test(e0), L = (hy ? e0.split(/ハイパーモード/)[1] || "" : e0).split("\n").map((x) => x.trim()).filter(Boolean), evo = /進化/.test(t) && !/NEO/.test(t), w = hy ? "h" : evo ? "e" : "";
    if (/呪文$/.test(t) && !/／/.test(n)) { const b = L.filter((x) => !/^(?:S・トリガー|G・ストライク|チャージャー)$/.test(x)); if (b.length === 1 && OK.test(b[0])) o.push([n, "唱", b[0], ""]); continue; }
    if (!/クリーチャー|クロスギア|フィールド|タマシード|城/.test(t)) continue;
    for (const x of L) {
      const m = x.match(/^このクリーチャーが(?:バトルゾーンに)?(出た時または攻撃する時|攻撃する時または出た時|出た時|攻撃する時|破壊された時|離れた時|バトルゾーンを離れた時)、(.*)$/) || x.match(/^この(?:タマシード|フィールド|D2フィールド|クロスギア)が(?:バトルゾーンに)?(出た時)、(.*)$/);
      if (!m || !OK.test(m[2])) continue;
      o.push([n, w ? (/攻撃/.test(m[1]) ? "攻" : /出た/.test(m[1]) ? "" : "破") : /出た/.test(m[1]) ? "出" : /攻撃/.test(m[1]) ? "攻" : "破", x, w]); if (!o[o.length - 1][1]) o.pop();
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
  (k === "攻" || k === "破" ? A.battle : A.hand).push(w === "h" ? { n, hy: 1 } : w === "e" ? { n, under: ["アクア・ハルカス", "解体人形ジェニー"] } : n);
  const go = [k === "唱" ? "spell " + n : k === "出" ? "put " + n : k === "攻" ? "atk " + n : (x) => x.fx(x.A, [{ k: "self", to: "grave", src: x.find(x.A, n, ["battle"]) }]), "wait 1"];
  for (const nay of [1, 2]) {
    let r; try { r = await scene({ nay, sec: +(process.env.SEC || 25), A: structuredClone(A), B: structuredClone(B), go }); } catch (x) { r = { ng: String(x && x.message).slice(0, 140) }; }
    if (r.ng) { console.log(`NG ${n}｜${k}｜${r.ng}`); break; }
    const l = [...r.a.L, ...r.b.L].filter((x) => x !== `効果：《${n}》を墓地へ` && !/を唱える$|の効果を解決|を手札からバトルゾーンへ|をバトルゾーンから墓地へ$|の攻撃：|で相手プレイヤーを攻撃|が攻撃$|ブロックしない|ブレイク(?:された|し)|シールドを\d枚ブレイク|^相手のターン|に(?:重ね|進化)|^選択：|選べるカードがないので|かわりの効果でブレイク/.test(x) || (k !== "破" && /から墓地へ/.test(x)));
    if (r.stuck || r.errs.length || l.length) console.log(`${r.stuck ? "止 " : r.errs.length ? "誤 " : "動 "}${nay} ${n}｜${k}｜${s.slice(0, 200)}｜→ ${l.join(" / ").slice(0, 260)}${r.stuck ? "｜" + r.stuck.slice(0, 120) : ""}${r.errs.length ? "｜" + r.errs.join(",").slice(0, 200) : ""}`);
  }
}
console.log("== " + L.length); process.exit(0);
