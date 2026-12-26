// 能力の無視：どのカードの「無視」がいま働いているかを決める（12-26）
//   ・名前を選ぶ物（神聖龍 エモーショナル・ハードコア、あたりポンの助）・決まりの物（∞龍 ゲンムエンペラー、切札電融 モモムゲン）・
//     効果で付けた「能力をすべて無視する」（♪立ち上がる 悪魔に天使 堕ちるかな、勝熱と弾丸と自由の決断、闇鎧亜グランド・アルカディアス）
//   ・2つがお互いの能力を無視しあう時は、先にバトルゾーンに出ていた方が働く（総合ルール 608.5、公式Q&A 49544・49545）
//   ・3つ以上で輪になって、どう決めても合わない時は stuck（公式Q&A 45929：ゲームを進められない）。そうなる動きは SoloPlay が前もって止める
import { s4Ignore, s4Ignored } from "./fx/s4.js";
import { nameHas } from "./nameSame.js"; // Q&A 44103：「選んだ名前を持つ」はルビも見る

export const IGN_NAME_RE = /選んだ名前を持つクリーチャーの能力をすべて無視する/;
const nk = (t) => String(t || "").normalize("NFKC");
// 効果（このターンだけの効果など）の文が「そのクリーチャーの能力をすべて無視する」か。「攻撃できない能力を無視する」は別の物
export const ignText = (t) => /(?:能力を(?:すべて|全て)無視|(?:^|[のは、])能力を無視する|(?:すべて|全て)の能力を失|能力を(?:すべて|全て)失)/.test(nk(t)) && !/できない[^。]{0,4}能力を/.test(nk(t));
export const tmpIgn = (t) => !!t && (ignText(t.text) || ignText(t.note));
const isCr = (c) => !!c && [c, ...(c.b || [])].some((f) => /クリーチャー/.test((f && f.t) || ""));
const spFace = (c, name) => { const f = c && [c, ...(c.b || [])].find((y) => /呪文/.test((y && y.t) || "")); return f && (c === f || !isCr(c) || f.n === name) ? { ...c, ...f } : null; };

export const ignSpell = spFace; // 名前のカードの呪文の面（効果の元が呪文か）
// 印：{ k 見分け, side, at 出た時刻, n, c カード, dn 選んだ名前, g 決まり, only 自分だけ, tg 効果の相手（見分け）, sp 効果の元の呪文 }
export function ignNodes(me, opp, find, civN) {
  const out = [], add = (side, k, n, c, dn, at) => {
    if (!c) return;
    const g = s4Ignore(c), nm = dn && IGN_NAME_RE.test(String(c.e || "")) ? dn : null;
    if (g || nm) out.push({ k, side, at: at || 0, n, c, ...(nm ? { dn: nm, dy: ((find && find(nm)) || {}).y } : {}), ...(g ? { g, ...(isCr(c) && s4Ignored(g, c, civN(c)) ? { only: k } : {}) } : {}) }); // 自分の能力まで無視したら（49550）、ほかのクリーチャーは無視しない
  };
  const eff = (tg, by, at) => { const c = by && find && find(by); out.push({ k: `e${tg}:${by || ""}`, at: at || 0, n: by || "効果", tg, sp: spFace(c, by) }); };
  if (me && me.z && me.cards) {
    for (const b of me.z.battle || []) { const x = me.cards[b]; if (x && x.up !== false && x.c && !((x.seal || []).length)) add("me", b, x.n, x.c, x.declN, typeof x.bz === "number" ? x.bz : 0); }
    for (const t of me.tmp || []) if (tmpIgn(t) && (me.z.battle || []).includes(t.id)) eff(t.id, t.srcName);
  }
  // ♪立ち上がる 悪魔に天使 堕ちるかな：唱えた時にあったこちらのエレメント（on）が、裏返る・進化するなどで選んだコストになったら、その能力も無視する（Q&A 46066・46063）
  if (opp && Array.isArray(opp.rs) && find) opp.rs.forEach((r) => {
    const m = r && r.w === "opp" && nk(r.t).match(/相手のコスト(\d+)のエレメントの能力を無視する/);
    if (m && r.on) out.push({ k: `r${r.s}:${m[1]}`, side: "opp", at: 0, n: r.s || "効果", g: { k: +m[1], on: r.on }, rl: 1, sp: spFace(find(r.s), r.s) });
  });
  if (opp && Array.isArray(opp.battle) && find) opp.battle.forEach((b, i) => {
    if (!b || !b.n) return;
    if (!b.sl || b.ig) add("opp", `o${i}`, b.n, find(b.n), b.dn, b.ba);
    (b.ie || []).forEach((n) => eff(`o${i}`, n));
  });
  return out;
}
const kills = (a, b, civN) => {
  if (a === b) return false;
  if (a.tg != null) return a.tg === b.k;
  if (a.rl && !(b.side === "me" && a.g.on.includes(b.k))) return false;
  if (b.tg != null) return !!(a.g && a.only == null && b.sp && s4Ignored(a.g, b.sp, civN(b.sp)));
  if (b.rl) return !!(a.g && a.only == null && b.sp && s4Ignored(a.g, b.sp, civN(b.sp)));
  if (a.dn && isCr(b.c) && ([b.c, ...(b.c.b || [])].some((f) => f && f.n === a.dn) || nameHas(b.c, a.dn, a.dy))) return true;
  return !!(a.g && a.only == null && isCr(b.c) && s4Ignored(a.g, b.c, civN(b.c)));
};
// 働いている印と、決められない輪があるか
export function ignResolve(nodes, civN) {
  const N = nodes.length, st = nodes.map(() => null), K = nodes.map((a) => nodes.map((b) => kills(a, b, civN))); // K[a][b]：a が b を無視する
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) if (K[a][b] && K[b][a]) { const f = nodes[a].at <= nodes[b].at; K[f ? b : a][f ? a : b] = false; } // 608.5：先に出た方
  const run = () => { for (let ch = true; ch; ) { ch = false; for (let i = 0; i < N; i++) if (st[i] == null) { const ks = nodes.map((_, j) => j).filter((j) => K[j][i]); const v = ks.some((j) => st[j] === true) ? false : ks.every((j) => st[j] === false) ? true : null; if (v != null) (st[i] = v), (ch = true); } } };
  run();
  let stuck = false;
  const left = () => st.map((v, i) => (v == null ? i : -1)).filter((i) => i >= 0);
  if (left().length) { // 輪：どう決めても合わなければ stuck
    const L = left().slice(0, 12), ok = [];
    for (let m = 0; m < 1 << L.length; m++) { const v = (j) => (L.includes(j) ? !!(m & (1 << L.indexOf(j))) : st[j] === true); if (L.every((i) => v(i) === !nodes.some((_, j) => K[j][i] && v(j)))) ok.push(m); }
    stuck = !ok.length;
    while (left().length) { const i = left().sort((x, y) => nodes[x].at - nodes[y].at)[0]; st[i] = true; run(); }
  }
  return { on: nodes.filter((_, i) => st[i]), stuck };
}
