// 全カードのうち、自動で処理できない部分が残っているカードを数え、型ごとにまとめる（担当 全カード自動化・2026-12-19）
// 使い方：node tools/auto-count.mjs [--list 型の名前の一部] [--json 出力先] [--deck <DmLog書き出しJSON>]
//   未自動の数え方：effectsOf（全モード）と見張り（watchers）の手順のうち
//     manual（読めない）・opp（相手に頼む）・note memo（覚えておくだけ）・ask（条件を人に聞く）があるカード
//     ＋ a15list（読めていない「〜時、」）＋ 常在の「手で処理」（s2 restrictNotesS2・s7Notes・a15 boardNotesA15）
//   --deck：書き出しJSONの deckLists に入っているカードのうち、未自動のものを出す（利用者のデッキで優先する時に）
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const E = await import(R + "src/effects.js");
const { A15_LIST } = await import(R + "src/fx/a15list.js");
const { s7Notes, s7Auto, s7Handled } = await import(R + "src/fx/s7.js");
const { dayFix } = await import(R + "src/fx/daytext.js");
const { selfSummonBan } = await import(R + "src/fx/selfban.js");
const { restrictNotesS2 } = await import(R + "src/fx/s2.js");
const { boardNotesA15 } = await import(R + "src/fx/a15.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const MODES = [...new Set((E.trigKindsS1 ? E.trigKindsS1() : ["creature", "attack", "leave", "destroy", "start", "end"]).concat("spell"))];
const WATCH = ["enterWatchers", "leaveWatchers", "manaWatchers", "shieldWatchers", "bwinWatchers", "oppUseWatchers", "oppDiscardWatchers", "allyAtkWatchers", "eqAtkWatchers", "eqDestroyWatchers", "eqBwinWatchers"].filter((k) => typeof E[k] === "function");
// 続き6：現実の世界のことを聞く条件（読めたら・会場・天気・カラオケの点数）は、人に聞くのが正しい処理なので数えない
const REAL_ASK = /読めたら$|読めたなら$|この会場に.+(?:いれば|いなければ)$|雨が降って|^点数がN?\d*点以上なら$/;
// 続き7：「その数字と同じコストの相手の〜」は、数字を宣言した後に読み直して自動で処理する（SoloPlay の declare と同じ読み方）
const declOk = (t) => { const dm = String(t || "").match(/^その数字と同じコスト(?:を持つ)?の?相手の(.+)$/); if (!dm) return false; try { const ds = E.parseDeferred(`相手のコスト3の${dm[1]}`, ""); return !!(ds && ds.length && !ds.some((z) => z.k === "manual" || z.k === "opp")); } catch { return false; } };
const items = []; // [カード名, 種類, 文]
let total = 0;
for (const n of Object.keys(texts).sort()) {
  total++;
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: dayFix(n, (texts[n] || [""])[0]) }; // 続き5：アプリと同じく曜日の能力だけ
  const seen = new Set();
  const mg = E.mugetsuInfo ? E.mugetsuInfo(card) : null; // 400：無月の門（SoloPlay の mugetsu で処理する文）は数えない
  const add = (k, t) => { if (mg && k === "読めない" && /無月の門|魔導具/.test(mg.text || "") && String(mg.text || "").replace(/^[^:：]*[:：]\s*/, "").includes(String(t || "").replace(/。$/, "").replace(/^[^、]*?時、/, ""))) return; const key = k + "|" + t; if (!seen.has(key)) { seen.add(key); items.push([n, k, String(t || "")]); } };
  const walk = (v) => { if (!v || typeof v !== "object") return; if (Array.isArray(v)) return v.forEach(walk); if (v.k === "manual") add("読めない", v.text); if (v.k === "opp" && !declOk(v.text)) add("相手に頼む", v.text); if (v.k === "note" && v.memo && !/このターン、?クリーチャーが(?:バトルゾーンを)?離れない効果を(?:すべて)?無視する/.test(v.text || "")) add("覚えておくだけ", v.text); if (v.k === "ask" && !REAL_ASK.test(String(v.text || "")) && !/[るすくぐむぶつう]$/.test(String(v.text || "")) && !(E.ASK_AUTO_RX || []).some((r) => r.test(String(v.text || "").normalize("NFKC")))) add("条件を聞く", v.text); /* 「〜してもよい」をはい・いいえで聞くだけのもの（文が動作で終わる）は数えない */ for (const k in v) if (v[k] && typeof v[k] === "object") walk(v[k]); };
  for (const m of MODES) { try { const r = E.effectsOf(card, m); if (r && r.steps) walk(r.steps); } catch (e) { add("エラー", e.message); } }
  for (const w of WATCH) { try { walk(E[w](card)); } catch (e) { add("エラー", e.message); } }
  (A15_LIST[n] || []).filter((t) => !s7Handled(card, t) && !selfSummonBan({ e: t }).length).forEach((t) => add("読めない「時」", t)); // 担当 常在2：自動で処理するようになった文は数えない
  try { restrictNotesS2(card).filter((t) => !s7Auto(card, t)).forEach((t) => add("常在", t)); } catch {}
  try { s7Notes(card).forEach((t) => add("常在", t)); } catch {}
  try { boardNotesA15(card).forEach((t) => add("常在", t)); } catch {}
}
const B = [
  ["冗談・英語・ジャンケン", /ジャンケン|[A-Za-z]{4,}.*[A-Za-z]{4,}|コレクション|秒以内|勝った|負けた|松本|大先生|ガチャ|カワイさ|ブースター|上下逆さ/],
  ["相手のカードを破壊・移動", /相手.*(?:破壊|手札に戻|マナゾーンに置|墓地に置|山札の(?:一番)?下に置|超次元ゾーン|シールド化|シールドゾーンに)/],
  ["タップ・アンタップしない", /アンタップしない|アンタップされない|タップする|タップしてもよい|タップし/],
  ["パワーを上げ下げ", /パワーを[-+＋－−]|パワーを\d+にする|パワーは[-+−]/],
  ["攻撃・ブロックの制限", /攻撃(?:も|でき|する)|ブロック/],
  ["手札を捨てる", /捨て/],
  ["シールド", /シールド/],
  ["山札", /山札/],
  ["バトルさせる", /バトルさせ/],
  ["対象を選ぶだけ", /選ぶ。?$|選んでもよい。?$/],
  ["条件（〜したら・〜あれば）", /たら$|れば$|場合$|なら$/],
];
const all = new Set(items.map((x) => x[0]));
console.log(`全カード ${total}枚・未自動 ${all.size}枚・自動 ${(100 * (1 - all.size / total)).toFixed(1)}%`);
const byKind = {}; items.forEach(([n, k]) => (byKind[k] = byKind[k] || new Set()).add(n));
console.log("種類：" + Object.entries(byKind).map(([k, s]) => `${k} ${s.size}`).join("・"));
const res = {};
for (const it of items) { const b = (B.find(([, re]) => re.test(it[2])) || ["その他"])[0]; (res[b] = res[b] || { cards: new Set(), ex: [] }).cards.add(it[0]); res[b].ex.push(it); }
Object.entries(res).sort((a, b) => b[1].cards.size - a[1].cards.size).forEach(([b, v]) => console.log(`  ${v.cards.size}枚 ${b}`));
const L = opt("--list");
if (L) Object.entries(res).filter(([b]) => b.includes(L)).forEach(([, v]) => { const c = {}; v.ex.forEach(([n, k, t]) => { const key = t.replace(/\d+/g, "N"); (c[key] = c[key] || []).push(n); }); Object.entries(c).sort((a, b) => b[1].length - a[1].length).slice(0, 60).forEach(([t, ns]) => console.log(`${ns.length} ${t.slice(0, 100)}｜${ns.slice(0, 2).join("・")}`)); });
const D = opt("--deck");
if (D) { const d = JSON.parse(fs.readFileSync(D, "utf8")); const m = new Map(); (d.deckLists || []).forEach((dl) => (dl.cards || []).forEach((c) => all.has(c.n) && m.set(c.n, (m.get(c.n) || []).concat(dl.name)))); console.log(`\nデッキの中の未自動 ${m.size}枚`); for (const [n, ds] of m) console.log(`${n}［${ds.length}］：${items.filter((x) => x[0] === n).map((x) => x[1] + "「" + x[2].slice(0, 50) + "」").join(" ")}`); }
const J = opt("--json");
if (J) fs.writeFileSync(J, JSON.stringify(items));
const K = opt("--kind");
const NM = opt("--names"); // 担当 常在2：--names 文の一部 → その文を持つカード名をすべて
if (NM) items.filter((x) => (!K || x[1] === K) && x[2].replace(/\d+/g, "N").includes(NM)).forEach(([n, k, t]) => console.log(`${n}｜${k}｜${t.slice(0, 80)}`));
if (K) { const c = {}; items.filter((x) => x[1] === K).forEach(([n, , t]) => { const key = t.replace(/\d+/g, "N").replace(/《[^》]*》/g, "《》"); (c[key] = c[key] || []).push(n); }); console.log(`\n${K}：${Object.keys(c).length}型`); Object.entries(c).sort((a, b) => b[1].length - a[1].length).slice(0, Number(opt("--top") || 80)).forEach(([t, ns]) => console.log(`${ns.length} ${t.slice(0, 110)}｜${ns.slice(0, 2).join("・")}`)); }
