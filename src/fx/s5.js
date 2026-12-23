// 担当 s5：まだ読めていなかった「〜時、」「ターンのはじめ／終わりに」などのきっかけ（wave2 の W2）
//   normS5(t)                 … 書き方をそろえて、すでに読めるきっかけにする（effects.js の cleanText から呼ぶ）
//   s5Watchers(card)          … カードの文から { ev, side, ph, zone, f, other, selfOnly, once, turn, steps, text } を読む（s1Watchers と同じ形）
//   s5Hits(prev, n, ctx)      … 自分の盤面の変化（進化・はじめてタップ・破壊された時・このターンの記録）
//   s5Turn(s0, ph, ctx)       … ターンのはじめ／終わり（墓地・表向きのシールド・手札にある時も）。予約した「そのターンの終わりに」も
//   s5Atk(s0, ev, info, ctx)  … 攻撃・ブロック・攻撃された時・ブロックされなかった時
//   s5OppHits(s0, a, b, mv, ctx) … 対戦：相手がマナに置いた時・S・トリガーを使った時・召喚以外で出した時など（相手の盤面の変化とログから）
//   s5Use(s0, info, ctx)      … 自分・相手が呪文を唱えた（カードを使った）時
// 本文が読めない能力は { k: "manual" } にして、誘発したことだけは知らせる（手で処理）
import { modesA15 } from "./a15.js"; // 担当 a15
import { parseBody, parseFilter, matchFilter, cleanText, parseFace, trigKindsS1, leaveWatchers, oppAtkC4, allyAtkC4 } from "../effects.js";
import { s1Watchers, pfxStepsS1 } from "./s1.js";
import { oppEnterC4Run } from "./c4.js";
import { redirS2 } from "./s2.js"; // 手が空いた時の点検 A

const isCr = (c) => !!c && [c, ...(c.b || [])].some((f) => /クリーチャー/.test((f && f.t) || ""));
const isEvo = (c) => !!c && /進化/.test(c.t || "");
const fOk = (f, c) => !f || !Object.keys(f).length || (!f.loose && !!c && matchFilter(f, c));
const NUM = (x) => (x == null ? null : /^[0-9]+$/.test(x) ? +x : x === "一" ? 1 : x === "二" ? 2 : null);

// ---------- 書き方をそろえる（cleanText から） ----------
const ATK2 = { 攻撃した: "このクリーチャーが攻撃する時", 攻撃する: "このクリーチャーが攻撃する時", ブロックした: "このクリーチャーがブロックした時", ブロックする: "このクリーチャーがブロックした時", 攻撃された: "このクリーチャーが攻撃された時", 相手に選ばれた: "相手がこのクリーチャーを選んだ時", 相手によって選ばれた: "相手がこのクリーチャーを選んだ時" };
const ATK2_RE = /^((?:[^:：、。]{1,10}[:：−\-―]\s*)?)このクリーチャーが(攻撃した|攻撃する|ブロックした|ブロックする|攻撃された)時または、?(?:このクリーチャーが)?(攻撃した|攻撃する|ブロックした|ブロックする|攻撃された|相手に選ばれた|相手によって選ばれた)時、(.+)$/;
export function normS5(t) {
  let s = String(t || "");
  // 担当 常在2：「自分のターンの終わりに、（条件）、このクリーチャーを自分の墓地から手札に戻す」（デミブラム・ストーカー）→ 墓地にある時の能力
  s = s.replace(/(^|\n)((?:自分の|相手の|各)ターンの終わりに、)([^\n。]*?(?:たら|れば|なら)、)このクリーチャーを自分の墓地から手札に戻す。/g, "$1このクリーチャーが自分の墓地にあれば、$2$3このクリーチャーを手札に戻す。");
  // 中途半端の点検 27：「このクリーチャーがバトルゾーンにある間、相手が「S・トリガー」を使ったとき、」（エンペラー・アクア）
  s = s.replace(/(^|\n)このクリーチャーがバトルゾーンにある間、相手が「S・トリガー」を使った(?:とき|時)、/g, "$1相手が「S・トリガー」を使った時、");
  // 打ちまちがい（攻擊）・ひらがな（バトルゾーンにでた時）
  s = s.replace(/攻擊/g, "攻撃").replace(/バトルゾーンにでた時/g, "バトルゾーンに出た時");
  // 「このクリーチャー（他のクリーチャー）がアンタップする時」＝アンタップした時（s1 の untap）
  s = s.replace(/(^|\n)(?:バトルゾーンにある)?(このクリーチャー|他のクリーチャー)がアンタップする時、/g, "$1$2がアンタップした時、");
  // 「（自分の）ターンのはじめにアンタップする時、このクリーチャーはアンタップしない」（noStartUntap が読む形に）
  s = s.replace(/(^|\n)(?:自分の)?ターンのはじめにアンタップする時、このクリーチャーはアンタップ(?:しない|されない)。/g, "$1このクリーチャーは、自分のターンのはじめにアンタップしない。");
  // 「このクリーチャーが攻撃またはブロックする時、〜」→ 2つの行に（攻撃する時・ブロックした時）
  s = s.replace(/(^|\n)((?:[^:：、。\n]{1,10}[:：−\-―]\s*)?)このクリーチャーが攻撃またはブロックする時、([^\n]+)/g, "$1$2このクリーチャーが攻撃する時、$3\n$2このクリーチャーがブロックした時、$3");
  // 「このクリーチャーが攻撃した時または攻撃された時、〜」「攻撃された時または相手に選ばれた時」→ 2つの行に
  s = s
    .split("\n")
    .map((l) => {
      const m = l.match(ATK2_RE);
      if (!m) return l;
      return `${m[1]}${ATK2[m[2]]}、${m[4]}\n${m[1]}${ATK2[m[3]]}、${m[4]}`;
    })
    .join("\n");
  // 「このクリーチャーが相手を攻撃してブロックされなかった時」
  s = s.replace(/(^|\n)このクリーチャーが相手を攻撃して、?ブロックされなかった時、/g, "$1このクリーチャーが相手プレイヤーを攻撃してブロックされなかった時、");
  // 「各ターン、自分が2枚目のカードを引いた時」（s1 の draw）
  s = s.replace(/(^|\n)各ターン、自分が([0-9]+)枚目のカードを引いた時、/g, "$1自分が各ターン$2枚目のカードを引いた時、");
  // 「相手がカードを引く時、それと同じ枚数のカードを引いてもよい」：1枚引くたびに1枚（s1 の odraw）
  s = s.replace(/(^|\n)相手がカードを引く時、それと同じ枚数のカードを引いてもよい。/g, "$1相手がカードを引いた時、カードを1枚引いてもよい。");
  // 「相手のクリーチャーがこのクリーチャーに破壊された時」＝このクリーチャーがバトルに勝った時（仮）
  s = s.replace(/(^|\n)相手のクリーチャーがこのクリーチャーに破壊された時、/g, "$1このクリーチャーがバトルに勝った時、");
  // 「このクリーチャーが、このクリーチャーよりパワーの大きいクリーチャーとのバトルに負けた時」（負けるのはパワーが小さい時なので、バトルに負けた時と同じ（仮））
  s = s.replace(/(^|\n)このクリーチャーが、?このクリーチャーよりパワーの大きいクリーチャーとのバトルに負けた時、/g, "$1このクリーチャーがバトルに負けた時、");
  // 「相手が（バトルゾーンに）クリーチャーを出した時」＝相手のクリーチャーが出た時（TRIG の oppenter）
  s = s.replace(/(^|\n)相手が、?(?:バトルゾーンに)?(?:自身の)?クリーチャーを(?:バトルゾーンに)?出した時、/g, "$1相手のクリーチャーが出た時、");
  // 「自分の〜が攻撃した時」＝攻撃する時（このクリーチャー以外）
  s = s.replace(/(^|\n)自分の([^、。\n]{1,20}?)が攻撃した時、/g, (m0, a, w) => (/この|その|相手/.test(w) ? m0 : `${a}自分の${w}が攻撃する時、`));
  // 並列 D：《神帝アージュ》「このクリーチャーが他のゴッド3体とリンクしていて、このクリーチャーが攻撃またはブロックする時、このクリーチャーをアンタップしてもよい」→ 攻撃する時・ブロックした時の2つの行に
  s = s.replace(/(^|\n)このクリーチャーが他のゴッド(\d+)体とリンクしていて、このクリーチャーが攻撃またはブロックする時、このクリーチャーをアンタップしてもよい。/g, "$1このクリーチャーが攻撃する時、このクリーチャーが他のゴッド$2体とリンクしていれば、このクリーチャーをアンタップしてもよい。\nこのクリーチャーがブロックした時、このクリーチャーが他のゴッド$2体とリンクしていれば、このクリーチャーをアンタップしてもよい。");
  // 並列 D：《最終章 カツエンド》《絶頂神話 カツムゲン》「クライマックス・ドロン・ゴー：自分の、コスト7以上の〜が破壊された時」（「自分の、」の読点を外す）
  s = s.replace(/(^|\n)((?:クライマックス・)?ドロン・ゴー\s*[:：]\s*)自分の、(?=[^\n、]{1,30}?が破壊された時、このクリーチャーを自分の手札から)/g, "$1$2自分の");
  // 並列 D：《ザビメテウス・武者・BLACK》「エイリアンが攻撃する時、〜」＝自分のエイリアン（相手のエイリアンの攻撃は読まない（仮））
  s = s.replace(/(^|\n)エイリアンが攻撃する時、/g, "$1自分のエイリアンが攻撃する時、");
  // 「相手のカードがシールドゾーンに加えられた時またはシールドゾーンを離れた時、〜」→ s1 の oshput・oshleave
  s = s.replace(/(^|\n)相手のカードがシールドゾーンに加えられた時またはシールドゾーンを離れた時、([^\n]+)/g, "$1カードが相手のシールドゾーンに置かれた時、$2\nカードが相手のシールドゾーンを離れた時、$2");
  // 「このクリーチャーが破壊される時（バトルゾーンを離れる時）、〜」：置換でなく、このクリーチャーのことを言わない本文は「破壊された（離れた）時」として使う（仮）
  s = s.replace(/(^|\n)このクリーチャーが(破壊される|バトルゾーンを離れる)時、([^\n]+)/g, (m0, a, w, b) => (/かわり|この|その|それ|裏向き|下に|手札に戻|墓地に置かれ|選ぶ|好きな|一番上/.test(b) ? m0 : `${a}このクリーチャーが${w === "破壊される" ? "破壊された" : "バトルゾーンを離れた"}時、${b}`));
  return s;
}

// ---------- ほかで読んでいる書き方か ----------
const doneCache = new Map();
function handledElsewhere(l, card) {
  const key = l;
  if (doneCache.has(key)) return doneCache.get(key);
  let r = /^このクリーチャー(?:が攻撃をブロックした時|の攻撃がブロックされた場合)、バトルは行われない/.test(l); if (/^自分のビークル・ビーがブロックされた時、バトルの後、ブロックしたクリーチャーを破壊する/.test(l)) r = true; // 続き16：肝っ玉メリー（SoloPlay の atkres）
 if (/^自分のターンに1枚目のカードを引く時、かわりに自分の山札を見てもよい/.test(l)) r = true; // 続き16：サイバー・O・ホーリー（SoloPlay の drawNowRef）
 if (/^自分のクリーチャーがブロックされた時、その攻撃を中止してもよい。そうした場合、バトルは行われない/.test(l)) r = true; // 続き16：アムシオン（SoloPlay の vsAttack の nbbo） // 続き14：SoloPlay の vsBattle（チーキ・クーレ・ピーカプ・リザード・チョイヤ）
  // 「自分の〜が破壊された時」（leaveWatchers）・「相手のクリーチャーが攻撃する時」（oppAtkC4）・「自分の〜が攻撃する時」（allyAtkC4）
  for (const fn of [s1Watchers, leaveWatchers, oppAtkC4, allyAtkC4]) {
    if (r) break;
    try {
      const o = fn({ n: "", t: "クリーチャー", e: l });
      if (Array.isArray(o) ? o.length : o) r = true;
    } catch {
      /* 読めない */
    }
  }
  for (const k of trigKindsS1()) {
    if (r) break;
    try {
      const o = parseFace(l, k);
      if (o && o.steps && o.steps.length && o.abil.some((a) => l.includes(a.text.split("\n")[0].slice(0, 12)))) r = true;
    } catch {
      /* 読めない */
    }
  }
  void card;
  doneCache.set(key, r);
  return r;
}

