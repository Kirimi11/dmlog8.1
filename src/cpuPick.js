// CPUが効果の中で選んだ物の記録（2026-12-28 ユーザーの依頼「回収した内容などが残らない」「なんでそれを拾ったかなども言語化できるように」）
// ・CPUの画面（SoloPlay の pkKeep）が、効果の手順を1つ決めるたびに pickRec で1件作り、keep.pk.list にためる。リプレイの書き手（cpuReplay.js）が読んで、対戦といっしょに端末に残す
// ・理由は、選んだ時に CPU が実際に使った点だけから作る。CPU の選ぶ所は pickWhy(keep, …) に「比べた候補と点」を渡す（渡さなければ「比べずに選びました」になる）。あとから考えた理由は作らない
// ・候補ごとに先まで打って比べた時は by:"look"、c の点は勝率（%）。CPUの選び方が詳しくなれば、理由もそのまま詳しくなる
// ・Gemini は使わない。対戦の状態・乱数・部屋には何も書かない

export const PICK_MAX = 300; // 1つの対戦で残す数
export const PICK_SAME = 6; // 同じターンに同じ効果で残す数（ループの間に増えすぎないように。こえた分は回数だけ）
export const PICK_SEEN = 40; // 1件に残す候補の種類

export const pickStart = (g) => ({ g, list: [], n: {}, why: null, at: "" });

// CPUの選ぶ所から：この手順（at）で比べた候補。by：どう比べたか（下の BY）、c：[{ k: カードの番号・相手の並びの番号・選択肢の番号, v: 点, tag: 点の理由 }]
// 同じ手順では、はじめに比べた時の物を使う（2枚目を選ぶ時は候補が減っているため）。先読み（look）だけは上書きする
export function pickWhy(keep, at, by, c, x = {}) {
  const P = keep && keep.pk;
  if (!P || !c || !c.length || (P.why && P.why.at === at && by !== "look")) return;
  P.why = { at, by, c: c.map((y) => ({ k: String(y.k), v: y.v, ...(y.tag ? { tag: y.tag } : {}) })), ...x };
}

// 1件の形（読む側もこの形）：{ a: いつ, t: CPUのターン, k: "p"自分のカード "o"相手のカード "m"効果を選ぶ "b"能力を使う, f: 効果のカード, z: どこから, o: どこへ, z2: ほかの選べた行き先,
//   c: [{ n: 名前（裏は ""）, q: 枚数, v: 点, tag, no: 選べなかった, s: 選んだ枚数, id: [選んだカードの番号] }], r: 残りの行き先, by, auto: 選ぶ余地がなかった, up: 選ばなくてもよかった, more: 同じ効果の続き, hid: 自分の裏向きのシールドから選んだ }
export function pickRec(P, e) {
  const { x, at, cur, now, turn, sel, names, cands, tick, dest, kit } = e;
  const W = P.why && P.why.at === at ? P.why : null, vOf = (k) => (W ? W.c.find((y) => y.k === String(k)) : null);
  const S = (sel || []).map(String), m = new Map();
  cands.forEach(({ k, no }) => {
    const n = names(k), w = vOf(k), on = S.includes(String(k)), y = m.get(n + (no ? "\0" : ""));
    if (y) { y.q++; if (w && (y.v == null || w.v > y.v)) { y.v = w.v; if (w.tag) y.tag = w.tag; else delete y.tag; } if (on) (y.s = (y.s || 0) + 1), y.id && y.id.push(k); return; }
    m.set(n + (no ? "\0" : ""), { n, q: 1, ...(w ? { v: Math.round(w.v * 10) / 10, ...(w.tag ? { tag: w.tag } : {}) } : {}), ...(no ? { no: 1 } : {}), ...(on ? { s: 1, id: [k] } : {}) });
  });
  const c = [...m.values()].sort((a, b) => (b.s || 0) - (a.s || 0) || (a.no || 0) - (b.no || 0) || (b.v ?? -1e9) - (a.v ?? -1e9));
  c.forEach((y) => { if (y.v != null) y.v = Math.round(y.v * 10) / 10; });
  const free = cands.filter((y) => !y.no).length;
  const rec = { a: now, t: turn, k: e.k, f: cur.name || "", z: x.from || x.zone || "", o: dest || "", ...(e.alt ? { z2: e.alt } : {}), c: c.slice(0, Math.max(PICK_SEEN, c.filter((y) => y.s).length)), ...(e.rest ? { r: e.rest } : {}), ...(W ? { by: W.by } : kit ? { by: "kit" } : {}), ...(x.may || x.upTo ? { up: 1 } : {}) };
  if (e.hid) rec.hid = 1;
  if (W && W.dst) rec.dst = 1;
  if (W && W.note) rec.note = String(W.note).slice(0, 120);
  if (!rec.up && free <= S.length) rec.auto = 1; // 選べる物を全部選んだだけ
  else if (!tick) rec.auto = 1, delete rec.by;
  return rec;
}
export function pickPut(P, rec) {
  const key = `${rec.t}|${rec.f}|${rec.k}|${rec.z}|${rec.o}`, n = (P.n[key] = (P.n[key] || 0) + 1);
  if (n <= PICK_SAME && P.list.length < PICK_MAX) return void P.list.push(rec);
  const l = [...P.list].reverse().find((y) => `${y.t}|${y.f}|${y.k}|${y.z}|${y.o}` === key);
  if (l) (l.more = (l.more || 0) + 1);
}

