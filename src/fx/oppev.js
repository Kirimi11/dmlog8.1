// 担当 silent（2026-12-20）：「相手のエレメント（クリーチャー）が出た時または相手が呪文を唱えた時、〜」の読み取り
//   《ウィリデ・ゴル・ゲルス》「相手のターン中にはじめて、相手のエレメントが出た時または相手が呪文を唱えた時、自分はカードを1枚引いてもよい。
//     その後、そのエレメントまたは呪文以下のコストのクリーチャーを1体、自分の手札から出してもよい。」
//   《終末の監視者 ジ・ウォッチ》「相手のクリーチャーが出た時または相手が呪文を唱えた時、ターンの残りをとばしてもよい。」
//   これまでは oppUseWatchers（相手が〜を唱えた／召喚した時）にも enterWatchers（相手のクリーチャーが出た時）にも合わず、だまって何もしなかった。
//   出た時（召喚以外で出たものも）は SoloPlay.jsx の oppEnterFx、呪文は oppUseFx で待機に入れる。「はじめて」は2つの出来事で1回だけ。
//   「そのエレメント（呪文）以下のコスト」は、出た（唱えた）カードのコストにする（COST_REF を capOppEv で置きかえる）。
//   「相手のマナゾーンのカードをタップせずに」がつくもの（冥土人形ロッカ・マグナム・魔力妖精バーベナ）は、タップしたかがわからないのでここでは読まない。
import { parseFace, cleanText } from "../effects.js";

const COST_REF = 9999; // 「その〜以下のコスト」の目印（あとで出たカードのコストに置きかえる）
const cache = new Map();
// → [{ elem（"エレメント"|"クリーチャー"）, spell, oppTurn（相手のターン中だけ）, once（はじめて＝そのターン1回）, capRef, steps, text }]
export function oppEvWatchers(card) {
  if (!card || !card.e) return [];
  if (cache.has(card.e)) return cache.get(card.e);
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
    const m = l.match(/^(相手のターン中(?:に)?、?(?:はじめて|初めて)?、?)?相手の(エレメント|クリーチャー)が出た時(または相手が呪文を唱えた時)?、(.+)$/);
    if (!m) continue;
    const [, pre, elem, orSpell, rest] = m;
    // 「相手のクリーチャーが出た時、〜」だけのものは、これまでどおり effectsOf の oppenter が読む
    if (!orSpell && elem === "クリーチャー") continue;
    let body = rest;
    let capRef = false;
    body = body.replace(/その(?:エレメント|クリーチャー|呪文)(?:または(?:エレメント|クリーチャー|呪文))?以下のコスト(?:を持つ|の)/g, () => ((capRef = true), `コスト${COST_REF}以下の`));
    let steps = [];
    try {
      steps = (parseFace(body, "spell").steps || []).filter((x) => x.k !== "finish");
    } catch {
      steps = [];
    }
    if (!steps.length || steps.every((x) => x.k === "manual")) continue;
    out.push({ elem, spell: !!orSpell, oppTurn: !!pre, once: /はじめて|初めて/.test(pre || ""), capRef, steps, text: l });
  }
  cache.set(card.e, out);
  return out;
}
// 手順の中の「コスト9999以下」（目印）を、出た（唱えた）カードのコスト k にする。k がわからなければ目印を外す
export function capOppEv(steps, k) {
  const fix = (v) => {
    if (Array.isArray(v)) return v.map(fix);
    if (!v || typeof v !== "object") return v;
    const o = {};
    for (const [key, x] of Object.entries(v)) o[key] = fix(x);
    if (o.f && o.f.max === COST_REF) {
      o.f = { ...o.f };
      if (k == null) delete o.f.max;
      else o.f.max = k;
      if (typeof o.cond === "string") o.cond = o.cond.replace(`コスト${COST_REF}以下の`, k == null ? "" : `コスト${k}以下の`);
    }
    return o;
  };
  return fix(steps);
}
// 出来事（出た・唱えた）で誘発するか。ev：{ kind: "enter"|"spell", oc（そのカード）, oppTurn（いま相手のターンか） }
export function oppEvHits(d, ev) {
  if (!d || !ev) return false;
  if (d.oppTurn && !ev.oppTurn) return false;
  if (ev.kind === "spell") return d.spell;
  if (ev.kind !== "enter") return false;
  if (d.elem === "クリーチャー" && ev.oc && !/クリーチャー/.test(ev.oc.t || "")) return false;
  return true;
}
