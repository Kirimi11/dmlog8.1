// CPUへの教え方で、決まった読み方（cpuPolicy.js・cpuVague.js）で読めなかった文を、Gemini に方針（{ cond, act }）へ言いかえてもらう（担当 cpurl）。
// 「相手の嫌がることをして」「テンポを大事に」のような抽象的な言い方も、攻め・守り・手札・盤面などの方針と条件にして効かせる。
// どう読んだかは返事に出し（「Gemini でこう読んだよ」）、デッキの「CPUへの動き方」・チャットの方針の一覧で消せる。
// 答えは決まった形だけを受け取る（条件・行動の種類と値を決まりの中からだけ。ほかは捨てる）。端末の Gemini キーがあるときだけ・無料枠を AI_KEEP 回残す。
import { termText } from "./termBook.js"; // プレイの用語の意味
import { readGeminiKey, callGemini, readGeminiUsage, GEMINI_DAILY_LIMIT } from "./gemini.js";

export const AI_KEEP = 4;
const CONDK = { turn: 1, hand: 1, ohand: 1, mana: 1, shield: 1, oshield: 1, board: 1, oboard: 1, oblk: 1, lethal: 1 };
const TAGS = ["draw", "removal", "boost", "handes", "blocker", "trigger", "big", "small", "creature", "spell"];
const CIVS = ["火", "水", "自然", "光", "闇", "ゼロ", "無色"];
const ACT = {
  charge: ["more", "stop"],
  chargeKind: ["multi", "big", "dup", "spell", "creature"],
  use: ["pre", "avoid"],
  removal: ["big", "hold"],
  fin: ["keep", "rush"],
  hand: ["keep", "dump"],
  atk: ["more", "all", "less", "no", "def", "judge"],
  lethal: [null],
  extra: [null],
  keepBlk: [null],
  aim: ["cr", "pl"],
  order: ["atkFirst", "useFirst", "chargeLater"],
  blk: ["more", "less"],
  plan: ["more", "less"],
  attr: ["pre", "avoid", "mana", "nomana"],
  tgt: ["blocker", "big", "small", "evo"],
};

