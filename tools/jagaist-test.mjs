// 担当 jagaist：《邪幽 ジャガイスト》のテスト（node tools/jagaist-test.mjs）
// ①出た時：手札をちょうど2枚捨てたら（exact）アビス・メクレイド5。手札が2枚ないとできない（公式Q&A 2023.7.21）
// ②「各ターンに1度、自分の山札からクリーチャーが出た時」：山札から出た時だけ（fromDeck）。自身が山札から出た時も（Q&A 2023.8.4）
// ③墓地から、山札から出たクリーチャー以下のコストのアビス・クリーチャーを出す（dynMax "that"）。印 jgst：相手プレイヤーを攻撃でき、
//   そのターンに攻撃したら（クリーチャーへの攻撃でも：Q&A 2023.10.11）ターンの終わりに山札の下へ
import fs from "fs";
import { effectsOf, enterWatchers, trigKindsS1 } from "../src/effects.js";
import { jagaistDeckMark, jagaistEnd, jagaistBody, jagaistWhat } from "../src/fx/jagaist.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); const t = [].concat(tx[n] || []); return { ...c, e: t[0], b: (c.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) }; };
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o && o[k]]));
const jg = card("邪幽 ジャガイスト");
// ①
const cip = effectsOf(jg, "creature").steps;
eq("出た時の手順", cip.map((y) => y.k), ["pick", "look", "pick", "rest"]);
eq("手札をちょうど2枚捨ててもよい", pick(cip[0], ["from", "to", "n", "may", "upTo", "exact"]), { from: "hand", to: "grave", n: 2, may: true, upTo: false, exact: true });
eq("そうしたら：上から3枚を見る", pick(cip[1], ["n", "ifPrev"]), { n: 3, ifPrev: true });
eq("コスト5以下のアビスを使う", pick(cip[2], ["from", "to", "ifPrev"]).to + "/" + cip[2].f.max + "/" + cip[2].f.word, "cast/5/アビス");
eq("残りは山札の下（メクレイドで何も使わなくても：mekAll）", pick(cip[3], ["to", "bottom", "ifPrev", "mekAll"]), { to: "deck", bottom: true, ifPrev: true, mekAll: true });
// 同じ書き方のほかのカード（2枚捨ててもよい。そうしたら）も exact
const flat = (ss) => ss.flatMap((y) => [y, ...(y.k === "modes" ? (y.options || []).flatMap((o) => flat(o.steps || [])) : [])]);
for (const n of ["深海の妹 UNA4000", "drAm'n rAsh"]) {
  const all = flat(["spell", ...trigKindsS1()].flatMap((m) => { try { return (effectsOf(card(n), m) || { steps: [] }).steps; } catch { return []; } }));
  eq(`${n}：2枚捨てるのは exact`, all.some((y) => y.k === "pick" && y.from === "hand" && y.to === "grave" && y.n === 2 && y.exact), true);
}
// 「〜してもよい。そうしたら、〇〇・メクレイド」のほかのカードも mekAll（スルーザの「そうしなければ」は、メクレイドしたら飛ぶ）
for (const n of ["ノラディ：ド：スルーザ", "マクスハト", "深海の妹 UNA4000"]) {
  const all = flat(["spell", ...trigKindsS1()].flatMap((m) => { try { return (effectsOf(card(n), m) || { steps: [] }).steps; } catch { return []; } }));
  eq(`${n}：メクレイドの残りは mekAll`, all.some((y) => y.k === "rest" && y.mekAll), true);
}
// ふつうの「見る→選ぶ→残り」（そうしたら、でない）は変えない
{ const j = JSON.stringify(effectsOf(card("フットレス＝トレース／「力が欲しいか？」"), "spell") || {}); eq("メクレイドだけのカードは mekAll なし", [j.includes('"look"'), j.includes("mekAll")], [true, false]); }
// 1枚だけ捨てる「〜捨ててもよい」は exact にしない
eq("1枚ならそのまま", effectsOf(card("ボーンおどり・チャージャー"), "spell").steps.some((y) => y.exact), false);
// ②③
const ew = enterWatchers(jg);
eq("見張りは1つ", ew.length, 1);
eq("各ターンに1度・山札から・クリーチャー", pick(ew[0], ["once", "fromDeck", "other", "f"]), { once: true, fromDeck: true, other: false, f: { type: "クリーチャー" } });
eq("墓地からアビスを1体まで（コストは山札から出たクリーチャー以下）", pick(ew[0].steps[0], ["k", "from", "to", "n", "may", "upTo", "mark", "f"]), { k: "pick", from: "grave", to: "battle", n: 1, may: true, upTo: true, mark: "jgst", f: { type: "クリーチャー", word: "アビス", dynMax: "that" } });
eq("ほかの文は読まない", jagaistBody("このクリーチャーを破壊する。"), null);
eq("ふつうの「クリーチャーが出た時」は山札からではない", jagaistWhat("クリーチャー"), { fromDeck: false, what: "クリーチャー" });
// 山札から出たかの印
const mv = (path, lookFrom) => { let c = {}; for (let i = 1; i < path.length; i++) c = jagaistDeckMark(c, path[i - 1], path[i], lookFrom); return !!c.entDk; };
eq("山札→バトルゾーン", mv(["deck", "battle"]), true);
eq("山札→見る→使う→バトルゾーン（メクレイド）", mv(["deck", "look", "use", "battle"]), true);
eq("山札→見る→バトルゾーン", mv(["deck", "look", "battle"]), true);
eq("手札→使う→バトルゾーン（召喚）", mv(["hand", "use", "battle"]), false);
eq("墓地→バトルゾーン", mv(["grave", "battle"]), false);
eq("シールドを見て→バトルゾーン", mv(["shield", "look", "battle"], "shield"), false);
eq("超GR→バトルゾーン（山札ではない）", mv(["gr", "battle"]), false);
eq("山札→手札→使う→バトルゾーン（いったん手札）", mv(["deck", "hand", "use", "battle"]), false);
const left = jagaistDeckMark({ jgst: 3 }, "battle", "hand");
eq("離れたら印は消える", left.jgst, undefined);
// ターンの終わり
const s = { turn: 5, atkL: [1, 3], z: { battle: [1, 2, 3, 4] }, cards: { 1: { jgst: 5 }, 2: { jgst: 5 }, 3: { jgst: 4 }, 4: {} } };
eq("攻撃したアビスだけ山札の下へ", jagaistEnd(s), [1]);
// 《超暴淵 ボジャガイスト》：相手が2枚捨てたあと、相手の手札が1枚もなければ -9000（前は条件が抜けていた）
{ const bs = effectsOf(card("超暴淵 ボジャガイスト"), "creature").steps;
  eq("ボジャガイスト：捨てる→条件→-9000", bs.map((y) => y.k), ["oact", "if", "oact"]);
  eq("条件は相手の手札（送った2枚を引いて0枚以下）", bs[1].c, { ohandMax: 0, ohandSent: 2 });
  eq("-9000 は条件の中", [bs[2].power, bs[2].ig === bs[1].g, bs[2].f], [-9000, true, { type: "クリーチャー" }]); }
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
