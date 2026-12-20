// CPUと構築する（試作）：チャットの聞き取り。軸・レギュレーション・捨ててよい対面・入れたい/使いたくないカード・好みを順に聞く。
// 答えはまず端末の中で読み（カード名・デッキタイプ・種族・よくある言葉）、読めない抽象的な答えは Gemini（端末のキーがあるとき）に読ませる。
import { readGeminiKey, callGemini, geminiUsedUp } from "../gemini.js";
import { resolveName } from "./buildGen.js";

export const SLOTS = ["axis", "reg", "discard", "wants"];
export const REGS = [
  ["original", "オリジナル"],
  ["advance", "アドバンス"],
  ["zero", "殿堂ゼロ"],
];
export const regLabel = (id) => (REGS.find((r) => r[0] === id) || REGS[0])[1];

export function emptyPrefs() {
  return { axis: { cards: [], deck: "", races: [], auto: false }, reg: "", discard: null, include: [], exclude: [], style: {}, notes: [] };
}
export function question(slot, env) {
  if (slot === "axis") return { text: "軸にしたいカードかデッキタイプを教えてください。決めていなければ「おまかせ」で、環境に強そうな軸を私が選びます。\n例：《ジョギラゴン＆ジョニー 〜Jの旅路〜》、レッドゾーン、ジョーカーズ", chips: ["おまかせ（CPUが選ぶ）", ...(env ? env.decks.slice(0, 4).map((d) => d.name) : [])] };
  if (slot === "reg") return { text: "レギュレーションはどれにしますか？", chips: REGS.map((r) => r[1]) };
  if (slot === "discard") {
    const live = env ? env.decks : [];
    return {
      text: `捨ててよい対面はありますか？\n重み（使用率×強さ）の高い順：${live.map((d) => `${d.name} ${Math.round(d.weight * 100)}%`).join("、")}`,
      chips: ["なし", "おまかせ（重みの低いものを捨てる）", ...live.slice(-4).map((d) => d.name)],
    };
  }
  if (slot === "wants") return { text: "入れたいカード・使いたくないカード・好み（速さ・受けの多さ・色の数など）があれば教えてください。", chips: ["特になし", "速めにしたい", "受けを多めに", "重い切り札を早く出したい", "2色にしたい"] };
  return { text: "", chips: [] };
}
export function nextSlot(p) {
  if (!p.axis.auto && !p.axis.cards.length && !p.axis.deck && !p.axis.races.length) return "axis";
  if (!p.reg) return "reg";
  if (p.discard == null) return "discard";
  if (!p.wantsDone) return "wants";
  return null;
}

const NONE = /^(?:特に)?(?:なし|ない|無し|ありません|大丈夫|おまかせ以外|いらない)[。！!]?$/;
// 1つの答えを端末の中で読む。slot：聞いている項目。ctx：buildGen の makeCtx。env：buildEnv の結果
export function parseLocal(text, slot, p, ctx, env, deckNames = []) {
  const s = String(text || "").trim();
  const out = { ...p, axis: { ...p.axis, cards: [...p.axis.cards], races: [...p.axis.races] }, include: [...p.include], exclude: [...p.exclude], style: { ...p.style }, notes: [...(p.notes || [])] };
  const found = { cards: [], decks: [], races: [], raw: [] };
  // 《》「」の中はカード名
  [...s.matchAll(/[《「『]([^》」』]+)[》」』]/g)].forEach((m) => {
    const n = resolveName(ctx, m[1]);
    if (n) {
      found.cards.push(n);
      found.raw.push({ raw: m[1], n });
    }
  });
  // かっこなしのカード名（4文字以上で、名前の始まりと合うもの）
  if (!found.cards.length)
    s.split(/[、,，\s\n]+|と(?=[ァ-ヶ一-龠])/).forEach((tok) => {
      const t = tok.replace(/(?:を|が|は|で|に)(?:軸|入れ|使).*$/, "").replace(/(?:を|が|は)$/, "");
      if (t.length < 4) return;
      const c = ctx.find(t);
      if (c) {
        found.cards.push(c.n);
        found.raw.push({ raw: t, n: c.n });
      }
    });
  const names = [...new Set([...(env ? env.decks.map((d) => d.name) : []), ...deckNames])];
  names.forEach((n) => n && n.length >= 2 && s.includes(n) && found.decks.push(n));
  (ctx.races || []).forEach((r) => r && r.length >= 3 && s.includes(r) && !found.decks.some((d) => d.includes(r)) && found.races.push(r));
  if (/殿堂ゼロ|ゼロ/.test(s)) out.reg = "zero";
  else if (/アドバンス|アド/.test(s)) out.reg = "advance";
  else if (/オリジナル|オリ/.test(s)) out.reg = "original";
  if (/速|早|はや/.test(s) && !/重い切り札を早く/.test(s)) out.style.speed = 1;
  if (/受け|守り|トリガー|耐え/.test(s)) out.style.def = 1;
  if (/重い|大型|ロマン|踏み倒/.test(s)) out.style.big = 1;
  if (/2色|二色/.test(s)) out.style.colors = 2;
  else if (/3色|三色/.test(s)) out.style.colors = 3;
  if (slot === "axis" && !found.cards.length && !found.decks.length && (/おまかせ|お任せ|任せ|決めてない|決まってない|なんでも|何でも|わからない|自由/.test(s) || NONE.test(s))) {
    out.axis = { cards: [], deck: "", races: [], auto: true };
    return { prefs: out, found, understood: true };
  }
  if (slot === "axis") {
    out.axis.auto = false;
    if (found.cards.length) out.axis.cards = [...new Set([...out.axis.cards, ...found.cards])];
    if (found.decks.length) out.axis.deck = found.decks[0];
    if (found.races.length && !found.cards.length && !found.decks.length) out.axis.races = found.races.slice(0, 2);
  } else if (slot === "discard") {
    if (/おまかせ/.test(s)) out.discard = "auto";
    else if (NONE.test(s)) out.discard = [];
    else if (found.decks.length) out.discard = found.decks;
  } else if (slot === "wants" || slot === null) {
    // 「入れたくない」「使いたくない」「抜いて」の文のカードは外す、ほかは入れる
    s.split(/[。\n]/).forEach((sent) => {
      const cs = [...sent.matchAll(/[《「『]([^》」』]+)[》」』]/g)].map((m) => resolveName(ctx, m[1])).filter(Boolean);
      if (!cs.length) return;
      if (/たくない|入れない|使わない|抜|なしで|嫌/.test(sent)) out.exclude.push(...cs);
      else out.include.push(...cs);
    });
    if (s) out.notes.push(s.slice(0, 200));
    out.wantsDone = true;
  }
  if (slot === "reg" && !out.reg && NONE.test(s)) out.reg = "original";
  return { prefs: out, found, understood: slot === "axis" ? !!(found.cards.length || found.decks.length || found.races.length) : slot === "reg" ? !!out.reg : slot === "discard" ? out.discard != null : true };
}