export function aiPrompt(text) {
  return [
    "デュエル・マスターズの対戦をするCPUに、プレイヤーが次のように教えました。この教えを、CPUの方針（下の形）に言いかえてください。",
    `教え：「${String(text).slice(0, 200)}」`,
    "方針の形：{ \"cond\": [条件…], \"act\": 行動 }。条件がなければ cond は []。",
    '条件：{"k":"turn|hand|ohand|mana|shield|oshield|board|oboard|oblk","op":"<=|>=|==","v":数} または {"k":"lethal","op":"==","v":1か0}（1＝とどめをさせる）。hand/shield/board/mana は自分、ohand/oshield/oboard/oblk は相手（oblk はブロッカーの数）。序盤は turn<=3、終盤は turn>=7。',
    "行動（k と v）：charge（more＝マナを伸ばす / stop＝マナを置かない）・chargeKind（multi / big / dup / spell / creature をマナに置く）・use（v＝pre 優先して使う / avoid 使わない、tag＝draw / removal / boost / handes / blocker / trigger / big / small / creature / spell）・removal（big＝除去は大きい相手に / hold＝温存）・fin（keep＝切り札は温存 / rush＝すぐ出す）・hand（keep＝手札を n 枚残す / dump＝使い切る）・atk（more 強気 / all 全員で攻撃 / less 慎重 / no 攻撃しない / def 守りを固める / judge その場で殴るリスクとメリットを比べて決める）・lethal（とどめ優先）・extra（打点を n 多く）・keepBlk（ブロッカーを残す）・aim（cr＝クリーチャーを狙う / pl＝シールドを狙う）・order（atkFirst / useFirst / chargeLater）・blk（more / less）・plan（more＝先を読んで計画どおり / less）・attr（v＝pre / avoid / mana / nomana、f＝{ civ: 火|水|自然|光|闇, cmin, cmax, type: creature|spell, tag } のカード）・tgt（効果で選ぶ相手を v＝blocker / big / small / evo から先に）。",
    '答えは JSON だけ：{"items":[方針…（4つまで）],"note":"どう読んだかを15字くらいで"}。読めなければ {"items":[]}。',
  ].join("\n");
}
const num = (x) => (Number.isFinite(+x) ? Math.round(+x) : null);
// 答えを読む（決まりの中のものだけ）→ { items, note }
export function parseAi(text) {
  const s = String(text || "");
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return { items: [], note: "" };
  let j = null;
  try {
    j = JSON.parse(s.slice(a, b + 1));
  } catch {
    return { items: [], note: "" };
  }
  const items = [];
  (Array.isArray(j && j.items) ? j.items : []).slice(0, 8).forEach((it) => {
    const act = it && it.act;
    if (!act || !ACT[act.k]) return;
    const vs = ACT[act.k];
    const out = { k: act.k };
    if (vs[0] !== null) {
      if (!vs.includes(act.v)) return;
      out.v = act.v;
    }
    if (act.k === "use") {
      if (!TAGS.includes(act.tag)) return;
      out.tag = act.tag;
    }
    if (act.k === "hand" || act.k === "extra") out.n = Math.max(1, Math.min(4, num(act.n) || 1));
    if (act.k === "attr") {
      const f = {};
      const g = act.f || {};
      if (CIVS.includes(g.civ)) f.civ = g.civ;
      if (num(g.cmin) != null) f.cmin = num(g.cmin);
      if (num(g.cmax) != null) f.cmax = num(g.cmax);
      if (g.type === "creature" || g.type === "spell") f.type = g.type;
      if (TAGS.slice(0, 6).includes(g.tag)) f.tag = g.tag;
      if (!Object.keys(f).length) return;
      out.f = f;
    }
    const cond = [];
    let bad = false;
    (Array.isArray(it.cond) ? it.cond : []).slice(0, 3).forEach((c) => {
      if (!c || !CONDK[c.k] || !["<=", ">=", "=="].includes(c.op) || num(c.v) == null) return void (bad = true);
      cond.push({ k: c.k, op: c.op, v: c.k === "lethal" ? (num(c.v) ? 1 : 0) : Math.max(0, Math.min(20, num(c.v))) });
    });
    if (bad) return;
    items.push({ cond, act: out });
  });
  return { items: items.slice(0, 4), note: String((j && j.note) || "").replace(/\s+/g, " ").slice(0, 40) };
}
// 本人が教えた言葉の意味（1行）
const wordLine = (l) => ((l || []).length ? `プレイヤーの言葉づかい：${l.slice(-20).map((x) => `${x.w}＝${x.to}`).join("、")}` : "");
// 聞く：{ items, note } か null（キーなし・回数切れ・失敗）
export async function aiTeach(text, opt = {}) {
  try {
    const key = await (opt.readKey || readGeminiKey)();
    if (!key) return null;
    const u = await (opt.readUsage || readGeminiUsage)();
    if (u.exhausted || GEMINI_DAILY_LIMIT - (u.count || 0) <= AI_KEEP) return null;
    const ans = await (opt.call || callGemini)(key, [{ text: [aiPrompt(text), wordLine(opt.words), termText(text, opt.words)].filter(Boolean).join("\n\n") }], 600, { temperature: 0.2 });
    const r = parseAi(ans);
    return r.items.length ? r : null;
  } catch {
    return null;
  }
}

