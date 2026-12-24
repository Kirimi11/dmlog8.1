// リプレイの「これは変」（2026-12-25 ユーザーの依頼）：CPUのおかしな手を、その時の盤面ごと端末に取っておく
// ・「あとで答える」に質問として入れる。答えるまでは何も覚えない（CPUの動きは変わらない）
// ・盤面は、CPUの練習問題（tools/headless/scenes.json の場面）と同じ形で持つ。書き出すと、そのまま場面に足せる
// ・置き場はリプレイと同じ IndexedDB の "odd"。端末の外には、自分で「書き出す」を押した時だけ出る
import { askLater, dropLater, ALL_ME } from "./cpu.js";
import { cardOf, loadOdd, editOdd } from "./cpuReplay.js";
export { loadOdd };
export const MAX_ODD = 200;
export const canOdd = (s) => !!s && s.who === "cpu" && !s.ts && !!s.b;
const short = (t) => String(t || "").split("（")[0];
const IN = /^(?:効果：|.*の効果を解決)/; // 効果の途中の手

// 1手 → 場面。me：CPU、opp：あなた（あなたの手札は、CPUが知らないので枚数だけ）
export function oddScene(R, m, i, note = "") {
  const s = R.steps[i];
  // 効果の途中の手は、その効果を使う前の盤面から始める
  let k = i;
  const mid = (j) => { const p = R.steps[j - 1]; return j > 1 && !R.steps[j].ts && (IN.test(R.steps[j].l) || R.steps[j].who !== "cpu" || !p.b || p.b.z.use.length || p.b.z.look.length); };
  while (mid(k)) k--;
  const p = R.steps[Math.max(0, k - 1)], nm = (st, z) => st.z[z].map((id) => cardOf(st, id, R.names));
  const side = (st, mine) => {
    const o = {};
    if (mine) o.hand = nm(st, "hand").map((c) => c.n); else o.handN = st.z.hand.length;
    o.mana = nm(st, "mana").map((c) => (c.tap ? { n: c.n, tap: true } : c.n));
    o.battle = nm(st, "battle").map((c) => ({ n: c.n, ...(c.tap ? { tap: true } : {}), ...(c.un.length ? { un: c.un.map((x) => cardOf(st, x, R.names).n) } : {}) }));
    o.grave = nm(st, "grave").map((c) => c.n);
    o.shield = st.z.shield.length;
    return o;
  };
  const deck = (name, l) => (l && l.length ? { name: name || "デッキ", cards: l.map(([n, q]) => ({ n, q })) } : name || "");
  const say = [...(s.say || []), ...(s.th || []).map((x) => ({ kind: x[2], aim: x[3], cands: x[4], pick: x[5] }))];
  return {
    name: `これは変：${short(s.l)}`.slice(0, 80), src: "リプレイの「これは変」", deck: deck(m.cpu, R.dk && R.dk.cpu), oppDeck: deck(m.me, R.dk && R.dk.me),
    turn: s.t || 1, ...(s.tw === "me" ? { foe: true } : {}),
    me: side(p.b, true), opp: side(p.a, false),
    not: ["^" + short(s.l).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")], did: s.l, ...(k < i ? { from: R.steps[k].l } : {}), ...(say.length ? { think: say } : {}), ...(note ? { note } : {}),
  };
}
const said = (sc, name, note) => {
  const c = (sc.did.match(/《([^》]+)》/) || [])[1];
  return { kind: "odd", keys: [ALL_ME], ...(c ? { card: c } : {}), turn: sc.turn, sit: { turn: sc.turn, hand: (sc.me.hand || []).length, oshield: sc.opp.shield }, q: `「${short(sc.did).slice(0, 60)}」は変。${note ? `メモ：${note.slice(0, 60)}。` : ""}どうしてほしかった？`, t: `リプレイ：${name || "CPU"}・${sc.foe ? "あなた" : "CPU"}の${sc.turn}ターン目・手札 ${(sc.me.hand || []).map((n) => `《${n.split("／")[0]}》`).join("") || "なし"}`.slice(0, 200) };
};
// 印を付ける・メモを直す。返り値：新しい一覧
export async function markOdd(R, m, i, note = "") {
  const t = String(note || "").trim().slice(0, 300), sc = oddScene(R, m, i, t), id = `${m.id}:${i}`;
  let old = null;
  const l = await editOdd((v) => { old = v.find((x) => x.id === id) || null; return [...v.filter((x) => x.id !== id), { id, rid: m.id, i, at: Date.now(), cpu: m.cpu || "", me: m.me || "", sc }].slice(-MAX_ODD); });
  if (old && old.q) dropLater(old.q); // メモを直した時は、前の質問を入れかえる
  const q = askLater({ qk: `odd:${id}:${Date.now().toString(36)}`, ...said(sc, m.cpu, t) });
  return q ? editOdd((v) => v.map((x) => (x.id === id ? { ...x, q } : x))) : l;
}
export async function unmarkOdd(id) {
  let old = null;
  const l = await editOdd((v) => { old = v.find((x) => x.id === id) || null; return v.filter((x) => x.id !== id); });
  if (old && old.q) dropLater(old.q);
  return l;
}
export const exportOdd = (l) => JSON.stringify({ note: "リプレイの「これは変」。scenes の1つずつが tools/headless/scenes.json の場面と同じ形。me＝CPU", scenes: (l || []).map((x) => x.sc) }, null, 1);
