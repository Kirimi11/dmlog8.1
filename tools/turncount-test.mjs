// このターンの回数の読み取り（src/turnCount.js）：紙のカード全部の文を見て、回数の条件を読めているか確かめる
import fs from "node:fs"; import { build } from "esbuild";
const out = await build({ stdin: { contents: 'export * from "./src/turnCount.js"; export { atkCondFB, selfRedN, condEvalFB } from "./src/fx/fb.js";', resolveDir: process.cwd() }, bundle: true, format: "esm", write: false, platform: "node", loader: { ".js": "jsx" }, jsx: "automatic", logLevel: "error", external: ["react", "react-dom"] }).catch((e) => (console.log("NG  まとめられない", e.message), process.exit(1)));
fs.writeFileSync("node_modules/.turncount-test.mjs", out.outputFiles[0].text);
export const M = await import(process.cwd() + "/node_modules/.turncount-test.mjs");
const cs = JSON.parse(fs.readFileSync("public/cards.json", "utf8")), tx = JSON.parse(fs.readFileSync("public/cards-text.json", "utf8"));
const list = [...new Map((Array.isArray(cs) ? cs : cs.list || Object.values(cs)).map((c) => [c.n, c])).values()];
const by = {}, miss = [], once = new Set();
const COUNTISH = /(?:この|その|各)ターン[^。]{0,40}?(?:(?:\d+(?:枚|体|つ|回|度)(?:以上|でも)[^。]{0,24}|呪文を|実行し|攻撃し|破壊され|離れ|出|置かれ|引い|召喚し|唱え|使っ)てい?(?:れば|たら|なければ|た場合|ない場合)|た[^。、]{0,30}1(?:枚|体|つ)[^。]{0,16}につき|\d+(?:枚|体|回|度)目)|\d+(?:枚|体|回|度)目[^。]{0,30}(?:この|その|各)ターン/;
for (const c of list) for (const l of String((tx[c.n] || [""])[0] || "").split("\n")) {
  const line = M.flat(l).replace(/^[■◆・►]+/, "");
  for (const s of line.split("。")) { const x = s.replace(/山札の(?:上|下)から\d+枚目/g, "山札"); const n = M.needOf(s, line); if (n && n.once) once.add(c.n); else if (n) (by[n.nth ? `nth:${n.key}` : n.per ? `per:${n.key}` : `cond:${n.key}`] ||= new Set()).add(c.n); else if (COUNTISH.test(x)) miss.push([c.n, s]); }
}
const num = Object.entries(by).map(([k, v]) => [k, v.size]).sort((a, b) => b[1] - a[1]);
if (process.argv[2] === "list") { for (const [k, v] of Object.entries(by)) console.log(k, v.size, [...v].slice(0, +process.argv[3] || 6).join("／")); console.log("--- 読めない"); miss.forEach((m) => console.log(m[0], "|", m[1].slice(0, 200))); }
let ng = 0; const ok = (b, t) => { if (!b) (ng++, console.log("NG ", t)); else if (process.argv[2] === "v") console.log("OK ", t); };
// 読めなくてよい文：回数ではない（ほかの能力を使ったか・同じ名前が出たか・こうして動かした数・ダイナモなど）。使う条件（G・ゼロ・コスト・攻撃できない）で読めない物は NG
const PLAY = /G・ゼロ|攻撃できない$|召喚できない$|コストを[^。]{0,8}(?:少な|下げ)|コストは[^。]{0,8}少な/;
miss.forEach(([n, s]) => ok(!PLAY.test(s) || /、相手は/.test(s), `使う条件の回数が読めない《${n}》${s.slice(0, 80)}`));
const cardOf = (n) => { const c = structuredClone(list.find((x) => x.n === n)); c.e = String((tx[n] || [""])[0] || ""); return c; };
const need = (n, key, want) => { const l = M.turnNeeds(cardOf(n)), x = l.find((y) => y.key === key); ok(x && Object.entries(want).every(([k, v]) => x[k] === v), `《${n}》${key} ${JSON.stringify(want)} → ${JSON.stringify(l.map(({ text, ...y }) => y))}`); };
need("次元の嵐 スコーラー", "cast", { need: 5, why: "gz" }); need("超宮城 コーラリアン", "cast", { need: 4, why: "gz" }); need("超宮兵 マノミ", "cast", { need: 3, why: "gz" }); need("貝獣 ラリア", "cast", { need: 2, why: "gz" }); need("魔光騎聖ブラッディ・シャドウ", "cast", { need: 1, why: "gz" });
need("天災超邪 クロスファイア 2nd", "draw", { need: 6, why: "gz" }); need("二棒流の超人", "useNC", { need: 2, why: "gz" }); need("貝獣 アッカイ", "cast", { need: 1, why: "red" });
need("絶海の虎将 ティガウォック", "draw", { per: true, red: 1 }); need("芸魔桂馬 バセヌテレジ", "disc", { per: true, red: 2 }); need("“魔神轟怒”万軍投", "disc", { per: true, red: 2 }); need("ルナ・ゲリラライブ", "useST", { per: true, red: 3 }); need("捧程者 アコギエレキ", "useCS", { per: true, red: 2 }); need("楽蛇の虚 フミガルド", "atkCr", { per: true, red: 2 }); need("アクア・ツヴァイソード", "untap", { per: true, red: 2 }); need("十番龍 オービーメイカー Par100", "entNat", { per: true, red: 3 });
need("我我我ガイアール・ブランド", "sum", { f: "火" }); need("創世竜 ゴルファウンデーション", "elm", { need: 4, why: "in" }); need("“SNG”シンガー", "shHand", { need: 2, why: "in" }); need("幼夢妖精プロフェッサー・キャロット", "left", { need: 4, why: "in" }); need("ベニジシ・スパイダー", "oDraw", { need: 3 }); need("バレット・ザ・シルバー", "oEnt", { need: 3 });
need("満開軍艦 グラービエ／過激カキアゲイン", "cast", { need: 2, why: "atk" }); need("熱血の親衛隊ペッパー", "draw", { need: 2, why: "atk" }); need("頂上演者 スケプティック", "useST", { need: 1, why: "atk" }); need("～卿騒の蒸気大作戦～", "useNC", { need: 1, why: "sum" });
// 対戦の処理の判定（fb.js）と、見せる数が同じか：呪文・ツインパクトの呪文側・クリーチャー・タマシードを混ぜて使った場面
const isCr = (c) => [c, ...(c.b || [])].some((f) => /クリーチャー/.test(f.t || ""));
const sp = list.find((c) => c.t === "呪文" && !c.b).n, cr = list.find((c) => c.t === "クリーチャー" && !c.b && (c.c || []).includes("自然")).n, tw = "ジェンネ・トーピー／GYORAI-CANNON!", ta = list.find((c) => c.t === "タマシード" && !c.b).n;
const USE = [[sp, "呪文"], [tw, "呪文"], [cr, "クリーチャー"], [tw, "クリーチャー"], [ta, "タマシード"]];
for (let mask = 0; mask < 32; mask++) for (const draw of [0, 1, 2, 6]) {
  const s0 = { turn: 5, cards: { me: { id: "me", c: cardOf("二棒流の超人") } }, z: { battle: [], hand: ["me"], mana: [], grave: [], shield: [] }, atkL: ["u2", "u2"].slice(0, draw), drawT: draw, discT: draw, entT: ["u2"], utT: { k: "5:me", ids: ["u2"].slice(0, draw) } }, key = "5:me";
  USE.forEach(([n, as], i) => { s0.cards[`u${i}`] = { id: `u${i}`, n, c: cardOf(n) }; if (mask >> i & 1) { if (as === "呪文") M.castAdd(s0, key); M.useAdd(s0, key, `u${i}`, as); } });
  const T = M.tallyOf(s0, { key, isCr, src: "me", rec: {} }), v = { s0, id: "me", src: "me", isCr, atkL: s0.atkL, turnKey: key, useIds: [], rec: {}, os: null, vs: false };
  const at = (t) => M.atkCondFB(t, true, v) === false;
  const eq = [["呪文1", T.cast >= 1, at("このターン、自分が呪文を1枚以上唱えてい")], ["呪文2", T.cast >= 2, at("このターン、自分が呪文を2枚以上唱えてい")], ["引いた2", T.draw >= 2, at("このターンに自分がカードを2枚以上引いてい")], ["クリーチャー以外", T.useNC >= 1, at("このターンに自分がクリーチャーではないカードを実行してい")], ["タマシードか呪文", T.useST >= 1, at("このターン、自分がタマシードを使うか呪文を唱えてい")], ["ほかの攻撃2体", T.atkCr >= 2, at("このターン、他のクリーチャーが2体以上攻撃してい")],
    ["G・ゼロ 二棒流", T.useNC >= 2, M.condEvalFB("このターン、自分がクリーチャーではないカードを2枚以上実行していれば", v)], ...[["disc", "disc"], ["untap", "untap"], ["useST", "useST"], ["useCS", "useCS"], ["entNat", "entNat"]].map(([per, k]) => [per, T[k], M.selfRedN(per, { s0, id: "me", card: s0.cards.me.c, v, turnN: 5 })])];
  eq.forEach(([n, a, b]) => ok(a === b, `見せる数と判定がちがう：${n} 使った物${mask.toString(2)} 引いた${draw} → ${a} / ${b}`));
}
// 相手のターンには、前の自分のターンの数を持ちこまない
{ const s0 = { turn: 5, cards: {}, z: { battle: [] } }; M.castAdd(s0, "5:me"); M.castAdd(s0, "5:me"); ok(M.castNow(s0, "5:me") === 2 && M.castNow(s0, "5:opp") === 0, "番ごとに数え直す"); M.castAdd(s0, "5:opp"); ok(M.castNow(s0, "5:opp") === 1, "相手の番に唱えた数"); }
const T1 = { cast: 3, of: (n) => T1[n.key] }, nd = { key: "cast", need: 5, why: "gz" };
ok(M.needLine(nd, T1).t === "このターンに唱えた呪文 3/5枚" && M.needLine(nd, T1).d === "あと2", "行の書き方"); T1.cast = 5; ok(/出せます/.test(M.needLine(nd, T1, true).d) && /ほかの条件/.test(M.needLine(nd, T1, false).d), "満たした時の書き方");
console.log("種類", num.length, "カード", new Set(Object.values(by).flatMap((v) => [...v])).size, "そのカードだけのはじめて", once.size, "回数でない・読めない文", miss.length);
console.log(ng ? `NG ${ng}` : "ALL OK"); fs.rmSync("node_modules/.turncount-test.mjs"); process.exit(ng ? 1 : 0);
