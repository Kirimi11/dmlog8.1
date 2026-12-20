// CPUへの教え方で、決まった読み方（cpuPolicy.js・cpuVague.js）で読めなかった文を、Gemini に方針（{ cond, act }）へ言いかえてもらう（担当 cpurl）。
// 「相手の嫌がることをして」「テンポを大事に」のような抽象的な言い方も、攻め・守り・手札・盤面などの方針と条件にして効かせる。
// どう読んだかは返事に出し（「Gemini でこう読んだよ」）、デッキの「CPUへの動き方」・チャットの方針の一覧で消せる。
// 答えは決まった形だけを受け取る（条件・行動の種類と値を決まりの中からだけ。ほかは捨てる）。端末の Gemini キーがあるときだけ・無料枠を AI_KEEP 回残す。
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
  atk: ["more", "all", "less", "no", "def"],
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
    "行動（k と v）：charge（more＝マナを伸ばす / stop＝マナを置かない）・chargeKind（multi / big / dup / spell / creature をマナに置く）・use（v＝pre 優先して使う / avoid 使わない、tag＝draw / removal / boost / handes / blocker / trigger / big / small / creature / spell）・removal（big＝除去は大きい相手に / hold＝温存）・fin（keep＝切り札は温存 / rush＝すぐ出す）・hand（keep＝手札を n 枚残す / dump＝使い切る）・atk（more 強気 / all 全員で攻撃 / less 慎重 / no 攻撃しない / def 守りを固める）・lethal（とどめ優先）・extra（打点を n 多く）・keepBlk（ブロッカーを残す）・aim（cr＝クリーチャーを狙う / pl＝シールドを狙う）・order（atkFirst / useFirst / chargeLater）・blk（more / less）・plan（more＝先を読んで計画どおり / less）・attr（v＝pre / avoid / mana / nomana、f＝{ civ: 火|水|自然|光|闇, cmin, cmax, type: creature|spell, tag } のカード）・tgt（効果で選ぶ相手を v＝blocker / big / small / evo から先に）。",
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
// 聞く：{ items, note } か null（キーなし・回数切れ・失敗）
export async function aiTeach(text, opt = {}) {
  try {
    const key = await (opt.readKey || readGeminiKey)();
    if (!key) return null;
    const u = await (opt.readUsage || readGeminiUsage)();
    if (u.exhausted || GEMINI_DAILY_LIMIT - (u.count || 0) <= AI_KEEP) return null;
    const ans = await (opt.call || callGemini)(key, [{ text: aiPrompt(text) }], 600, { temperature: 0.2 });
    const r = parseAi(ans);
    return r.items.length ? r : null;
  } catch {
    return null;
  }
}
