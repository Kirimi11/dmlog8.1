// 担当 a18：「手で処理」の知らせ（a15list）・手で処理の手順だったものの一部を、自動で処理する
//   normA18(t)              … cleanText の中で、読める書き方にそろえる
//                             ・「このタマシードを自分の手札からマナゾーンに置いた時、アンタップする」（邪心臓の魔法陣）
//                             ・「自分の光の呪文を唱える時、」→「唱えた時、」（霊騎ソール・デナン。仮：唱え終わってから引く）
//                             ・「相手クリーチャー1体選びタップする」→「相手のクリーチャーを1体選び、タップする」（ボントボ＆アムベル）
//                             ・「攻撃の終わりに、アンタップする。（各ターン中1回のみ）」（金運メカ マネーキング）
//                             ・「GT」-002・ナ・ハナキ・リー・ガワラ入道の書き方
//                             ・邪爪の魔法陣の「次の中から1回選ぶ」：自分の墓地・自分のマナ・自分のエレメントを選ぶ形に分ける（相手のカードを選ぶ形は手で処理）
//   gsA18(card, self)       … G・ストライクを使った時の手順 [{ text, steps }]
//                             self=true：そのカード自身の「このクリーチャーの「G・ストライク」を使った時」「〜で相手に見せた時」
//                             self=false：バトルゾーンのカードの「自分が「G・ストライク」を使った時」
//   ninjaA18(card, shinobi) … 「自分のシノビの「ニンジャ・ストライク」を使った時、〜」の手順 [{ text, steps }]
//   sealGoneA18(card)       … 「このクリーチャー（タマシード）の封印がすべてなくなった（外れた）時、〜」の手順 [{ text, steps }]（禁断の鼓動は別の処理）
//   manaUntapA18(prev, n)   … 「多色カードがタップしてマナゾーンに置かれた時、それをアンタップする」（ポミリン）：アンタップするカードの id の配列
//   bottomDrawA18(prev, n)  … 「バトルゾーンにあるカードを1枚、自分の山札の一番下に置いた時、カードを1枚引く」（ヤッタレ総長）[{ w, n, steps }]
//   doneA18(card, s)        … a15list.js に残さない文（a18 で自動にした文・ほかの処理ですでに自動の文）。理由の文字か ""
import { parseBody } from "../effects.js";
import { boardCivs as civsOf } from "../deckrules.js"; // 担当 qa6：盤面の文明（ジョー星）

const nk = (s) => String(s || "").normalize("NFKC").replace(/擊/g, "撃");
const flat = (s) => nk(s).replace(/[\s　]/g, "").replace(/。$/, "");
const okSteps = (st) => Array.isArray(st) && st.length > 0 && !JSON.stringify(st).match(/"k":"(?:manual|opp)"|【/);
const safeBody = (t) => {
  try {
    return parseBody(t);
  } catch (e) {
    return [];
  }
};
// カードの行（かっこ書きを除き、空白なし）
const linesOf = (card) => {
  const out = [];
  for (const f of [card, ...((card && card.b) || [])]) {
    if (!f || !f.e) continue;
    let t = nk(f.e);
    for (let k = 0; k < 3; k++) t = t.replace(/\([^()]*\)|（[^（）]*）/g, "");
    for (const l0 of t.split("\n")) {
      const l = l0.replace(/^\s*[■●▶►]\s*/, "").replace(/\s+/g, "");
      if (l) out.push(l);
    }
  }
  return out;
};
const memo = (fn) => {
  const c = new Map();
  return (card, ...a) => {
    if (!card || !card.e) return [];
    const key = [card.e, ...((card.b || []).map((f) => f && f.e)), ...a].join("\u0001");
    if (!c.has(key)) c.set(key, fn(card, ...a));
    return c.get(key);
  };
};

