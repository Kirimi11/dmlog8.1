// 振り返りの「くわしい盤面」（2026-12-28 ユーザーの依頼「もっと詳細な盤面を見れるように」）：
// 振り返り（cpuReview.js：ターンごとの短い盤面）と、同じ対戦のリプレイ（cpuReplay.js：1手ごとの両方の盤面と、CPUが効果の中で選んだ物）をつなぐ。
// ・盤面は新しく残さない（リプレイにある物を使う）。リプレイが消えている対戦は、これまでの短い盤面だけになる
// ・detailText：教えるチャットに渡す文。CPUに見えていた事だけ（あなたの手札・裏向きのシールドの中身は入れない）
import { listReplays, loadReplay, openReplay, cardOf, ZN } from "./cpuReplay.js";
import { pickLine } from "./cpuPick.js";
import { civsOf } from "./deckrules.js";

const sn = (n) => `《${String(n || "").split("／")[0]}》`;
export const CIVS = ["光", "水", "闇", "火", "自然", "無色"];

// 同じ対戦のリプレイ：対戦の番号（鍵の終わり）が同じで、時間が重なる物
export function matchReplay(list, G) {
  if (!G) return null;
  const from = G.at || 0, to = G.end || G.upd || from;
  return (list || []).filter((m) => !m.vs && String(m.key || "").endsWith(`|${G.g}`) && m.at <= from + 5000 && (m.upd || m.at) >= from - 5000 && m.at <= to).sort((a, b) => b.at - a.at)[0] || null;
}

// 前からある記録（選んだ物が残っていない）：見ているカードが動いた所だけ、盤面から分かる。理由は残っていない
export function guessPicks(R) {
  let p = null;
  R.steps.forEach((s) => {
    if (s.who !== "cpu" || !s.b) return;
    const L = p ? p.z.look : [];
    if (L.length && s.b !== p && L.some((id) => !s.b.z.look.includes(id))) {
      const to = (id) => ZN.find((k) => s.b.z[k].includes(id)) || "deck", got = L.filter((id) => !["look", "deck"].includes(to(id)));
      if (got.length) {
        const m = new Map();
        L.forEach((id) => { const n = cardOf(p, id, R.names).n, y = m.get(n) || { n, q: 0 }; y.q++; if (got.includes(id)) (y.s = (y.s || 0) + 1), (y.id = [...(y.id || []), id]); m.set(n, y); });
        (s.pk = s.pk || []).push({ a: s.at, t: s.t, k: "p", f: "", z: "look", o: to(got[0]), c: [...m.values()].sort((a, b) => (b.s || 0) - (a.s || 0)), guess: 1 });
      }
    }
    p = s.b;
  });
}

// 開いたリプレイ → { R, turns: { CPUのターン: { from, to（手の番号）, picks: [{ i, p }] } } }
export function detailFrom(R, m = null) {
  if (!R.pk) guessPicks(R);
  const turns = {};
  R.steps.forEach((s, i) => {
    if (s.who !== "cpu" || !s.b) return;
    const T = turns[s.t] || (turns[s.t] = { from: i, to: i, picks: [] });
    T.to = i;
    (s.pk || []).forEach((p) => (turns[p.t] || (turns[p.t] = { from: i, to: i, picks: [] })).picks.push({ i, p }));
  });
  return { R, m, turns };
}
const memo = new Map(); // 開いた物を2つまで覚える（{ 鍵, D }）
export async function loadDetail(G) {
  try {
    const m = matchReplay(await listReplays(), G);
    if (!m) return null;
    const k = `${m.id}:${m.upd}`;
    if (memo.has(k)) return memo.get(k);
    const D = detailFrom(openReplay(await loadReplay(m.id)), m);
    if (!D.R.steps.length) return null;
    memo.set(k, D);
    while (memo.size > 2) memo.delete(memo.keys().next().value);
    return D;
  } catch { return null; }
}

// マナ：文明ごとの枚数（多色は、それぞれの文明に数える）
export function manaOf(s, names, card) {
  const l = s.z.mana.map((id) => cardOf(s, id, names)), civ = {};
  l.forEach((c) => { const k = card ? civsOf(card(c.n) || {}) : []; (k.length ? k : ["無色"]).forEach((v) => { const w = CIVS.includes(v) ? v : "無色"; civ[w] = (civ[w] || 0) + 1; }); });
  return { all: l.length, free: l.filter((c) => !c.tap).length, civ: CIVS.filter((k) => civ[k]).map((k) => [k, civ[k]]) };
}
const group = (l) => { const m = new Map(); l.forEach((n) => m.set(n, (m.get(n) || 0) + 1)); return [...m].map(([n, q]) => `${sn(n)}${q > 1 ? `${q}枚` : ""}`).join("") || "なし"; };
const field = (s, names) => s.z.battle.map((id) => { const c = cardOf(s, id, names), x = [c.p != null ? `パワー${c.p}` : "", c.tap ? "タップ" : "", c.un.length ? `下に${c.un.map((u) => sn(cardOf(s, u, names).n)).join("")}` : "", c.sl ? "封印" : ""].filter(Boolean); return `${sn(c.n)}${x.length ? `（${x.join("・")}）` : ""}`; }).join("") || "なし";
// 1つの手のあとの盤面 → 文。me：あなたの側、cpu：CPUの側
export function boardText(step, names, card) {
  const one = (s, w) => {
    if (!s) return "";
    const m = manaOf(s, names, card), hand = s.z.hand.map((id) => cardOf(s, id, names).n);
    return `${w}：場 ${field(s, names)}、マナ${m.all}枚（使える${m.free}${m.civ.length ? `・${m.civ.map(([k, n]) => k + n).join(" ")}` : ""}）、墓地 ${group(s.z.grave.map((id) => cardOf(s, id, names).n))}、シールド${s.z.shield.length}、手札${w === "CPU" ? ` ${group(hand)}` : `${hand.length}枚`}、山札${s.d}枚`;
  };
  return [one(step.b, "CPU"), one(step.a, "あなた")].filter(Boolean).join("\n");
}
// 教えるチャットに渡す文：そのターンの始めの盤面と、効果で選んだ物・その理由。D：loadDetail の物、card：名前 → カードのデータ（なければ文明を出さない）
export function detailText(D, t, card = null, { max = 12 } = {}) {
  const T = D && D.turns[t];
  if (!T) return "";
  const st = D.R.steps, l = [`${t}ターン目の盤面（CPUの最初の手のあと）`, boardText(st[T.from], D.R.names, card)];
  if (T.picks.length) l.push("効果で選んだ物：", ...T.picks.slice(0, max).map(({ p }) => `・${pickLine(p)}`), ...(T.picks.length > max ? [`・ほか${T.picks.length - max}回`] : []));
  return l.join("\n");
}