// ---------- 本文を手順に ----------
function bodySteps(body, o = {}) {
  let b = String(body || "").trim();
  if (o.each) b = b.replace(/^そのプレイヤーは、?(?:自分自身の|自身の)?/, "").replace(/そのプレイヤー/g, "自分");
  b = b.replace(/^自分は、?/, "");
  // 「破壊する」「アンタップする」だけの文は、このクリーチャーのこと
  if (/^(?:破壊する|マナゾーンに置く|手札に戻す|アンタップする|タップする)/.test(b)) b = "このクリーチャーを" + b;
  // 続き15：ルナ・フォートレス（マナをタップした2枚につき、自分のクリーチャー1体をアンタップ）
  if (/^(?:カードをアンタップした時、)?自分自身のマナゾーンのカードを好きな枚数タップしてもよい。このようにしてタップしたカード2枚につき、バトルゾーンにある自分自身のクリーチャー1体をアンタップする。?$/.test(b))
    return [{ k: "pick", from: "mana", n: 99, upTo: true, may: true, to: "tap", tapf: "untapped", f: {}, cond: "タップするマナゾーンのカード（2枚につきクリーチャー1体をアンタップ）" }, { k: "pick", from: "battle", n: 1, nMoved: 0.5, upTo: false, may: false, to: "untap", tapf: "tapped", f: { type: "クリーチャー" }, cond: "アンタップする自分のクリーチャー", ifPrev: true }];
  let st = [];
  try {
    st = parseBody(b);
  } catch {
    st = [];
  }
  // 続き13：選んだクリーチャー・表向きにしたカードを指す「その」「それ」は、出来事のカードではない（時空の禁断 レッドゾーンX）
  const refB = b.replace(/(選(?:ぶ|び|んで)[^。]*。(?:この(?:ターン)?、)?)そのクリーチャー/g, "$1").replace(/(表向きにする。)それ(?:が|は)/g, "$1").replace(/(バトルゾーンに出す。(?:その|この)ターン、)そのクリーチャー/g, "$1").replace(/(マナゾーンに置(?:く|いてもよい)。)それ(?:が|は)/g, "$1").replace(/それ以外なら/g, "");
  if (!st.length || (o.noThat && /それ|その(?:カード|クリーチャー|呪文)/.test(refB))) st = [{ k: "manual", text: b }];
  return st;
}
const man = (text) => [{ k: "manual", text }];

// ---------- きっかけの読み取り ----------
const PFX_FREE = /^(?:覚醒|龍解|WS|MM|AC|SF|TR|ループ覚醒|罠金乱舞)\s*[:：−\-―]\s*/;
const PFX_COND = /^((?:龍)?マナ武装\s*\d+|バラバラエティ\s*\d+|ラビリンス(?:・マジック)?|レインボーナス|シビルカウント\s*\d+|革命\s*\d+|サイキック・チャンス|アッパー・ゴー|ファイナル・ドロン|灼熱ドロン・ゴー|クライマックス・ドロン・ゴー|P'S\s*ドロン・ゴー|バイオ・K|メテオバーン(?:覚醒)?|覚醒リンク|P'S覚醒リンク|GP覚醒リンク|V覚醒リンク|合体龍解|スーパー龍解|幸せスイッチ|<鬼タイム>|罪・無月の∞罪|ミノまじかる|SV)\s*[:：−\-―]?\s*/;
const ONCE = /^(各ターンに[1一]度、|各ターン、?(?:はじめて|初めて)、?|各ターンはじめて、|自分のターンに[1一]度、|自分のターン中、?(?:そのターン)?(?:はじめて|初めて)、?|相手のターン中にはじめて、)/;
const TURN = /^(自分のターン(?:中)?(?:に)?、|相手のターン(?:中)?(?:に)?、)/;

// 墓地・シールド・手札にある時に働く（行の頭・本文の頭）
const ZPRE = [
  [/^(?:このカードが自分のシールドゾーンに表向きであれば|この(?:クリーチャー|カード)が表向きで自分のシールドゾーンにあれば)、/, "shield"],
  [/^(?:これ|この(?:クリーチャー|カード))が自分の墓地にあれば、/, "grave"],
  [/^(?:この(?:カード|フィールド|クリーチャー))が自分の手札にあれば、/, "hand"],
  [/^このクリーチャーがバトルゾーンにあれば、/, "battle"],
];
const ZBODY = [
  [/^(?:これ|このクリーチャー)が自分の墓地にあ(?:れば、|り、)/, "grave"],
  [/^このクリーチャーが表向きで自分のシールドゾーンにあれば、/, "shield"],
  [/^この(?:カード|フィールド)が自分の手札にあ(?:れば、|り、)/, "hand"],
  [/^このクリーチャーがバトルゾーンにあれば、/, "battle"],
];
// ターンのはじめ・終わり
const PH_RE = /^(?:(自分の|相手の|各プレイヤーの|各)(最初の)?)?ターン(?:の)?(はじめ|終わり|最初)に、?|^(自分の)ターン終了時、|^各プレイヤーは、?(?:自分自身の|自身の|自分の)ターンのはじめに、?/;
// このターンの記録（「自分のターン中に〜ていなければ、そのターンの終わりに」）
const STAT = [
  [/^カードを1枚も自分のマナゾーンに置いていなければ$/, () => ({ k: "manaIn", zero: true })],
  [/^自分のマナゾーンからカードが1枚でも離れていれば$/, () => ({ k: "manaOut" })],
  [/^自分の(.{1,20}?)(?:か|または)(.{1,20}?)をバトルゾーンに出していなければ$/, (m) => ({ k: "enter", zero: true, fs: [parseFilter(m[1]), parseFilter(m[2])] })],
  [/^自分の(.{1,20}?)をバトルゾーンに出していなければ$/, (m) => ({ k: "enter", zero: true, fs: [parseFilter(m[1])] })],
  [/^自分の(.{1,20}?)が破壊されていれば$/, (m) => ({ k: "destroyed", fs: [parseFilter(m[1])] })],
  [/^自分のシールドが墓地に置かれていた場合$/, () => ({ k: "shGrave" })],
  [/^カードがどこからでも自分の墓地に置かれていれば$/, () => ({ k: "graveIn" })], // 続き15：邪幽 ジャジーガイスト
  [/^(.{1,20}?)が自分のシールドゾーンから墓地に置かれていた場合$/, (m) => ({ k: "shGraveF", fs: [parseFilter(m[1])] })], // 548：結納の堕天ノシーレ
];

// 「〜「ブロッカー」を与え（得）、（それらを）自分のターンの終わりにアンタップする」
function endUntap(l) {
  const m = l.match(/^(.*?)(?:に「ブロッカー」を与え|は(?:すべて)?「ブロッカー」を得|は離れず|に「ブロッカー」を与え)、(?:それらを)?(?:自分の)?ターンの終わりにアンタップ(?:する|される)。?$/) || l.match(/^(.*?)(?:に「ブロッカー」を与え|は(?:すべて)?「ブロッカー」を得)、すべてのバトルに勝ち、(?:自分の)?ターンの終わりにアンタップ(?:する|される)。?$/);
  const m2 = !m && l.match(/^(.*?)は、?リンクしている時「[^」]+」を得、自分のターンの終わりにアンタップされる。?$/);
  // 中途半端の点検 27：「これをクロスしたクリーチャーは、自分のターンの終わりにアンタップされる」（天扇 ハタフリ・ハフリーズ）
  if (!m && !m2 && /^これをクロスしたクリーチャーは、?自分のターンの終わりにアンタップされる。?$/.test(l)) return { ev: "turn", ph: "end", side: "me", text: l, steps: [{ k: "tapself", tap: false, may: false, cross: true, text: "これをクロスしたクリーチャーをアンタップする" }] };
  const m3 = !m && !m2 && l.match(/^このクリーチャーがリンクしている間、[^。]*、自分のターンの終わりにアンタップする。?$/);
  if (m2 || m3) return { ev: "turn", ph: "end", side: "me", text: l, steps: [{ k: "if", c: { linked: true, neg: false }, text: "このクリーチャーがリンクしていれば", g: 97960 }, { k: "tapself", tap: false, may: false, ig: 97960 }] }; // 続き13：超絶神ゼン・ブラッディ・バレンタイン（c.linked）
  if (!m) return null;
  let who = m[1];
  let cond = "";
  const cm = who.match(/^(.+?(?:あれば|なら|多ければ))、(.+)$/);
  if (cm) (cond = cm[1]), (who = cm[2]);
  let body;
  if (/^このクリーチャー/.test(who)) body = "このクリーチャーをアンタップする。";
  else {
    const w = who.replace(/^自分の/, "").replace(/すべて$/, "").replace(/(?:はすべて|すべて)$/, "");
    if (/^(?:他の)?クリーチャー$/.test(w)) body = `自分の${w}をすべてアンタップする。`;
    else {
      const f = /^VICを持つクリーチャー$/.test(w) ? { type: "クリーチャー", rarity: "VIC" } : parseFilter(w); // 続き15：巡霊者スーパー・ウイニング・スター（VIC はレアリティ）
      if (f.rarity) return { ev: "turn", ph: "end", side: "me", text: l, steps: [{ k: "tapall", zone: "battle", f, cond: w, tap: false, may: false }] };
      if (f.loose) return { ev: "turn", ph: "end", side: "me", text: l, steps: man(`${who}を自分のターンの終わりにアンタップする`) };
      body = `自分の${w}をすべてアンタップする。`;
    }
  }
  return { ev: "turn", ph: "end", side: "me", text: l, steps: bodySteps((cond ? cond + "、" : "") + body) };
}

// ターンの行（PH_RE の後ろ）
function turnLine(l, pre, zone0) {
  const pm = l.match(PH_RE);
  if (!pm) return null;
  let side;
  let ph;
  if (pm[4]) (side = "me"), (ph = "end");
  else if (/^各プレイヤーは/.test(pm[0])) (side = "each"), (ph = "start");
  else {
    ph = pm[3] === "終わり" ? "end" : "start";
    side = pm[1] === "自分の" ? "me" : pm[1] === "相手の" ? "opp" : pm[1] ? "each" : ph === "start" ? "me" : "each";
  }
  const first = !!pm[2] || pm[3] === "最初";
  let body = l.slice(pm[0].length);
  let zone = zone0;
  for (const [re, z] of ZBODY) {
    const m = body.match(re);
    if (!m) continue;
    zone = z;
    body = body.slice(m[0].length);
    // 「墓地にあり、〜あれば」：条件の続き
    break;
  }
  // 「（ターンのはじめに）カードを引く時、〜」
  const dm = body.match(/^(?:カードを(?:[0-9]+枚)?)?引く時、(.+)$/);
  let steps;
  if (dm) steps = drawX(dm[1]);
  else if (/^(?:この|その)(?:クリーチャー|カード)をアンタップする時/.test(body) || /^カードをアンタップした時/.test(body) && !/^カードをアンタップした時、自分自身のマナゾーンのカードを好きな枚数タップしてもよい。/.test(body) /* 続き15：ルナ・フォートレス */ || /そのクリーチャー(?:と|を)このクリーチャー|裏返しリンク|リンクさせる/.test(body)) steps = man(body);
  else steps = bodySteps(body, { each: side === "each", noThat: true });
  if (pre) steps = pfxStepsS1(pre, body, (t) => bodySteps(t, { each: side === "each", noThat: true })) || man(`${pre}：条件を満たしていれば、${body}`); // 本文に条件があるキーワードは自動で（pfxStepsS1）
  return { ev: "turn", ph, side, zone: zone || null, first, steps };
}
// 「N枚まで余分に引く」「もう1枚余分に引いてもよい」
function drawX(b) {
  let m;
  if ((m = b.match(/^([0-9]+)枚まで余分に引く。?$/))) return [{ k: "draw", n: +m[1], may: true, upTo: true }];
  if ((m = b.match(/^(?:もう)?([0-9]+)枚(?:余分に)?引いてもよい。?$/))) return [{ k: "draw", n: +m[1], may: true, upTo: false }];
  if ((m = b.match(/^(?:もう)?([0-9]+)枚余分に引く。?$/))) return [{ k: "draw", n: +m[1], may: false, upTo: false }];
  return bodySteps(b, { noThat: true });
}