// ---- 教えの意味を、会話の流れと今の決まりを見て読む（担当 cpurl。2026-12-22〜） ----
// 決まった読み方だけでは「2ターン目などに〜意味もなく攻撃しないで」を「2ターン目なら攻撃しない／強気に攻める」と読んでしまう。
// Gemini に、①まず本当の意味を一言で言いかえ、②その意味に合う方針だけを作り、③言い直しなら前の決まりのどれを消すかを選んでもらう。
// ctx：{ chat: [{ who: "user"|"cpu", t }]（直近の会話）, rules: [{ id, label }]（いま覚えている決まり） }
export function understandPrompt(text, ctx = {}) {
  const chat = (ctx.chat || []).slice(-8).map((x) => `${x.who === "user" ? "プレイヤー" : "CPU"}：${String(x.t || "").replace(/\s+/g, " ").slice(0, 140)}`);
  const rules = (ctx.rules || []).slice(-30).map((r) => `${r.id}：${r.label}`);
  return [
    "デュエル・マスターズの対戦をするCPUが、プレイヤーとチャットしています。プレイヤーの新しい教えの本当の意図を読み取り、CPUの方針にしてください。",
    aiPrompt(text).split("\n").slice(2, 5).join("\n"),
    chat.length ? `直近の会話：\n${chat.join("\n")}` : "",
    rules.length ? `いまCPUが覚えている決まり（id：内容）：\n${rules.join("\n")}` : "",
    wordLine(ctx.words),
    termText(text, ctx.words),
    `新しい教え：「${String(text).slice(0, 300)}」`,
    "読み方の決まり：",
    "・「2ターン目など」「例えば」は例であって条件ではない。「〜だから」「〜すると相手の手札が増えるから」は理由であって条件ではない。",
    "・「状況を見て」「リスクとメリットを比べて」「意味もなく」「考え無しに」「不用意に」「無闇に」のような判断のしかたの教えは、決まったターンの決まりにせず atk judge にする。",
    "・1つの教えから食いちがう方針（攻撃しない と 強気に攻める など）を作らない。",
    "・前の教えの言い直し・直し（「〜じゃなくて」「〜ってこと」）なら、合わなくなった決まりの id を replace に入れる。",
    "・意図に自信が持てない時（どの場面のことか・何をしてほしいかが2通り以上に読める時）は、決まりを推測で作らず、items を空・sure を false にし、ask にプレイヤーに聞き返す短い1文（選びやすいように読み方の候補を2つ入れる）を書く。会話の直前にCPUが聞き返していて、この教えがその答えなら、前の教えと合わせて読む。",
    "・方針にできない内容（気持ち・感想など）は items を空にし、intent だけ書く。",
    '答えは JSON だけ：{"intent":"教えの本当の意味を、CPUの言葉で1〜2文（です・ます調でなく、やさしい話し言葉）","sure":true,"items":[方針…（4つまで）],"replace":["消す決まりの id"…],"ask":""}',
  ].filter(Boolean).join("\n");
}
// 答えを読む → { intent, items, replace（知っている id だけ）, ask }
export function parseUnderstand(text, ids = []) {
  const s = String(text || "");
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  let j = null;
  try {
    j = a >= 0 && b > a ? JSON.parse(s.slice(a, b + 1)) : null;
  } catch {
    j = null;
  }
  if (!j) return null;
  const items = parseAi(JSON.stringify({ items: j.items || [] })).items;
  // 1つの教えから食いちがう攻め方を作らない（judge があればそれだけ）
  const judge = items.some((x) => x.act.k === "atk" && x.act.v === "judge");
  const its = judge ? items.filter((x) => x.act.k !== "atk" || x.act.v === "judge") : items;
  const clean = (x, n) => String(x || "").replace(/[<>\\]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  return { intent: clean(j.intent, 120), sure: j.sure !== false, items: j.sure === false ? [] : its, replace: (Array.isArray(j.replace) ? j.replace : []).map(String).filter((x) => ids.includes(x)).slice(0, 10), ask: clean(j.ask, 100) };
}
const ready = async (opt) => {
  const key = await (opt.readKey || readGeminiKey)();
  if (!key) return null;
  const u = await (opt.readUsage || readGeminiUsage)();
  if (u.exhausted || GEMINI_DAILY_LIMIT - (u.count || 0) <= AI_KEEP) return null;
  return key;
};
// 聞く：{ intent, items, replace, ask } か null（キーなし・回数切れ・失敗）
export async function aiUnderstand(text, ctx = {}, opt = {}) {
  try {
    const key = await ready(opt);
    if (!key) return null;
    const ans = await (opt.call || callGemini)(key, [{ text: understandPrompt(text, ctx) }], 800, { temperature: 0.2 });
    const r = parseUnderstand(ans, (ctx.rules || []).map((x) => x.id));
    return r && (r.items.length || r.intent || r.ask) ? r : null;
  } catch {
    return null;
  }
}
// 「覚えていることを聞く」で、決まった答え方では見つからなかった問い：覚えている決まり・メモから Gemini に答えてもらう（覚えていないことは作らない）
export function recallPrompt(q, ctx = {}) {
  const rules = (ctx.rules || []).slice(-40).map((r) => "・" + r.label);
  const memo = (ctx.memo || []).slice(-15).map((m) => "・" + String(m).slice(0, 80));
  return [
    "デュエル・マスターズの対戦をするCPUが、プレイヤーに「覚えていること」を聞かれました。下の記録だけを使って、CPUとしてやさしい話し言葉で2〜4文で答えてください。記録にないことは「まだ教えてもらっていない」と言い、作らないでください。",
    `質問：「${String(q).slice(0, 200)}」`,
    ...[wordLine(ctx.words), termText(q, ctx.words)].filter(Boolean),
    `覚えている決まり：\n${rules.join("\n") || "（なし）"}`,
    `教えてもらったメモ：\n${memo.join("\n") || "（なし）"}`,
    "答えの文だけを書いてください。",
  ].join("\n");
}
export async function aiRecall(q, ctx = {}, opt = {}) {
  try {
    const key = await ready(opt);
    if (!key) return "";
    const ans = await (opt.call || callGemini)(key, [{ text: recallPrompt(q, ctx) }], 400, { temperature: 0.2 });
    return String(ans || "").replace(/[<>\\]/g, "").trim().slice(0, 400);
  } catch {
    return "";
  }
}
