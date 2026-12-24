// 担当 a16：「手で処理」の知らせ（a15）だったものの一部を、自動で処理する
//   normA16(t)            … cleanText の最後で、読める書き方にそろえる
//                           ・返霊N（墓地のカードをN枚山札の下へ置いてもよい。そうした場合 HR 能力）
//                           ・「このクリーチャーをタップして出してもよい」→ 出た時にタップしてもよい（仮：出た時の能力として扱う）
//                           ・「タップされた状態でバトルゾーンに出る」→「タップして出る」（entersTapped・oppTapIn が読める形）
//   perModesA16(body, opts)… effects.js の withModes の最初に呼ぶ。「〜1体（1枚）につき、次のうちいずれか1つを選ぶ」「〜1体につき、次の効果を使ってもよい」
//                           → rep（数えて、その回数くり返す）の手順。数え方は x.by：moved（こうして破壊した・タップした数）か a16（repCntA16）
//   repCntA16(x, s0, countFor) … SoloPlay.jsx の rep の手順で、by "a16" の回数を数える
//   drawA16(card, d)      … 「自分のターン、1枚目のカードを引く時、〜」（ベイB）：自分のターンの1枚目を引いた時の手順 [{ text, steps }]
//   drawFitA16(t, d)      … 引く時の「手で処理」の文 t が、いま引いたカードに当てはまるか（自分のターンの1枚目・はじめて・山札の最後の1枚 など）
//                           d = { myTurn, nth（このターン自分が引いた数。いまのカードを含む）, deck（引く前の山札の枚数） }
//   godLinkA16(card)      … 「このクリーチャーがゴッドとリンクした時、〜」の手順 [{ text, steps }]（G・リンクした時に SoloPlay.jsx が使う）
//   doneA16(card, s)      … a15list.js に残さない文（a16 で自動にした文・ほかの処理ですでに自動の文・デッキを組む時だけのルール）。理由の文字か ""
import { parseBody, countSpec } from "../effects.js";

const nk = (s) => String(s || "").normalize("NFKC").replace(/擊/g, "撃");
const flat = (s) => nk(s).replace(/[\s　]/g, "").replace(/。$/, "");
// 自動にしてよい手順か（手で処理・相手に頼む・中の印が残っていない）
const okSteps = (st) => Array.isArray(st) && st.length > 0 && !JSON.stringify(st).match(/"k":"(?:manual|opp)"|【/);
const safeBody = (t) => {
  try {
    return parseBody(t);
  } catch (e) {
    return [];
  }
};

// ---------- 言いかえ ----------
export function normA16(t) {
  let s = String(t || "");
  // 返霊N：攻撃する時、墓地のカードをN枚、好きな順序で山札の一番下に置いてもよい。そうした場合、HR 能力を使う（地獄返霊と同じ読み方）
  // HR の行が2つ以上あれば、まとめて1つの能力にする
  const hm = s.match(/(?:^|\n)\s*返霊\s*(\d+)\s*(?=\n|$)/);
  if (hm && /(?:^|\n)\s*HR\s*[−\-―ー]/.test(s)) {
    const body = [...s.matchAll(/(?:^|\n)\s*HR\s*[−\-―ー]\s*([^\n]*)/g)].map((m) => m[1].trim().replace(/([^。])$/, "$1。")).join("");
    s = s.replace(/(^|\n)\s*HR\s*[−\-―ー][^\n]*/g, "").replace(/(^|\n)\s*返霊\s*\d+\s*(?=\n|$)/, (m0, a) => a + `このクリーチャーが攻撃する時、自分の墓地からカードを${hm[1]}枚、好きな順序で山札の一番下に置いてもよい。そうした場合、${body}`);
  }
  // 「このクリーチャーを(、)タップして(バトルゾーンに)出してもよい」（その行だけのもの。担当 idle-B：「バトルゾーンにタップして」の順も＝モナオミオ）：出た時に、タップしてもよい（仮）
  s = s.replace(/(^|\n)(\s*)このクリーチャーを、?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?出してもよい。?(?=\n|$)/g, "$1$2このクリーチャーが出た時、このクリーチャーをタップしてもよい。");
  // 「このクリーチャーは、タップされた状態でバトルゾーンに出る」→「タップして出る」
  s = s.replace(/(^|\n)(\s*)このクリーチャーは、?タップされた状態で(?:バトルゾーンに)?出る。?(?=\n|$)/g, "$1$2このクリーチャーはタップしてバトルゾーンに出る。");
  // 「相手クリーチャーはタップされた状態でバトルゾーンに出る」→「相手のクリーチャーは、タップしてバトルゾーンに出る」
  s = s.replace(/(^|\n)(\s*)相手(?:の)?クリーチャーは、?タップされた状態で(?:バトルゾーンに)?出る。?(?=\n|$)/g, "$1$2相手のクリーチャーは、タップしてバトルゾーンに出る。");
  return s;
}