// 抽象的な答えを Gemini で読む（キーがないとき・回数切れは null）
export async function parseGemini(text, slot, p, env, ctx) {
  const key = await readGeminiKey();
  if (!key || (await geminiUsedUp())) return null;
  const decks = env ? env.decks.map((d) => d.name).join("、") : "";
  const prompt = `あなたはデュエル・マスターズのデッキ構築の聞き取り役です。次のユーザーの答えを読み、JSONだけを返してください。
聞いた項目：${slot}
環境のデッキ：${decks}
ユーザーの答え：「${String(text).slice(0, 400)}」
形：{"axisCards":[カード名],"axisDeck":"デッキタイプ名か空","races":[種族名],"reg":"original|advance|zero|空","discard":[捨ててよい環境デッキ名],"include":[カード名],"exclude":[カード名],"style":{"speed":0か1,"def":0か1,"big":0か1,"colors":0か2か3},"summary":"何を望んでいるかの一言"}
カード名は正式名だけ。わからない項目は空にする。`;
  try {
    const raw = await callGemini(key, [{ text: prompt }], 500, { responseMimeType: "application/json" });
    const j = JSON.parse(String(raw).replace(/^```json|```$/g, "").trim());
    const out = { ...p, axis: { ...p.axis }, style: { ...p.style, ...(j.style || {}) } };
    const cards = (j.axisCards || []).map((n) => resolveName(ctx, n)).filter(Boolean);
    if (slot === "axis") {
      if (cards.length) out.axis.cards = cards;
      if (j.axisDeck) out.axis.deck = j.axisDeck;
      if (!cards.length && !j.axisDeck && (j.races || []).length) out.axis.races = j.races.slice(0, 2);
    }
    if (j.reg && ["original", "advance", "zero"].includes(j.reg)) out.reg = out.reg || j.reg;
    if (slot === "discard" && Array.isArray(j.discard)) out.discard = j.discard;
    if (slot === "wants") {
      out.include = [...p.include, ...(j.include || []).map((n) => resolveName(ctx, n)).filter(Boolean)];
      out.exclude = [...p.exclude, ...(j.exclude || []).map((n) => resolveName(ctx, n)).filter(Boolean)];
      out.wantsDone = true;
    }
    // AI が読んだカード名は、入力どおりの名前でないことがあるので、組む前に確かめる（raw）
    const axRaw = slot === "axis" ? (j.axisCards || []).map((n) => ({ raw: n, n: resolveName(ctx, n), ai: true })).filter((x) => x.n) : [];
    return { prefs: out, summary: j.summary || "", raw: axRaw };
  } catch {
    return null;
  }
}

// 聞き取りのまとめ（案を出す前に見せる）
export function prefsSummary(p, env) {
  const ax = p.axis.auto ? "おまかせ（環境に強そうな軸をCPUが選ぶ）" : [...p.axis.cards.map((n) => `《${n}》`), p.axis.deck, ...p.axis.races].filter(Boolean).join("・") || "なし";
  const dis = Array.isArray(p.discard) ? (p.discard.length ? p.discard.join("・") : "なし") : p.discard === "auto" ? "おまかせ" : "なし";
  const st = [p.style.speed && "速め", p.style.def && "受け多め", p.style.big && "重い切り札を早く", p.style.colors && `${p.style.colors}色まで`].filter(Boolean).join("・");
  return [`軸：${ax}`, `レギュレーション：${regLabel(p.reg)}`, `捨ててよい対面：${dis}`, p.include.length ? `入れたい：${p.include.map((n) => `《${n}》`).join("")}` : "", p.exclude.length ? `使いたくない：${p.exclude.map((n) => `《${n}》`).join("")}` : "", st ? `好み：${st}` : "", env && env.format !== "original" && p.reg !== "original" ? "" : ""]
    .filter(Boolean)
    .join("\n");
}
