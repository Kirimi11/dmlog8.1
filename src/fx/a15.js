// 担当 a15：続きの文（「そうしたら」「そうした場合」「その後」「それが〜なら」など）を、前の文を読んだ処理につなげる
//   contA15(card, s)          … 文 s のあとに同じ行で続く文（続きの言葉で始まるもの）を足した文（「手で処理」の知らせに使う）
//   thenA15(card, text)       … 文 text のあとに続く文 → { text, steps }（置換・ゾーンから使う能力などのあとに使う手順）。なければ null
//   trigNotesA15(card, ev, o) … ほかで読めていない「〜時、」の能力のうち、いま起きたこと ev にかかわるもの（「手で処理」で知らせる）
// 置換（「墓地に置くかわりに手札に戻してもよい。そうしたら〜」）・ゾーンから召喚する能力（「〜を召喚してもよい。そうしたら〜」）の
// 続きの文は、前の文を処理した処理（SoloPlay.jsx の place・s4PendEff・zoneUseS1 の run）が、置換・召喚のあとに手順として使う
import { s1Watchers } from "./s1.js";
import { s5Watchers } from "./s5.js";
import { parseBody, cleanText, parseFace, trigKindsS1, leaveWatchers, enterWatchers, allyAtkWatchers, shieldWatchers, bwinWatchers, manaWatchers, oppDiscardWatchers, oppUseWatchers, leaveRedirect, scAbilities, kzOf, attackAbilities, rev0Of } from "../effects.js";

const nk = (s) => String(s || "").normalize("NFKC").replace(/擊/g, "撃");
// 続きの文（前の文の結果を使う文）
export const CONT_A15 = /^(?:そうしたら|そしたら|そうした場合|そうしなければ|そうでなければ|そうしない場合|そうしなかった場合|それ以外|その後|その中から|その中に|その2体|その(?:カード|クリーチャー|呪文|シールド|プレイヤー|選んだ|引いた|捨てた|置いた)|それ(?:が|を|ら|は|と|に)|こうして|このようにして|残り)/;
// 文を「、」「。」をそろえて比べる形に
const flat = (s) => nk(s).replace(/[\s　]/g, "").replace(/。$/, "");
// カードの行（かっこ書きを除き、空白なし）→ 文の配列の配列
const lineCache = new Map();
function linesOf(card) {
  const key = [card && card.e, ...(((card && card.b) || []).map((f) => f && f.e))].join("\u0001");
  if (lineCache.has(key)) return lineCache.get(key);
  const out = [];
  for (const f of [card, ...((card && card.b) || [])]) {
    if (!f || !f.e) continue;
    let t = nk(f.e);
    for (let k = 0; k < 3; k++) t = t.replace(/\([^()]*\)|（[^（）]*）/g, "");
    for (const l0 of t.split("\n")) {
      const l = l0.replace(/^\s*[■●▶]\s*/, "").replace(/\s+/g, "");
      if (!l) continue;
      const ss = [];
      let d = 0,
        cur = "";
      for (const ch of l) {
        cur += ch;
        if (ch === "「") d++;
        else if (ch === "」") d = Math.max(0, d - 1);
        else if (ch === "。" && !d) (ss.push(cur.slice(0, -1)), (cur = ""));
      }
      if (cur) ss.push(cur);
      out.push(ss);
    }
  }
  lineCache.set(key, out);
  return out;
}
// 文 text のあとに続く文（続きの言葉で始まる文が続くところまで）。見つからなければ []
function contOf(card, text) {
  const t = flat(text);
  if (!card || t.length < 6) return [];
  for (const ss of linesOf(card)) {
    // text が文そのもの・文の後ろの部分（きっかけを外した本文）・いくつかの文をつないだもの
    let i = ss.findIndex((s) => s === t || (t.length >= 10 && s.endsWith(t)));
    if (i < 0) {
      for (let a = 0; a < ss.length && i < 0; a++) {
        let j = a,
          acc = "";
        while (j < ss.length && acc.length < t.length + 2) {
          acc += (acc ? "。" : "") + ss[j];
          if (acc === t || (t.length >= 10 && acc.endsWith(t))) {
            i = j;
            break;
          }
          j++;
        }
      }
    }
    if (i < 0) continue;
    const out = [];
    for (let j = i + 1; j < ss.length && CONT_A15.test(ss[j]); j++) out.push(ss[j]);
    return out;
  }
  return [];
}
// 「手で処理」の文に、続きの文を足す（同じ文が続きの文をもう含んでいれば、そのまま）
const contCache = new Map();
export function contA15(card, s) {
  if (!card || typeof s !== "string") return s;
  const key = (card.e || "") + "\u0002" + s;
  if (contCache.has(key)) return contCache.get(key);
  const rest = contOf(card, s);
  const v = rest.length ? `${String(s).replace(/。$/, "")}。${rest.join("。")}` : s;
  contCache.set(key, v);
  return v;
}
// 置換・召喚などのあとに使う続きの手順。前の文の「〜してもよい」はもうした（置換を使った・召喚した）ので、最初の文の ifPrev は外す
// 「そうしなければ」「それ以外なら」で始まるとき（しなかった時の手順）は、使わない（null）
const thenCache = new Map();
export function thenA15(card, text) {
  if (!card || !text) return null;
  const key = (card.e || "") + "\u0002" + text;
  if (thenCache.has(key)) return thenCache.get(key);
  const rest = contOf(card, text);
  let v = null;
  if (rest.length && !/^(?:そうしなければ|そうでなければ|そうしない場合|そうしなかった場合|それ以外)/.test(rest[0])) {
    const all = rest.map((x) => x + "。").join("");
    let st = [],
      n1 = 0;
    try {
      st = parseBody(all);
      n1 = parseBody(rest[0] + "。").length;
    } catch (e) {
      st = [];
    }
    st = st.map((x, i) => (i < n1 && x && x.ifPrev ? (({ ifPrev, ...y }) => y)(x) : x));
    // 読めなかった文・中の印（【…】）が残ったものは「手で処理」
    if (!st.length || /【/.test(JSON.stringify(st))) st = [{ k: "manual", text: rest.join("。") + "。" }];
    v = { text: rest.join("。"), steps: st };
  }
  thenCache.set(key, v);
  return v;
}