// ---------- 「〜1体（1枚）につき、次のうちいずれか1つを選ぶ」 ----------
let gidA16 = 900000;
const PER_RX = /^(.+?)(?:(\d+)(体|枚|つ))(?:または[^、。]*?\d+(?:体|枚|つ))?につき、次の(?:うち(?:いずれか)?|中から|効果|能力)(?:を)?(?:(\d+|ひと)つ)?[^。]*?(選ぶ|使ってもよい|使う)。$/;
export function perModesA16(body, opts) {
  if (!opts || !opts.length || typeof body !== "string" || !/につき、次の/.test(body)) return null;
  const sents = body.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
  const mi = sents.findIndex((x) => PER_RX.test(x));
  if (mi < 0 || mi !== sents.length - 1) return null;
  const m = sents[mi].match(PER_RX);
  const what = m[1].replace(/^(?:そうしたら|そうした場合|その後)、/, "").trim();
  const head = { k: "rep", g: ++gidA16 };
  if (/^こうして(?:破壊|タップ|捨て|置い|戻し|手札に加え|墓地に置い)/.test(what)) {
    if (!sents.slice(0, mi).length) return null; // 「こうして〜した」の前の文がないものは読まない
    Object.assign(head, { by: "moved", arg: "1", text: `${what}${m[2]}${m[3]}につき1回` });
  } else if (/^この(?:クリーチャー|カード)の下に(?:重ねた|ある)カード$/.test(what)) {
    Object.assign(head, { by: "a16", under: true, arg: "", text: `${what}${m[2]}${m[3]}につき1回` });
  } else {
    const sp = countSpec(what, "me");
    if (!sp || /相手/.test(what)) return null; // 相手のカードは一人回しで数えられないので読まない
    Object.assign(head, { by: "a16", spec: sp, arg: "", text: `${what}${m[2]}${m[3]}につき1回` });
  }
  const pre = sents.slice(0, mi).join("");
  const preSt = pre ? safeBody(pre) : [];
  if (pre && !okSteps(preSt)) return null;
  // 選択肢の中の読めない所は、その選択肢を選んだ時に「手で処理」（どれか1つは自動で処理できるものだけ）
  const options = opts.map((o) => {
    const st = safeBody(o);
    return { text: o, steps: st.length && !/【/.test(JSON.stringify(st)) ? st : [{ k: "manual", text: o }] };
  });
  if (!options.some((o) => okSteps(o.steps))) return null;
  let rest;
  if (m[5] === "選ぶ") rest = [{ k: "modes", n: 1, rep: false, text: sents[mi].replace(/^.*?につき、/, ""), options, rg: head.g }];
  else if (options.length === 1 && okSteps(options[0].steps)) rest = options[0].steps.map((y) => ({ ...y, rg: head.g }));
  else return null;
  return [...preSt, head, ...rest];
}
// rep の by "a16" の回数（countFor は SoloPlay.jsx の数え方）
export function repCntA16(x, s0, countFor) {
  if (!x || !s0) return 0;
  if (x.under) {
    const c = s0.cards && s0.cards[x.src];
    return c ? (c.under || []).length : 0;
  }
  if (x.spec && typeof countFor === "function") {
    try {
      return countFor(x.spec, s0).n || 0;
    } catch (e) {
      return 0;
    }
  }
  return 0;
}

// ---------- 引く時 ----------
// カードの行（かっこ書きを除き、空白なし）
const linesOf = (card) => {
  const out = [];
  for (const f of [card, ...((card && card.b) || [])]) {
    if (!f || !f.e) continue;
    let t = nk(f.e);
    for (let k = 0; k < 3; k++) t = t.replace(/\([^()]*\)|（[^（）]*）/g, "");
    for (const l0 of t.split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "");
      if (l) out.push(l);
    }
  }
  return out;
};
const DRAW1_RX = /^自分のターン(?:中)?、1枚目のカードを引く時、(.+)$/;
const drawCache = new Map();
export function drawA16(card, d = {}) {
  if (!card || !card.e || !d.myTurn || d.nth !== 1) return [];
  const key = card.e;
  if (!drawCache.has(key)) {
    const out = [];
    for (const l of linesOf(card)) {
      const m = l.match(DRAW1_RX);
      if (!m || /かわりに/.test(m[1])) continue;
      const st = safeBody(m[1]);
      if (okSteps(st)) out.push({ text: l, steps: st });
    }
    drawCache.set(key, out);
  }
  return drawCache.get(key);
}
// 引く時の「手で処理」の文が、いま引いたカードに当てはまるか
export function drawFitA16(t, d) {
  if (!d) return true;
  const s = flat(t);
  if (/自分のターン(?:中)?、1枚目のカードを引く時|自分のターンの最初(?:の1枚|のドロー)/.test(s)) return !!d.myTurn && d.nth === 1;
  if (/(?:はじめて|初めて)カードを引く時|1枚目のカードを引く時/.test(s)) return d.nth === 1;
  if (/山札の最後の1枚を引く時/.test(s)) return d.deck === 1;
  if (/引く時、自分の山札にカードがなければ/.test(s)) return false; // 山札があるので引けている
  const m = s.match(/引く時、自分の山札が(\d+)枚以下なら/);
  if (m) return d.deck != null && d.deck <= +m[1];
  if (/自分のターン(?:中)?(?:に)?、[^。]*引(?:く|いた)時/.test(s) && /^自分のターン/.test(s)) return !!d.myTurn;
  if (/^相手のターン(?:中)?(?:に)?、[^。]*引(?:く|いた)時/.test(s)) return !d.myTurn;
  return true;
}

