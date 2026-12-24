// 振り返りでの「このターンは〜したほうがよくない？」（担当 cpurl。2026-12-23）
// ①altLine：アドバイスの文から「マナに置くカード」「使うカード」を、その時の手札から見つける（略した名前・ひらがな・小文字も）
// ②altAnswer：CPUがした事とくらべて、カードの効果（メタの読み cpuMeta.js）と相手の動き（マナより重いクリーチャー＝踏み倒し）から、
//   賛成か反対かを理由つきで答える。マナに置くカードも、その場で失う物（メタカードなど）と比べる（「チャージできるから置いてよい」にはしない）
// ③あなたの手のほうがよい時だけ、その場面にしぼった教え（lesson）を「改善の提案」に出す。入れた時だけ pickUse が使う（lessonUseFx）
import { classifyMeta } from "./cpuMeta.js";

export const LESSON_KEY = "dmlog_cpu_lessons";
const nz = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[《》「」『』〈〉・\s\-‐ー－_=＝!！?？。、,]/g, "");
const kata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
// 文の言い方（同じ形にそろえてから比べる：「チャージ」→「チャジ」など）
const wre = (ws) => new RegExp("^(" + ["を", "は"].map((w) => kata(nz(w))).join("|") + ")?(" + ws.map((w) => kata(nz(w))).join("|") + ")");
const CH = wre(["チャージ", "マナ", "置", "おい", "おく"]);
const US = wre(["出", "だ", "使", "つか", "召喚", "唱", "とな", "打", "プレイ", "投げ"]);
const short = (n) => `《${String(n || "").split("／")[0]}》`;
// 文の中のカードの位置（見つからなければ -1）。名前の頭3文字以上が合えばよい（「キャディ」→《キャディ・ビートル》）
function findAt(text, name) {
  const t = kata(nz(text));
  const k = kata(nz(String(name).split("／")[0]));
  if (!k) return -1;
  for (let L = k.length; L >= Math.min(3, k.length); L--) {
    const i = t.indexOf(k.slice(0, L));
    if (i >= 0) return i + L; // 名前の終わりの位置
  }
  return -1;
}
// ①：{ charge: 名前|null, use: [名前] } か null（使うカードが見つからない）
export function altLine(text, hand) {
  const t = kata(nz(text));
  const names = [...new Set((hand || []).map((h) => (typeof h === "string" ? h : h && h.n)).filter(Boolean))];
  let charge = null;
  const use = [];
  names
    .map((n) => ({ n, at: findAt(text, n) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .forEach(({ n, at }) => {
      const after = t.slice(at, at + 8);
      if (CH.test(after)) charge = charge || n;
      else if (US.test(after) || /(出|使|召喚|唱|打)/.test(after)) use.push(n);
    });
  return use.length ? { charge, use } : null;
}
// その場で効くメタか：{ k, hit, why }
function metaNow(c, snap, cheat) {
  const ms = classifyMeta(c);
  if (!ms.length) return null;
  const best = ms.map((m) => {
    if (m.k === "free") return { k: m.k, hit: cheat.length ? m.w : m.w * 0.3, what: "マナより重いクリーチャー（踏み倒し）を出させない", ev: cheat.length ? `あなたはマナより重い${cheat.map(short).join("")}を出している` : "" };
    if (m.k === "nonhand") return { k: m.k, hit: (snap.osh || 5) <= 3 ? m.w : m.w * 0.4, what: "自分のターンに出る相手のクリーチャー（S・トリガー・ニンジャ・ストライクなど）を止める", ev: "シールドを割りに行くターンに効く" };
    return { k: m.k, hit: m.w * 0.5, what: m.s ? `「${m.s.slice(0, 30)}」の効果を持つ` : "相手の動きを止める", ev: "" };
  });
  const b = best.sort((a, b) => b.hit - a.hit)[0];
  return { ...b, why: b.what + (b.ev ? `。${b.ev}` : "") };
}
// 相手のバトルゾーンの、マナよりコストが大きいクリーチャー（om：相手のマナの枚数。なければターン数で見積もる）
function cheatOf(snap, card) {
  const om = snap.om != null ? snap.om : (snap.t || 1) + 1;
  return (snap.ob || []).map((x) => x.n).filter((n) => {
    const c = card(n);
    const k = c ? parseInt(String(c.k || ""), 10) : NaN;
    return k > om + 1;
  });
}
// ②：T（振り返りのターン）・alt（altLine）・card(n)（カードのデータ）。返り値 { text, better（あなたの手のほうがよい）, lesson }
export function altAnswer(T, alt, card) {
  const snap = T.snap || {};
  const acts = T.acts || [];
  const didUse = acts.filter((a) => a.a === "use").map((a) => a.n);
  const didCharge = (acts.find((a) => a.a === "charge") || {}).n || null;
  const cheat = cheatOf(snap, card);
  const Y = alt.use.find((n) => !didUse.includes(n)) || alt.use[0];
  const X = didUse.find((n) => !alt.use.includes(n)) || null;
  const cy = card(Y);
  const cx = X ? card(X) : null;
  const my = cy ? metaNow(cy, snap, cheat) : null;
  const mx = cx ? metaNow(cx, snap, cheat) : null;
  const hy = my ? my.hit : 0;
  const hx = mx ? mx.hit : 0;
  const out = [];
  let better = false;
  if (!X && didUse.includes(Y)) out.push(`${short(Y)}は、このターンにもう使っていたよ。`);
  else if (hy > hx + 0.2) {
    better = true;
    out.push(`そうだね、${short(Y)}のほうがよかった。${short(Y)}は${my.why}。${X ? `${short(X)}${mx ? `は${mx.why}ので、` : "は"}このターンは${short(Y)}ほど効かなかった。` : ""}`);
  } else if (hx > hy + 0.2) out.push(`${short(X)}を選んだのは、${mx.why}から。${short(Y)}${my ? `は${my.why}けど、` : "は"}このターンは${short(X)}のほうが効くと思ったよ。ちがう理由があれば教えてね。`);
  else out.push(`${X ? `${short(X)}と${short(Y)}は、このターンはどちらも同じくらいだと思う` : `${short(Y)}を使うのもありだと思う`}${my ? `（${short(Y)}は${my.why}）` : ""}。決め手があれば教えてね。`);
  // マナに置くカード：置くことで失う物を比べる（「チャージできるから置いてよい」にはしない）
  const Z = alt.charge;
  if (Z) {
    const cz = card(Z);
    const mz = cz ? metaNow(cz, snap, cheat) : null;
    const hand = (snap.hand || []).map((h) => h.n).filter((n) => n !== Y && n !== Z);
    const spare = hand.filter((n) => { const c = card(n); const m = c ? metaNow(c, snap, cheat) : null; return !m || m.hit < 0.35; });
    if (mz && mz.hit >= 0.35 && spare.length) out.push(`ただ、${short(Z)}も${mz.what}カードだから、マナに置くと次のターンに出せなくなる。このターンはいま効きにくいカード（${spare.slice(0, 2).map(short).join("か")}）をマナに置いて${short(Y)}を出せば、${short(Z)}も残せる。どれを置くかは、そのカードの使い道と比べて決めたい。`);
    else if (Z !== didCharge) out.push(`マナは${short(Z)}${didCharge ? `（CPUは${short(didCharge)}）` : ""}で、${short(Y)}を出すマナは足りるね。`);
  }
  const lesson = better && X ? { prefer: Y, over: X, when: cheat.length && my && my.k === "free" ? "cheat" : "", why: my.why, t: T.t, at: Date.now() } : null;
  return { text: out.join("\n"), better, lesson };
}
// 教え（入れたもの）の読み書き
export function loadLessons() {
  try {
    const a = JSON.parse(localStorage.getItem(LESSON_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export function addLesson(l) {
  if (!l || !l.prefer || !l.over) return false;
  const a = loadLessons().filter((x) => !(x.prefer === l.prefer && x.over === l.over && x.when === l.when));
  a.push({ prefer: l.prefer, over: l.over, when: l.when || "" });
  try {
    localStorage.setItem(LESSON_KEY, JSON.stringify(a.slice(-40)));
  } catch {
    return false;
  }
  return true;
}
// pickUse に足す点：入れた教えの「この場面では A を B より先に」。場面（when）が合う時だけ。cands：今使える候補（名前を持つ）
export function lessonUseFx(ctx, c, cands) {
  const L = loadLessons();
  if (!L.length || !c) return 0;
  let s = 0;
  L.forEach((l) => {
    if (l.prefer !== c.n || !(cands || []).some((x) => x && x.n === l.over)) return;
    if (l.when === "cheat" && !(ctx && ctx.meta && ctx.meta.usage && ctx.meta.usage.free >= 0.75)) return;
    s += 5;
  });
  return s;
}