// ---- 端末に残す短い形（名前はリプレイの名前の表の番号） ----
const F = { no: 1 };
export const packPick = (p, no) => [p.a, p.t, p.k, no(p.f), p.z, p.o, p.c.map((y) => { const r = [no(y.n), y.q, y.v ?? null, y.tag || 0, y.no ? F.no : 0, y.s || 0, y.id || 0]; while (r.length > 2 && !r[r.length - 1]) r.pop(); return r; }), Object.fromEntries(["z2", "r", "by", "auto", "up", "more", "note", "hid", "dst"].filter((k) => p[k]).map((k) => [k, p[k]]))];
export const openPick = ([a, t, k, f, z, o, c, x], names) => ({ a, t, k, f: names[f] || "", z, o, c: (c || []).map(([n, q = 1, v = null, tag = 0, no = 0, s = 0, id = 0]) => ({ n: names[n] || "", q, ...(v != null ? { v } : {}), ...(tag ? { tag } : {}), ...(no ? { no: 1 } : {}), ...(s ? { s, id: id || [] } : {}) })), ...(x || {}) });

// ---- 言葉 ----
const sn = (n) => (n ? `《${String(n).split("／")[0]}》` : "裏向きのカード");
const ZL = { hand: "手札", battle: "バトルゾーン", mana: "マナゾーン", shield: "シールドゾーン", grave: "墓地", deck: "山札", look: "山札の上", hyper: "超次元ゾーン", gr: "超GRゾーン", under: "カードの下", abyss: "アビスゾーン" };
const TO = { hand: "手札に加えた", battle: "バトルゾーンに出した", mana: "マナゾーンに置いた", shield: "シールドにした", grave: "墓地に置いた", deck: "山札に戻した", cast: "唱えた", untap: "アンタップした", tap: "タップした", under: "カードの下に置いた", keep: "残した", hyper: "超次元ゾーンに置いた", brk: "ブレイクした" };
const OTO = { ...TO, hand: "手札に戻した", battle: "バトルさせた" };
const TO2 = { hand: "を手札に加える", mana: "をマナゾーンに置く", grave: "を捨てる", battle: "を場に出す", cast: "を使う" };
const list = (c, m = 6) => c.slice(0, m).map((y) => `${sn(y.n)}${y.q > 1 ? `${y.q}枚` : ""}`).join("") + (c.length > m ? `ほか${c.length - m}種類` : "");
const GAIN = ["hand", "battle", "cast", "keep", "untap"];
export const pickGain = (p) => GAIN.includes(p.o) && !(p.z === "battle" && p.o === "hand");
// 点の理由（CPUの選ぶ所が付けた印）→ 文
const TAG = {
  need: "ループを始めるのに足りない部品だったので、先に選びました",
  part: "ループの部品だったので、先に選びました",
  plan: "デッキの方針で、残しておきたいカードだったので選びました",
  seek: "方針で探しているカードに、早くたどり着けるので選びました",
  put: "デッキの方針で、効果で場に出したいカードだったので選びました",
  order: "デッキの方針で決めてある順番のとおりに選びました",
  disc: "捨てると効果が得になるカードだったので選びました",
  bdisc: "捨てると「出た時」の能力を使えるカードだったので選びました",
};
const HOLD = { hold: "残しておきたい部品", use: "このターンに使う予定のカード", deck: "使うと山札切れで負けそうなカード" };

