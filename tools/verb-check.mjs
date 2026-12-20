// 自動で処理しているカードが、効果文のとおりに動くかの照合（担当 silent・2026-12-21）
// 使い方：node tools/verb-check.mjs [--deck <書き出しJSON>] [--list 動きの名前] [--json 出力先]
//   効果文にある動き（引く・破壊・手札に戻す・マナに置く・シールド化・墓地に置く・山札の下・出す）と、
//   アプリが読んだ手順（effectsOf の全トリガーと見張り）にその動きがあるかを比べる。文にあるのに手順にない動き＝読みちがいの候補。
//   「手で処理」などが残っているカード（auto-count の未自動）は数えない（そちらは未自動として別に数える）。
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const E = await import(R + "src/effects.js");
const AU = await import(R + "src/fx/aura.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const MODES = [...new Set([...(E.trigKindsS1 ? E.trigKindsS1() : []), "spell", "strig", "tapped", "oppenter"])];
// 読み取りの関数（effects.js と src/fx の (card) を受け取るもの）。文をそのまま返すだけの関数は除く（silent-check と同じ）
const ECHO = /^(?:fxaDyn|brkSolo|abyssRushMark|markNoAtk|powerTextH5|powerAfterNegInfH6|jagaistExact|jagaistMekRest|jagaistWhat|qa4TapView|postQa\d|cardTextOf|evoRelaxS1|ocastStep|battleFace|sents\w*|ownInfoC|trigZone|cleanText\w*|norm\w*|effectsOf)$/;
const FNS = [];
for (const f of [R + "src/effects.js", ...fs.readdirSync(R + "src/fx").filter((x) => x.endsWith(".js")).map((x) => R + "src/fx/" + x)]) {
  const M = await import(f);
  for (const [k, v] of Object.entries(M)) if (typeof v === "function" && v.length >= 1 && v.length <= 2 && !ECHO.test(k)) FNS.push(v);
}
{
  const probe = { n: "見本", t: "クリーチャー", k: "3", c: ["火"], e: "このクリーチャーが出た時、カードを1枚引く。\nスピードアタッカー" };
  for (let i = FNS.length - 1; i >= 0; i--) { let r = ""; try { r = JSON.stringify(FNS[i](probe)) || ""; } catch {} if (r.includes("カードを1枚引く。\\nスピードアタッカー")) FNS.splice(i, 1); }
}
// 動き：[名前, 文の形, 手順にあるか]
const VERBS = [
  ["引く", /カードを[0-9０-９一二三]+枚(?:まで)?引/, (j) => /"k":"(?:draw|drawTo)"|"op":"draw|"draw":/.test(j)],
  ["破壊", /破壊する|破壊してもよい/, (j) => /"to":"grave"|"k":"destroy"|"destroy":true|"op":"des/.test(j)],
  ["手札へ", /手札に戻す|手札に戻してもよい|手札に加える|手札に加えてもよい/, (j) => /"to":"hand"|"k":"(?:search|salvage)"/.test(j)],
  ["マナへ", /マナゾーンに置く|マナゾーンに置いてもよい/, (j) => /"to":"mana"/.test(j)],
  ["シールドへ", /シールド化する|シールド化してもよい|シールドゾーンに置く/, (j) => /"to":"shield"/.test(j)],
  ["山札の下へ", /山札の(?:一番)?下に置く/, (j) => /"bottom":true|"to":"deck"/.test(j)],
  ["出す", /バトルゾーンに出す|バトルゾーンに出してもよい|出してもよい/, (j) => /"to":"battle"|"to":"cast"|"k":"summon"/.test(j)],
  ["捨てさせる", /捨てさせる/, (j) => /"zone":"hand"|"to":"grave"/.test(j)],
];
const ser = (v) => JSON.stringify(v, (k, x) => (k === "text" || k === "cond" || k === "why" || typeof x === "function" ? undefined : x)) || "";
const BAD = /"k":"(?:manual|opp|ask)"|"memo":/;
const pick = [];
const D = opt("--deck");
if (D) JSON.parse(fs.readFileSync(D, "utf8")).deckLists?.forEach((dl) => (dl.cards || []).forEach((c) => texts[c.n] && pick.push(c.n)));
const names = pick.length ? [...new Set(pick)] : Object.keys(texts);
const out = [];
let checked = 0;
for (const n of names) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: (texts[n] || [""])[0] };
  let j = "";
  for (const m of MODES) { try { const r = E.effectsOf(card, m); if (r && r.steps) j += ser(r.steps); } catch {} }
  for (const w of Object.keys(E).filter((k) => /Watchers$/.test(k))) { try { j += ser(E[w](card)); } catch {} }
  if (BAD.test(j)) continue; // 未自動のカードは数えない（読んだ手順に「手で処理」などがある）
  for (const f of FNS) { try { j += ser(f(card)); } catch {} }
  // 種類を渡して読む関数（オーラの「付けた時」など）
  for (const k of ["attach", "attack", "leave", "destroy", "block", "bwin", "start", "end"]) { try { j += ser(AU.auraTrig(card, k)); } catch {} }
  checked++;
  // （ ）の説明・キーワードの行・相手が〜する文（相手の画面で処理）は見ない
  const body = String(E.cleanText(card.e)).replace(/[（(][^（）()]*[）)]/g, "").split("\n").filter((l) => /時、|たび、|はじめに、|終わりに、|^[^、]*[:：]/.test(l) || card.t && /呪文/.test(card.t)).join("\n");
  for (const [v, re, has] of VERBS) if (re.test(body) && !has(j)) out.push([n, v, (body.match(new RegExp(`[^\\n。]*${re.source}[^\\n。]*`)) || [""])[0].slice(0, 90)]);
}
const cnt = (a) => new Set(a.map((x) => x[0])).size;
console.log(`照合したカード（自動のもの）${checked}枚・文にある動きが手順にない：${out.length}件（${cnt(out)}枚）`);
const by = {};
out.forEach((x) => (by[x[1]] = (by[x[1]] || 0) + 1));
console.log("動きごと：" + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join("・"));
const L = opt("--list");
if (L) out.filter((x) => x[1].includes(L)).slice(0, 60).forEach((x) => console.log(`${x[0]}｜${x[2]}`));
const J = opt("--json");
if (J) fs.writeFileSync(J, JSON.stringify(out));