// ---------- 言いかえ ----------
const JASO_RX = /(^|\n)(\s*)このタマシードが出た時、次の中から1回選ぶ。\n\s*[▶►][\uFE0E\uFE0F]?\s*プレイヤー1人の墓地にあるカードを好きな枚数選ぶ。その持ち主は、それらのカードをシャッフルし、山札の下に置く。\n\s*[▶►][\uFE0E\uFE0F]?\s*コスト4以下のエレメントを1つ、またはマナゾーンにあるカードを1枚選び、持ち主の山札の下に置く。そのカードの持ち主は、自身の山札の上から1枚をマナゾーンに置く。/;
export function normA18(t) {
  let s = String(t || "");
  // 邪心臓の魔法陣：手札からマナゾーンに置いた時、このカードをアンタップする（selfManaTrig が読む形）
  s = s.replace(/(^|\n)(\s*)このタマシードを(?:自分の)?手札からマナゾーンに置いた時、アンタップする。?/g, "$1$2このカードを自分の手札からマナゾーンに置いた時、このカードをアンタップする。");
  // 霊騎ソール・デナン：「自分の光の呪文を唱える時、」→ 唱えた時（仮：唱えた呪文の効果のあとで引く）
  s = s.replace(/(^|\n)(\s*)自分の((?:光|水|闇|火|自然)の)呪文を唱える時、/g, "$1$2自分の$3呪文を唱えた時、");
  // ボントボ＆アムベル：「相手クリーチャー1体選びタップする」
  s = s.replace(/相手クリーチャー(\d+)体選びタップする。/g, "相手のクリーチャーを$1体選び、タップする。");
  // 金運メカ マネーキング：「攻撃の終わりに、アンタップする。その後、〜（この効果は、各ターン中1回のみ発動する）」→ 各ターン最初の攻撃の終わり（c.js の【ONCE:atkend】）
  s = s.replace(/(^|\n)(\s*)攻撃の終わりに、アンタップする。(その後、自分の手札をすべてランダムな順番で山札の下に置いてもよい。そうした場合、カードを5枚引く。)/g, "$1$2このクリーチャーの攻撃の終わりに、【ONCE:atkend】このクリーチャーをアンタップする。$3");
  // 「自分の山札の上から1枚を見て、手札に加えるかマナゾーンに置く」（「GT」-002）→ 見て、どちらかを選ぶ形
  s = s.replace(/自分の山札の上から1枚を見て、手札に加えるかマナゾーンに置く。/g, "自分の山札の上から1枚目を見る。そのカードを手札に加えるか、マナゾーンに置く。");
  // 「このクリーチャーが攻撃した時、攻撃の後、このクリーチャーをマナゾーンに置く」（ナ・ハナキ・リー）→ 攻撃の終わりに（仮）
  s = s.replace(/(^|\n)(\s*)このクリーチャーが攻撃(?:した|する)時、攻撃の後、このクリーチャーをマナゾーンに置く。/g, "$1$2このクリーチャーの攻撃の終わりに、このクリーチャーをマナゾーンに置く。");
  // 「このクリーチャーがバトルに負けた時、自分の墓地からタップしてバトルゾーンに出す」（ガワラ入道）→ このクリーチャーを
  s = s.replace(/(このクリーチャーがバトルに負けた時、)自分の墓地からタップしてバトルゾーンに出す。/g, "$1このクリーチャーを自分の墓地からタップしてバトルゾーンに出す。");
  // 12-29：「そのカードの持ち主は」なので、選ぶカードがなければ山札の上からもマナに置かない（そうしたら）
  // 邪爪の魔法陣：プレイヤーとカードの場所ごとの選択肢に分ける（相手のカードを選ぶものは手で処理）
  s = s.replace(JASO_RX, (m0, a, b) =>
    [
      `${a}${b}このタマシードが出た時、次の中から1回選ぶ。`,
      "▶自分の墓地からカードを好きな数選び、山札の下に置く。",
      "▶相手の墓地のカードを好きな数選び、持ち主の山札の下に置く。",
      "▶自分のマナゾーンにあるカードを1枚選び、山札の下に置く。そうしたら、自分の山札の上から1枚をマナゾーンに置く。",
      "▶自分のコスト4以下のエレメントを1つ選び、山札の下に置く。そうしたら、自分の山札の上から1枚をマナゾーンに置く。", // 全カード点検 ga：自分のエレメントも選べる
      "▶相手のコスト4以下のエレメントを1つ選び、持ち主の山札の下に置く。そうしたら、相手は自身の山札の上から1枚をマナゾーンに置く。", // 担当 常在2：持ち主（相手）が山札の上からマナへ
      "▶相手のマナゾーンにあるカードを1枚選び、持ち主の山札の下に置く。そうしたら、相手は自身の山札の上から1枚をマナゾーンに置く。",
    ].join("\n")
  );
  return s;
}

