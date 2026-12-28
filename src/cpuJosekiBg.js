// アプリの自己対戦のうち、定石を学ぶ分（cpuSelfBg.js から呼ぶ。しくみは cpuJosekiLearn.js）
import { cpuFlags } from "./cpuFlags.js";
import { envDecks, MINE } from "./cpuSelfDecks.js";
import { cardNames } from "./cpuSelfReview.js";
import { propose } from "./cpuPropose.js";
import { savedJoseki, joText } from "./cpuJoseki.js";
import { loadJol, saveJol, pruneJol, nextJo, nextTry, noteJo, digest, seatJo, foeParts, trackOf, joProposal, joLog, wl } from "./cpuJosekiLearn.js";

// 定石を学ぶ1戦（cpuJosekiLearn.js）。環境デッキどうしが中心で、MINE（2割）は本人のデッキ 対 環境デッキ（12-28 ユーザー「主に環境デッキを使うようにして」。前は本人のデッキが全部終わるまで、ずっとそちらだけだった）。本人のデッキの分は端末の中だけ。→ 学ぶ物がなければ null
export const JO_GAMES = 2; // 振り返りの2戦ごとに
export async function josekiGame({ play, say, stop, flags = cpuFlags(), rnd = Math.random, decks = envDecks(), mine: own = [] }) {
  const mine = own.map((d) => ({ ...d, name: `あなたの「${d.name}」` })); // 環境デッキと同じ名前でも混ざらないように
  let s = loadJol();
  if (pruneJol(s, [...mine, ...decks].map((d) => d.name))) saveJol(s);
  const x = decks.length > 1 && ((mine.length && rnd() < MINE && nextJo(s, decks, rnd, 3, mine)) || nextJo(s, decks, rnd));
  if (!x) return null;
  const { A, B, foe } = x, y = nextTry(x.T, rnd), c = y.c, nm = cardNames(A.cards), had = flags.joseki ? savedJoseki() : [];
  const jo = [seatJo(s, A, foe, c)].filter(Boolean), me = rnd() < 0.5 ? "a" : "b";
  const what = foe ? `${A.name}の、${foe.name}への対処` : `${A.name}の定石`;
  say({ phase: x.T.ph === "look" ? `定石：${what}を探すため、ふつうに対戦中` : c.length ? `定石：${what}を試している（${joText(c)}）` : `定石：${what}なしと、くらべている`, game: s.n + 1, a: `CPU（${(me === "a" ? A : B).name}）`, b: `CPU（${(me === "a" ? B : A).name}）` });
  let dg = [];
  const r = await play(me === "a" ? A : B, me === "a" ? B : A, {
    flagsA: flags, flagsB: flags, [me === "a" ? "joA" : "joB"]: jo, [me === "a" ? "joB" : "joA"]: had, rec: x.T.ph === "look",
    onEnd(wa, wb) { dg = digest((me === "a" ? wa : wb).__dmlogRv); },
  });
  if (stop() || !r) return null;
  s = loadJol();
  s.n++;
  if (r.win) {
    const T = trackOf(s, A.name, foe ? foe.name : "");
    const ev = noteJo(T, { foe: B.name, first: r.first ? r.first === me : false, won: r.win === me, dg, on: y.on, arm: y.arm }, nm, foe ? [] : decks.filter((d) => d !== A).map((d) => d.name), foe ? { parts: foeParts(A, foe, trackOf(s, A.name)) } : {});
    if (ev === "try") joLog(s, `【${what}】候補を${T.parts.length}個見つけた。組み合わせて試す`);
    else if (ev === "check") joLog(s, `【${what}】良さそうな形が見つかったので、新しい試合で確かめる：${joText(T.c)}`);
    else if (ev === "sure") joLog(s, `【${what}】勝ち越した（${T.c1}）。もう一度はじめから数えて確かめる`);
    else if (ev === "none") joLog(s, `【${what}】はっきりした差が出なかった${T.an ? `：${wl(T)}` : ""}`);
    else if (ev === "good") propose(joProposal(T, A, foe, "この端末の自己対戦（相手は環境デッキ）")), joLog(s, `【${what}】勝ち越したので、改善の提案に出した：${wl(T)}`);
  }
  saveJol(s);
  say({ last: r.win ? `${(r.win === me ? A : B).name}の勝ち` : "決着しませんでした", ended: true });
  return r;
}
