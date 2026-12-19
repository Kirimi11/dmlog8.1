// 担当 reveal：山札など非公開のゾーンから「条件つき」のカードを手札に加える時は、条件に合うことを確かめられるよう相手に見せる（公開）。
// 条件のない「カードを1枚手札に加える」（クリスタル・メモリーなど）は見せない。カードの文に「相手に見せ」「表向きにし」があればそのとおり見せる。
// メモは docs/rules-notes.md の「サーチで手札に加えるカードを見せる」。テストは tools/reveal-test.mjs。

import { parseFilter } from "../effects.js";

// 非公開のゾーン（look は、見ているカードが山札・シールドなどから来たとき）
const HIDDEN = new Set(["deck", "look", "shield", "gr", "hyper"]);
const PUBLIC_LOOK = new Set(["grave", "mana", "battle"]);
// 条件にならない印（選び方の決まりだけ）
const NOT_COND = new Set(["loose", "other", "upOnly"]);

// 選ぶカードに条件があるか（種族・文明・種類・コスト・名前など）
export function hasCond(f) {
  if (!f || typeof f !== "object") return false;
  return Object.keys(f).some((k) => !NOT_COND.has(k) && f[k] != null && f[k] !== false && !(Array.isArray(f[k]) && !f[k].length));
}

// カードの文が「見せる・表向きにする」と言っているか（手札に加える文の中）
export function textShows(text) {
  return String(text || "")
    .split(/[。\n]/)
    .some((s) => /手札に加え/.test(s) && !/手札に加える時/.test(s) /* G・ストライクなど */ && /(?:相手に見せ|表向きにし|公開し)/.test(s));
}

// カードの文（ツインパクトは両面）
export const cardTextOf = (c) => (c ? [c.e || "", ...((c.b || []).map((b) => (b && b.e) || ""))].join("\n") : "");

// この手順で手札に加えるカードを相手に見せるか
// x：手順（pick / all）。lookFrom：見ているカードの元のゾーン。text：元のカードの文。faceUp：手札に加えるカードがもう表向き（公開）か
export function revealToHand(x, { lookFrom, text, faceUp } = {}) {
  if (!x || x.to !== "hand" || !(x.k === "pick" || x.k === "all")) return false;
  const from = x.from;
  if (!HIDDEN.has(from)) return false;
  if (from === "look" && PUBLIC_LOOK.has(lookFrom || "deck")) return false;
  if (faceUp) return false; // 表向きのカード（表向きのシールドなど）はもう見えている
  if (x.forOpp) return false; // 相手が選ぶ（相手の手札に加える）ときは対象外
  return hasCond(x.f) || textShows(text);
}

// 一人回しのログ・相手の画面に出す文
export const revealLabel = (names, by) => `${names.map((n) => `《${n}》`).join("")}を手札に加える（${by ? `《${by}》の効果で` : ""}相手に見せた）`;

// 「手で処理」の文（デジタル専用カードなど）：条件つき・「相手に見せて」で手札に加える文なら、手で動かす時に「相手に見せて手札へ」を出す
export function manualShows(text) {
  const t = String(text || "");
  if (!/手札に加え/.test(t) || /手札に加える時/.test(t)) return false;
  if (textShows(t)) return true;
  const m = t.match(/(?:その中から|山札から)、?(.+?)を(?:\d+|１|２|３)(?:枚|体|つ)/);
  if (!m) return false;
  try {
    return hasCond(parseFilter(m[1]));
  } catch {
    return false;
  }
}