// ---------- G・ストライクを使った時 ----------
const GS_SELF_RX = /^(?:このクリーチャーが出た時、または|この(?:クリーチャー|呪文|カード)(?:を|の))「G・ストライク」(?:能力)?(?:を使った|で相手に見せた)時、(.+)$/;
const GS_ANY_RX = /^自分が「G・ストライク」を使った時、(.+)$/;
const fixGs = (body) => {
  if (/^自分の山札の上から1枚目を表向きにする。それが進化ではないレクスターズなら出してもよい。そうしたら、このクリーチャーをその上に置く。?$/.test(body)) return [{ k: "rev0", word: "レクスターズ", label: "G・ストライク", text: "山札の上から1枚目を表向きにし、進化ではないレクスターズなら出して、このクリーチャーをその上に置く" }]; // 続き12：ミノガミ ＜サガ.Star＞（革命0トリガーと同じ処理）
  // 「〜をマナゾーンに置き、〜してもよい」：全体をしてもよい（仮）
  const st = safeBody(body);
  if (/してもよい。?$/.test(body) && /置き、/.test(body)) return st.map((x, i) => (i ? { ...x, may: false, upTo: false, ifPrev: true } : { ...x, may: true })); // Q&A 40613：両方するか、しないか
  return st;
};
export const gsA18 = memo((card, self) => {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(self ? GS_SELF_RX : GS_ANY_RX);
    if (!m) continue;
    const st = fixGs(m[1]);
    if (okSteps(st)) out.push({ text: l, steps: st });
  }
  return out;
});

// ---------- ニンジャ・ストライクを使った時 ----------
const NINJA_RX = /^自分のシノビの「ニンジャ・ストライク」を使った時、(.+)$/;
export const ninjaA18 = memo((card) => {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(NINJA_RX);
    if (!m) continue;
    const st = safeBody(m[1]);
    if (okSteps(st)) out.push({ text: l, steps: st });
  }
  return out;
});

// ---------- 自分の封印が離れた時（12-25：禁断の邪眼 ドキンダムR） ----------
const SOFF_RX = /^自分の封印が離れた時、(.+)$/; // 「墓地に置かれた（置いた）時」は s1 の見張りが数える
export const sealOffA18 = memo((card) => linesOf(card).flatMap((l) => { const m = l.match(SOFF_RX), st = m && safeBody(m[1]); return st && st.length ? [{ text: l, steps: st }] : []; }));
// 盤面の前と後を比べて、外れた封印のカード1枚につき1回
export const sealOffEffsA18 = (prev, n, ig) => {
  const all = (s) => s.z.battle.flatMap((b) => (s.cards[b] && s.cards[b].seal) || []), now = new Set(all(n)), off = all(prev).filter((x) => !now.has(x) && n.cards[x]);
  return !off.length ? [] : n.z.battle.filter((b) => n.cards[b] && n.cards[b].c && n.cards[b].up !== false && !(n.cards[b].seal || []).length && !ig(n.cards[b])).flatMap((b) => sealOffA18(n.cards[b].c).flatMap((d) => off.map(() => ({ w: b, n: n.cards[b].n, steps: d.steps }))));
};

// ---------- 封印がすべてなくなった時 ----------
const SEAL_RX = /^(?:禁断機動[:：]|禁断解放[:：](?=この鼓動))?この(?:クリーチャー|タマシード|鼓動|Artifact)の封印がすべて(?:なくなった|外れた)時、(.+)$/;
export const sealGoneA18 = memo((card) => {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(SEAL_RX);
    if (!m) continue;
    // 「このタマシードを破壊し、その後、〜」→「このクリーチャーを破壊する。その後、〜」（読める形に）
    const body = m[1].replace(/^このタマシードを破壊し、その後、(.+?)を(\d+)体自分の墓地から出す。?$/, "このクリーチャーを破壊する。その後、自分の墓地から$1を$2体出す。")
      .replace(/^これを墓地に置く。このターン中、次にカードを使う時、そのコストを最大(\d+)少なくしてもよい。.*$/, "このクリーチャーを墓地に置く。このターン、次に使うカードのコストを最大$1少なくしてもよい。"); // 全カード点検 fb：Black Lotus
    // 「このタマシードを破壊し」は強制なので、する／しないを聞かずに進める（auto）
    const st = (safeBody(body) || []).map((y) => (y && y.k === "self" && y.to !== "cast" && !y.may ? { ...y, auto: true } : y));
    if (okSteps(st)) out.push({ text: l, steps: st });
  }
  return out;
});