// 出来事の頭（行の頭から）。→ { ev, ... }
const HEADS = [
  // ---- 進化 ----
  [/^自分の進化クリーチャーを他のクリーチャーの上に置いた時/, () => ({ ev: "evo" })],
  [/^このクリーチャーを、?(?:進化ではないクリーチャー|他のクリーチャー)の上に(?:置いた|重ねた)時/, (m) => ({ ev: "evo", selfOnly: true, nonEvo: /進化ではない/.test(m[0]) })],
  [/^(自分の)?他の(.{1,30}?)が進化した時/, (m) => ({ ev: "evolved", what: m[2], mine: !!m[1] })],
  // ---- はじめてタップした時（各ターン） ----
  [/^各ターン、このクリーチャーがはじめて(または2度目に)?タップした時/, (m) => ({ ev: "tapn", selfOnly: true, max: m[1] ? 2 : 1 })],
  [/^このクリーチャーが、?自分のターン中はじめてタップされた時/, () => ({ ev: "tapn", selfOnly: true, max: 1, myTurn: true })],
  [/^これを装備したクリーチャーが各ターンはじめてタップした時/, () => ({ ev: "tapn", equip: true, max: 1 })],
  // ---- 破壊された時 ----
  // 中途半端の点検 29：《マイケル・ギャンドル》「自分の魔導具が、破壊された時またはクリーチャーの下から自分の墓地に置かれた時」
  [/^自分の(.{1,20}?)が、?破壊された時またはクリーチャーの下から自分の墓地に置かれた時/, (m) => ({ ev: "destroyed", what: m[1], alsoUnder: true })],
  // 中途半端の点検 29：《ヤッタレ総長》「バトルゾーンにあるカードを1枚、自分の山札の一番下に置いた時」
  [/^バトルゾーンにあるカードを1枚、自分の山札の一番下に置いた時/, () => ({ ev: "b2db" })],
  // 中途半端の点検 29：《神聖の精霊アルカ・キッド》「自分が名前に《〜》とある呪文を唱えた時」
  [/^自分が名前に《([^》]+)》とある呪文を唱えた時/, (m) => ({ ev: "use", who: "me", spell: true, nameHas: m[1] })],
  // 中途半端の点検 29：《回転者 シャッセロアー》「「ビビッドロー」能力を使って召喚した（唱えた）時」
  [/^自分のクリーチャーを「([^」]+)」能力を使って召喚した時/, (m) => ({ ev: "use", who: "me", sumVia: m[1] })],
  [/^自分の呪文を「([^」]+)」能力を使って唱えた時/, (m) => ({ ev: "use", who: "me", spell: true, via: m[1] })],
  // 中途半端の点検 29：《龍装艦 チェンジザ》「（各ターン、はじめて）自分の手札からコスト5以下の呪文を捨てた時」（「はじめて」は ONCE で取ったあと）
  [/^自分の手札からコスト(\d+)以下の呪文を捨てた時/, (m) => ({ ev: "disc", spellMax: +m[1] })],
  // 中途半端の点検 29：《否男》「いずれかの墓地にカードが置かれた時」（自分の墓地を見る。同じターンに何度も同じ効果なので、ターンに1度）
  [/^いずれかの墓地にカードが置かれた時/, () => ({ ev: "gin" })],
  // 手が空いた時の点検 3：《最高学府 インテリエイル》「山札以外のゾーンから自分の手札に呪文が加えられた時、それをコストを支払わずに唱えてもよい」
  [/^山札以外のゾーンから自分の手札に呪文が加えられた時/, () => ({ ev: "nd2h", spell: true })],
  // 手が空いた時の点検 3：《ゲンム-MAX》「自分のシールドが1つシールドゾーンを離れるたび」（1つにつき1回）
  [/^自分のシールドが1つシールドゾーンを離れるたび/, () => ({ ev: "shout" })],
  // 手が空いた時の点検 3：《墓地の儀》「カードを自分の墓地に置いた時、自分の墓地にカードが8枚以上あれば、この零龍星雲を〜リンクしてもよい」
  [/^カードを自分の墓地に置いた時/, () => ({ ev: "gin", each: true })],
  // 中途半端の点検 29：《霊神ゴウ》「カードを自分の墓地から手札に戻した時」
  [/^カードを自分の墓地から手札に戻した時/, () => ({ ev: "g2h" })],
  // 中途半端の点検 29：《堕魔 ドゥベル》「自分の魔導具クリーチャーを召喚した時または魔導具を持つ呪文を唱えた時」（墓地で働く）
  [/^自分の(.{1,20}?)クリーチャーを召喚した時または(.{1,20}?)を持つ呪文を唱えた時/, (m) => ({ ev: "use", who: "me", sumRace: m[1], spellRace: m[2], zone: "grave" })],
  [/^自分の、?(他の)?(?:《([^》]+)》ではない)?(.{1,20}?)が(バトル中に)?破壊された時/, (m) => (/この|その|それ|相手/.test(m[3]) ? null : { ev: "destroyed", other: !!m[1], notName: m[2] || null, what: m[3], inBattle: !!m[4] })],
  // ---- 攻撃・ブロック ----
  [/^(?:相手の|相手)クリーチャーが(?:自分を|このクリーチャーを)?攻撃(?:して|し、)ブロックされなかった時/, (m) => ({ ev: "ounblk", toMe: /自分を/.test(m[0]) })],
  // 手が空いた時の点検 A：「相手のクリーチャーが自分を攻撃する時」・条件のキーワードつき（メテオバーン・革命2）も読む（条件なしの「攻撃する時」は effects.js の oppatk が読む）
  [/^相手のクリーチャーが(自分を|このクリーチャーを)?攻撃(した|する)時/, (m, l, once, x) => (m[2] === "する" && !once && !(x && x.pfx) && m[1] !== "自分を" ? null : { ev: "oatk", target: m[1] === "このクリーチャーを" ? "self" : m[1] ? "player" : "" })],
  [/^相手のクリーチャーが自分の(.{1,20}?)を攻撃する時/, (m) => (/この|その|それ/.test(m[1]) ? null : { ev: "atked", what: m[1] })], // 手が空いた時の点検 A：熱血逆転 バトライオウ DX
  [/^クリーチャーが自分を攻撃する時/, () => ({ ev: "oatk", target: "player" })], // 手が空いた時の点検 A：シャダンQ・勝利の覇闘 ガイラオウ（自分を攻撃するのは相手のクリーチャー）
  [/^相手のクリーチャーが攻撃またはブロックした時/, () => ({ ev: "oatk", target: "" })],
  [/^自分の(.{0,20}?)クリーチャーが攻撃(?:された|される)時/, (m) => ({ ev: "atked", what: m[1] + "クリーチャー" })],
  [/^(?:自分の(.{1,30}?)|このクリーチャー|これをクロスしたクリーチャー)が(?:、?相手プレイヤーを)?攻撃(?:して|し、)ブロックされなかった時/, (m) => (m[1] && /この|その|相手/.test(m[1]) ? null : { ev: "unblk", what: m[1] || "", selfOnly: /^このクリーチャー/.test(m[0]), equip: /^これをクロス/.test(m[0]) })],
  [/^(?:自分の(.{1,30}?)|このクリーチャー|これをクロスしたクリーチャー)が(?:相手プレイヤーを攻撃して)?ブロックされ(?:た|る)(?:時|とき)/, (m) => (m[1] && /この|その|相手/.test(m[1]) ? null : { ev: "blocked", what: m[1] || "", selfOnly: /^このクリーチャー/.test(m[0]), equip: /^これをクロス/.test(m[0]) })],
  [/^このクリーチャーの攻撃がブロックされた場合/, () => ({ ev: "blocked", selfOnly: true })],
  [/^自分の(.{1,30}?)がブロックした時または攻撃された時/, (m) => (/この|その|相手/.test(m[1]) ? null : { ev: "block", what: m[1], alsoAtked: true })], // 手が空いた時の点検 A：聖霊龍王 プロテジェレ
  [/^自分の(.{1,30}?)がブロックした時(?:またはブロックされた時)?/, (m) => (/この|その|相手/.test(m[1]) ? null : { ev: "block", what: m[1], alsoBlocked: /またはブロックされた/.test(m[0]) })],
  [/^このクリーチャーが攻撃をブロックした時/, () => ({ ev: "block", selfOnly: true })],
  [/^このクリーチャーをブロックのためにタップしたときは/, () => ({ ev: "block", selfOnly: true })],
  [/^自分の(.{1,20}?)が(相手プレイヤー|クリーチャー)を攻撃する時/, (m) => (/この|その|相手/.test(m[1]) ? null : { ev: "atk", what: m[1], target: m[2] === "クリーチャー" ? "creature" : "player" })],
  [/^クリーチャーが攻撃する時、それがこのターン最初の攻撃なら/, () => ({ ev: "atk", any: true, nth: 1 })], // 手が空いた時の点検 3：罠金乱舞・邪王来混沌三眼鬼（手が空いた時の点検 A：相手のターンの最初の攻撃（oatk）でも）
  [/^クリーチャーが攻撃する時/, (m, l, once, x) => ((x && x.pfx) || /^クリーチャーが攻撃する時、相手は自身のタップされていないクリーチャーを1体選び、マナゾーンに置く。?$/.test(l) /* 五邪王 ニガ＝ヴェルムート */ ? { ev: "atk", any: true, oppToo: true } : null)], // 手が空いた時の点検 A：メテオバーンの「クリーチャーが攻撃する時」（魔皇バルパス：どちらのクリーチャーでも）
  [/^自分のクリーチャーが攻撃する時、それがこのターン(\d+)度目の攻撃なら/, (m) => ({ ev: "atk", what: "クリーチャー", nth: +m[1] })], // 手が空いた時の点検 3：勝首領将軍 カツキング（覚醒）
  [/^自分のクリーチャーが出たターンに攻撃する時/, () => ({ ev: "atk", what: "クリーチャー", newOnly: true })], // 手が空いた時の点検 3：堕チシ八叉ノ蛇神
  [/^クリーチャーが(プレイヤー|クリーチャー)を攻撃する時/, (m) => ({ ev: "atk", any: true, target: m[1] === "クリーチャー" ? "creature" : "player" })],
  // ---- 相手の出来事（対戦） ----
  [/^相手(?:は、?|が、?)(?:自分自身の|自身の)?(?:シールドの)?「S・トリガー」(?:を持つカード|能力)?を使(?:った|う)時/, () => ({ ev: "ostrig" })],
  [/^このクリーチャーがシールドをブレイクし、相手が「S・トリガー」を使った場合/, () => ({ ev: "ostrig", atkSelf: true })], // 464：ポコルル（このクリーチャーの攻撃中に使われたものだけ）
  [/^相手が、?自身の(山札|手札以外)からカードをマナゾーンに置いた時|^相手が、?自身の手札以外から自身のマナゾーンにカードを置いた時/, (m) => ({ ev: "omana", from: /山札/.test(m[0]) ? "deck" : "notHand" })],
  [/^相手が(?:この|その)ターン(?:で)?([0-9]+)枚目以降のカードをマナゾーンに置いた時/, (m) => ({ ev: "omana", nthMin: +m[1] })],
  [/^相手の(?:山札または墓地|山札|墓地)から、?カードが(?:相手の)?マナゾーンに置かれた時/, (m) => ({ ev: "omana", from: /墓地/.test(m[0]) && /山札/.test(m[0]) ? "deckGrave" : /山札/.test(m[0]) ? "deck" : "grave" })],
  [/^相手のマナゾーンに、?手札以外のどこからでもカードが置かれた時/, () => ({ ev: "omana", from: "notHand" })],
  [/^相手のマナゾーンからカードが離れる時/, () => ({ ev: "omanaOut" })], // 464：メガンス・ワイバーン（離れた枚数だけ）
  // ---- 呪文を唱えた・カードを使った時 ----
  [/^自分の(裁きの紋章)を持つ呪文を唱えた時/, (m) => ({ ev: "use", who: "me", spell: true, race: m[1] })], // 並列 E：超煌ノ裁キ ダイヤモン将（バトルゾーンか表向きのシールドで働く：bz2）
  [/^(?:プレイヤー|どちらかのプレイヤー|いずれかのプレイヤー)が呪文を唱えた時/, () => ({ ev: "use", who: "any", spell: true })],
  [/^プレイヤーがクリーチャーではないカードを実行した時/, () => ({ ev: "use", who: "any", noncr: true })],
  // 中途半端の点検 28：「水またはマジックの呪文」（祭前音愛 ユルフワ）：文明か、種族（マジック）
  [/^(?:自分が、?)?(?:自分の)?((?:光|水|闇|火|自然))またはマジックの呪文を唱えた時/, (m) => ({ ev: "use", who: "me", spell: true, civs: [m[1]], orRace: "マジック", fromHand: false })],
  [/^(?:自分が、?)?(?:自分の)?((?:(?:光|水|闇|火|自然)(?:または|、)?)+)の呪文を(自分の手札から|自分の手札または墓地から)?唱えた時/, (m) => ({ ev: "use", who: "me", spell: true, civs: m[1].split(/または|、/).filter(Boolean), fromHand: m[2] === "自分の手札から" })],
  [/^自分の手札または墓地から((?:(?:光|水|闇|火|自然)(?:または|、)?)+)の呪文を唱えた時/, (m) => ({ ev: "use", who: "me", spell: true, civs: m[1].split(/または|、/).filter(Boolean), fromHG: true })], // 続き12：邪眼皇アレクサンドルIII世
  [/^自分(?:が|の)、?多色の呪文を唱えた時/, () => ({ ev: "use", who: "me", spell: true, multi: true })],
  // 中途半端の点検 29：「自分の手札から呪文を唱えた時」（龍素記号wD サイクルペディア・術英雄 チュレンテンホウ）・「いずれかのプレイヤーが自身の手札から呪文を唱えた時」（錬金魔砲 ロビン・チャンプ）
  [/^(?:自分が、?)?自分の手札から呪文を唱えた時/, () => ({ ev: "use", who: "me", spell: true, fromHand: true })],
  [/^いずれかのプレイヤーが、?自身の手札から呪文を唱えた時/, () => ({ ev: "use", who: "any", spell: true, fromHand: true })],
  [/^多色呪文が唱えられた時/, () => ({ ev: "use", who: "any", spell: true, multi: true })],
  [/^自分の呪文または他のタマシードを使った時/, () => ({ ev: "use", who: "me", spell: true, tama: true })],
  [/^自分がカードを実行した時/, () => ({ ev: "use", who: "me", any: true })],
  [/^自分が、?コスト([0-9]+)以上の、?クリーチャーではないカードを実行した時/, (m) => ({ ev: "use", who: "me", noncr: true, minCost: +m[1] })],
  [/^自分が、?クリーチャー以外のカードを使った時/, () => ({ ev: "use", who: "me", noncr: true })],
  [/^自分が、?クリーチャーではないカードを実行した時/, () => ({ ev: "use", who: "me", noncr: true })], // 中途半端の点検 28：俳句爵 Drache der'Bande
];
// 並列 D：相手がコストを支払わずに使った時（ハイドラ・ギルザウルス・勝利のヴォルグ・サンダー。info.free は相手のログの「コストを支払わずに」「S・トリガー：」など）
//   「プレイヤーが呪文を唱えるかクリーチャーを召喚した時」（慈愛妖精カーネ。各ターンはじめて）
HEADS.push(
  [/^相手がコストを支払わずにクリーチャーを召喚した時または呪文を唱えた時/, () => ({ ev: "use", who: "opp", free: true, spellOrSum: true })],
  [/^相手がコストを支払わずに呪文を唱えた時、またはコストを支払わずにクリーチャーを出した時/, () => ({ ev: "use", who: "opp", free: true, spellOrSum: true })], // 召喚以外で出した時は s5OppEnterCard（OENTER）
  [/^プレイヤーが呪文を唱えるかクリーチャーを召喚した時/, () => ({ ev: "use", who: "any", spellOrSum: true })],
  // 並列 D：《スパダチ キャンベロR》「＜キリフダReVo＞このクリーチャーが「キリフダッシュ」能力によってバトルゾーンに出たターンの間、自分のクリーチャーが攻撃する時」（kf：このカードの kfT がこのターン）
  [/^自分の手札から召喚して出した他のクリーチャーに(?=、そのターン[「｢]ヨビニオン[」｣]を与える)/, () => ({ ev: "use", who: "me", yobi: true })], // 並列 D：《魔誕の騎士ザガーン》（各ターンはじめて。本文は s5Use で作る）
  [/^自分がツインパクトカードのクリーチャー側を手札から召喚して出した時/, () => ({ ev: "use", who: "me", twinSum: true })], // 並列 D：《SC龍飛→SC風流》（本文は s5Use で作る）
  [/^相手の超次元ゾーンにカードが置かれた時/, () => ({ ev: "ohyper" })], // 並列 D：《轟く跳躍 テレポートゾーン》（s5OppHits：相手のサイキック・ドラグハートがバトルゾーンを離れた（超次元ゾーンへ戻る）時（仮））
  [/^タマシードが攻撃する時(?=、そのタマシードが持つ[「｢]このタマシードが出た時[」｣]で始まる能力を使ってもよい)/, () => ({ ev: "atk", any: true, tamaEtb: true })], // 並列 D：《Law儿-怪Hawk》（自分のタマシードの攻撃だけ。本文は s5Atk で作る）
  [/^[＜<]キリフダReVo[＞>]\s*このクリーチャーが[「｢]キリフダッシュ[」｣]能力によってバトルゾーンに出たターンの間、自分のクリーチャーが攻撃する時/, () => ({ ev: "atk", any: true, kf: true })],
);

