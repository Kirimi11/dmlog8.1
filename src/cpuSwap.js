// CPU の侵略・革命チェンジ・アタック・チャンス（担当 cpureal。cpuFlags().swap のときだけ）。
// 攻撃するクリーチャー（cur）と、使えるカード（cl：{ h, k, c, from }）から、使う1枚を選ぶ。得にならなければ null（使えるからといって使わない）。
import { costOf } from "./build/buildCards.js";
import { breakCount } from "./effects.js";
import { deckDrain, deckRisk } from "./cpu.js";

const isCreature = (c) => [c, ...((c && c.b) || [])].some((f) => /クリーチャー/.test((f && f.t) || ""));
const num = (v) => +String(v == null ? "" : v).replace(/[^\d]/g, "") || 0;
export const powOf = (c) => num(c && c.p);
const txt = (c) => [c, ...((c && c.b) || [])].map((f) => (f && f.e) || "").join("\n");
// 出た時・攻撃する時に、相手のクリーチャーやシールド・手札をさわる
const HIT = /(?:出た時|攻撃する時|侵略)[^\n]*相手の[^\n]*(?:破壊|手札に戻|マナゾーンに|山札の下|墓地に|封印|捨て|ブレイク|タップ)/;
const GAIN = /(?:出た時|攻撃する時|ファイナル革命|革命[0-9])[^\n]*(?:引く|出してもよい|出す|唱えてもよい|唱える|手札に加え|アンタップ|できない)/;

export function swapScore(x, cur, q) {
  const c = x.c;
  if (x.k === "chance") return deckRisk(q.deck, deckDrain(c, "use")) ? -9 : 1 + (costOf(c) || 0) * 0.3;
  if (deckRisk(q.deck, deckDrain(c, "use"))) return -9;
  const t = txt(c);
  const os = q.shields;
  const eff = (n) => (q.player ? Math.min(n, Math.max(1, os)) : 1);
  let v = ((costOf(c) || 0) - (costOf(cur) || 0)) * 0.6;
  v += (eff(breakCount(c)) - eff(breakCount(cur))) * 1.5;
  v += Math.max(-2, Math.min(2, (powOf(c) - powOf(cur)) / 4000));
  if (HIT.test(t) && (q.foe || /シールド|手札/.test(t))) v += 2;
  if (GAIN.test(t)) v += 1.5;
  if (x.k === "change") v += 1; // 元のクリーチャーは手札に戻って、また出せる
  else if (x.from === "hand") v -= q.stacked ? 2 : 0.5; // 侵略は手札を1枚使う
  return v;
}
export function swapPick(cl, cur, q) {
  const l = cl.filter((x) => x.k === "chance" || isCreature(x.c)).map((x) => ({ ...x, v: swapScore(x, cur, q) })).filter((x) => x.v > 0.5).sort((a, b) => b.v - a.v);
  return l[0] || null;
}