// ---------- ほかで読めていない「〜時、」の能力（いま起きたことにかかわる時に「手で処理」で知らせる） ----------
// ev：s7EvNotes と同じ（leave・destroy・draw・discard・break・battle・shield・mana）
const EV_A15 = {
  leave: /^(?!.*(?:シールド|マナゾーン(?:から|の)|墓地(?:から|を)|封印|超GR|ゲーム台))(?:.*(?:バトルゾーンを|クリーチャーが|この(?:クリーチャー|カード|オーラ|タマシード)が)離れ(?:る|た)時|.*バトルゾーンから[^、。]*(?:手札|マナゾーン|山札)に戻された時)/,
  destroy: /破壊され(?:る|た)時/,
  draw: /(?:カードを|枚目のカードを|はじめて)?引(?:く|いた)時/,
  discard: /捨て(?:る|た|られた)時/,
  break: /ブレイク(?:する|した|される|された)時/,
  battle: /バトル(?:する|した|が始まった)時/,
  shield: /シールドゾーンに(?:カードを)?(?:置く|置かれた|置いた)時|シールド化(?:した|する)時/,
  mana: /マナゾーンに(?:カードを)?(?:置く|置かれた|置いた)時/,
};
const handledCache = new Map();
// 文（きっかけ＋本文）が、ほかの処理で読めているか（きっかけの読み取り・見張り・置換）
function handledA15(card, s) {
  const one = { ...card, e: s + "。", b: [] };
  try {
    for (const k of trigKindsS1()) {
      const r = parseFace(one.e, k);
      if (r && r.abil.some((a) => a.steps.length)) return true;
    }
    if (leaveWatchers(one).length || enterWatchers(one).length || allyAtkWatchers(one).length || shieldWatchers(one).length || bwinWatchers(one).length || manaWatchers(one).length) return true;
    if (oppDiscardWatchers(one).length || oppUseWatchers(one).length || scAbilities(one).length || attackAbilities(one).length || kzOf(one) || rev0Of(one)) return true;
    if (leaveRedirect(one, "grave") || leaveRedirect(one, "hand")) return true;
    if (s1Watchers(one).some((w) => w.steps && w.steps.length) || s5Watchers(one).some((w) => w.steps && w.steps.length)) return true;
  } catch (e) {
    return true; // 読めるか分からないものは知らせない
  }
  return false;
}
// 担当 a15：ほかの担当の見張り（s1・s5・s7 など）は extra(card, s) で調べる（循環 import を避けるため SoloPlay から渡す）
export function trigNotesA15(card, ev, o = {}, extra) {
  const rx = EV_A15[ev];
  if (!card || !card.e || !rx) return [];
  const key = (card.n || "") + "\u0000" + card.e + "\u0000" + ev;
  let list = handledCache.get(key);
  if (!list) {
    list = [];
    for (const ss of linesOf(card)) {
      const s = ss[0];
      if (!s || !/時、/.test(s)) continue;
      const head = s.slice(0, s.indexOf("時、") + 2);
      if (!rx.test(head)) continue;
      // 置換（かわりに）は s4・s7 が知らせる。「このクリーチャーが」以外の主語は、かかわったカードを見ないので、自分のカード・自分の行動のものだけ
      if (/かわりに|代わりに/.test(s)) continue;
      if (handledA15(card, s) || (extra && extra(card, s))) continue;
      list.push({ text: [s, ...ss.slice(1).filter((x, i) => ss.slice(1, i + 2).every((y) => CONT_A15.test(y)))].join("。"), self: /^(?:[^、:：]{1,12}[:：−\-―])?この(?:クリーチャー|カード|タマシード)(?:が|を)/.test(s), opp: /^(?:[^、:：]{1,12}[:：−\-―])?相手(?:が|の)/.test(head) });
    }
    handledCache.set(key, list);
  }
  return list.filter((x) => (x.self ? !!o.self : x.opp ? !!o.opp : true)).map((x) => x.text);
}