const wCache = new Map();
export function s5Watchers(card) {
  if (!card || !card.e) return [];
  const key = card.e;
  if (wCache.has(key)) return wCache.get(key);
  const out = [];
  const ls = cleanText(card.e).split("\n");
  for (let li = 0; li < ls.length; li++) {
    const l0 = ls[li].replace(/^\s*[■●]\s*/, "").trim();
    if (!l0 || /^(?:[^:：]{0,6}無月の門|ゲーム開始時)/.test(l0)) continue;
    // 呪文の「ターンの終わりに〜」は効果の続き。「アンタップしない（できない）」は常在の能力（ほかで読む）
    if (/呪文/.test(card.t || "") && !/クリーチャー/.test(card.t || "")) continue;
    if (/アンタップ(?:しない|できない|されない)。?$/.test(l0)) continue;
    // 「〜「ブロッカー」を与え、自分のターンの終わりにアンタップする」
    if (/ターンの終わりにアンタップ(?:する|される)。?$/.test(l0) && /ブロッカー|離れず|リンクしている|^これをクロスしたクリーチャーは/.test(l0) && !/^このターン/.test(l0)) {
      const d = endUntap(l0);
      if (d) {
        out.push({ ...d, once: null, turn: null, pfx: "" });
        continue;
      }
    }
    if (!/時、|に、|に(?:カード|自分|この|バトル|相手|それら)|時、|場合、|ときは、|時に|離れるたび、/.test(l0)) continue; // 離れるたび：手が空いた時の点検 3（ゲンム-MAX）
    if (handledElsewhere(l0, card)) continue;
    if (/^(?:(?:P'S|V)?覚醒リンク|合体龍解)\s*[:：−\-―]\s*自分のターンのはじめに、[^\n]*?(?:《[^》]+》(?:と|、)?)+があれば、[^\n]*?裏返しリンクさせる。?$/.test(l0)) continue; // 続き13：ターンのはじめの覚醒リンクは effects の【AWLINK】（start）で処理する（二重に出さない）
    let l = l0;
    let pfx = "";
    let pm;
    if ((pm = l.match(PFX_COND))) (pfx = pm[1]), (l = l.slice(pm[0].length));
    else l = l.replace(PFX_FREE, "");
    if (!pfx && /^Dスイッチ\s*[:：]\s*(?:相手の)?クリーチャーが自分を攻撃する時、このD2フィールドを/.test(l)) l = l.replace(/^Dスイッチ\s*[:：]\s*/, ""); // 手が空いた時の点検 A：Dスイッチ（相手の攻撃の時。本文の【DSW】で上下逆さまにする）
    const pfx0 = pfx; // 手が空いた時の点検 A：本文の条件で確かめることにして消す前の条件のキーワード
    // 条件のキーワードでも、本文に同じ条件（〜あれば・なら）が書いてあるものは、本文の条件で確かめる
    if (pfx && /^(?:(?:龍)?マナ武装|革命)\s*\d+$/.test(pfx) && /(?:枚以上あれば|つ以下なら|つ以下であれば)/.test(l)) pfx = "";
    let once = null;
    let turn = null;
    for (let k = 0; k < 2; k++) {
      let mm;
      if (!once && (mm = l.match(ONCE))) (once = /自分のターン/.test(mm[1]) ? "mine" : "each"), (turn = turn || (/^相手のターン/.test(mm[1]) ? "opp" : null)), (l = l.slice(mm[0].length));
      if (!turn && (mm = l.match(TURN)) && !PH_RE.test(l)) (turn = /^自分/.test(mm[1]) ? "me" : "opp"), (l = l.slice(mm[0].length));
    }
    // 手が空いた時の点検 A：《光霊姫アレフティナ》「相手のクリーチャーが自分を攻撃する時、それがそのターンはじめての自分への攻撃で、〜」：自分への攻撃でターンに1度（はじめての自分への攻撃だけ）
    l = l.replace(/^各ターン、相手のクリーチャーが(?:はじめて|初めて)攻撃する時、/, () => ((once = once || "each"), "相手のクリーチャーが攻撃する時、")); // 手が空いた時の点検 A：Σ龍
    l = l.replace(/^相手のクリーチャーが自分を攻撃する時、それがそのターン(?:はじめて|初めて)の自分への攻撃で、/, () => ((once = once || "each"), "相手のクリーチャーが自分を攻撃する時、"));
    // ---- 墓地・シールドにある時 ----
    let zone = null;
    for (const [re, z] of ZPRE) {
      const m = l.match(re);
      if (m) {
        zone = z;
        l = l.slice(m[0].length);
        break;
      }
    }
    let condTxt = "";
    // 「このクリーチャーがリンクしている時（いて）」「このクリーチャーがタップしている時」：手で確かめる
    l = l.replace(/^このクリーチャーがリンクしてい(?:る時|て)、(自分のターンの(?:はじめ|終わり)に)、?/, "$1、このクリーチャーがリンクしているなら、"); // 続き14：条件を本文へ（金剛神ガナストラ・雷神リキ・起源神）
    const lk = l.match(/^(このクリーチャーがリンクしてい(?:る時|て)|このクリーチャーがタップしている(?:時|なら)|このクリーチャーが他のゴッド\d体とリンクしていて)、/);
    if (lk) (condTxt = lk[1]), (l = l.slice(lk[0].length));
    // ---- このターンの記録（「〜ていなければ（いれば）、そのターンの終わりに」） ----
    const sm = l.match(/^(?:(自分の)ターン中に|ターン中(?:に)?、?)(.+?)、そのターンの終わりに、?(.+)$/) || l.match(/^ターンの終わりに、そのターン、(.+?)、(.+)$/);
    if (sm) {
      const isEnd2 = sm.length === 3;
      const ct = isEnd2 ? sm[1] : sm[2];
      const body = isEnd2 ? sm[2] : sm[3];
      const st = STAT.map(([re, fn]) => [ct.match(re), fn]).find(([m]) => m);
      const stat = st ? st[1](st[0]) : null;
      const steps = pfx || condTxt || !stat ? man(`${pfx ? pfx + "：" : ""}${ct}、ターンの終わりに：${body}`) : bodySteps(body, { noThat: true });
      out.push({ ev: "turn", ph: "end", side: (!isEnd2 && sm[1]) || (stat && stat.k === "graveIn") /* 続き15：自分のターンだけ（仮） */ ? "me" : "each", zone, stat, once, turn, pfx, text: l0, steps });
      continue;
    }
    // ---- ターンのはじめ・終わり ----
    const dx = l.match(/^自分のターン(?:に|、)(?:1枚目のカードを引く|最初のドローをする)時、(.+)$/);
    if (dx) {
      out.push({ ev: "turn", ph: "start", side: "me", zone, once, turn, pfx, text: l0, steps: pfx || condTxt ? man(`${pfx || condTxt}：${dx[1]}`) : /^このカードにリンクしているカード1枚につき、さらに1枚引いてもよい。?$/.test(dx[1]) ? [{ k: "indra", draw: true, text: "リンクしているカード1枚につき、さらに1枚引いてもよい" }] /* 続き15：海神ブルー・ポセイドン */ : drawX(dx[1]) });
      continue;
    }
    if (PH_RE.test(l) && !/^(?:この|その)ターンの終わりに/.test(l)) {
      const d = turnLine(l, pfx || condTxt, zone);
      if (d) {
        // 「次の相手のターンのはじめに〜」は効果の続き（ここでは読まない）
        out.push({ ...d, once, turn, pfx, text: l0 });
        continue;
      }
    }
    // 中途半端の点検 29：《暴毛猫 ギリゾンビ》「カードが自分の墓地からバトルゾーンに置かれた時、このクリーチャーが自分の墓地にあれば、そのターンの終わりに、〜」（s5Hits が記録し、s5Turn が見る）
    const gz = l.match(/^カードが自分の墓地からバトルゾーンに置かれた時、このクリーチャーが自分の墓地にあれば、そのターンの終わりに、(.+)$/);
    if (gz) {
      out.push({ ev: "turn", ph: "end", side: "each", zone: "grave", once, turn, pfx, text: l0, steps: bodySteps(gz[1]) });
      continue;
    }
    // ---- 出来事 ----
    let d = null;
    let hm = null;
    for (const [re, fn] of HEADS) {
      const m = l.match(re);
      if (!m || m.index !== 0) continue;
      const rest = l.slice(m[0].length);
      if (!/^(?:、|は、|においては、)/.test(rest)) continue;
      d = fn(m, l, once, { pfx: pfx0 });
      if (d) {
        hm = m;
        break;
      }
    }
    if (!d) continue;
    let body = l.slice(hm[0].length).replace(/^(?:、|は、|においては、)/, "");
    if (d.ev === "use" && /^このクリーチャーがバトルゾーンまたは自分のシールドゾーンに表向きであれば、/.test(body)) (d.bz2 = true), (body = body.replace(/^このクリーチャーがバトルゾーンまたは自分のシールドゾーンに表向きであれば、/, "")); // 並列 E：ダイヤモン将
    if (d.ev === "oatk" && /^自分のシールドが1つもなく、[^、。]+?あれば、このクリーチャーを(?:自分の)?手札から/.test(body)) d.noShield = true; // 手が空いた時の点検 A：MMM-ジョーキング（シールドがある間は聞かない）
    if (d.ev === "oatk" && /相手(?:の)?クリーチャーの攻撃先をそのクリーチャーに変更する。?$/.test(body) && redirS2({ e: l0 })) continue; // 手が空いた時の点検 A：攻撃先を変えるのは相手の攻撃の画面のボタン（s2.js の redirS2）
    if ((d.ev === "oatk" || d.ev === "atked") && /^(?:(?:自分の[^、。]{1,20}?(?:なら|あれば)、)?(?:その(?:クリーチャー|攻撃クリーチャー)は、?)?)可能(?:なら|であれば)/.test(body)) continue; // 手が空いた時の点検 A：「可能なら〜を攻撃する」は攻撃先の決まり（effects.js の lureOf・SoloPlay の vsSnapOf の lu）で、誘発ではない
    // 「そのターンの終わりに、〜」：ターンの終わりまで待つ
    const dm = body.match(/^そのターンの終わりに、?(.+)$/);
    if (dm) (d.defer = true), (body = dm[1]);
    // 続く「▶」の行（選択肢）
    const opts = [];
    for (let j = li + 1; j < ls.length && /^\s*[▶►]/.test(ls[j]); j++) opts.push(ls[j].replace(/^\s*[▶►]\s*/, "").trim());
    let steps;
    let bm13;
    if (d.ev === "block" && /バトルのあとでアンタップする/.test(body)) steps = [{ k: "tapself", tap: false, may: false }];
    else if (d.ev === "ohyper" && /^跳次元召喚(\d+)する/.test(body)) steps = parseBody(`【JUMP:${body.match(/^跳次元召喚(\d+)する/)[1]}】跳次元召喚する。`); // 並列 D：テレポートゾーン
    // 手が空いた時の点検 A：相手の攻撃の時の能力（シャダンQ・ガイラオウ・バイケンの海幻・ファルマハート・バルパス・アレフティナ・バトライオウ DX）
    else if (d.ev === "oatk" && /^このクリーチャーをタップしてその攻撃を中止してもよい。?$/.test(body)) steps = parseBody("このクリーチャーがアンタップしていれば、このクリーチャーをタップしてもよい。そうしたら、カードを1枚引く。").map((y, k, a) => (y.k === "draw" ? { k: "fxc8", op: "oppAtkStop", text: "相手の攻撃を中止する", ifPrev: true, ig: a[0].g } : y)); // シャダンQ（タップできる時だけ。タップしたら中止）
    else if (d.ev === "oatk" && /^自分の山札の上から1枚を見てもよい。それが自分の手札の枚数以下のコストを持つカードなら、コストを支払わずに実行してもよい。実行しないなら、自分の手札に加える。?$/.test(body)) steps = [{ k: "look", n: 1, may: true }, { k: "pick", from: "look", n: 1, upTo: true, may: true, to: "cast", f: { dynMax: "hand" }, cond: "自分の手札の枚数以下のコストを持つカード", ifPrev: true }, { k: "rest", to: "hand", shuffle: false }]; // ～西方より来る激流の竜騎公～（見たカードは、使わなければ手札へ）
    else if (d.ev === "oatk" && (bm13 = body.match(/^このD2フィールドを(?:ゲーム中で|ゲーム中に)?(?:一|1)度、?上下逆さまにしてもよい。(?:そうしたら|そうした場合)、(.+)$/))) { const st = parseBody(`【DSW】${bm13[1]}`); steps = st.length && st[0].k === "dsw" && !st.some((y) => y.k === "manual" || (y.f && y.f.loose)) ? st : man(body); } // Dの博才 サイバーダイス・ベガス（読み切れない条件は手で）
    else if (d.ev === "oatk" && /^そのターン、そのクリーチャーのパワーを0にする。?$/.test(body)) steps = parseBody("相手のクリーチャーを1体選び、このターン、そのクリーチャーのパワーを0にする。").map((y) => (y.k === "oact" ? { ...y, f: { ...(y.f || {}), atkr: true }, cond: "攻撃しているクリーチャー" } : y)); // Σ龍
    else if (d.ev === "oatk" && /^このクリーチャーを破壊してもよい。そうした場合、その攻撃を中止する。?$/.test(body)) steps = [{ k: "self", to: "grave", may: true }, { k: "fxc8", op: "oppAtkStop", text: "相手の攻撃を中止する", ifPrev: true }]; // 特攻の菊
    else if (d.ev === "oatk" && /^(?:このクリーチャーとそのクリーチャー|そのクリーチャーとこのクリーチャー)をバトルさせてもよい。?$/.test(body)) steps = parseBody("相手のクリーチャーを1体選んでもよい。このクリーチャーとそのクリーチャーをバトルさせる。").map((y) => (y.k === "oact" ? { ...y, f: { ...(y.f || {}), atkr: true }, cond: "攻撃しているクリーチャー" } : y)); // ガイラオウ：攻撃しているクリーチャーとバトル（s5Atk で名前を入れる）
    else if (d.ev === "oatk" && (bm13 = body.match(/^このタマシードを破壊してもよい。そうしたら、(.+)$/))) { const st = parseBody(bm13[1].replace(/出し、このターン、/, "出す。このターン、")); steps = st.length && !st.some((y) => y.k === "manual") ? [{ k: "self", to: "grave", may: true }, ...st.map((y) => ({ ...y, ifPrev: true }))] : man(body); } // バイケンの海幻
    else if (/^メテオバーン$/.test(pfx0) && (d.ev === "oatk" || (d.ev === "atk" && d.oppToo)) && (bm13 = body.match(/^このクリーチャーの下にあるカードを1枚選び、?墓地に置いてもよい。そうした場合、(.+)$/))) {
      const st = parseBody(bm13[1].replace(/^このクリーチャーはアンタップされ、そのターンの終わりまで「ブロッカー」を得る。$/, "このクリーチャーをアンタップする。このターン、このクリーチャーは「ブロッカー」を得る。"));
      steps = st.length && !st.some((y) => y.k === "manual") ? [{ k: "pick", from: "under", n: 1, may: true, to: "grave", f: {}, cond: "メテオバーン：このクリーチャーの下にあるカード", host: "self" }, ...st.map((y) => ({ ...y, ifPrev: true }))] : man(body);
      pfx = ""; // 条件ではなく、下のカードを墓地に置く（上の手順）
    } else if (d.ev === "block" && d.alsoAtked && /^手札にあるこのクリーチャーをそのクリーチャーの上に置いてもよい。?$/.test(body)) {
      steps = [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", evoOnThat: true, onlySelf: true, f: {}, cond: "このクリーチャー（ブロックした・攻撃されたクリーチャーの上に置く）" }];
      d.zone = "hand"; // 聖霊龍王 プロテジェレ（手札で働く。そのクリーチャー＝that の上に進化）
    } else if (d.ev === "atked" && (bm13 = body.match(/^自分の(《[^》]+》)がバトルゾーンに1体もなければ、このクリーチャーを自分の手札からバトルゾーンに出してもよい。?$/))) {
      steps = parseBody(`バトルゾーンに自分の${bm13[1]}が1体もなければ、このクリーチャーを自分の手札からバトルゾーンに出してもよい。`);
      d.zone = "hand"; // 手札で働く（熱血逆転 バトライオウ DX）
    } else if (d.ev === "atk" && d.nth === 1 && /^【D6:BOT2TOP:2】。自分の山札の上から2枚を表向きにする。その中から、コスト5以下の進化クリーチャーを最大1体とコスト5以下のタマシードを最大1枚出す。その後、残りを墓地に置く。?$/.test(body))
      steps = [{ k: "fxd6", op: "bot2top", n: 2, text: "山札の下から2枚を山札の上へ（このあと表向きにする）" }, { k: "look", n: 2, may: false, open: true }, { k: "pick", from: "look", n: 1, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { max: 5, evo: true, type: "進化" }, cond: "コスト5以下の進化クリーチャー（最大1体）" }, { k: "pick", from: "look", n: 1, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { max: 5, word: "タマシード" }, cond: "コスト5以下のタマシード（最大1枚）" }, { k: "rest", to: "grave", bottom: false, shuffle: false }]; // 邪王来混沌三眼鬼（2種類を別々に選ぶ）
    // 続き13：ブロックした・された時に相手のシールドをブレイクする（レイ・ソレイユ・桃天守閣・トルネード・ムーン・ネオ・スレッジハンマー・カーボナイト・ビートル）
    else if ((bm13 = body.match(/^(?:その(?:クリーチャー|ジャイアント)は)?相手のシールドを(\d)(?:枚|つ)ブレイクする。?$|^相手のシールドが1枚でもあれば、そのうちの(1)枚をブレイクする。?$/))) steps = [{ k: "oact", who: "me", zone: "shield", n: +(bm13[1] || bm13[2]), upTo: true, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: `相手のシールドを${bm13[1] || bm13[2]}つブレイクする` }];
    // 続き13：出来事のクリーチャー・呪文（that）と比べる・動かすもの（onThat：src を that に／thatPick）
    else if (d.ev === "atked" && /^自分の手札を1枚捨ててもよい。そうした場合、そのターンの終わりまで、そのクリーチャーのパワーは[+＋]\d+される。?$/.test(body)) { const pw = +body.match(/[+＋](\d+)される/)[1]; steps = [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "grave", f: {}, cond: "捨てる手札" }, { k: "grant", target: "self", f: null, until: "turn", text: `このターン、そのクリーチャーのパワーを+${pw}する`, power: pw, kws: [], bplus: 0, onThat: true, ifPrev: true }]; } // エコロバルーン・ビートル
    else if (/^自分の山札の上から1枚目を表向きにする。そのカードがナイトであれば、自分の手札に加えてもよい。?$/.test(body)) steps = [{ k: "look", n: 1, open: true }, { k: "pick", from: "look", n: 1, upTo: true, may: true, to: "hand", bottom: false, tap: false, f: { word: "ナイト" }, cond: "ナイト" }, { k: "rest", to: "deck", bottom: false, shuffle: false }]; // 邪眼死龍デモトリーV世
    else if (/^相手は自身のクリーチャー1体または自身のマナゾーンにあるカードを1枚選び、墓地に置く。?$/.test(body)) steps = [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [{ k: "modes", n: 1, text: "どちらを墓地に置くか", options: [{ text: "自分のクリーチャー1体", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, cond: "墓地に置くクリーチャー" }] }, { text: "自分のマナゾーンのカード1枚", steps: [{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "墓地に置くマナゾーンのカード" }] }] }], f: {}, tapf: null, cond: "", text: "相手の画面で相手が：自分のクリーチャー1体かマナゾーンのカード1枚を選び、墓地に置く" }]; // 続き15：破壊兵タクヤ
    else if (d.ev === "ostrig" && /^自分の手札から「S・トリガー」を持つカードをコストを支払わずに使ってもよい。?$/.test(body)) steps = [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "cast", bottom: false, tap: false, f: { kw: "S・トリガー" }, cond: "「S・トリガー」を持つカード" }]; // 続き15：犯罪紳士 カンゼンクライム
    else if (d.ev === "ostrig" && /^自分の山札を見る。その中から「S・トリガー」を持つ呪文を1枚選び、山札をシャッフルした後、その呪文をコストを支払わずに唱えてもよい。?$/.test(body)) steps = [{ k: "pick", from: "deck", n: 1, upTo: true, may: true, to: "cast", bottom: false, tap: false, f: { kw: "S・トリガー", type: "呪文" }, cond: "「S・トリガー」を持つ呪文" }, { k: "shuffle" }]; // 続き15：聖帝エルサル・バルティス
    else if (d.ev === "use" && /^自分の山札を見る。その呪文と同じ名前の呪文を1枚選び、山札をシャッフルしてから、コストを支払わずに唱えてもよい。?$/.test(body)) steps = [{ k: "pick", from: "deck", n: 1, upTo: true, may: true, to: "cast", bottom: false, tap: false, f: { type: "呪文", nameThat: true }, cond: "唱えた呪文と同じ名前の呪文" }, { k: "shuffle" }]; // 続き15：ガロウズ・極楽・カイザー
    else if (d.ev === "disc" && /^その呪文をコストを支払わずに唱えてもよい。?$/.test(body)) steps = [{ k: "pick", from: "grave", thatPick: true, n: 1, upTo: true, may: true, to: "cast", f: {} }]; // 中途半端の点検 29：捨てた呪文を唱える
    else if (d.ev === "nd2h" && /^それをコストを支払わずに唱えてもよい。?$/.test(body)) steps = [{ k: "pick", from: "hand", thatPick: true, n: 1, upTo: true, may: true, to: "cast", f: {} }];
    // 手が空いた時の点検 3：零龍の儀の「〜あれば、この零龍星雲を《滅亡の起源 零無》にリンクしてもよい。そうしたら、〜」
    else if ((bm13 = body.match(/^(自分の墓地にカードが(\d+)枚以上あれば)、この零龍星雲を自分の《滅亡の起源 零無》にリンクしてもよい。(?:そうしたら、(.+))?$/))) {
      d.graveMin = +bm13[2];
      steps = [{ k: "zlink", may: true }, ...(bm13[3] ? bodySteps(bm13[3]).map((y) => ({ ...y, ifPrev: true })) : [])];
    }
    // 中途半端の点検 29：唱えた呪文をもう一度、墓地からコストを支払わずに唱える（条件「〜枚以上あれば」つきも。相手の呪文は手で）
    else if (d.ev === "use" && (bm13 = body.match(/^(?:(自分のマナゾーンに[^、。]+?枚以上あれば)、)?その呪文を(?:自分の|そのプレイヤーの)?墓地からコストを支払わずに唱えてもよい(?:。そうした場合、その後、その呪文を持ち主の墓地に置く)?。?$/))) {
      const pk = { k: "pick", from: "grave", thatPick: true, n: 1, upTo: true, may: true, to: "cast", f: {} };
      const ifs = bm13[1] ? parseBody(`${bm13[1]}、カードを1枚引く。`) : null;
      steps = !bm13[1] ? [pk] : ifs && ifs[0] && ifs[0].k === "if" ? [ifs[0], { ...pk, ig: ifs[0].g }] : man(body);
      d.recast = true;
    } else if (d.ev === "use" && /^それを墓地から手札に戻してもよい。?$/.test(body)) steps = [{ k: "pick", from: "grave", thatPick: true, n: 1, upTo: true, may: true, to: "hand", f: {} }]; // 頂上縫合 ドギラディス勝3rd
    else if (d.ev === "use" && /^その呪文よりコストが小さいクリーチャーを1体、自分の手札からバトルゾーンに出してもよい。?$/.test(body)) steps = [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", dyn: { key: "max", cnt: ["srcCost"], add: -1 } }, cond: "その呪文よりコストが小さいクリーチャー", onThat: true }]; // 賢犬の精霊龍 ロイヤルワン
    else if ((d.ev === "atked" || d.ev === "oatk") && /^自分の山札の上から1枚目をマナゾーンに置いてもよい。それが[^、。]{1,12}?なら、攻撃を中止する。?$/.test(body)) steps = bodySteps(body).map((y) => (y.k === "fxc8" && y.op === "atkstop" ? { ...y, op: "oppAtkStop", text: "相手の攻撃を中止する" } : y)); // 続き14：Dの森域 フィオナ・ザ・ハート
    else if (d.ev === "atk" && (bm13 = body.match(/^このターン、その攻撃クリーチャーに「([^」]+)」を与え、そのクリーチャーはバトル中、破壊されない。?$/))) steps = [{ k: "grant", target: "self", f: null, until: "turn", text: `このターン、このクリーチャーに「${bm13[1]}」を与え、このクリーチャーはバトル中、破壊されない`, power: 0, kws: [bm13[1]], bplus: 0, onThat: true }]; // 続き14：漲る混沌 ハッポウマントラ
    else if (d.ev === "ounblk" && !/攻撃の後/.test(body) && /(?:^|、|。)そのクリーチャーを破壊する。?$/.test(body)) steps = bodySteps(body.replace(/(^|、|。)そのクリーチャーを破壊する(。?)$/, "$1攻撃している相手のクリーチャーを破壊する$2")); // 続き14：血塗られた奈落 スクリーム
    else if (d.ev === "oatk" && (bm13 = body.match(/^それよりコストが小さいクリーチャーを1体、自分の(マナゾーン|手札|墓地)から(?:バトルゾーンに)?出してもよい。?$/))) steps = [{ k: "pick", from: { マナゾーン: "mana", 手札: "hand", 墓地: "grave" }[bm13[1]], n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", ltThat: true }, cond: "攻撃しているクリーチャーよりコストが小さいクリーチャー" }]; // 続き14：仁義の超刃
    else if (d.ev === "atk" && /^そのクリーチャー以下のコストのクリーチャーを1体、自分の手札から出してもよい。?$/.test(body)) steps = [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", dyn: { key: "max", cnt: ["srcCost"] } }, cond: "攻撃しているクリーチャー以下のコストのクリーチャー", onThat: true }]; // 魔誕の覇者ガジラビュート
    // 続き13：攻撃されたクリーチャーのパワー（予言者ポラリス）：src をそのクリーチャーに（onThat）
    else if (d.ev === "atked" && (bm13 = body.match(/^そのクリーチャーのパワーは[+＋](\d+)される。?$/))) steps = [{ k: "grant", target: "self", f: null, until: "turn", text: `このターン、そのクリーチャーのパワーを+${bm13[1]}する`, power: +bm13[1], kws: [], bplus: 0, onThat: true }];
    else if (/バトルは行われない|その攻撃を中止|相手のシールドを\d(?:枚|つ)ブレイクする|ターンを終了|ゲームに負け/.test(body)) steps = man(body);
    else if (opts.length) steps = man(`${body}${opts.map((o) => `／${o}`).join("")}`);
    else steps = bodySteps(body, { noThat: d.ev !== "destroyed" || !/^そのクリーチャーを/.test(body) });
    if ((d.ev === "atked" || d.ev === "oatk") && Array.isArray(steps)) steps = steps.map((y) => (y && y.k === "fxc8" && y.op === "atkstop" ? { ...y, op: "oppAtkStop", text: "相手の攻撃を中止する" } : y)); // 続き16：相手の攻撃の時の「攻撃を中止する」は相手の攻撃（クリスタル・ファランクス）
    if (d.sumVia) steps = parseBody(body).map((y) => (y && y.k === "grant" && y.target === "last" ? { ...y, target: "self", onThat: true } : y)); // 中途半端の点検 29：召喚したそのクリーチャーに
    if (pfx) steps = pfxStepsS1(pfx, body, (t) => bodySteps(t, { noThat: d.ev !== "destroyed" || !/^そのクリーチャーを/.test(body) })) || man(`${pfx}：条件を満たしていれば、${body}`);
    if (condTxt) steps = man(`${condTxt}なら、${body}`);
    // 続き15：バイオ・K（手札で働く「ブロックされなかった時」。このカードを捨てたら本文。封魔サルバドル・奇術ロボ・ジェントルマン・霊騎ゼブルス・シャーマン・フレア・フュージョン・ドラグーン・とんがり頭のブレモ）
    { const bk = /^バイオ・K$/.test(String(pfx || "").normalize("NFKC").trim()) && d.ev === "unblk" && body.match(/^このカードを(?:自分の)?手札から捨ててもよい。そうした場合、(.+)$/);
      if (bk) {
        let rest = bk[1].replace(/^そのターンの終わりまで、攻撃している自分のクリーチャーは「([^」]+)」を得る。$/, "【BIOKGRANT:$1】").replace(/^相手クリーチャーを/, "相手のクリーチャーを");
        let st;
        const gm = rest.match(/^【BIOKGRANT:(.+)】$/);
        if (gm) st = [{ k: "selThat" }, ...parseBody(`このターン、そのクリーチャーは「${gm[1]}」を得る。`)];
        else if (/^自分の山札を見る。その中から、攻撃している自分のクリーチャーと同じ名前のクリーチャーを1体選び、相手に見せてから手札に加える。その後、山札をシャッフルする。$/.test(rest)) st = [{ k: "pick", from: "deck", n: 1, upTo: true, may: true, to: "hand", bottom: false, tap: false, f: { type: "クリーチャー", nameThat: true }, cond: "攻撃しているクリーチャーと同じ名前のクリーチャー（見せる）" }, { k: "shuffle" }];
        else st = bodySteps(rest, { noThat: true });
        if (st.length && !st.some((y) => y.k === "manual" || y.k === "note")) {
          d.zone = "hand";
          steps = [{ k: "self", to: "grave", may: true }, ...st.map((y, k) => (k === 0 ? { ...y, ifPrev: true } : y))];
        }
      }
    }
    // 「そのクリーチャーを墓地から出す」（破壊されたクリーチャー）
    if (d.ev === "destroyed" && /^そのクリーチャーを(?:自分の)?墓地から(?:バトルゾーンに)?出す。?$/.test(body)) steps = [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", f: {}, thatPick: true, cond: "その（破壊された）クリーチャー" }];
    // 中途半端の点検 28：「このクリーチャーを自分の手札から出してもよい」は手札で働く
    if (!d.zone && !zone && d.ev === "oatk" && /このクリーチャーを(?:自分の)?手札から/.test(body)) d.zone = "hand"; // 手が空いた時の点検 A：相手の攻撃の時に手札から出すもの（MMM-ジョーキング・悪夢神バロム・ナイトメア）
    if (!d.zone && !zone && steps.length === 1 && steps[0].k === "self" && steps[0].to === "battle" && /^このクリーチャーを(?:自分の)?手札から(?:バトルゾーンに)?出(?:す|してもよい)。?$/.test(body)) d.zone = "hand";
    if (!steps.length) continue;
    const f = d.what != null && d.what !== "" ? parseFilter(String(d.what).replace(/^自分の、?|^、/, "")) : null;
    out.push({ ...d, f, zone: d.zone || zone, once, turn, pfx, text: l0, steps });
  }
  const out2 = modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
  wCache.set(key, out2);
  return out2;
}

// ---------- 共通 ----------
const live = (s, w) => {
  const c = s.cards[w];
  return c && c.up !== false && c.c && !(c.seal || []).length;
};
const tkOf = (s, ctx) => `${s.turn}:${ctx.oppTurn ? "o" : "m"}`;
const turnOk = (d, ctx) => !d.turn || (d.turn === "me" ? !ctx.oppTurn : ctx.oppTurn);
function onceOk(d, key, mem) {
  if (!d.once) return true;
  mem.once = mem.once || {};
  if (mem.once[key]) return false;
  mem.once[key] = 1;
  return true;
}
function bind(steps, w, that, s) {
  return steps.map((y) => {
    if (y.thatPick) {
      const nm = that != null && s && s.cards[that] ? s.cards[that].n : "カード";
      return { ...y, thatPick: undefined, only: that != null ? [that] : [], cond: `《${nm}》`, src: w, that };
    }
    if (y.k === "selThat") return that != null ? { k: "selid", id: that, src: w, that } : { k: "note", text: "（攻撃しているクリーチャーがわからないので飛ばします）", src: w }; // 続き15
    if (y.onThat && that != null) return { ...y, onThat: undefined, src: that, that, thatSrc: true }; // 続き13
    return { ...y, src: w, ...(that != null ? { that } : {}) };
  });
}
// このカードの能力を見る場所（バトルゾーン・表向きのシールド・墓地・手札）
function sources(s, zoneOf) {
  const out = [];
  (s.z.battle || []).forEach((w) => live(s, w) && out.push({ w, z: "battle" }));
  (s.z.shield || []).forEach((w) => s.cards[w] && s.cards[w].up && s.cards[w].c && out.push({ w, z: "shield" }));
  ["grave", "hand", "hyper"].forEach((z) => (s.z[z] || []).forEach((w) => s.cards[w] && s.cards[w].c && out.push({ w, z })));
  void zoneOf;
  return out;
}
const zoneMatch = (d, z) => (d.zone || "battle") === z;
// このターンの記録
function statOf(mem, tk) {
  mem.stat = mem.stat || {};
  if (!mem.stat[tk]) mem.stat = { ...Object.fromEntries(Object.entries(mem.stat).slice(-3)), [tk]: { manaIn: 0, manaOut: 0, enter: [], destroyed: [], shGrave: 0, taps: {} } };
  return mem.stat[tk];
}
function statOk(stat, rec) {
  if (!stat) return true;
  if (stat.k === "manaIn") return rec.manaIn === 0;
  if (stat.k === "manaOut") return rec.manaOut > 0;
  if (stat.k === "enter") return !rec.enter.some((c) => stat.fs.some((f) => !f.loose && matchFilter(f, c, "battle")));
  if (stat.k === "destroyed") return rec.destroyed.some((c) => stat.fs.some((f) => !f.loose && matchFilter(f, c, "battle")));
  if (stat.k === "shGrave") return rec.shGrave > 0;
  if (stat.k === "graveIn") return (rec.graveIn || 0) > 0;
  if (stat.k === "shGraveF") return (rec.shGraveC || []).some((c) => stat.fs.some((f) => !f.loose && matchFilter(f, c))); // 548
  return false;
}

// ---------- 自分の盤面の変化から ----------
// ctx：{ mem, oppTurn, vs }
export function s5Hits(prev, n, ctx) {
  const out = [];
  if (!prev || !n || !prev.z || !n.z || !ctx || !ctx.mem) return out;
  const mem = ctx.mem;
  const tk = tkOf(n, ctx);
  const rec = statOf(mem, tk);
  const into = (to) => (n.z[to] || []).filter((id) => !(prev.z[to] || []).includes(id));
  const outOf = (from) => (prev.z[from] || []).filter((id) => !(n.z[from] || []).includes(id));
  const entered = into("battle").filter((id) => n.cards[id] && n.cards[id].up !== false);
  const manaIn = into("mana");
  const manaOut = outOf("mana");
  const destroyed = outOf("battle").filter((id) => (n.z.grave || []).includes(id) && prev.cards[id] && prev.cards[id].up !== false && isCr(prev.cards[id].c));
  const shG = outOf("shield").filter((id) => (n.z.grave || []).includes(id));
  const g2b = entered.filter((id) => (prev.z.grave || []).includes(id));
  const g2h = into("hand").filter((id) => (prev.z.grave || []).includes(id)); // 中途半端の点検 29
  const shOut = outOf("shield"); // 手が空いた時の点検 3
  const nd2h = into("hand").filter((id) => !(prev.z.deck || []).includes(id) && Object.values(prev.z || {}).some((zz) => (zz || []).includes(id)) && n.cards[id] && n.cards[id].c && /呪文/.test(n.cards[id].c.t || "") && !isCr(n.cards[id].c)); // 手が空いた時の点検 3
  const disc = into("grave").filter((id) => (prev.z.hand || []).includes(id)); // 中途半端の点検 29：手札から直接墓地へ（唱えた呪文は使うゾーンを通るので入らない）
  const b2db = outOf("battle").filter((id) => { const dk = n.z.deck || []; const i = dk.indexOf(id); return i >= 0 && i >= dk.length - 3 && !(prev.z.deck || []).includes(id); }); // 中途半端の点検 29：バトルゾーンから山札の下へ
  const zAll = (s) => Object.values(s.z || {}).flat();
  const underG = into("grave").filter((id) => !zAll(prev).includes(id) && prev.cards[id] && prev.cards[id].c); // 中途半端の点検 29：クリーチャーの下から墓地へ
  const tapped = (n.z.battle || []).filter((id) => (prev.z.battle || []).includes(id) && prev.cards[id] && !prev.cards[id].tap && n.cards[id].tap);
  // このターンの記録
  const manaBeforeD = rec.manaIn || 0; // 並列 D
  rec.manaIn += manaIn.length;
  rec.manaOut += manaOut.length;
  entered.forEach((id) => n.cards[id].c && rec.enter.push(n.cards[id].c));
  destroyed.forEach((id) => rec.destroyed.push(prev.cards[id].c));
  rec.shGrave += shG.length;
  rec.graveIn = (rec.graveIn || 0) + into("grave").length; // 続き15
  shG.forEach((id) => prev.cards[id] && prev.cards[id].c && (rec.shGraveC = [...(rec.shGraveC || []), prev.cards[id].c])); // 548
  const inBattle = !!(prev.atk || prev.oppAtk || n.atk || n.oppAtk);
  // 並列 D：《マ・スクメーロ・タンク》「自分のマナゾーンにカードを置く時、それがそのターンに自分のマナゾーンに置く最初のカードでなければ、このクリーチャーをアンタップする」（このターン2枚目から）
  if (manaIn.length && manaBeforeD + manaIn.length >= 2) (n.z.battle || []).forEach((w) => { const x = n.cards[w]; if (x && x.tap && live(n, w) && /(?:^|\n)\s*自分のマナゾーンにカードを置く時、それがそのターンに自分のマナゾーンに置く最初のカードでなければ、このクリーチャーをアンタップする/.test(String(x.c.e || "").normalize("NFKC"))) out.push({ w, name: x.n, steps: [{ k: "tapself", tap: false, may: false, src: w }], that: null, d: { ev: "mana2" } }); });
  if (!entered.length && !destroyed.length && !tapped.length && !g2b.length && !g2h.length && !underG.length && !b2db.length && !into("grave").length && !disc.length && !nd2h.length && !shOut.length) return out;
  const push = (w, d, i, that, s = n) => {
    if (!turnOk(d, ctx)) return;
    if (!onceOk(d, `s5:${w}:${i}:${tk}`, mem)) return;
    const c = s.cards[w];
    const steps = bind(d.steps, w, that, s);
    if (d.defer) {
      mem.eot = [...(mem.eot || []), { tk, w, name: c ? c.n : "カード", steps, zone: d.zone || "battle" }];
      return;
    }
    out.push({ w, name: c ? c.n : "カード", steps, that, d });
  };
  sources(n).forEach(({ w, z }) => {
    s5Watchers(n.cards[w].c).forEach((d, i) => {
      if (!zoneMatch(d, z) && !(z === "battle" && d.ev === "destroyed" && !d.zone)) return;
      switch (d.ev) {
        case "evo":
          entered.forEach((x) => {
            const c = n.cards[x];
            if (!isEvo(c.c) || !(c.under || []).length) return;
            if (d.selfOnly && x !== w) return;
            if (d.nonEvo && (c.under || []).some((u) => n.cards[u] && isEvo(n.cards[u].c) && (c.under || []).length === 1)) return;
            push(w, d, i, x);
          });
          break;
        case "evolved":
          entered.forEach((x) => {
            const c = n.cards[x];
            if (!isEvo(c.c) || x === w) return;
            const hit = (c.under || []).some((u) => u !== w && n.cards[u] && fOk(d.f, n.cards[u].c) && isCr(n.cards[u].c));
            if (hit) push(w, d, i, x);
          });
          break;
        case "tapn":
          tapped.forEach((x) => {
            if (d.selfOnly && x !== w) return;
            if (d.equip && n.cards[w].cross !== x) return;
            if (d.myTurn && ctx.oppTurn) return;
            const k = `${w}:${i}`;
            rec.taps[k] = (rec.taps[k] || 0) + 1;
            if (rec.taps[k] <= d.max) out.push({ w, name: n.cards[w].n, steps: bind(d.steps, w, x, n), that: x, d });
          });
          break;
        case "destroyed":
          destroyed.forEach((x) => {
            if (d.other && x === w) return;
            const pc = prev.cards[x];
            if (d.notName && pc.n === d.notName) return;
            if (d.f && !fOk(d.f, pc.c)) return;
            if (d.inBattle && !inBattle) return;
            // 離れたカード自身の能力は、離れる前の盤面で（このクリーチャーが破壊された時は TRIG が読む）
            push(w, d, i, x, n);
          });
          if (d.alsoUnder) underG.forEach((x) => (!d.f || fOk(d.f, prev.cards[x].c)) && push(w, d, i, x, n));
          break;
        case "shout":
          shOut.forEach(() => push(w, d, i, null));
          break;
        case "nd2h":
          nd2h.forEach((x) => push(w, d, i, x));
          break;
        case "disc": {
          const hit = disc.filter((x) => { const c = n.cards[x] && n.cards[x].c; return !!c && [c, ...(c.b || [])].some((f) => f && /呪文/.test(f.t || "") && parseInt(String(f.k || ""), 10) <= d.spellMax); });
          if (hit.length) push(w, d, i, hit[0]);
          break;
        }
        case "gin":
          if (d.each) { if (into("grave").length && (!d.graveMin || (n.z.grave || []).length >= d.graveMin)) push(w, d, i, null); break; } // 手が空いた時の点検 3：墓地の儀（条件を満たす時だけ聞く）
          if (into("grave").length && !rec[`gin:${w}:${i}`]) (rec[`gin:${w}:${i}`] = true), push(w, d, i, null);
          break;
        case "b2db":
          b2db.forEach((x) => push(w, d, i, x));
          break;
        case "g2h":
          if (g2h.length) push(w, d, i, null);
          break;
        default:
          break;
      }
    });
  });
  // 破壊されたカード自身の「自分の（他の）〜が破壊された時」（他の でないもの）
  destroyed.forEach((w) => {
    const pc = prev.cards[w];
    s5Watchers(pc.c).forEach((d, i) => {
      if (d.ev !== "destroyed" || d.other || d.zone) return;
      if (d.f && !fOk(d.f, pc.c)) return;
      if (d.notName && pc.n === d.notName) return;
      if (d.inBattle && !inBattle) return;
      push(w, d, i, w, n);
    });
  });
  // 「カードが自分の墓地からバトルゾーンに置かれた時、このクリーチャーが自分の墓地にあれば、そのターンの終わりに」（予約）
  if (g2b.length) mem.g2b = { ...(mem.g2b || {}), [tk]: true };
  return out;
}

// ---------- ターンのはじめ・終わり ----------
// ph："start"（自分のターンのはじめ）・"end"（自分のターンの終わり）・"oppstart"・"oppend"（相手のターン）
// opp：対戦で相手のバトルゾーンのカード [{ n, c }]（「各プレイヤーは、自分のターンのはじめに〜」を自分のぶん使う）
export function s5Turn(s0, ph, ctx, opp) {
  const out = [];
  if (!s0) return out;
  if (!s0.z || !ctx || !ctx.mem) return out;
  const mem = ctx.mem;
  const mine = ph === "start" || ph === "end";
  const P = ph === "start" || ph === "oppstart" ? "start" : "end";
  const tk = `${s0.turn}:${mine ? "m" : "o"}`;
  const rec = statOf(mem, tk);
  sources(s0).forEach(({ w, z }) => {
    const c = s0.cards[w];
    s5Watchers(c.c).forEach((d, i) => {
      if (d.ev !== "turn" || d.ph !== P || !zoneMatch(d, z)) return;
      if (mine ? d.side === "opp" : d.side === "me") return;
      // 相手のターンの「各プレイヤーは〜」は、相手の画面が相手のぶんを使う（自分の画面では使わない）
      if (!mine && d.side === "each" && /そのプレイヤー|各プレイヤーは/.test(d.text)) return;
      if (d.first && (!mine || s0.turn > 1)) return;
      if (d.stat && !statOk(d.stat, rec)) return;
      // 「カードが自分の墓地からバトルゾーンに置かれた時、このクリーチャーが自分の墓地にあれば」
      if (/^カードが自分の墓地からバトルゾーンに置かれた時/.test(d.text) && !(mem.g2b || {})[tk]) return;
      if (!onceOk(d, `s5t:${w}:${i}:${tk}`, mem)) return;
      out.push({ w, name: c.n, steps: bind(d.steps, w, null, s0), d });
    });
  });
  // 相手のカードの「各プレイヤーは、自分のターンのはじめに〜」（自分のぶん）
  if (mine && Array.isArray(opp))
    opp.forEach((o, k) => {
      if (!o || !o.c) return;
      s5Watchers(o.c).forEach((d) => {
        if (d.ev !== "turn" || d.ph !== P || d.side !== "each" || (d.zone && d.zone !== "battle")) return;
        if (!/そのプレイヤー|各プレイヤーは/.test(d.text)) return;
        if (d.steps.some((y) => y.k === "tapself" || y.k === "self" || y.k === "flipself")) return;
        out.push({ w: null, name: o.n, oppName: o.n, steps: d.steps.map((y) => ({ ...y })), d, opp: true, k });
      });
    });
  // 予約した「そのターンの終わりに〜」
  if (P === "end" && (mem.eot || []).length) {
    const now = (mem.eot || []).filter((r) => r.tk === tk);
    mem.eot = (mem.eot || []).filter((r) => r.tk !== tk);
    now.forEach((r) => (s0.cards[r.w] || r.zone !== "battle") && out.push({ w: r.w, name: r.name, steps: r.steps, d: { ev: "eot" } }));
  }
  return out;
}

// ---------- 攻撃・ブロック ----------
// ev："atk"（自分のクリーチャー id が攻撃する時。info.target："player"|"creature"）・"unblk"・"blocked"・"block"（自分のクリーチャー id がブロックした）
//     "oatk"（相手のクリーチャーが攻撃した。info.target："player"|自分のクリーチャー id）・"ounblk"（相手の攻撃がブロックされなかった）
export function s5Atk(s0, ev, info, ctx) {
  const out = [];
  if (!s0) return out;
  if (!s0.z || !ctx || !ctx.mem) return out;
  const mem = ctx.mem;
  const tk = tkOf(s0, ctx);
  const id = info.id;
  const ac = id != null && s0.cards[id] ? s0.cards[id] : null;
  const atkSrc = [...(s0.z.battle || []).filter((w) => live(s0, w)).map((w) => [w, "battle"]), ...(["unblk", "oatk", "block"].includes(ev) ? (s0.z.hand || []).filter((w) => s0.cards[w] && s0.cards[w].c).map((w) => [w, "hand"]) : [])]; // 続き15：手札で働く（バイオ・K）
  const handSeen = new Set();
  atkSrc.forEach(([w, wz]) => {
    s5Watchers(s0.cards[w].c).forEach((d, i) => {
      if ((d.zone || "battle") !== wz) return;
      if (!turnOk(d, ctx)) return;
      let ok = false;
      let that = null;
      if (d.ev === ev || (ev === "blocked" && d.ev === "block" && d.alsoBlocked)) {
        if (["atk", "unblk", "blocked", "block"].includes(ev)) {
          if (!ac) return;
          if (d.selfOnly) ok = id === w;
          else if (d.equip) ok = s0.cards[w].cross === id;
          else if (d.any) ok = true;
          else ok = isCr(ac.c) && fOk(d.f, ac.c);
          if (ev === "atk" && d.target && info.target && d.target !== (info.target === "player" ? "player" : "creature")) ok = false;
          if (ok && d.newOnly && ac.bt !== s0.turn) ok = false; // 出たターンの攻撃だけ
          if (ok && d.nth && (s0.atkN || 0) !== d.nth) ok = false; // このターン N 度目の攻撃だけ
          if (ok && d.kf && s0.cards[w].kfT !== s0.turn) ok = false; // 並列 D：キリフダッシュで出たターンの間だけ
          that = id;
        } else if (ev === "oatk") ok = !d.target || (d.target === "player" ? info.target === "player" : info.target === w);
        else if (ev === "ounblk") ok = !d.toMe || info.target === "player";
      } else if (ev === "oatk" && d.ev === "atk" && d.any && (d.nth === 1 || d.oppToo) && !d.target) {
        // 手が空いた時の点検 A：「クリーチャーが攻撃する時、それがこのターン最初の攻撃なら」は相手のターンの最初の攻撃（info.n：このターンの相手の攻撃の回数）でも。メテオバーンの「クリーチャーが攻撃する時」（oppToo）はどの攻撃でも
        ok = d.nth === 1 ? (info.n || 1) === 1 : true;
      } else if ((d.ev === "atked" || (d.ev === "block" && d.alsoAtked)) && ev === "oatk" && info.target != null && info.target !== "player") {
        const tc = s0.cards[info.target];
        ok = !!tc && fOk(d.f, tc.c);
        that = info.target;
      }
      if (ok && d.noShield && (s0.z.shield || []).length) ok = false;
      if (ok && wz === "hand" && ev !== "unblk") { const hk = `${s0.cards[w].n}:${i}`; if (handSeen.has(hk)) ok = false; else handSeen.add(hk); } // 手札の同じ名前のカードは1回だけ聞く
      if (!ok) return;
      if (d.tamaEtb) { // 並列 D：《Law儿-怪Hawk》攻撃するタマシードの「このタマシードが出た時」で始まる能力を使ってもよい
        if (!ac || !ac.c || ![ac.c, ...(ac.c.b || [])].some((f) => f && /タマシード/.test(f.t || ""))) return;
        const bodies = String(ac.c.e || "").normalize("NFKC").split("\n").map((x) => x.replace(/^\s*[■●]\s*/, "").trim()).map((x) => (x.match(/^このタマシードが(?:バトルゾーンに)?出た時、(.+)$/) || [])[1]).filter(Boolean);
        const st = bodies.flatMap((b) => { try { return parseBody(b); } catch { return [{ k: "manual", text: b }]; } });
        if (!st.length) return;
        if (!onceOk(d, `s5a:${w}:${i}:${tk}`, mem)) return;
        const g = 97800000 + ((mem.tamaG = (mem.tamaG || 0) + 1) % 100000);
        return void out.push({ w, name: s0.cards[w].n, steps: [{ k: "ask", neg: false, text: `《${ac.n}》の「このタマシードが出た時」の能力を使う`, g, src: w }, ...st.map((y) => ({ ...y, src: id, ig: y.ig || g }))], that: id, d });
      }
      if (!onceOk(d, `s5a:${w}:${i}:${tk}`, mem)) return;
      const steps = bind(d.steps, w, that, s0).map((y) => (y.k === "manual" && info.by ? { ...y, text: `（相手の《${info.by}》）${y.text}` } : y.f && y.f.ltThat ? { ...y, f: { ...y.f, ltThat: undefined, ltName: info.by || "" } } : y.onlySelf ? { ...y, onlySelf: undefined, only: [w] } : y.f && y.f.atkr ? { ...y, f: { ...y.f, atkr: undefined, ...(info.by ? { name: info.by } : {}) }, cond: info.by ? `攻撃している《${info.by}》` : y.cond } : y)); // 手が空いた時の点検 A：atkr＝攻撃している相手のクリーチャー
      if (d.defer) {
        mem.eot = [...(mem.eot || []), { tk, w, name: s0.cards[w].n, steps, zone: wz }];
        return;
      }
      out.push({ w, name: s0.cards[w].n, steps, that, d });
    });
  });
  return out;
}

// ---------- 呪文を唱えた・カードを使った時 ----------
// info：{ who: "me"|"opp", c（使ったカード。相手のときは見つからなければ null）, spell, fromHand }
export function s5Use(s0, info, ctx) {
  const out = [];
  if (!s0 || !info) return out;
  if (!s0.z || !ctx || !ctx.mem) return out;
  const mem = ctx.mem;
  const tk = tkOf(s0, ctx);
  const c = info.c;
  const spell = info.spell || (!!c && /呪文/.test(c.t || "") && !isCr(c));
  const tama = !!c && /タマシード/.test(c.t || "") && !isCr(c);
  const noncr = !!c ? !isCr(c) || spell : spell;
  // 並列 D：このターンはじめての「呪文を唱える・クリーチャーを召喚する」か（慈愛妖精カーネ：あとから出ても、2回目からは誘発しない）
  const ssNow = spell || (!!c && isCr(c) && (!!info.summon || info.who === "opp"));
  const ssFirst = ssNow && !mem[`s5ss:${tk}`];
  if (ssNow) mem[`s5ss:${tk}`] = 1;
  // 並列 D：このターンはじめて手札から召喚したクリーチャーか（魔誕の騎士ザガーン）
  const hsNow = !!info.summon && info.who === "me" && info.id != null && !!s0.cards[info.id] && s0.cards[info.id].ent === "hand";
  const hsFirst = hsNow && !mem[`s5hs:${tk}`];
  if (hsNow) mem[`s5hs:${tk}`] = 1;
  // 中途半端の点検 28：手札で働く「呪文を唱えた時、このクリーチャーを自分の手札から出してもよい」（祭前音愛 ユルフワ）も見る
  [...(s0.z.battle || []).map((w) => ({ w, z: "battle" })), ...(s0.z.hand || []).map((w) => ({ w, z: "hand" })), ...(s0.z.grave || []).map((w) => ({ w, z: "grave" })), ...(s0.z.shield || []).filter((w) => s0.cards[w] && s0.cards[w].up).map((w) => ({ w, z: "shield" }))].forEach(({ w, z }) => {
    if ((z === "battle" ? !live(s0, w) : !(s0.cards[w] && s0.cards[w].c)) || w === info.id) return;
    s5Watchers(s0.cards[w].c).forEach((d, i) => {
      if (d.ev !== "use" || ((d.zone || "battle") !== z && !(d.bz2 && z === "shield")) || !turnOk(d, ctx)) return;
      if (d.race && !(c && [c, ...(c.b || [])].some((f) => ((f && f.r) || []).some((r) => r.includes(d.race))))) return; // 並列 E：種族（裁きの紋章）
      if (d.who === "me" && info.who !== "me") return;
      // 中途半端の点検 29：召喚した時（info.summon）は「〜クリーチャーを召喚した時」だけ。墓地で働くのも、それだけ
      const rOf = (x) => [x, ...((x && x.b) || [])].flatMap((f) => (f && f.r) || []);
      if (d.who === "opp" && info.who !== "opp") return; // 並列 D
      if (d.free && !info.free) return; // 並列 D：コストを支払わずに使った時だけ
      if (d.yobi) { // 並列 D：《魔誕の騎士ザガーン》はじめて手札から召喚した他のクリーチャーに、そのターン「ヨビニオン」（召喚によって出た時の能力として、そのクリーチャーで使う）
        if (!hsFirst || !c || !isCr(c)) return;
        if (!onceOk(d, `s5u:${w}:${i}:${tk}`, mem)) return;
        return void out.push({ w, name: s0.cards[w].n, steps: [{ k: "until", may: true, f: { type: "クリーチャー", ltSrc: true }, to: "battle", cond: `《${c.n}》よりコストが小さいクリーチャー（与えたヨビニオン）`, src: info.id }, { k: "rest", to: "deck", bottom: true, shuffle: true, ifPrev: true, src: info.id }], d });
      }
      if (d.twinSum) { // 並列 D：《SC龍飛→SC風流》そのコストが呪文側のコスト以上なら、そのカードの呪文側を、バトルゾーンに置いたまま、コストを支払わずに唱える
        const sf = c && (c.b || []).find((f) => f && /呪文/.test(f.t || ""));
        const x0 = s0.cards[info.id];
        if (!info.summon || !sf || !x0 || x0.ent !== "hand" || !(+c.k >= +sf.k)) return;
        if (!onceOk(d, `s5u:${w}:${i}:${tk}`, mem)) return;
        return void out.push({ w, name: s0.cards[w].n, steps: [{ k: "self", to: "cast", spellSide: true, stay: true, may: false, src: info.id, text: `《${c.n}》の呪文側を、バトルゾーンに置いたまま、コストを支払わずに唱える` }], d });
      }
      if (d.spellOrSum) { if (!ssNow || (d.who === "any" && d.once && !ssFirst)) return; } // 並列 D：呪文か、召喚したクリーチャー
      else if (info.summon) { if (!((d.sumRace && c && isCr(c) && rOf(c).some((r) => r.includes(d.sumRace))) || (d.sumVia && info.via === d.sumVia))) return; }
      else if (d.sumVia) return;
      else if (d.sumRace) { if (!(spell && c && rOf(c).some((r) => r.includes(d.spellRace)))) return; }
      if (d.via && info.via !== d.via) return;
      if (d.nameHas && !(c && String(c.n || "").includes(d.nameHas))) return;
      if (z === "grave" && !d.sumRace) return;
      if (d.spell && !spell && !(d.tama && tama)) return;
      if (d.noncr && !noncr) return;
      if (d.civs && !(c && ((c.c || []).some((v) => d.civs.includes(v)) || (d.orRace && [c, ...(c.b || [])].some((f) => ((f && f.r) || []).some((r) => r.includes(d.orRace))))))) return;
      if (d.multi && !(c && (c.c || []).length > 1)) return;
      if (d.fromHand && info.fromHand === false) return;
      if (d.fromHG && !(info.from === "hand" || info.from === "grave")) return; // 続き12：手札または墓地から唱えた
      if (d.minCost && !(c && +c.k >= d.minCost)) return;
      if (!onceOk(d, `s5u:${w}:${i}:${tk}`, mem)) return;
      if (d.recast && info.who !== "me") return void out.push({ w, name: s0.cards[w].n, steps: man(`相手の${c ? `《${c.n}》` : "呪文"}を、相手の墓地からコストを支払わずに唱えてもよい（唱えた後は持ち主の墓地へ）`).map((y) => ({ ...y, src: w })), d, oppName: c ? c.n : null }); // 中途半端の点検 29
      const steps = bind(d.steps, w, d.fromHG || (info.who === "me" && d.steps.some((y) => y.thatPick || y.onThat || (y.f && y.f.nameThat))) ? info.id : null, s0).map((y) => (y.k === "manual" && info.who === "opp" && c ? { ...y, text: `（相手の《${c.n}》）${y.text}` } : y));
      out.push({ w, name: s0.cards[w].n, steps, d, oppName: info.who === "opp" && c ? c.n : null });
    });
  });
  return out;
}

// ---------- 相手の盤面（対戦のスナップショット）の変化から ----------
// a・b：相手のスナップショット（前・今）。mv：SoloPlay の oppMoves の結果 [{ n, from, to }]
// ctx：{ mem, oppTurn, findCard }
// 「相手が召喚以外の方法でクリーチャーを出した時」などは、書き方をそろえて fx/c4.js の oppEnterC4Run で処理する
const OENTER = [
  [/^((?:相手のターン(?:中)?(?:に)?、?)?)相手が、?召喚以外の方法で(?:自身の)?クリーチャーを(?:バトルゾーンに)?出した時、/, "$1相手のクリーチャーが召喚以外の方法で出た時、"],
  [/^((?:相手のターン(?:中)?(?:に)?、?)?)相手(?:が|は)、?(?:自身の)?マナゾーンのカードをタップせずにクリーチャーを(?:バトルゾーンに)?出した時、/, "$1相手のクリーチャーがマナゾーンのカードをタップせずに出た時、"],
  [/^((?:相手のターン(?:中)?(?:に)?、?)?)相手の(?:マナゾーン(?:にある|の)カードをタップせずに、?)相手の(クリーチャー|エレメント)が出た時、/, "$1相手の$2がマナゾーンのカードをタップせずに出た時、"],
  [/^相手が、?自身のマナゾーン(?:にある|の)カードの枚数よりコスト(?:が|の)大きいクリーチャーを(?:バトルゾーンに)?出した時、/, "相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが出た時、"],
  [/^相手のクリーチャーが手札以外のどこからでもバトルゾーンに出た時、/, "相手のクリーチャーが手札以外のどこからでも出た時、"],
  [/^相手がコストを支払わずに呪文を唱えた時、またはコストを支払わずにクリーチャーを出した時、/, "相手のクリーチャーが召喚以外の方法で出た時、"], // 並列 D：勝利のヴォルグ・サンダー（呪文・召喚は s5Use の free）
];
const oeCache = new Map();
export function s5OppEnterCard(c) {
  if (!c || !c.e) return null;
  if (oeCache.has(c.e)) return oeCache.get(c.e);
  const ls = String(c.e).normalize("NFKC").split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim());
  const got = [];
  ls.forEach((l) => {
    for (const [re, to] of OENTER) if (re.test(l)) return got.push(l.replace(re, to));
  });
  const r = got.length ? { ...c, e: got.join("\n"), b: [] } : null;
  oeCache.set(c.e, r);
  return r;
}
export function s5OppHits(s0, a, b, mv, ctx) {
  const out = [];
  if (!s0 || !a || !b) return out;
  if (!s0.z || !ctx || !ctx.mem) return out;
  const mem = ctx.mem;
  const tk = `${s0.turn}:${ctx.oppTurn ? "o" : "m"}`;
  const manaIn = (mv || []).filter((x) => x.to === "mana");
  mem.omana = mem.omana || {};
  const om0 = mem.omana[tk] || 0;
  if (manaIn.length) mem.omana = { [tk]: om0 + manaIn.length };
  // 相手の新しいログ
  const seen = new Set(Array.isArray(a.log) ? a.log.map((x) => x && x.i) : []);
  const logs = (Array.isArray(b.log) ? b.log : []).filter((x) => x && !seen.has(x.i)).map((x) => String(x.l || ""));
  const strigs = logs.filter((l) => /^S・トリガー：/.test(l)).length;
  (s0.z.battle || []).forEach((w) => {
    if (!live(s0, w)) return;
    s5Watchers(s0.cards[w].c).forEach((d, i) => {
      if ((d.zone && d.zone !== "battle") || !turnOk(d, ctx)) return;
      let times = 0;
      if (d.ev === "omana")
        manaIn.forEach((x, k) => {
          if (d.nthMin != null && om0 + k + 1 < d.nthMin) return;
          if (d.from === "deck" && x.from !== "deck") return;
          if (d.from === "grave" && x.from !== "grave") return;
          if (d.from === "deckGrave" && !["deck", "grave"].includes(x.from)) return;
          if (d.from === "notHand" && (x.from === "hand" || x.from === "use")) return;
          times++;
        });
      else if (d.ev === "ohyper") times = (mv || []).filter((x) => x.from === "battle" && x.to !== "battle" && (() => { const oc = ctx.findCard ? ctx.findCard(x.n) : null; return !!oc && [oc, ...(oc.b || [])].some((f) => f && /サイキック|ドラグハート/.test(f.t || "")); })()).length; // 並列 D
      else if (d.ev === "omanaOut") times = (mv || []).filter((x) => x.from === "mana" && x.to !== "mana").length;
      else if (d.ev === "ostrig") times = d.atkSelf && !(s0.atk && s0.atk.id === w) ? 0 : strigs;
      for (let k = 0; k < Math.min(times, 10); k++) {
        if (!onceOk(d, `s5o:${w}:${i}:${tk}`, mem)) break;
        out.push({ w, name: s0.cards[w].n, steps: bind(d.steps, w, null, s0), d });
      }
    });
  });
  // 相手のクリーチャーが（召喚以外の方法で・タップせずに）出た時
  const ent = (mv || []).filter((x) => x.to === "battle" && x.from !== "battle");
  if (ent.length) {
    const mine = (s0.z.battle || []).filter((w) => live(s0, w)).map((w) => ({ w, n: s0.cards[w].n, c: s5OppEnterCard(s0.cards[w].c) })).filter((x) => x.c);
    if (mine.length) {
      try {
        oppEnterC4Run(ent, a, b, { mine, findCard: ctx.findCard, oppTurn: !!ctx.oppTurn, myMana: (s0.z.mana || []).length }).forEach((h) => out.push({ w: h.w, name: h.n, steps: h.steps.map((y) => ({ ...y, src: h.w })), d: { ev: "oenter" }, oppName: h.name }));
      } catch {
        /* 読めない */
      }
    }
  }
  return out;
}

// 続き19：このターンの記録を条件から見る（動脈の超人「このターン、自分のマナゾーンから1枚でもカードが離れていれば」）
export function s5StatHas(s, ctx, k) {
  if (!s || !ctx || !ctx.mem) return false;
  const rec = (ctx.mem.stat || {})[tkOf(s, ctx)];
  return !!rec && statOk({ k }, rec);
}