// ---------- ゴッドとリンクした時 ----------
const GOD_RX = /^(?:このクリーチャー[がを](?:バトルゾーンに)?出(?:た|した)時、?または、?)?このクリーチャーが(?:ゴッドと)?リンクした時、(.+)$/; // 並列 G：「このクリーチャーがリンクした時」（罪神イザナ）も
const godCache = new Map();
export function godLinkA16(card) {
  if (!card || !card.e) return [];
  if (godCache.has(card.e)) return godCache.get(card.e);
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(GOD_RX);
    if (!m) continue;
    // 担当 tail1：「相手にバトルゾーンにある自分自身のクリーチャーを1体選ばせ、持ち主の手札に戻してもよい」（神帝アナ）→ 戻させるかを選んでから、相手が選んで戻す
    const may = /選ばせ、持ち主の手札に戻してもよい。?$/.test(m[1]);
    const st0 = safeBody(m[1].replace(/^そのターン中、このクリーチャーのパワーは\+(\d+)され、シールドをさらにもう1枚ブレイクする。?$/, "このターン、このクリーチャーのパワーを+$1し、シールドをさらに1枚ブレイクする。") /* 12-24 tsweep：神王オセロー */.replace(/^相手の山札の上から(\d+)枚を墓地に置かせてもよい。?$/, "相手は自身の山札の上から$1枚を墓地に置いてもよい。") // 464：堕天左神エレクトラグライド
      .replace(/^相手にバトルゾーンにある自分自身のクリーチャーを1体選ばせ、持ち主の手札に戻してもよい。?$/, "相手は自身のクリーチャーを1体選び、持ち主の手札に戻す。"));
    const st = may && st0.length === 1 ? [{ ...st0[0], may: true }] : st0;
    if (okSteps(st)) out.push({ text: l, steps: st });
  }
  godCache.set(card.e, out);
  return out;
}

// ---------- a15list.js に残さない文 ----------
// 「〜時、」の頭（ラベルを除く）
export function doneA16(card, s) {
  const x = flat(s);
  if (!card) return "";
  // a16 で自動にしたもの
  if (DRAW1_RX.test(x) && drawA16(card, { myTurn: true, nth: 1 }).some((a) => flat(a.text).startsWith(x))) return "a16:draw";
  if (GOD_RX.test(x) && godLinkA16(card).some((a) => flat(a.text).startsWith(x))) return "a16:godlink";
  if (/^このクリーチャーを、?タップして(?:バトルゾーンに)?出してもよい$/.test(x)) return "a16:tapin";
  if (/^このクリーチャーは、?タップされた状態で(?:バトルゾーンに)?出る$|^相手(?:の)?クリーチャーは、?タップされた状態で(?:バトルゾーンに)?出る$/.test(x)) return "a16:tapin";
  if (/^HR[−\-―ー]/.test(x) && /(?:^|\n)\s*返霊\s*\d+\s*(?:[(（]|\n|$)/.test(nk(card.e))) return "a16:henrei";
  // ほかの処理（src/fx/c5.js の oppShieldLeftC5・allyBrkC5）で自動になっているもの
  if (/^相手のシールドが離れた時、/.test(x) || /^自分のクリーチャーが(?:相手の)?シールドをブレイクした時、/.test(x)) {
    const body = x.replace(/^[^、]*時、(?:自分は、?)?/, "");
    if (!/その|それ/.test(body) && okSteps(safeBody(body))) return "c5";
  }
  // デッキを組む時だけのルール（対戦中にすることはない）
  if (/超GRに入れることができる$|デッキの枚数を\d+枚増やしてゲームを開始する$/.test(x)) return "deckrule";
  return "";
}