// ---------- 「次のうちいずれか1つを選ぶ」のあとの ▶ の行（選択肢）を、行ごとに読む見張り（enterWatchers・s1・s5 など）にもつなげる ----------
// 見張りは行ごとに読むので、▶ の行が落ちて「次のうちいずれか1つを選ぶ」だけの「手で処理」になっていた
// list：[{ text, steps, ... }] → 同じ形（steps の「次の〜選ぶ」の manual を modes にかえる）
const MODE_RX = /^(?:そうしたら、|そうした場合、|その後、)?次の(?:うち|中から|いずれか|能力|効果)[^。]*?(?:選|行|使)/;
const optCache = new Map();
function optLines(card) {
  const key = [card && card.e, ...(((card && card.b) || []).map((f) => f && f.e))].join("\u0001");
  if (optCache.has(key)) return optCache.get(key);
  const out = []; // [{ l（親の行）, opts }]
  for (const f of [card, ...((card && card.b) || [])]) {
    if (!f || !f.e) continue;
    let t = "";
    try {
      t = cleanText(f.e);
    } catch (e) {
      t = String(f.e);
    }
    for (const l0 of t.split("\n")) {
      const opt = /^\s*[▶►]/.test(l0);
      const l = l0.replace(/^\s*[■▶►●]\s*/, "").trim();
      if (!l) continue;
      if (opt && out.length) out[out.length - 1].opts.push(l);
      else out.push({ l, opts: [] });
    }
  }
  optCache.set(key, out);
  return out;
}
export function modesA15(card, list) {
  if (!card || !Array.isArray(list) || !list.length) return list;
  const lines = optLines(card).filter((x) => x.opts.length);
  if (!lines.length) return list;
  return list.map((w) => {
    if (!w || !Array.isArray(w.steps) || !w.text) return w;
    const i = w.steps.findIndex((x) => x && x.k === "manual" && MODE_RX.test(String(x.text || "")));
    if (i < 0) return w;
    const wt = flat(w.text);
    const hit = lines.find((x) => wt.length >= 6 && flat(x.l).endsWith(wt.split("/")[0].split("／")[0]));
    if (!hit) return w;
    const mt = String(w.steps[i].text).split("／")[0];
    const mm = mt.match(/(\d+|ひと|ふた)(?:つ|回)/);
    const n = mm ? (mm[1] === "ひと" ? 1 : mm[1] === "ふた" ? 2 : +mm[1]) : 1;
    let options;
    try {
      options = hit.opts.map((o) => ({ text: o, steps: parseBody(o) }));
    } catch (e) {
      return w;
    }
    // 読めない選択肢は「手で処理」に
    options = options.map((o) => (o.steps.length ? o : { ...o, steps: [{ k: "manual", text: o.text }] }));
    const ifP = /^(?:そうしたら|そうした場合)、/.test(mt);
    // 「選んでもよい」：1つ選ぶものは「選ばない」も出す
    if (/てもよい/.test(mt) && n === 1) options = [...options, { text: "選ばない", steps: [] }];
    const step = { k: "modes", n, rep: /回/.test(mt), text: mt, options, ...(w.steps[i].ifPrev || ifP ? { ifPrev: true } : {}) };
    const steps = w.steps.slice();
    const { k, text, ...keep } = w.steps[i];
    steps[i] = { ...keep, ...step };
    return { ...w, steps };
  });
}
