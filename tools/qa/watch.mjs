// 「自分の他のクリーチャーが出た時」「相手が呪文を唱えた時」「ターンのはじめに」など、ほかのカードやターンで動く能力が、ひと通りの出来事の中で一度も動かないカードを探す（12-30。正しいかは人が見る：条件つきの物も出る）
//   node tools/qa/watch.mjs --list 一覧.json ／ node tools/qa/watch.mjs 一覧.json [始め] [件数]
import fs from "node:fs";
const R = new URL("../../public/", import.meta.url), T = JSON.parse(fs.readFileSync(new URL("cards-text.json", R))), C = JSON.parse(fs.readFileSync(new URL("cards.json", R)));
if (process.argv[2] === "--list") {
  const S = fs.readdirSync(new URL(".", import.meta.url)).filter((f) => /^s-/.test(f)).map((f) => fs.readFileSync(new URL(f, import.meta.url), "utf8")).join("\n"), o = [];
  for (const c of C) {
    const n = c.n, t = c.t || ""; if (S.includes(n.split("／")[0]) || !/クリーチャー|フィールド|タマシード/.test(t) || /サイキック|ドラグハート|GR|禁断|零龍/.test(t) || (/進化/.test(t) && !/NEO/.test(t))) continue;
    const e = String([].concat(T[n] || "")[0]).normalize("NFKC").replace(/\([^()]*\)/g, ""), L = e.split(/ハイパーモード/)[0].split("\n").map((x) => x.trim());
    const l = L.filter((x) => /^(?:各ターン|自分の|相手の|相手が|自分が|クリーチャーが|他の|バトルゾーンに)[^。]*?(?:時|はじめに|終わりに|たび)、/.test(x) && !/時、かわりに|手札にある|墓地にあれば|墓地から/.test(x));
    if (l.length) o.push([n, l.join(" ⏎ ")]);
  }
  fs.writeFileSync(process.argv[3], JSON.stringify(o)); console.log(o.length); process.exit(0);
}
const { scene } = await import("./lib.mjs");
const V = ["アクア・ハルカス", "解体人形ジェニー", "ボルシャック・ドラゴン", "青銅の鎧", "天災 デドダム", "フェアリー・ライフ", "デーモン・ハンド", "暗黒の騎士ザガーン", "スパイラル・ゲート", "予言者マリテバナス"], D = [...V, ...V, ...V];
const L = JSON.parse(fs.readFileSync(process.argv[2])).slice(+process.argv[3] || 0, (+process.argv[3] || 0) + (+process.argv[4] || 1e9));
// 2回目（FIT=1）：文に書いてある種族・文明・パワーに合うカードを選んで、その出来事を起こす（「自分のハンターがバトルに勝った時」など）
const E = process.env.FIT ? await import("../../src/effects.js") : null;
const easy = (w, sp) => { let f; try { f = E.parseFilter(w || ""); } catch { return null; } if (!f || f.loose) return null; const l = C.filter((c) => (sp ? /^呪文$/.test(c.t || "") : /^(?:クリーチャー|GRクリーチャー|進化クリーチャー)$/.test(c.t || "") && (!/進化|GR/.test(c.t) || /進化|GR/.test(w))) && !(c.b || []).length && c.n !== "" && E.matchFilter(f, { ...c, e: [].concat(T[c.n] || "")[0] }, "battle")).map((c) => [c.n, [].concat(T[c.n] || "").join("").length + (+c.k > 6 ? 40 : 0)]).sort((x, y) => x[1] - y[1]); return l.length ? l[0][0] : null; };
if (E) for (const [n, s] of L) {
  const go = [], A = { battle: [n], hand: ["予言者クルト", "アクア・ビークル"], mana: V.slice(0, 9), grave: V, deck: D, shield: 5, gr: ["防護の意志 ランジェス", "防護の意志 ランジェス"] }, B = { battle: [{ n: "ばにーら", tap: 1 }, { n: "アクア・ビークル", tap: 1 }, "予言者テロン"], hand: ["ばにーら", "フェアリー・ライフ"], mana: V.slice(0, 9), grave: V, deck: D, shield: 5 }, opp = [];
  for (const l of s.split(" ⏎ ")) {
    const m = l.replace(/^(?:各ターン(?:に[一1]度)?、|自分のターン中(?:に)?、|相手のターン中(?:に)?、|(?:その|この)ターン(?:中)?、|はじめて|バトルゾーンにある)+/, "").match(/^(自分|相手)(?:の)?(?:他の|2体目の)?([^、]*?)(?:が|を)(?:[^、]*?)(出た|出し|召喚|攻撃|破壊|勝っ|負け|唱え|引い|引く|離れ|置かれ|捨て|タップ|選ん)[^、]*時、/); if (!m) continue;
    const me = m[1] === "自分", P = me ? A : B, pre = me ? "" : "b:", w = m[2].replace(/(?:の)?(?:カード|クリーチャー)?$/, (x) => x).replace(/^はじめて/, ""), ev = m[3], to = me ? go : opp, sp = ev === "唱え", M = /シールド|手札|マナ|カード$|山札|墓地/.test(w) ? null : easy(w, sp);
    const fx = (st) => (x) => x.fx(x[me ? "A" : "B"], st);
    if (/シールドゾーン/.test(l.split("、")[0]) || /シールド/.test(w)) { to.push(fx([{ k: "top", n: 1, to: "shield" }]), fx([{ k: "pick", from: "shield", n: 1, to: "hand", f: {}, cond: "シールド" }])); continue; }
    if (/引/.test(ev)) { to.push(fx([{ k: "draw", n: 2 }])); continue; } if (/捨て/.test(ev)) { to.push(fx([{ k: "pick", from: "hand", n: 1, to: "grave", f: {}, cond: "手札" }])); continue; }
    if (!M) continue;
    if (sp) { P.hand.push(M); to.push(pre + "spell " + M); } else if (/出|召喚/.test(ev)) { if (/GR/.test(w)) to.push(fx([{ k: "gr", n: 2 }])); else { P.hand.push(M, M); to.push(pre + "put " + M, pre + "put " + M); } }
    else if (/攻撃|タップ/.test(ev)) { P.battle.push(M); to.push(pre + "atk " + M, "wait 1"); } else if (/勝|負/.test(ev)) { P.battle.push(M); to.push(pre + "atk " + M + " > " + (/負/.test(ev) ? "テロン" : "ビークル"), "wait 1"); }
    else if (/破壊|離れ/.test(ev)) { P.battle.push(M); to.push(fx([{ k: "pick", from: "battle", n: 1, to: "grave", f: { name: M }, cond: M }])); }
  }
  if (!go.length && !opp.length) continue;
  // 同じ出来事を、能力のないカードに入れかえた盤面でも起こして、記録が同じなら「何も起きていない」。1度まわしてから始める（盤面を作る時に「各ターンに一度」を使ってしまうため）
  const run = async (m) => { const x = structuredClone(A); x.battle[0] = m; let r; try { r = await scene({ greedy: 1, patience: 3, sec: 45, A: x, B: structuredClone(B), go: ["end", "wait 2", "b:end", "wait 2", ...go, "end", "wait 2", ...opp, "wait 1"] }); } catch (e) { return { ng: String(e && e.message).slice(0, 140) }; } return r.ng ? r : { ...r, sig: JSON.stringify([r.a.L, r.b.L, r.a.b.length, r.b.b.length, r.a.h.length, r.b.h.length, r.a.m.length, r.a.s.length, r.b.s.length].map((y) => y)).split(m).join("★") }; };
  const r = await run(n), r0 = r.ng ? r : await run("予言者コナイト");
  if (r.ng || r.errs.length || r.sig === r0.sig) console.log(`${r.ng ? "NG " + r.ng : r.errs.length ? "誤" : "無"} ${n}｜${s.slice(0, 230)}｜${[...go, ...opp].map((g) => (typeof g === "string" ? g : "fx")).join(",")}${r.stuck ? "｜止:" + r.stuck.slice(0, 80) : ""}`);
}
if (!E) for (const [n, s] of L) {
  const fx = (k, st) => (x) => x.fx(x[k], st);
  const side = () => ({ hand: ["ばにーら", "フェアリー・ライフ", "ボルシャック・ドラゴン", "スパイラル・ゲート", "予言者テロン"], mana: V.slice(0, 9), grave: V, deck: D, shield: 5 });
  const A = { battle: [n, "ばにーら", "予言者テロン", { n: "凶戦士ブレイズ・クロー", tap: 1 }], ...side() }, B = { battle: ["ばにーら", "予言者テロン", "アクア・ガード", "凶戦士ブレイズ・クロー"], ...side() };
  const go = ["put ばにーら", "spell フェアリー・ライフ", fx("A", [{ k: "pick", from: "battle", n: 1, to: "grave", f: { name: "予言者テロン" }, cond: "テロン" }]), fx("A", [{ k: "pick", from: "shield", n: 1, to: "hand", f: {}, cond: "シールド" }]), fx("A", [{ k: "pick", from: "hand", n: 1, to: "grave", f: {}, cond: "手札" }]), "atk ばにーら", "wait 1", "end", "wait 2", "b:put ボルシャック", "b:spell フェアリー・ライフ", "b:atk 凶戦士", "wait 1", "b:end", "wait 2", "end", "wait 1"];
  let r; try { r = await scene({ greedy: 1, patience: 3, sec: +(process.env.SEC || 60), A, B, go }); } catch (x) { r = { ng: String(x && x.message).slice(0, 140) }; }
  if (r.ng) { console.log(`NG ${n}｜${r.ng}`); continue; }
  const nm = n.split("／")[0], lg = [].concat(r.log || []).flatMap((y) => String(y).split("\n")), seen = [...r.a.L, ...r.b.L].some((x) => x.includes(nm) && !/で(?:相手プレイヤー|相手の)[^/]*攻撃|の攻撃：|が攻撃$|を選んだ$/.test(x)) || lg.some((x) => { const m = x.match(/見える (?:相手の)?《?([^:：》]*)/); return m && m[1].includes(nm); });
  if (r.errs.length || !seen) console.log(`${r.errs.length ? "誤 " : "無 "}${n}｜${s.slice(0, 260)}${r.stuck ? "｜止:" + r.stuck.slice(0, 100) : ""}${r.errs.length ? "｜" + r.errs.join(",").slice(0, 200) : ""}`);
}
console.log("== " + L.length); process.exit(0);