// ---------- 多色カードがタップしてマナゾーンに置かれた時、それをアンタップする ----------
const POMI_RX = /(?:^|\n)\s*多色カードがタップしてマナゾーンに置かれた時、それをアンタップする/;
const isMulti = (c) => civsOf(c).length > 1; // SoloPlay.jsx がマナに置く時タップするかと同じ見方（ツインパクトは両面の文明）
export function manaUntapA18(prev, n) {
  if (!prev || !n || !n.z || !prev.z) return [];
  const has = n.z.battle.some((b) => {
    const x = n.cards[b];
    return x && x.up !== false && x.c && !(x.seal || []).length && POMI_RX.test(nk(x.c.e));
  });
  if (!has) return [];
  const old = new Set(prev.z.mana);
  return n.z.mana.filter((id) => !old.has(id) && n.cards[id] && n.cards[id].tap && isMulti(n.cards[id].c));
}

// ---------- バトルゾーンにあるカードを自分の山札の一番下に置いた時 ----------
const BOTTOM_RX = /^バトルゾーンにあるカードを1枚、自分の山札の一番下に置いた時、(.+)$/;
const bottomOf = memo((card) => {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(BOTTOM_RX);
    if (!m) continue;
    const st = safeBody(m[1]);
    if (okSteps(st)) out.push({ text: l, steps: st });
  }
  return out;
});
export function bottomDrawA18(prev, n) {
  if (!prev || !n || !n.z || !prev.z) return [];
  const last = n.z.deck.length ? n.z.deck[n.z.deck.length - 1] : null;
  // バトルゾーンから山札の一番下へ動いたカード（一番下の何枚か）
  const wasB = new Set(prev.z.battle);
  const oldDeck = new Set(prev.z.deck);
  const moved = n.z.deck.filter((id) => wasB.has(id) && !oldDeck.has(id) && !n.z.battle.includes(id));
  if (!moved.length || last == null || !moved.includes(last)) return [];
  const out = [];
  for (const b of n.z.battle) {
    const x = n.cards[b];
    if (!x || x.up === false || !x.c || (x.seal || []).length) continue;
    for (const a of bottomOf(x.c)) for (let i = 0; i < moved.length; i++) out.push({ w: b, n: x.n, steps: a.steps });
  }
  return out;
}

// ---------- a15list.js に残さない文 ----------
export function doneA18(card, s) {
  const x = flat(s);
  if (!card) return "";
  const has = (arr) => arr.some((a) => flat(a.text).startsWith(x) || x.startsWith(flat(a.text).slice(0, 20)));
  if (GS_SELF_RX.test(x) && has(gsA18(card, true))) return "a18:gstrike";
  if (GS_ANY_RX.test(x) && has(gsA18(card, false))) return "a18:gstrike";
  if (NINJA_RX.test(x) && has(ninjaA18(card))) return "a18:ninja";
  if (SEAL_RX.test(x) && has(sealGoneA18(card))) return "a18:seal";
  if (BOTTOM_RX.test(x) && has(bottomOf(card))) return "a18:bottom";
  if (/^多色カードがタップしてマナゾーンに置かれた時、それをアンタップする$/.test(x)) return "a18:pomirin";
  if (/^このタマシードを自分の手札からマナゾーンに置いた時、アンタップする$/.test(x)) return "a18:norm";
  if (/^自分の(?:光|水|闇|火|自然)の呪文を唱える時、カードを1枚引いてもよい$/.test(x)) return "a18:norm";
  if (/^相手クリーチャー\d+体選びタップする$/.test(x)) return "a18:norm";
  if (/^攻撃の終わりに、アンタップする$/.test(x) && /マネーキング/.test(card.n || "")) return "a18:norm";
  // ほかの処理ですでに自動のもの（確かめたもの）
  if (/^輪廻∞:このカードの呪文側を、バトルゾーンに置いたまま唱えてもよい$/.test(x)) return "rinne"; // effects.js の rinneOf・SoloPlay.jsx の輪廻∞ボタン
  if (/^禁断解放:この鼓動の封印がすべてなくなった時、クリーチャー側に裏返す$/.test(x) && /禁断解放後⇒/.test(nk(card.e))) return "kndn"; // SoloPlay.jsx の禁断解放（kndn）
  if (/^自分のターン中に、コスト8以上のクリーチャーを召喚した時またはコスト8以上の呪文を唱えた時、/.test(x)) return "c3"; // c3.js の言いかえ（召喚して出た時・呪文を唱えた時）
  // ツインパクトの呪文側（カードデータを直して、呪文として読めるようになった）
  if (/^(?:相手のクリーチャーを1体選び、シールド化する|相手のパワー\d+以下のクリーチャーを1体選び、破壊する|相手のアンタップしているクリーチャーを1体選び、破壊する|自分が勝ったら、カードを1枚引く)$/.test(x) && (card.b || []).some((f) => /呪文/.test(f.t || "") && flat(f.e).includes(x))) return "twinspell";
  return "";
}