export const pickFrom = (p) => (p.k === "o" ? `相手の${ZL[p.z] || "カード"}` : ZL[p.z] || p.z);
export function pickDid(p) {
  const S = p.c.filter((y) => y.s);
  if (p.k === "m") return S.length ? `「${S.map((y) => y.n).join("」「")}」を選んだ` : "どれも選ばなかった";
  if (p.k === "y") return S.length ? "使った" : "使わなかった";
  if (p.k === "b") return S.length ? `「${S.map((y) => y.n).join("」「")}」を使った` : "能力を使わなかった";
  if (!S.length) return "1枚も選ばなかった";
  const to = p.real || p.o;
  return `${S.map((y) => `${sn(y.n)}${y.s > 1 ? `を${y.s}枚` : ""}`).join("と")}を${(p.k === "o" ? OTO : TO)[to] || "選んだ"}`.replace(/枚を/g, "枚");
}
// なぜそれを選んだか。CPU が比べた点（by・v・tag）だけから作る
export function pickReason(p) {
  const S = p.c.filter((y) => y.s), C = p.c.filter((y) => !y.no), N = C.filter((y) => !y.s), out = [];
  if (!C.length) return "選べるカードがありませんでした。";
  if (p.guess) return "この対戦では、理由は残っていません。";
  if (p.k === "y") return "使うかどうかは決まったやり方で決めていて、先の展開は比べていません。";
  if (p.auto) return N.length ? "自動で決まる所なので、CPUは比べていません。" : "選べるのがこれだけだったので、そのまま選びました。";
  const what = p.k === "m" || p.k === "b" ? "選択肢" : "候補", q = (y) => (p.k === "m" || p.k === "b" ? `「${y.n}」` : sn(y.n));
  const sc = C.filter((y) => y.v != null), top = sc.length ? Math.max(...sc.map((y) => y.v)) : null, low = S.filter((y) => y.v != null).sort((a, b) => a.v - b.v)[0];
  const many = new Set(C.map((y) => y.n)).size > 1;
  if (!many) return S.length ? `${what}は${q(C[0])}だけでした。` : `${what}は${q(C[0])}だけで、選びませんでした。`;
  if (S.length && (p.hid || (p.k === "o" && S.every((y) => !y.n)))) out.push("裏向きで中身が分からないので、比べずに選びました。");
  else if (p.by === "look" && sc.length > 1) {
    const r = [...sc].sort((a, b) => b.v - a.v).slice(0, 5).map((y) => `${q(y)}${y.v}%`).join("・");
    const best = S.find((y) => y.v === top);
    out.push(best ? `先まで打って比べると、${q(best)}がいちばん勝ちやすかったので選びました（${r}）。` : `先まで打って比べた数字は${r}でした。`);
    if (best && p.note) out.push(`${p.note.replace(/。$/, "")}。`);
  } else if (p.by === "next") { // 12-28：効果の中の選択（cpuChoice.js）：選んだ後の手札とマナで、この先の番に使えるカードを比べた
    out.push(S.length ? `選んだ後の手札とマナで、この先の番に何を使えるかを比べて、${S.map(q).join("と")}${p.k === "m" || !TO2[p.real || p.o] ? "" : TO2[p.real || p.o]}のがいちばん良いと考えました${p.note ? `（${p.note}）` : ""}。` : "選んだ後の手札とマナで比べて、選ばないほうが良いと考えました。");
    if (p.z2 && !p.dst) out.push(`${ZL[p.z2] || p.z2}に置く形は、よくない候補として先に外しました。`);
    return out.join("");
  } else if (p.by === "kit") out.push("ループの決まった手順のとおりに選びました。候補は比べていません。");
  else if (!p.by && !S.length) out.push("比べずに、選ばないほうにしました。");
  else if (!p.by || !sc.length || (S.length && (!low || (S.length === 1 && low.v < top && p.by !== "ai")))) out.push("比べずに選びました。");
  else if (!S.length) out.push(p.by === "val" && top <= -60 ? "選ぶと損になるカードしかなかったので、選びませんでした。" : "比べずに、選ばないほうにしました。");
  else {
    const tie = sc.filter((y) => y.v === low.v).length > S.length, tag = S.map((y) => y.tag).find((y) => TAG[y]);
    if (tag) out.push(`${q(S.find((y) => y.tag === tag))}は、${TAG[tag]}。`);
    else if (p.by === "teach") out.push(`${q(S[0])}は、教えてもらった好みに合うので選びました。`);
    else if (p.by === "danger") out.push(tie ? "危なさ（パワー・コスト・ブロッカーなど）が同じ相手がほかにもいて、先に並んでいたほうを選びました。" : `危なさ（パワー・コスト・ブロッカーなど）の点がいちばん高い${q(S[0])}を選びました。`);
    else if (p.by === "ai") out.push(`危なさの点に、練習で覚えた点を足して${q(S[0])}を選びました。`);
    else if (p.by === "fight") out.push(`バトルに勝てる相手の中から、パワーの大きい${q(S[0])}を選びました。`);
    else if (p.by === "handes") out.push(`見えた手札の中から、コストやパワーの大きい${q(S[0])}を選びました。`);
    else if (p.by === "mode") out.push(tie ? "得になる点が同じで、先に並んでいたほうを選びました。" : `いまの盤面で得になる点がいちばん高い${q(S[0])}を選びました。`);
    else if (tie) out.push(`コストとパワーが同じくらいで差がなく、先に並んでいた${q(S[0])}を選びました。`);
    else out.push(pickGain(p) ? `コストとパワーの大きさだけで比べて、いちばん大きい${q(S[0])}を選びました。` : `コストとパワーの大きさだけで比べて、いちばん小さい${q(S[0])}を選びました。`);
    const h = N.find((y) => HOLD[y.tag]);
    if (h) out.push(`${q(h)}は、${HOLD[h.tag]}なので外しました。`);
    out.push("このあとの展開までは比べていません。");
  }
  if (p.z2 && S.length) out.push(`${ZL[p.z2] || p.z2}に置くこともできましたが、行き先は比べていません。`);
  return out.join("");
}
// 1件 → 読める文の部品。seen：見た（候補の）カード、rest：残りの行き先
export function pickText(p) {
  const C = p.c, own = p.k === "p" || p.k === "o";
  const n = C.reduce((a, y) => a + y.q, 0);
  return {
    head: p.f ? `《${String(p.f).split("／")[0]}》の効果` : "効果",
    did: pickDid(p),
    seen: own ? `${pickFrom(p)}${p.z === "look" ? `${n}枚を見た` : `の候補${n}枚`}：${list(C) || "なし"}` : p.k === "y" ? `選べる効果：「${(C[0] || {}).n || ""}」` : `選べたもの：${C.map((y) => `「${y.n}」`).join("") || "なし"}`,
    rest: p.r && p.z === "look" && C.some((y) => !y.s || y.s < y.q) ? `残りは${p.r === "deckB" ? "山札の下" : p.r === "deckT" ? "山札の上" : ZL[p.r] || p.r}へ` : "",
    why: pickReason(p),
    more: p.more ? `同じ効果をこのターンにあと${p.more}回使いました` : "",
  };
}
export const pickLine = (p) => { const x = pickText(p); return `${x.head}：${x.seen} → ${x.did}${x.rest ? `（${x.rest}）` : ""}。理由：${x.why}${x.more ? `（${x.more}）` : ""}`; };
