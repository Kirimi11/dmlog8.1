import { costNum } from "../numSet.js";
// 担当 s7：制限と置換（W4）の読み取り。s2（攻撃・ブロック・選ぶ制限）と s4（置換）の続き。盤面の処理は SoloPlay.jsx の小さなフック（// 担当 s7）
//   s7Rules(card)          … カードの文から読んだ決まりの一覧（下の k の種類）。読めない文は s7Notes で「手で処理」に出す
//     sel    … 相手が選ぶ時、選べない（このクリーチャー・自分の X）
//     noblk  … ブロックされない（〜にブロックされない・〜にしかブロックされない・クリーチャーを攻撃する時）
//     noatk  … 攻撃されない（〜から攻撃されない・攻撃またはブロックされない・ドラゴンだけが攻撃できる）
//     untapatk … タップしていないクリーチャーを攻撃できる（このクリーチャー・自分の X・バトルゾーンの X）
//     onlyatk  … 「ブロッカー」を持つクリーチャーだけを攻撃できる
//     mustblk  … 可能ならブロックする（このクリーチャー・相手のクリーチャー）・可能ならブロックされる（自分の X）
//     tapin    … タップして置く（このカード・相手のクリーチャー・X 以外のクリーチャー・相手のマナ）
//     stay     … 離れる（破壊される）時、かわりにとどまる（条件・パワーが0より大きければ・タップしていれば など）
//     pay      … 離れる（破壊される）時、パワーが0より大きければ、かわりにシールド1つを墓地へ など（オラクル。払えなければ離れる）
//     guard    … 自分の他の X が相手のクリーチャーとバトルする時、かわりにこのクリーチャーがバトルする
//   s7Repl(card)           … s4Repl と同じ形の、置き場所の置換（主語のない「破壊される時、かわりにマナゾーンに置く」・「このクリーチャーまたは自分の他の X」など）
//   s7CondOn(text, v)      … 条件の文を、盤面の見え方 v（そのカードの持ち主から見た）で調べる → true / false / null（読めない）
//   s7Notes(card)          … 自動で処理しない W4 の文（制限・置換・特殊な勝ち負け・クロスギアなど）：「手で処理」の知らせに使う
//   s7EvNotes(card, ev, o) … いま起きたこと（離れる・破壊・引く・捨てる・ブレイク・バトル）にかかわる「手で処理」の文
import { selfPayGB } from "./gb.js"; // 全カード点検 gb
import { fcText } from "./fc.js"; // 全カード点検
import { s7CondFB, s7LineFB } from "./fb.js"; // 全カード点検 fb
import { soulTok, kzOf, noStartUntapCond, parseFilter, matchFilter, lureOf, playerRestrictions, leaveRedirect, entryMetas, underLock, manaToBattle, staticBuffs, leaveWatchers, enterWatchers, manaWatchers, shieldWatchers, bwinWatchers, oppDiscardWatchers } from "../effects.js";
import { selBanS2, noBlockS2, unattackS2, untapAtkS2, atkBanS2, mustAtkS2 } from "./s2.js";
import { s1Watchers } from "./s1.js";
import { s5Watchers } from "./s5.js";
import { s4Repl, s4BreakTo, s4CipLock, s4LoseOnLeave, normS4 } from "./s4.js";
import { normH2Mad } from "./handes2.js"; // 常在2：マッドネスの書き方のゆれ
import { mustAtkCrB3 } from "./b3.js";
import { selfSummonBan } from "./selfban.js"; // 担当 常在2
import { shieldBans } from "./statban.js";
import { brkStrigOnly, deckRedirect } from "./handprot.js"; // 担当 常在2
import { handNoDiscard, strigBans, zoneLocks, atkTgtRule, noBreak } from "./handprot.js";
import { bswapLine } from "./bswap.js"; // 担当 abyssbattle：「バトルする時、かわりに〜」は自動で処理する
import { contA15 } from "./a15.js"; // 担当 a15：知らせる文に「そうしたら〜」などの続きを足す

const CIV = "(?:光|水|闇|火|自然)";
const nk = (s) => String(s || "").normalize("NFKC").replace(/擊/g, "撃").replace(/[\uFE0E\uFE0F]/g, ""); // 担当 常在2：異体字セレクタを外す
const sentCache = new Map();
// 表と裏の面の文（（ ）の説明を除き、「」の中の 。 では切らない。空白は除く）
// noSpell：呪文の面（ツインパクトの呪文側）は除く（バトルゾーンにあるカードの常在の能力だけを見るとき）
export function sentsS7(card, noSpell) {
  if (!card) return [];
  const key = (noSpell ? "B\u0002" : "") + [card.e, ...((card.b || []).map((f) => f && f.e + (f.t || "")))].join("\u0001");
  if (sentCache.has(key)) return sentCache.get(key);
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f || !f.e) continue;
    if (noSpell && f !== card && /呪文/.test(f.t || "")) continue;
    let t = soulTok(fcText(nk(f.e))); // 全カード点検 fb：霊騎ペンデラモン（前は自分の他のクリーチャーすべてが選ばれなかった）
    for (let k = 0; k < 3; k++) t = t.replace(/\([^()]*\)|（[^（）]*）/g, "");
    for (const l0 of t.split("\n")) {
      const l = s7LineFB(l0.replace(/^\s*[■●▶]\s*/, "").replace(/\s+/g, "")) // 全カード点検 fb
        .replace(/^(シビルカウント\d+[:：])?自分の(光|水|闇|火|自然)の、クリーチャーまたはタマシードが合計(\d+)つ以上あれば、このクリーチャーに「ブロッカー」を与え、破壊される時、かわりに手札に戻す(。|$)/, "$1自分の$2の、クリーチャーまたはタマシードが合計$3つ以上あれば、このクリーチャーに「ブロッカー」を与える。このクリーチャーが破壊される時、自分の$2のクリーチャーまたはタマシードが合計$3つ以上あれば、墓地に置くかわりに手札に戻す$4") // 続き9：AQ NETWORK（置換は別の文に）
        // 担当 常在2：クロスギアの「パワーは+Nされ、ブロックされない」「パワーN以下のクリーチャーに攻撃またはブロックされない」→ 2文に
        .replace(/^(?:シビルカウント\d+[:：])?([^、。]{4,40}?合計\d+つ以上あれば、)自分の他のクリーチャーとタマシードは選ばれず、攻撃されない(。|$)/g, "$1自分の他のクリーチャーとタマシードは相手に選ばれない。$1自分の他のクリーチャーとタマシードは攻撃されない$2") // 常在2：マサオカ・ドラムハイカー
        .replace(/^(バトルゾーンに相手の[^、。]{1,16}?があ)り、このクリーチャーがバトルゾーンを離れる時、このクリーチャーはバトルゾーンを離れるかわりにとどまる(。|$)/, "$1れば、このクリーチャーはバトルゾーンを離れない$2") // 常在2：森獣ガロウネイチャー
        .replace(/(自分の超GRにカードがあれば、)このクリーチャーは攻撃できず、離れる時、かわりにとどまる(。|$)/g, "$1このクリーチャーは攻撃できない。$1このクリーチャーはバトルゾーンを離れない$2") // 常在2：白皇世の意志 御嶺
        .replace(/(バトルゾーンに自分のクリーチャーが\d+体以上あれば、)このクリーチャーはブロックされず、このクリーチャーが攻撃する時カードを\d+枚引き、相手がバトルゾーンにあるクリーチャーを選ぶ時このクリーチャーは選べない(。|$)/g, "$1このクリーチャーはブロックされない。$1このクリーチャーは相手に選ばれない$2") // 常在2：ワルスラナイトS（攻撃する時のドローは effects）
        .replace(/(バトルゾーンにある自分のクリーチャーがこのクリーチャーだけであれば、)このクリーチャーはブロックされず、バトルゾーンを離れる時、離れるかわりにとどまる(。|$)/g, "$1このクリーチャーはブロックされない。$1このクリーチャーはバトルゾーンを離れない$2") // 常在2：新聖綺神 クロスオーバー・ヨミ
        .replace(/^(バトルゾーンまたはマナゾーンに自分の[^、。]{1,16}?が合計\d+枚以上あれば、)このクリーチャーはブロックされず、(このクリーチャーの攻撃の後、)/, "$1このクリーチャーはブロックされない。$1$2") // 12-24 環境J：ハイパー・ザ・ジョニー（前は「ブロックされず」が読めず、ブロックできていた）
        .replace(/これをクロスしたクリーチャーのパワーは(\+\d+)され、ブロックされない(。|$)/g, "これをクロスしたクリーチャーのパワーは$1される。これをクロスしたクリーチャーはブロックされない$2")
        .replace(/^このクリーチャーがバトルゾーンを離れる時、偶数か奇数のどちらかを選ぶ。その後、相手は山札の上から1枚目を表向きにし、山札の一番下に置く。そのカードのコストが選んだ側であれば、このクリーチャーはバトルゾーンを離れるかわりにとどまる。?$/, "このクリーチャーがバトルゾーンを離れる時、2分の1の確率で、かわりにとどまる") // 続き17：超奇天烈 マスターG
        .replace(/この(?:タマシード|鼓動|最終禁断フィールド|D2フィールド|フィールド)は、?([^。]{0,24}?(?:離れない|破壊されない))/g, "このクリーチャーは$1") // 担当 常在2：クリーチャーでないカードの「離れない」
        .replace(/^((?!これ|この|それ)(?:バトルゾーンにある)?(?:自分の|すべての)?[^、。「」]{1,24}?)は(?:すべて)?、?「[^」]+」を得、(.+?)(。|$)/, "$1は$2$3") // 担当 常在2：「Xは「KW」を得、Y」の Y（得る方は s3）
        .replace(/(^|。)((?!相手|自分|すべて|各)[^、。]{1,24}?)は、?このクリーチャーを攻撃できない(。|$)/g, "$1このクリーチャーは、$2に攻撃されない$3") // 担当 常在2：光器マーシャ
        .replace(/これをクロスしたクリーチャーは、?(パワー\d+以下のクリーチャー)に攻撃またはブロックされない(。|$)/g, "これをクロスしたクリーチャーは、$1に攻撃されない。これをクロスしたクリーチャーは、$1にブロックされない$2")
        .replace(/(自分のタマシードがあれば)、このクリーチャーは離れず、自分のターンの終わりにアンタップする/g, "$1、このクリーチャーは離れない") // 12-29 夜の見回り：僥倖！キンキラ・シャン・メリー（アンタップは別の所で行う）
        .replace(/^([^、。]{2,40}?なら)、このクリーチャーは、?離れず、アンタップしない$/, "$1、このクリーチャーは離れない。$1、このクリーチャーはアンタップしない") // 担当 常在2：DARK MATERIAL COMPLEX
        .replace(/このクリーチャーは、?カードが(\d+)枚以上含まれていなければ、攻撃できず、相手に選ばれない/g, (m0, n) => `このクリーチャーの下にカードが${n - 1}枚以上なければ、このクリーチャーは攻撃できない。このクリーチャーの下にカードが${n - 1}枚以上なければ、このクリーチャーは相手に選ばれない`); // 担当 常在2：禁断英雄 モモキングダムX（含まれるカード＝このカードと下のカード）
      if (!l) continue;
      let d = 0,
        cur = "";
      for (const ch of l) {
        cur += ch;
        if (ch === "「") d++;
        else if (ch === "」") d = Math.max(0, d - 1);
        else if (ch === "。" && !d) (out.push(cur.slice(0, -1)), (cur = ""));
      }
      if (cur) out.push(cur);
    }
  }
  sentCache.set(key, out);
  return out;
}
// 行の頭のキーワード（「マナ武装3―」「シビルカウント5:」「<鬼タイム>」「TR−」など）を外す。
// 条件が文の中に書いてあるもの（マナ武装・シビルカウント・鬼タイム・ラビリンス・水晶武装）は外して読む。ほかのキーワード（条件が外にある）は lbl を付ける（自動では処理しない）
const INLINE_LBL = /^(?:マナ武装\d*|シビルカウント\d*|鬼タイム|ラビリンス|水晶武装\d*|G・G・G|レインボーナス|革命\d+)$/; // 担当 常在2：G・G・G は条件が文に書いてある
function splitLbl(s) {
  let m = s.match(/^[<＜]([^>＞]{1,12})[>＞]/);
  if (!m) m = s.match(/^([^、。:：「」―−\-<>]{1,12}?)[:：―−\-](?=[^\d])/);
  if (!m || /^(?:このクリーチャー|自分|相手|バトルゾーン|これ)/.test(m[1])) return { lbl: "", s };
  const rest = s.slice(m[0].length);
  if (/^バラバラエティ\d+$/.test(m[1])) return { lbl: "", s: `コストが異なる自分のエレメントが${m[1].replace(/\D/g, "")}体以上あれば、${rest}` }; // 常在2：光喜 コエル
  if (m[1] === "MM") return { lbl: "", s: `自分のマナゾーンにカードが7枚以上あれば、${rest}` }; // 担当 常在2：メタモーフ（突撃兵ルギーザ）
  // 担当 常在2：レインボーナス・革命N は、その条件が文に書いてある時だけ外して読む
  const inl = INLINE_LBL.test(m[1]) && (/^革命\d+$/.test(m[1]) ? /シールドが\d+つ以下/.test(rest) : m[1] === "レインボーナス" ? /多色/.test(rest) : true);
  return inl ? { lbl: "", s: rest } : { lbl: m[1], s: rest };
}
// 「自分の水のコマンド」「パワー6000以上のクリーチャー」→ { f, tap, other }（読めない言葉は null）
function fl(w0) {
  let w = String(w0 || "").replace(/^、/, "").replace(/すべて$/, "").replace(/^バトルゾーンにある/, "");
  let tap = null,
    other = false,
    mine = false;
  if (/^自分の/.test(w)) (mine = true), (w = w.replace(/^自分の、?/, ""));
  if (/^他の/.test(w)) (other = true), (w = w.replace(/^他の、?/, ""));
  const tm = w.match(/^(タップされている|タップしている|アンタップしている|タップされていない|タップしていない)/);
  if (tm) (tap = /アンタップ|いない/.test(tm[1]) ? "untapped" : "tapped"), (w = w.slice(tm[1].length));
  w = w.replace(/^(光|水|闇|火|自然)の(タップしている|タップされている)/, (a, c, t) => ((tap = "tapped"), c + "の"));
  w = w.replace(/^((?:光|水|闇|火|自然)、)+(?:または)?/, (a) => a.replace(/、(?:または)?/g, "または"));
  w = w.replace(/、または/g, "または");
  if (!w || w === "クリーチャー") return { f: { type: "クリーチャー" }, tap, other, mine };
  if (w === "カード") return { f: {}, tap, other, mine };
  let f = parseFilter(w);
  if ((!f || f.loose) && !/クリーチャー$/.test(w)) f = parseFilter(w + "・クリーチャー");
  if (!f || f.loose || f.word === "以外" || /^.*以外/.test(w)) return null;
  return { f, tap, other, mine };
}
const fits = (x, card, o = {}) => {
  if (!x) return false;
  if (!card) return true;
  if (x.tap === "tapped" && o.tap === false) return false;
  if (x.tap === "untapped" && o.tap === true) return false;
  const f = x.f || {};
  if ((f.pmin != null || f.pmax != null) && o.p != null) {
    if ((f.pmin != null && o.p < f.pmin) || (f.pmax != null && o.p > f.pmax)) return false;
    const { pmin, pmax, ...rest } = f;
    return matchFilter(rest, card);
  }
  return matchFilter(f, card);
};
export const s7Fits = fits;

// ---------- 「〜によって」（効果のもとの種類）→ { spell, cr, kmax, notCiv, civ, mono }
function parseBy(b) {
  if (!b) return null;
  const x = { spell: /呪文/.test(b), cr: /の能力|カードの効果/.test(b) || !/呪文/.test(b) }; // 担当 常在2：「エレメントの能力」も
  if (/カードの効果/.test(b)) x.spell = x.any = true;
  let m;
  if ((m = b.match(/コスト(\d+)以下/))) x.kmax = +m[1];
  if ((m = b.match(new RegExp(`(${CIV})以外の`)))) x.notCiv = m[1];
  else if ((m = b.match(new RegExp(`^(${CIV})の(?:呪文|クリーチャー)`)))) x.civ = m[1];
  if (/多色ではない/.test(b)) x.mono = true;
  return x;
}
// how：{ spell: 呪文の効果か, cost, civs } → 当てはまるか（how がなければ当てはまるとする）
export function s7ByOk(by, how) {
  if (!by || !how) return true;
  if (how.spell ? !by.spell : !by.cr || (how.gz && !by.any)) return false;
  if (by.kmax != null && !(how.cost != null && how.cost <= by.kmax)) return false;
  if (by.notCiv && (how.civs || []).includes(by.notCiv)) return false;
  if (by.civ && !(how.civs || []).includes(by.civ)) return false;
  if (by.mono && (how.civs || []).length > 1) return false;
  return true;
}

// ---------- 条件（そのカードの持ち主から見た盤面 v で）
// v：{ battle:[{c,tap,p}], mana:[card], grave:[card], shieldN, oppShieldN, hand, oppBattle:[{c,tap}], myTurn（持ち主のターンか）, self:{c,tap,p} }
const cnt = (arr, w) => {
  const x = fl(w);
  // 担当 常在2：マナ・墓地の一覧はカードそのもの（y.c は文明の配列）、バトルゾーンの一覧は { c: カード, tap, p }
  const cardOf = (y) => (y && y.c && !Array.isArray(y.c) && typeof y.c === "object" ? y.c : y);
  return x ? (arr || []).filter((y) => y && fits(x, cardOf(y), y)).length : null;
};
export function s7CondOn(t0, v) {
  if (!v) return null;
  const t = String(t0 || "").replace(/[、。]$/, "");
  let m;
  if (/^自分のシールドが(?:[1一](?:枚|つ)も|ひとつも)?(?:なければ|ない時|ないなら)$/.test(t)) return v.shieldN == null ? null : v.shieldN === 0; // 12-27：頂天聖 レオザワルド・アウルーリー-T8（前はシールドがあっても当てはまり、いつも残っていた）
  { const fb = s7CondFB(t, v); if (fb !== undefined) return fb; } // 全カード点検 fb：表向きのシールド・裏向きのマナ・下のカード・封印など
  if ((m = t.match(/^自分の(光|水|闇|火|自然)のクリーチャーまたはタマシードが合計(\d+)つ以上あれば$/))) return (v.battle || []).filter((y) => y && y.c && !Array.isArray(y.c) && (y.c.c || []).includes(m[1]) && /クリーチャー|タマシード/.test(y.c.t || "")).length >= +m[2]; // 続き9：AQ NETWORK（シビルカウント）
  if (/^自分の超GRにカードがあれば$/.test(t)) return v.grN == null ? null : v.grN > 0; // 常在2：白皇世の意志 御嶺
  if (/^(?:バトルゾーンにある)?自分のクリーチャーがこのクリーチャーだけ(?:であれば|なら)$/.test(t)) return (v.battle || []).filter((y) => y.c && matchFilter({ type: "クリーチャー" }, y.c, "battle")).length === 1; // 常在2：新聖綺神 クロスオーバー・ヨミ
  if ((m = t.match(/^コストが異なる自分のエレメントが(\d+)(?:体|つ)以上あれば$/))) return new Set((v.battle || []).filter((y) => y.c && parseInt(y.c.k, 10) >= 0).map((y) => parseInt(y.c.k, 10))).size >= +m[1]; // 常在2：バラバラエティ（コストが異なるエレメント）
  if ((m = t.match(/^名前が異なる自分のクリーチャーが(\d+)体以上あれば$/))) return new Set((v.battle || []).filter((y) => y.c && matchFilter({ type: "クリーチャー" }, y.c, "battle")).map((y) => y.c.n)).size >= +m[1];
  if ((m = t.match(/^このクリーチャーの下の(?:カード|枚数)が(\d+)枚(以下|以上)(?:なら|であれば)$/))) return v.self && v.self.u != null ? (m[2] === "以下" ? v.self.u <= +m[1] : v.self.u >= +m[1]) : null; // 担当 常在2：DARK MATERIAL COMPLEX・ARC REALITY COMPLEX
  // 担当 常在2：「このクリーチャーの下にカードがN枚以上なければ」（モモキングダムX。v.self.u＝下のカードの枚数）
  if ((m = t.match(/^このクリーチャーの下に(?:ある)?カードが(\d+)枚以上(なければ|あれば)$/))) return v.self && v.self.u != null ? (v.self.u >= +m[1]) === (m[2] === "あれば") : null;
  // 担当 常在2：「バトルゾーンにある自分の他のクリーチャーがN体以下なら」「バトルゾーンに自分のDNフィールドがなければ」
  if ((m = t.match(/^(?:バトルゾーンにある)?自分の他の(.{0,16}?クリーチャー)が(\d+)体以下(?:なら|であれば)$/))) {
    const n = cnt((v.battle || []).filter((y) => y !== v.self && y.c !== (v.self && v.self.c)), m[1]);
    return n == null ? null : n <= +m[2];
  }
  if ((m = t.match(/^(?:バトルゾーンに)?自分の(.{1,16}?)が(?:バトルゾーンに)?(?:1体も|1枚も|ひとつも)?なければ$/))) {
    const n = cnt(v.battle, m[1]);
    return n == null ? null : n === 0;
  }
  if ((m = t.match(/^(?:バトルゾーンに)?自分の他の(.{0,16}?)が(?:バトルゾーンに)?(?:あれば|いれば)$/))) {
    const n = cnt((v.battle || []).filter((y) => y !== v.self && y.c !== (v.self && v.self.c)), m[1] || "クリーチャー");
    return n == null ? null : n > 0;
  }
  // 担当 常在2：ゾーンの言葉（マナゾーンに・墓地に・手札に・シールドゾーンに）がある形は下の読み取りへ
  if (!/^自分の(?:マナゾーン|墓地|手札|シールドゾーン|シールド)(?:に|が)/.test(t) && ((m = t.match(/^(?:バトルゾーンに)?自分の(.{1,24}?)が(?:(\d+)(?:体|枚|つ)以上|1体でも)(?:バトルゾーンに)?(?:あれば|いれば|ある時)$/)) || (m = t.match(/^自分の(.{1,24}?)がバトルゾーンに(?:ある時|あれば)$/)) || (m = t.match(/^(?:バトルゾーンに)?自分の(.{1,24}?)が(?:あれば|いれば)$/)))) {
    const n = cnt(v.battle, m[1]);
    return n == null ? null : n >= (+m[2] || 1);
  }
  if ((m = t.match(/^バトルゾーンまたはマナゾーンに自分の(.{1,16}?)が合計(\d+)枚以上あれば$/))) { // 12-24 環境J：ハイパー・ザ・ジョニー
    const a = cnt(v.battle, m[1]), b = cnt(v.mana, m[1]);
    return a == null || b == null ? null : a + b >= +m[2];
  }
  if ((m = t.match(/^自分のマナゾーンに(.{0,16}?)(?:の)?カードが(\d+)枚以上あれば$/))) {
    const n = cnt(v.mana, (m[1] ? m[1] + "の" : "") + "カード");
    return n == null ? null : n >= +m[2];
  }
  if ((m = t.match(/^自分のマナゾーンに(.{0,16}?)(?:の)?カードが(\d+)枚以下(?:しか)?(?:なら|ない場合|なければ)$/))) { // 常在2：界王類七動目 ジュランネル
    const n = cnt(v.mana, (m[1] ? m[1] + "の" : "") + "カード");
    return n == null ? null : n <= +m[2];
  }
  if ((m = t.match(/^自分のマナゾーンに(.{1,12}?)カードがあれば$/))) {
    const n = cnt(v.mana, m[1] + "カード");
    return n == null ? null : n >= 1;
  }
  if ((m = t.match(/^自分の墓地に(.{1,16}?)が(\d+)(?:体|枚)以上あれば$/))) {
    const n = cnt(v.grave, m[1]);
    return n == null ? null : n >= +m[2];
  }
  if ((m = t.match(/^相手のシールドが(\d+)つ以下なら$/))) return v.oppShieldN == null ? null : v.oppShieldN <= +m[1];
  if (/^相手のシールドが(?:1枚も|ひとつも|1つも)ない(?:とき|時|なら)$/.test(t)) return v.oppShieldN == null ? null : v.oppShieldN === 0;
  if (/^自分のシールドが(?:1枚も|ひとつも|1つも)(?:なければ|ない時|ないなら)$/.test(t)) return v.shieldN == null ? null : v.shieldN === 0;
  if ((m = t.match(/^自分のシールドが(\d+)(?:つ|枚)?以上(?:あれば|なら)$/))) return v.shieldN == null ? null : v.shieldN >= +m[1];
  if ((m = t.match(/^自分の墓地に(?:カード|クリーチャー)が(\d+)(?:枚|体)以上あれば$/))) return v.grave == null ? null : (/クリーチャー/.test(t) ? v.grave.filter((c) => /クリーチャー/.test((c && c.t) || "")).length : v.grave.length) >= +m[1];
  if ((m = t.match(/^自分の手札にカードが(\d+)枚以上あれば$/))) return v.hand == null ? null : v.hand >= +m[1];
  if ((m = t.match(/^自分の(光|水|闇|火|自然)の、?クリーチャーまたは(?:光|水|闇|火|自然)の?タマシードが合計(\d+)つ以上あれば$/))) {
    const civ = m[1];
    return v.battle ? v.battle.filter((y) => y && y.c && (y.c.c || []).includes(civ) && /クリーチャー|タマシード/.test(y.c.t || "")).length >= +m[2] : null;
  }
  // 常在2：「バトルゾーンに相手のXが（1体も）なければ」「〜があれば」（聖隷王ガガ・アルカディアス）
  if (Array.isArray(v.oppBattle) && (m = t.match(/^(?:バトルゾーンに)?相手の(.{1,16}?)が(?:バトルゾーンに)?(?:1体も|1枚も|ひとつも)?(なければ|あれば)$/))) {
    const n = cnt(v.oppBattle, m[1]);
    return n == null ? null : m[2] === "なければ" ? n === 0 : n > 0;
  }
  if ((m = t.match(/^バトルゾーンに相手の(.{1,16}?)が(\d+)体でもあれば$/))) {
    const n = cnt(v.oppBattle, m[1]);
    return n == null ? null : n >= +m[2];
  }
  if ((m = t.match(/^バトルゾーンに自分のクリーチャーが他に(\d+)体以上(?:出ているなら|あれば)$/))) return v.battle ? v.battle.filter((y) => !(v.self && y.c === v.self.c) && /クリーチャー/.test((y.c && y.c.t) || "クリーチャー")).length >= +m[1] : null;
  if (/^自分のクリーチャーがこのクリーチャーだけなら$/.test(t)) return v.battle ? v.battle.filter((y) => /クリーチャー/.test((y.c && y.c.t) || "クリーチャー")).length <= 1 : null;
  if (/^バトルゾーンにある自分のクリーチャーの数が相手より多ければ$/.test(t)) return v.battle && v.oppBattle ? v.battle.length > v.oppBattle.length : null;
  if ((m = t.match(/^自分のシールドが(\d+)つ以下なら$/))) return v.shieldN == null ? null : v.shieldN <= +m[1];
  if (/^自分のシールドの数が相手より多ければ$/.test(t)) return v.shieldN == null || v.oppShieldN == null ? null : v.shieldN > v.oppShieldN;
  if ((m = t.match(/^自分と相手のシールドの数が合計(\d+)つ以下なら$/))) return v.shieldN == null || v.oppShieldN == null ? null : v.shieldN + v.oppShieldN <= +m[1];
  if ((m = t.match(/^自分の手札(?:に|が)(?:カードが)?(\d+)枚以上あれば$/))) return v.hand == null ? null : v.hand >= +m[1];
  if ((m = t.match(/^自分の墓地(?:にある|の)カードが(\d+)枚(より少なければ|未満なら|以下なら|以上なら|以上あれば)$/))) return v.grave == null ? null : /以上/.test(m[2]) ? v.grave.length >= +m[1] : /以下/.test(m[2]) ? v.grave.length <= +m[1] : v.grave.length < +m[1]; // 担当 常在2
  if ((m = t.match(/^自分の手札(?:が|の枚数が)(\d+)枚以下(?:なら|で|であれば)$/))) return v.hand == null ? null : v.hand <= +m[1]; // 担当 常在2
  if ((m = t.match(/^(自分|相手)のターン(?:中)?(?:なら|で|であれば)$/))) return v.myTurn == null ? null : v.myTurn === (m[1] === "自分");
  if ((m = t.match(/^自分と相手のシールドの数が合計(\d+)つ以下で$/))) return v.shieldN == null || v.oppShieldN == null ? null : v.shieldN + v.oppShieldN <= +m[1];
  if ((m = t.match(/^相手の(.{1,16}?)があれば$/))) {
    const n = cnt(v.oppBattle, m[1]);
    return n == null ? null : n > 0;
  }
  if ((m = t.match(/^バトルゾーンに相手の(.{1,16}?)があり$/))) {
    const n = cnt(v.oppBattle, m[1]);
    return n == null ? null : n > 0;
  }
  if ((m = t.match(/^バトルゾーンに自分の(.{0,12}?)クリーチャーが(\d+)体以上あれば$/))) {
    const n = cnt(v.battle, (m[1] || "") + "クリーチャー");
    return n == null ? null : n >= +m[2];
  }
  if (/^このクリーチャーがタップ(?:され|し)てい(?:て|る時|れば)$|^タップしていれば$/.test(t)) return v.self ? !!v.self.tap : null;
  if (/^(?:そのパワーが|パワーが|このクリーチャーのパワーが|そのクリーチャーのパワーが)0より大きければ$/.test(t)) return v.self && v.self.p != null ? v.self.p > 0 : null;
  return null;
}
// 「A、B」「Aく、Bあれば」のような、いくつかの条件（すべて満たす）
function condAll(t, v) {
  if (!t) return true;
  const parts = String(t).replace(/0より大きく、/, "0より大きければ、").split(/(?<=ければ|あれば|なら|いれば|れば|ある時|ない時|てい(?:て)|あり|以下で|以上で)、/);
  let unk = false;
  for (const p of parts) {
    const r = s7CondOn(p.replace(/^このクリーチャーがタップされていて$/, "このクリーチャーがタップされていて"), v);
    if (r === false) return false;
    if (r == null) unk = true;
  }
  return unk ? null : true;
}
export const s7CondAll = condAll;
// 担当 常在2：条件の文が読めるか（盤面によらず true / false が決まる形か）
export function s7CondKnown(t) {
  return condAll(t, { battle: [], mana: [], grave: [], shieldN: 0, oppShieldN: 0, hand: 0, grN: 0, oppBattle: [], self: { c: {}, tap: true, p: 1, u: 0, xn: 0, sl: 0 }, myTurn: true, upSh: 0, downM: 0, shLeft: false }) != null;
}

// ---------- 読み取り ----------
const COND = "((?:[^、。「」]{2,40}?(?:あれば|なければ|なら|いれば|ければ|ある時|ない時|ないとき|あり|ていて|以下で|以上で|0より大きく))(?:、[^、。「」]{2,40}?(?:あれば|なければ|なら|いれば|ければ))?)";
const SEL_END = "(?:は選べない|は選ばれない|を選べない|を選ぶことはできない|を選ぶことができない)";
const ruleCache = new Map();
export function s7Rules(card) {
  if (!card || !card.e) return [];
  const key = (card.n || "") + "\u0000" + [card.e, ...((card.b || []).map((f) => f && f.e))].join("\u0001");
  if (ruleCache.has(key)) return ruleCache.get(key);
  const out = rulesRaw(card).map((r) => { // 全カード点検 fb：「このクリーチャー以下のコストのカードによって」「これよりコストが小さいカードの効果によって」選ばれない（前はコストにかかわらず選ばれなかった）
    const kc = r && r.k === "sel" && r.by ? (/この(?:クリーチャー|カード|エレメント)以下のコストのカード/.test(r.text || "") ? 0 : /これよりコストが小さいカード/.test(r.text || "") ? 1 : null) : null;
    return kc == null ? r : { ...r, by: { ...r.by, spell: true, cr: true, kmax: costNum(card.k) - kc } };
  });
  ruleCache.set(key, out);
  return out;
}
function rulesRaw(card) {
  const out = [];
  for (const s0 of sentsS7(card)) {
    const { lbl, s } = splitLbl(s0);
    for (const r of parseOne(s.replace(/^これを装備したクリーチャーに「[^」]+」を与え、攻撃中、そのクリーチャーは破壊されない$/, "これを装備したクリーチャーは攻撃中、破壊されない"))) out.push({ ...r, lbl, text: s0 }); // 担当 常在2：与える能力は staticBuffs が読む
  }
  return out;
}
function whoOf(w) {
  if (/^(?:このクリーチャー|これ|この(?:カード|エレメント))$/.test(w)) return { who: "self" };
  if (/^(?:これを(?:クロス|装備)(?:した|している|してある)クリーチャー)$/.test(w)) return { who: "equip" }; // 担当 常在2：クロスギア・ウエポンの装備先（SoloPlay の s7Stay が cross で見る）
  if (/^(?:これをクロス|このカードをクロス|これを付け|これが付いて|これを装備|これをクロスしてある)/.test(w)) return null; // クロス・オーラ・装備：自動では見ない
  const nm = w.match(/^(?:自分の、?)?名前に《([^》]+)》とある(?:自分の)?クリーチャー$/);
  if (nm) return { who: "team", x: { f: { type: "クリーチャー", name: nm[1] }, tap: null, other: false } };
  const x = fl(w);
  return x ? { who: "team", x } : null;
}
function parseOne(s) {
  const out = [];
  let m;
  // ---- 選ばれない ----
  {
    let t = s,
      turn = null,
      pre = null;
    if ((m = t.match(/^(相手|自分)のターン中(?:に)?、/))) (turn = m[1] === "相手" ? "opp" : "me"), (t = t.slice(m[0].length));
    if ((m = t.match(/^(このクリーチャーがリンクしてい)て、/))) (pre = m[1]), (t = t.slice(m[0].length));
    let by = null;
    if ((m = t.match(/^(.{2,40}?)(?:によって|で)、?(?=相手が|自分のクリーチャーを相手|バトルゾーンにある自分の)/))) (by = m[1]), (t = t.slice(m[0].length));
    if ((m = t.match(/^相手が(.{2,30}?)(?:によって|で)、?(?=(?:バトルゾーン|自分の|クリーチャー))/))) (by = m[1]), (t = "相手が" + t.slice(m[0].length));
    const sm =
      t.match(new RegExp(`^(?:相手が(?:バトルゾーン(?:にある|の|から))?(自分の)?クリーチャーを(?:1体)?選ぶ時|(?:バトルゾーンにある)?(?:自分の)?クリーチャーを相手が選ぶ時)、(?:${COND}、)?(?:相手は)?(.{1,40}?)${SEL_END}$`)) ||
      t.match(new RegExp(`^相手が(?:バトルゾーンにある)?自分のクリーチャーを選ぶ時、(?:${COND}、)?(?:相手は)?(.{1,40}?)${SEL_END}$`));
    if (sm) {
      const [, , cond, w0] = sm.length === 4 ? sm : [null, null, sm[1], sm[2]];
      const w = w0.replace(/^(?:自分の)?(?=(?:パワー|コスト|名前に))/, "自分の");
      const wo = whoOf(w.replace(/^自分の(?=パワー\d)/, "").replace(/^(?=パワー\d)/, "")) || whoOf(w);
      if (wo && !pre) out.push({ k: "sel", ...wo, by: parseBy(by), cond: cond || null, turn });
      else out.push({ k: "manual", cat: "sel" });
      return out;
    }
    // 「このクリーチャーは、呪文によって相手に選ばれない」（s2 と同じ）・「自分の X は、呪文によって相手に選ばれない」・「相手は呪文によってこのクリーチャーを選べない」・「すべてのプレイヤーは、〜このクリーチャーを選べない」
    // 担当 常在2：頭に条件（「自分の他のオラクルがあれば、」など）があっても読む
    let cnd = null;
    if (!pre && (m = t.match(new RegExp(`^${COND}、(?=(?:このクリーチャー|自分の|名前に|相手は|すべてのプレイヤーは))`)))) (cnd = m[1]), (t = t.slice(m[0].length));
    if ((m = t.match(/^(このクリーチャー|自分の.{1,40}?|名前に《[^》]+》とある自分のクリーチャー)は、?(?:すべて、?)?(?:(.{2,40}?)(?:によって|で)、?)?相手(?:に|によって)選ばれない$/))) {
      const wo = whoOf(m[1].replace(/^名前に《([^》]+)》とある自分のクリーチャー$/, "名前に《$1》とあるクリーチャー"));
      out.push(wo ? { k: "sel", ...wo, by: parseBy(m[2]), cond: cnd, turn } : { k: "manual", cat: "sel" });
      return out;
    }
    // 担当 常在2：「このクリーチャーは、相手のコスト7以下の、エレメントの能力または呪文によって選ばれない」（Kl'avia Tune）
    if (!pre && (m = t.match(/^このクリーチャーは、?相手の(.{2,40}?)によって選ばれない$/))) {
      out.push({ k: "sel", who: "self", by: parseBy(m[1]), cond: cnd, turn });
      return out;
    }
    if ((m = t.match(/^(相手|すべてのプレイヤー)は、?(?:(.{2,40}?)(?:によって|で)、?)?このクリーチャーを(?:(呪文)で)?選べない$/))) {
      out.push({ k: "sel", who: "self", by: parseBy(m[2] || m[3]), cond: cnd, turn, all: m[1] !== "相手" });
      return out;
    }
    if ((m = t.match(/^相手は、?(自分の.{1,30}?)を選べない$/))) {
      const wo = whoOf(m[1]);
      if (wo) return [{ k: "sel", ...wo, by: null, cond: cnd, turn }];
    }
    if ((m = t.match(/^自分の(.{1,30}?)は攻撃もブロックもされず、(.{2,30}?)(?:によって|で)相手に選ばれない$/))) {
      const x = fl(m[1]);
      if (x) {
        out.push({ k: "sel", who: "team", x, by: parseBy(m[2]), cond: null });
        out.push({ k: "noatk", who: "team", x, blk: true, cond: null });
        out.push({ k: "noblk", who: "team", x, cond: null });
        return out;
      }
    }
  }
  // ---- ブロックされない ----
  if ((m = s.match(new RegExp(`^(?:${COND}、)?(このクリーチャー|これを(?:クロス|装備)(?:した|している|してある)クリーチャー|自分の.{1,30}?|バトルゾーンにある自分の.{1,30}?)は、?(?:すべて)?(?:(.{1,44}?)(?:に|から)、?)?(攻撃またはブロック|攻撃もブロックも|ブロック)されない$`)))) {
    const [, cond, w, by0, what] = m;
    const wo = whoOf(w.replace(/^バトルゾーンにある/, ""));
    const by = by0 ? blkBy(by0) : {};
    if (!wo || !by) return [{ k: "manual", cat: "noblk" }];
    if (wo.who === "equip" && (Object.keys(by).length || cond || /攻撃/.test(what))) return [{ k: "manual", cat: "noblk" }]; // 担当 常在2：装備先は条件なしの「ブロックされない」だけ（SoloPlay の equipNoBlk）
    out.push({ k: "noblk", ...wo, by, cond: cond || null });
    if (/攻撃/.test(what)) out.push({ k: "noatk", ...wo, by, blk: true, cond: cond || null });
    return out;
  }
  if ((m = s.match(/^このクリーチャーは、?(.{1,20}?)にしかブロックされない$/))) {
    const x = fl(m[1]);
    return [x ? { k: "noblk", who: "self", by: { only: x }, cond: null } : { k: "manual", cat: "noblk" }];
  }
  if (/^(?:このクリーチャーは、?クリーチャーを攻撃する(?:とき|時)(?:、)?|クリーチャーを攻撃中、このクリーチャーは)ブロックされない$/.test(s)) return [{ k: "noblk", who: "self", by: {}, crAtk: true, cond: null }];
  if ((m = s.match(new RegExp(`^${COND}、攻撃またはブロックされない$`)))) return [{ k: "noblk", who: "self", by: {}, cond: m[1] }, { k: "noatk", who: "self", by: {}, blk: true, cond: m[1] }];
  if ((m = s.match(/^自分の(.{1,24}?)は、?(?:それ|そのクリーチャー)よりパワーの?が?小さいクリーチャーにブロックされない$/))) {
    const x = fl(m[1]);
    return [x ? { k: "noblk", who: "team", x, by: { smaller: true }, cond: null } : { k: "manual", cat: "noblk" }];
  }
  if ((m = s.match(new RegExp(`^${COND}、自分の(.{1,24}?)は、?(?:それ|そのクリーチャー)よりパワーの?が?小さいクリーチャーにブロックされない$`)))) {
    const x = fl(m[2]);
    return [x ? { k: "noblk", who: "team", x, by: { smaller: true }, cond: m[1] } : { k: "manual", cat: "noblk" }];
  }
  // 担当 常在2：守る側「このクリーチャーは、Xをブロックできない」（白金の守護者ラ・ブール・鎧兵機サーボルト）
  if ((m = s.match(/^このクリーチャーは、?(.{1,30}?)をブロックできない$/)) && !/攻撃|プレイヤー/.test(m[1])) {
    const x = fl(m[1]);
    if (x) return [{ k: "blkban", who: "self", x }];
  }
  // 担当 常在2：「「スピードアタッカー」を持つ（A でも B でもない）クリーチャーは、バトルゾーンに出たターン、攻撃できない」（両方のプレイヤー）
  if ((m = s.match(/^(「スピードアタッカー」を持つ)?、?(?:([^、。「」]{2,30}?)でない|([^、。「」]{2,30}?)でもない)?クリーチャーは(?:すべて)?、?バトルゾーンに出たターン、?攻撃できない$/)) && (m[1] || m[2] || m[3])) {
    const nr = (m[2] || m[3] || "").split(/でも/).filter(Boolean);
    return [{ k: "newban", sa: !!m[1], notRace: nr }];
  }
  // ---- 攻撃されない ----
  if ((m = s.match(new RegExp(`^(?:${COND}、)?(このクリーチャー|自分の.{1,30}?|バトルゾーンにある自分の.{1,30}?)は、?(?:(.{1,40}?)(?:に|から)、?)?攻撃されない$`)))) {
    const [, cond, w, by0] = m;
    const wo = whoOf(w.replace(/^バトルゾーンにある/, ""));
    const by = by0 ? blkBy(by0) : {};
    return [wo && by ? { k: "noatk", ...wo, by, cond: cond || null } : { k: "manual", cat: "noatk" }];
  }
  if ((m = s.match(/^(.{1,16}?)だけが、このクリーチャーを攻撃できる$/))) {
    const x = fl(m[1]);
    return [x ? { k: "noatk", who: "self", by: { not: x }, cond: null } : { k: "manual", cat: "noatk" }];
  }
  // ---- 攻撃できる（タップしていないクリーチャー） ----
  const UNT = "(?:タップされていない|タップされてない|タップしていない|アンタップしている|アンタップされている)"; // 中途半端の点検 28：タップされてない（ストームジャベリン・ワイバーン）
  if ((m = s.match(new RegExp(`^(?:${COND}、)?このクリーチャーは、?(?:バトルゾーンに)?(出(?:た|した)ターン(?:に、?|、|の間、?)?)?${UNT}(.{0,24}?)を攻撃できる$`)))) {
    const [, cond, nw, w] = m;
    const x = !w || w === "クリーチャー" ? { f: { type: "クリーチャー" } } : fl(w.replace(/^相手の/, ""));
    return [x ? { k: "untapatk", who: "self", tx: x, newOnly: !!nw, cond: cond || null } : { k: "manual", cat: "atkperm" }];
  }
  if ((m = s.match(new RegExp(`^(?:バトルゾーンにある)?(自分の)?(他の)?、?(.{1,24}?)は、?(?:すべて、?)?${UNT}(.{0,16}?)を攻撃できる$`)))) {
    const [, mine, other, w, tw] = m;
    const x = fl(w);
    const tx = !tw || tw === "クリーチャー" ? { f: { type: "クリーチャー" } } : fl(tw);
    return [x && tx ? { k: "untapatk", who: mine ? "team" : "all", x: { ...x, other: !!other }, tx, cond: null } : { k: "manual", cat: "atkperm" }];
  }
  if ((m = s.match(/^このクリーチャーは、?(.{1,24}?)だけを攻撃できる$/))) {
    const x = fl(m[1]);
    return [x ? { k: "onlyatk", tx: x } : { k: "manual", cat: "atkperm" }];
  }
  // ---- 可能ならブロックする・ブロックされる ----
  if (/^(?:相手のクリーチャーが攻撃する時、)?このクリーチャーは、?可能(?:なら|であれば)ブロックする$/.test(s)) return [{ k: "mustblk", who: "self" }];
  if (/^(?:バトルゾーンにある)?相手のクリーチャーは(?:すべて)?、?(?:「ブロッカー」を得、)?可能(?:なら|であれば)ブロックする$/.test(s)) return [{ k: "mustblk", who: "opp" }];
  if ((m = s.match(/^自分の(.{1,20}?)は(?:すべて)?、?可能(?:なら|であれば)ブロックされる$/))) {
    const x = fl(m[1]);
    return [x ? { k: "mustblk", who: "byme", x } : { k: "manual", cat: "lure" }];
  }
  // ---- タップして置く ----
  if (/^(?:バトルゾーンに(?:置く|出す)時、この(?:カード|クリーチャー)は|このクリーチャーをバトルゾーンに出す時、|このクリーチャーは、?バトルゾーンに)タップして置く$/.test(s)) return [{ k: "tapin", who: "self" }];
  if (/^相手のクリーチャーは、?バトルゾーンに出す時、?タップして置く$/.test(s)) return [{ k: "tapin", who: "opp" }];
  if ((m = s.match(/^自分の(.{1,30}?)は、?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?(?:置かれる|出る)$/))) { // 担当 常在2
    const x = fl(m[1]);
    if (x) return [{ k: "tapin", who: "team", x }];
  }
  if ((m = s.match(new RegExp(`^相手は、?(${CIV}(?:または${CIV})*)のクリーチャーをバトルゾーンに出す時、そのクリーチャーはタップして置く$`)))) return [{ k: "tapin", who: "opp", civ: m[1].split("または") }];
  if ((m = s.match(new RegExp(`^(${CIV})以外のクリーチャーは、?バトルゾーンに(?:出す時)?タップして置く$`)))) return [{ k: "tapin", who: "all", notCiv: m[1] }];
  if ((m = s.match(new RegExp(`^(${CIV})以外のクリーチャーは、?バトルゾーンに出す時タップして置く$`)))) return [{ k: "tapin", who: "all", notCiv: m[1] }];
  if (/^相手は、?(?:カードを(?:自身の)?マナゾーンに|自身のマナゾーンにカードを)置く時、タップして置く$/.test(s)) return [{ k: "tapin", who: "oppmana" }];
  // 担当 常在2：「「スピードアタッカー」を持つクリーチャーは、バトルゾーンにタップして出る」「闇のクリーチャーはタップして出る」（両方のプレイヤー）
  if ((m = s.match(/^((?!自分|相手|この|これ|こうして|その|それ|選んだ)[^、。]{1,30}?)は、?(?:すべて、?)?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?(?:出る|置かれる)$/))) {
    const x = fl(m[1]);
    if (x) return [{ k: "tapin", who: "all", x }];
  }
  // ---- とどまる（離れるかわりに） ----
  if (/^このクリーチャーがバトルゾーンを離れる時、2分の1の確率で、かわりにとどまる$/.test(s)) return [{ k: "stay", who: "self", ev: "leave", notGrave: false, untap: false, cond: null, turn: null, coin: true }]; // 続き17：超奇天烈 マスターG（SoloPlay：半々でとどまる（仮））
  {
    let t = s,
      turn = null;
    if ((m = t.match(/^(相手|自分)のターン中(?:に)?、?/))) (turn = m[1] === "相手" ? "opp" : "me"), (t = t.slice(m[0].length));
    let pre = null;
    if ((m = t.match(new RegExp(`^(バトルゾーンに自分のクリーチャーが\\d+体以上あれば)、`)))) (pre = m[1]), (t = t.slice(m[0].length));
    // 担当 silent：「（条件、）このクリーチャーは破壊されない」「〜、このクリーチャーは（バトルゾーンを）離れない」→ 破壊される（離れる）時、かわりにとどまる と同じに扱う
    {
      const nx = t.match(/^([^。「」]{2,60}?(?:なら|ければ|あれば))、(?:このクリーチャーは、?)?(?:バトルゾーンを)?(破壊されない|離れない)$/);
      if (nx && s7CondKnown(nx[1])) return [{ k: "stay", who: "self", ev: nx[2] === "破壊されない" ? "destroy" : "leave", notGrave: false, untap: false, cond: [pre, nx[1]].filter(Boolean).join("、"), turn }];
      const nm = t.match(new RegExp(`^(?:${COND}、)?このクリーチャーは、?(?:バトルゾーンを)?(破壊されない|離れない)$`)); // 担当 常在2：条件が読めるものは上の nx で
      const wo = nm && whoOf("このクリーチャー");
      if (wo) return [{ k: "stay", ...wo, ev: nm[2] === "破壊されない" ? "destroy" : "leave", notGrave: false, untap: false, cond: [pre, nm[1]].filter(Boolean).join("、") || null, turn }];
    }
    // 担当 常在2：「X は、（相手の呪文によって・破壊以外の方法で・バトル中・出たターン・パワーがN以下の間）離れない（破壊されない）」
    //   「相手の呪文の効果で X がバトルゾーンを離れる時、（そのクリーチャーは）離れずにとどまる」・「X がバトルに負けて破壊される時、墓地に置くかわりにとどまる」
    {
      const r2 = stayMore(t);
      if (r2) {
        const wo = r2.w === "これを装備したクリーチャー" ? { who: "equip" } : whoOf(r2.w); // 担当 常在2：ウエポンの装備先
        if (wo) return [{ k: "stay", ...wo, ev: r2.ev, notGrave: false, untap: false, cond: [pre, r2.cond].filter(Boolean).join("、") || null, turn, ...r2.o }];
      }
    }
    const sm = t.replace(/、(?:その|この)クリーチャーは墓地に置かれるかわりに/, "、墓地に置かれるかわりに").replace(/、その[^、。はが]{1,12}は(バトルゾーンを)?離れるかわりに/, "、そのクリーチャーは$1離れるかわりに").match(
      new RegExp(
        `^(このクリーチャー|これを(?:クロス|装備)(?:した|している|してある)クリーチャー|自分の(?:他の)?[^、。]{0,24}?)が(?:、)?(?:バトルゾーンを|バトルゾーンから)?(?:(自分の)?墓地以外の(?:どこか|ゾーン)に)?(離れる|破壊される|置かれる)時(にアンタップしていたら)?、(?:${COND}、)?(?:(?:このクリーチャーは|そのクリーチャーは)?(?:バトルゾーンを)?離れる|墓地に置かれる|墓地に置く)?かわりに、?(?:バトルゾーンに)?(?:とどまる|留まる)$`,
      ),
    );
    if (sm) {
      const [, w, , ev, untap, cond] = sm;
      const notGrave = /墓地以外/.test(t);
      if (ev === "置かれる" && !notGrave) return [{ k: "manual", cat: "stay" }];
      const wo = whoOf(w);
      if (!wo) return [{ k: "manual", cat: "stay" }];
      return [{ k: "stay", ...wo, ev: ev === "破壊される" ? "destroy" : "leave", notGrave, untap: !!untap, cond: [pre, cond].filter(Boolean).join("、") || null, turn }];
    }
    // 「バトルゾーンを離れる時、パワーが0より大きければ、かわりにとどまる」（主語なし＝このクリーチャー）・「このクリーチャーがバトルゾーンを離れる時、COND、このクリーチャーはバトルゾーンにとどまる」
    if ((m = t.match(new RegExp(`^(?:このクリーチャーが)?(?:バトルゾーンを)?離れる時、${COND}、(?:かわりに|(?:このクリーチャーは)?(?:バトルゾーンを)?離れるかわりに|このクリーチャーは)(?:バトルゾーンに)?(?:とどまる|留まる)$`)))) return [{ k: "stay", who: "self", ev: "leave", cond: m[1], turn }];
    if ((m = t.match(/^相手のターン中に、?バトルゾーンにある自分のクリーチャーが手札に戻される時、そのクリーチャーは手札に戻るかわりにバトルゾーンにとどまる$/)) || (m = s.match(/^相手のターン中に、?バトルゾーンにある自分のクリーチャーが手札に戻される時、そのクリーチャーは手札に戻るかわりにバトルゾーンにとどまる$/)))
      return [{ k: "stay", who: "team", x: { f: { type: "クリーチャー" } }, ev: "leave", toOnly: "hand", cond: null, turn: "opp" }];
    if ((m = s.match(/^相手のターン中に、?バトルゾーンにある自分の(【SL-[A-Z]+】クリーチャー)が手札に戻される時、そのクリーチャーは手札に戻るかわりにバトルゾーンにとどまる$/))) return [{ k: "stay", who: "team", x: { f: parseFilter(m[1]), mine: true }, ev: "leave", toOnly: "hand", cond: null, turn: "opp" }]; // 全カード点検 gb：蒼月の守護者グーゼ・ノース
  }
  // ---- 離れる（破壊される）時、パワーが0より大きければ、かわりに〜（オラクルなど：払えば残る） ----
  if ((m = s.match(/^(?:このクリーチャーが|これが)?(?:バトルゾーンを)?(離れる|破壊される)時、(?:パワーが0より大きく|パワーが0より大きければ)(?:、(自分の光のドラグハートがあれば))?、かわりに(.+)$/))) {
    const pay = payOf(m[3]);
    return [pay ? { k: "pay", who: "self", ev: m[1] === "破壊される" ? "destroy" : "leave", cond: m[2] || null, pay } : { k: "manual", cat: "repzone" }];
  }
  // 担当 abyssbattle：「このクリーチャーが（相手のクリーチャーと）バトルする時、かわりに〜」（ジャシン帝・ランブル・レクターなど：SoloPlay.jsx の bswapOf）
  if (bswapLine(s)) return [{ k: "bswap" }];
  // ---- 身代わりのバトル ----
  if ((m = s.match(/^自分の(他の)?(.{1,24}?)が(?:相手(?:の)?クリーチャーと)?バトルする時、かわりにこのクリーチャー(?:が|に|を)バトル(する|させてもよい|してもよい)$/))) {
    const x = fl(m[2]);
    return [x ? { k: "guard", x: { ...x, other: !!m[1] }, may: m[3] !== "する", ...(/相手の?クリーチャーとバトルする時/.test(s) ? { opp: 1 } : {}) } : { k: "manual", cat: "bguard" }];
  }
  // 続き6：安土の超人「自分の他のクリーチャーが相手のクリーチャーとバトルする時、かわりにこのクリーチャーをタップしてもよい。そうした場合、このクリーチャーがその相手クリーチャーとバトルする」
  if ((m = s.match(/^自分の(他の)?(.{1,24}?)が(?:相手(?:の)?クリーチャーと)?バトルする時、かわりにこのクリーチャーをタップしてもよい(?:。そうした場合、このクリーチャーがその相手クリーチャーとバトルする)?$/))) {
    const x = fl(m[2]);
    return [x ? { k: "guard", x: { ...x, other: !!m[1] }, may: true, tap: true, ...(/相手の?クリーチャーとバトルする時/.test(s) ? { opp: 1 } : {}) } : { k: "manual", cat: "bguard" }];
  }
  return out;
}
// 担当 常在2：とどまる（離れない・破壊されない）の、主語・原因・期間つきの言い方 → { w, ev, cond, o: { by, notDestroy, battle, notBl, newTurn, pmax, toOnly } }（読めなければ null）
const BY_RX = "相手の(?:、)?(呪文の効果|呪文|クリーチャーの能力または(?:相手の)?呪文|呪文またはクリーチャーの能力|クリーチャーの能力|カードの効果|効果)(?:によって|で)、?";
const byOf = (w) => (/呪文/.test(w) && /クリーチャー/.test(w) ? "crspell" : /呪文/.test(w) ? "spell" : /クリーチャー/.test(w) ? "cr" : "opp");
const SUBJ = "(このクリーチャー|これを装備したクリーチャー|自分の(?:他の)?[^、。はが]{1,24}?|名前に《[^》]+》とある自分のクリーチャー)";
function stayMore(t0) {
  let t = t0,
    m,
    cond = null;
  const o = {};
  if ((m = t.match(new RegExp(`^${COND}、`)))) (cond = m[1]), (t = t.slice(m[0].length));
  if ((m = t.match(new RegExp(`^${BY_RX}`)))) (o.by = byOf(m[1])), (t = t.slice(m[0].length));
  // 「X は（バトルゾーンから）手札に戻らない」
  if ((m = t.match(new RegExp(`^${SUBJ}は、?(?:バトルゾーンから)?(?:手札に戻らない|手札に戻されない)$`)))) return { w: m[1], ev: "leave", cond, o: { ...o, toOnly: "hand" } };
  // 「X は、〜離れない（破壊されない）」
  if ((m = t.match(new RegExp(`^${SUBJ}は、?(.*?)(?:バトルゾーンを)?(離れない|破壊されない)$`)))) {
    let w = m[1],
      mid = m[2];
    const ev = m[3] === "破壊されない" ? "destroy" : "leave";
    let k;
    for (let i = 0; i < 6 && mid; i++) {
      mid = mid.replace(/^[、]/, "");
      if ((k = mid.match(new RegExp(`^${BY_RX}`)))) (o.by = byOf(k[1])), (mid = mid.slice(k[0].length));
      else if ((k = mid.match(/^すべて、?/))) mid = mid.slice(k[0].length);
      else if ((k = mid.match(/^破壊以外の方法で、?/))) (o.notDestroy = true), (mid = mid.slice(k[0].length));
      else if ((k = mid.match(/^バトルに負けた時以外、?/))) (o.notBl = true), (mid = mid.slice(k[0].length));
      else if ((k = mid.match(/^(?:バトル中|バトルで|バトルによって)、?/))) (o.battle = true), (mid = mid.slice(k[0].length));
      else if ((k = mid.match(/^攻撃中(?:は)?、?/))) (o.atk = true), (mid = mid.slice(k[0].length)); // 担当 常在2：無敵王剣 ギガハート
      else if ((k = mid.match(/^(?:バトルゾーンに)?(?:出た|召喚された)ターン(?:の間)?、?/))) (o.newTurn = true), /召喚/.test(k[0]) && (o.sumTurn = true) /* Q&A 33419：召喚で出た時だけ */, (mid = mid.slice(k[0].length));
      else if ((k = mid.match(/^パワーが(\d+)以下の間、?/))) (o.pmax = +k[1]), (mid = mid.slice(k[0].length));
      else break;
    }
    if (mid) return null;
    if (o.battle && ev !== "destroy") return null;
    return { w, ev, cond, o };
  }
  // 「（相手の呪文の効果で、）X が（バトルゾーンを・から）離れる（手札に戻される）時、（そのクリーチャーは）離れずに（離れるかわりに）とどまる」
  if ((m = t.match(new RegExp(`^${SUBJ}が、?(?:バトルゾーンを|バトルゾーンから)?(離れる|手札に戻される|バトルに負けて破壊される|破壊される)時、(?:(?:その|この)クリーチャーは)?(?:バトルゾーンを|バトルゾーンから)?(?:離れずに|離れるかわりに|手札に戻されるかわりに|墓地に置くかわりに|墓地に置かれるかわりに)(?:バトルゾーンに)?(?:とどまる|留まる)$`)))) {
    if (!o.by && !/バトルに負けて/.test(m[2])) return null; // 原因のない形は上の読み取り（s7 本体）に任せる
    if (/手札に戻される/.test(m[2])) o.toOnly = "hand";
    if (/バトルに負けて/.test(m[2])) o.battle = true;
    return { w: m[1], ev: /破壊/.test(m[2]) ? "destroy" : "leave", cond, o };
  }
  return null;
}
// 「パワー5000以下のクリーチャー」「光または水のクリーチャー」「これよりパワーが小さいクリーチャー」→ { smaller, x（合うものにだけ）}（読めなければ null）
function blkBy(w0) {
  const w = w0.replace(/、$/, "");
  if (/^(?:(?:これ|このクリーチャー|それ)よりパワー(?:が|の)小さい|パワーが(?:これ|このクリーチャー)より小さい)クリーチャー$/.test(w)) return { smaller: true };
  if (/^(?:これ|このクリーチャー)よりコストが小さいクリーチャー$/.test(w)) return { smallerK: true };
  if (/^同じ文明(?:を持つ|の)クリーチャー$/.test(w)) return { sameCiv: "self" }; // 担当 常在2：電脳聖霊グラリス（攻撃される側と同じ文明）
  if (/^(?:このクリーチャーと同じ文明を持つ|バトルゾーンにある自分のクリーチャーと同じ文明を持つ)クリーチャー$/.test(w)) return { sameCiv: /バトルゾーン/.test(w) ? "board" : "self" };
  const x = fl(w);
  return x ? { x } : null;
}
// 払う置換の内容
function payOf(t) {
  let m;
  if ((m = t.match(/^自分のランダムなシールド(?:1つ|ひとつ)を(墓地に置く|手札に戻す|手札に加える)$/))) return { k: "shield", to: /墓地/.test(m[1]) ? "grave" : "hand" };
  if ((m = t.match(/^自分の他のコストの最も小さい(.{1,12}?)(?:1つ|1体)を破壊する$/))) {
    const x = fl(m[1]);
    return x ? { k: "destroyMin", x } : null;
  }
  if ((m = t.match(/^自分の墓地からランダムなカード(\d+)枚を山札の一番下に置く$/))) return { k: "graveBottom", n: +m[1] };
  return null;
}

// ---------- 置き場所の置換（s4Repl と同じ形） ----------
const DEST = [
  [/^(?:自分の|持ち主の)?手札に(?:戻す|加える)$/, { to: "hand" }],
  [/^(?:自分の|持ち主の)?マナゾーンに置く$/, { to: "mana" }],
  [/^表向きにして、?(?:新しいシールドとして)?(?:自分の)?シールド(?:ゾーン)?に(?:置く|加える)$/, { to: "shield", upf: true }], // 超救命主 タイヨー（表向き。Q&A 39393）
  [/^(?:表向きにして、?)?(?:新しいシールドとして)?(?:自分の)?シールド(?:ゾーン)?に(?:置く|加える)$|^シールド化する$/, { to: "shield" }],
  [/^(?:自分の|持ち主の)?山札の(?:一番)?下に置く$/, { to: "deck", bottom: true }],
  [/^このクリーチャーの下に(?:置く|重ねる)$/, { to: "under" }],
  [/^(?:自分の|持ち主の)?山札に(?:戻して|加えて)シャッフルする$/, { to: "deck", shuffle: true }], // 常在2：ボルコフ・紫苑 // 常在2：死神の魔龍虫ビャハ・聖霊龍王 ジーク・キャヴァリエ
];
const replCache = new Map();
export function s7Repl(card) {
  if (!card || !card.e) return [];
  const key = (card.n || "") + "\u0000" + card.e;
  if (replCache.has(key)) return replCache.get(key);
  const out = replRaw(card);
  replCache.set(key, out);
  return out;
}
function replRaw(card) {
  const out = [];
  for (const s0 of sentsS7(card)) {
    const { lbl, s } = splitLbl(s0);
    if (lbl) continue;
    // 担当 常在2：「名前に《X》とある自分のクリーチャー」「自分の「KW」を持つクリーチャー」も主語に
    // 担当 常在2：古い書き方「このクリーチャーがバトルゾーンから自分の墓地に置かれるとき、裏向きにして自分のシールドに加える」＝破壊される時、かわりにシールドへ
    const s1 = s.replace(/^このクリーチャーがバトルゾーンから(?:自分の)?墓地に置かれる(?:とき|時)、(?:裏向きにして)?(?:自分の)?(シールド(?:ゾーン)?に加える|手札に戻す|マナゾーンに置く)$/, "このクリーチャーが破壊される時、かわりに$1");
    let m = s1.replace(/^自分の、名前に《/, "自分の名前に《").replace(/^自分の他の、/, "自分の他の").replace(/^自分の((?:(?:光|水|闇|火|自然)、)+)または(光|水|闇|火|自然)の/, (x, a1, b1) => `自分の${a1.split("、").filter(Boolean).join("または")}または${b1}の`).replace(/^(自分の(?:光|水|闇|火|自然)(?:または(?:光|水|闇|火|自然))*の)、/, "$1").replace(/^(自分の[^、。]{1,12}?が破壊される時、)その[^を、。]{1,12}?を墓地に置くかわりに(?:自分の)?/, "$1そのクリーチャーを墓地に置くかわりに") /* 常在2：霊樹幻獣カラフール・究極神アク・超救命主 タイヨー */.replace(/^(?:自分の、?)?名前に《([^》]+)》とある自分の(クリーチャー)が/, "自分の名前に《$1》とある$2が").replace(/^自分の「([^」]+)」を持つクリーチャーが/, "自分の「$1」を持つクリーチャーが").match(new RegExp(`^(?:(このクリーチャーまたは)?(?:これが|このクリーチャーが)?(?:(自分の(?:他の)?(?:[^、。「」]|「[^」]+」){0,32}?)が)?)?(破壊される|バトルゾーンを離れる|離れる)時、(?:${COND}、)?(?:(?:その|この)クリーチャーを)?(?:墓地に置く|墓地の|バトルゾーンを離れる|離れる)?かわりに、?(.+?)(てもよい)?$`));
    if (!m) continue;
    const [, both, team, ev0, cond, body0, may] = m;
    const body = body0.replace(/置い$/, "置く").replace(/シャッフルし$/, "シャッフルする").replace(/戻し$/, "戻す").replace(/加え$/, "加える").replace(/^(?:このクリーチャーを|そのクリーチャーを|それを)/, "");
    const dh = team && selfPayGB("ally", body0) ? null : DEST.find(([r]) => r.test(body)); // 全カード点検 gb
    if (!dh) continue;
    const ev = ev0 === "破壊される" ? "destroy" : "leave";
    const base = { ev, cond: cond || null, may: !!may, once: false, turn: null, tapped: false, dest: { ...dh[1] }, text: s0 };
    if (!team || both) out.push({ ...base, who: "self", f: null, other: false });
    if (team) {
      const x = fl(team);
      if (!x) continue;
      out.push({ ...base, who: "ally", f: x.f, other: !!both || x.other, tapped: x.tap === "tapped" });
    }
  }
  return out;
}

// ---------- 自動で処理しない文（手で処理の知らせ） ----------
const W4_RX = /選(?:べない|ばれない|ぶことはできない)|ブロックされ(?:ない|ず)|攻撃(?:され|を受け)ない|可能(?:なら|であれば)[^。]*(?:攻撃|ブロック)|攻撃(?:でき|しない)|かわりに|代わりに|とどまる|留まる|アンタップしない|アンタップさせなく|タップして(?:バトルゾーンに)?(?:置く|置かれる)|ゲームに(?:勝|負)|負けない|できない|られない|せない|けない|れない|出ない|戻らない|置かれない|捨てられない|ブレイクしない|トリガーしない|2度トリガー|クロスギア|メテオバーン|リンクして|超次元ゾーンから|ガチンコ・ジャッジする$/;
// ほかで読んでいる（または s2 が「手で確かめる」に出している）文は除く
const S2_NOTE = /(?:できない|できず|されない|されず|選ばれない|選べない|アンタップしない|可能(?:なら|であれば)[^。]*攻撃する|タップして(?:バトルゾーンに)?(?:出る|置かれる)|破壊されない|扱わない)$/;
const PERM = { spell: true, cost: 0, civs: [] };
const DUMMY = { n: "", k: "1", c: [], t: "クリーチャー", r: [], e: "" };
// 続き5：SoloPlay などで自動にした文（doneElsewhere と s7Auto の両方で使う）
const DONE5 = [
  /^このクリーチャーの「シールド・プラス」能力を使った時、その重ねたシールドの束を見てその中から1枚選び、自分の山札の一番上に置く$/, // 続き17：チェレンコ（effects の【CHERENKO】・fx/b4 の cherenko）
  /^相手のクリーチャーが攻撃するなら、その攻撃先は自分が選ぶ$/, // 続き17：水神 ミヅハノメノカミ（SoloPlay：攻撃を受ける画面で、攻撃先を自分のタップしているクリーチャーに変えられる）
  /^このクリーチャーがシールドをブレイクする時、かわりに数字を1つ選んで言う$/, // 続き17：ジギー“TND”ボルト（SoloPlay の atk の jg：受ける側で処理）
  /^自分のグランド・デビルがシールドをブレイクする時、シールドをブレイクするかわりにカード名をひとつ選んで言う$/, // 続き17：封魔ダンリモス（atk の dnm）
  /^相手が呪文を唱えた時、その呪文とコストが同じジョーカーズ・カードを1枚、自分の手札から捨ててもよい。?そうしたら、その呪文は効果を失う$/, // 続き17：オラマッハ・ザ・ジョニー（SoloPlay：唱える側で jkc を見て止める）
  /^このクリーチャーとのバトルによって相手クリーチャーが破壊される時、かわりに自分はジャイアント・メクレイド8してもよい$/, // 続き17：振舞の超人（handprot の battleLoseTo＝mek8・SoloPlay の vsBattle）
  /^各ターン、はじめて相手が使ったカードの効果で、相手はこのクリーチャーを選べない$/, // 続き17：偽りの名 リベルラ（SoloPlay の oact の fits：useLog の1枚目）
  /^相手のクリーチャーが出て、その能力がトリガーする時、かわりに自分がその能力を使う$/, // 続き17：The邪悪 寄成ギョウ（SoloPlay：出る側で相手に borrow を送る）
  /^このクリーチャーがバトルする時、かわりに自分の[^、。]{1,12}?クリーチャーにバトルさせてもよい$/, // 続き14：ムーンベル シアン（SoloPlay の s7Guard）
  /^このクリーチャー(?:が攻撃をブロックした時|の攻撃がブロックされた場合)、バトルは行われない(?:。ただし、両クリーチャーはタップしたままである)?$/, // 続き14：SoloPlay vsBattle
  /^このクリーチャーを召喚する時、自分のマナゾーンにある[^、。]{1,10}?(?:のマナの数字は、?|を好きな数選び、そのマナの数字を)1のかわりに\d(?:になる|にしてもよい)$/, // 続き14：SoloPlay originTwo
  /^自分のターン中、攻撃する前ならいつでも、そのカードがクリーチャーなら召喚してもよい(?:。それが呪文なら唱えてもよい)?$/, // 続き14：SoloPlay のカードのメニュー（“T-風”戦車 ガンデルン）
  /^このクリーチャーを出す時、自分の山札の上から1枚を表向きでシールド化する(?:。こうして進化ではないクリーチャーをシールド化したら、このクリーチャーはそのクリーチャーになり、さらに下の3つの能力を持った状態で出る)?$/, /^これを出す時にシールド化したシールドが離れた時、このクリーチャーを手札に戻す$/, // 続き14：秘王邪伏 メモッタ（SoloPlay の memotta・memoSh）
  /^横向きのカードが相手の超GRを離れた時、相手はゲームに負ける$/, // 続き14：受け手の SoloPlay（G.R.QX.）
  /^5\.S\.D\.[:：]このクリーチャーがシールドをブレイクする時、相手はそのシールドのカードを手札に加えるかわりに、自身の山札の上から\d+枚目の位置に横向きに刺す$/, // 続き14：fx/s4.js の s4BreakTo（pos・sw）と、受け手の SoloPlay（Q.Q.QX.）
  /^このクリーチャーが進化する時、このカードをクロスギア側に裏返し、その進化クリーチャーにクロスする$/, // 続き14：SoloPlay の stackEvo（魔導獣イノセント）
  /^このカードは、?龍魂解放以外の方法で裏返されない$/, // 続き14：SoloPlay の flipself・dhflip で止める（ガイアールの伝説）
  /^自分の他のオーラをクリーチャーに付けた時、このオーラを、?これが付いているクリーチャーからそのクリーチャーに付けてもよい$/, /^これを付けたクリーチャーがバトルゾーンを離れた時、このオーラを自分の他のGRクリーチャーに付けてもよい$/, // 続き14：時卍龍 ミラダゲンム（fx/aura.js）
  /^これを付けたクリーチャーの攻撃の終わりに、それに付いている他のオーラ1枚につき、GR召喚を1回する(?:。その後、こうして召喚したGRクリーチャーにそのオーラを付ける)?$/, // 続き14：fx/aura.js の aurasplit（ΦΦΝ ユリアンラウド）
  /^ルナティック進化\[[^\]]+\][:：]このクリーチャーを《[^》]+》に究極進化させる$/, // 続き14：SoloPlay のカードのメニュー（src/fx/lunatic.js）
  /^スーパー龍解[:：]自分の(?:《[^》]+》)+がある時、このドラグハートとそれら1つずつを裏返しリンクさせる$/, // 続き14：SoloPlay の覚醒リンクの見張り（龍魂城閣 レッドゥル）
  /^自分がツインパクトカードの呪文側を手札から唱えた時、そのコストがクリーチャー側のコスト以上なら、唱えた後、そのカードを墓地に置くかわりに出す$/, // 続き7：SC龍飛→SC風流（SoloPlay の finish）
  /^相手がそれに対して「はい」と応えた場合、このクリーチャーはバトルゾーンにとどまる$/, // 続き7：デビルベッカムXXX（SoloPlay の leaveCheck で相手の答えを選ぶ）
  /^相手の呪文によってこのクリーチャーがバトルゾーンを離れる時、かわりに、このクリーチャーにクロスしてあるクロスギアを\d+枚墓地に置いてもよい$/, // 続き7：維新の超人（SoloPlay の leaveCheck）
  /^自分のエイリアンが相手の呪文によって破壊された場合、相手は自身のクリーチャーを\d+体選び、破壊する$/, // 続き7：竜骨なる者ザビ・リゲル（SoloPlay：差分で相手の呪文による破壊を見る）
  /^自分のエイリアンのパワーが相手の呪文によって\d+以下に減らされた場合、相手は自身のクリーチャーを\d+体選び、破壊する$/, // 続き7：竜骨なる者ザビ・リゲル（SoloPlay：相手の tmp の受け取り）
  /^このクリーチャーがリンクしていて、自分の「ブロッカー」を持つクリーチャーが破壊される時、そのクリーチャーを墓地に置くかわりに手札に戻してもよい$/, // 続き7：極上神プロディジー（s4Repl：リンクしていれば、ブロッカー持ちの破壊を手札へ）
  /^これと《雷刃 ?ブシドー・スピリット》をクロスしたクリーチャーが《雷刃 ?ブシドー・スピリット》の能力で破壊される時、そのクリーチャーは墓地に置かれるかわりにバトルゾーンにとどまる$/, // 続き13：風刃 カミカゼ・スピリット（SoloPlay の eqAtkWatchers：ブシドーの破壊を外す）
  /^メテオバーン[:：]プレイヤーが呪文を実行する時、かわりにこのクリーチャーの下にあるカードを1枚墓地に置き、その実行するカードを持ち主の墓地に置いてもよい(?:。.*)?$/, // 続き13：超神星マーキュリー・ギガブリザード（SoloPlay の useCard：相手の呪文を打ち消す（仮）コスト5以上・c8 の mbUnder）
  /^相手のターン中、相手の呪文の効果が実行される時、「?ノーン!!」?と叫びながらこのクリーチャーを山札の下に置いてもよい(?:。そうしたら、その呪文の効果を無視する)?$/, // 続き13：王来文具ケシキング（SoloPlay の useCard：（仮）コスト5以上の呪文）
  /^メテオバーン1[:：]相手のクリーチャーがバトルゾーンに出て、その能力がトリガーする時、かわりにこのクリーチャーの下にあるカード1枚を墓地に置く(?:。そうした場合、その能力はトリガーしない)?$/, // 続き13：超神星ヴァルカン・アンチャンス（SoloPlay の dblEffs：相手の画面で出た時の能力を外し、c8 の mbUnder で下のカードを墓地へ）
  /^相手のクリーチャーがバトルゾーンに出て、その能力がトリガーする時、かわりに「?ノーン!!」?と叫びながらこのクリーチャーを破壊してもよい(?:。そうしたら、その能力はトリガーしない)?$/, // 続き6：消王ケシカス（SoloPlay の dblEffs：相手の画面で。（仮）コスト5以上の時に使う）
  /^このクリーチャーが相手のクリーチャーとバトルする時、かわりに相手とジャンケンする(?:。負けたプレイヤーは自身のバトルしているクリーチャーを破壊する)?$/, // 続き6：S・マネーキ（SoloPlay の vsBattle）
  /^各ターンに一度、ジャンケンで負ける時、かわりに勝ったことにしてもよい$/, // 続き6：「拳」の頂 デシブコ・グーチーパ（SoloPlay の janken：jkSave）
  /^各ターン、自分の水の、1体目のクリーチャーと1枚目の呪文を、それぞれコストを支払わずに実行してもよい$/, // 続き6：龍素王 Q.E.D.（SoloPlay の redsFor：qed）
  /^クリーチャーが、?このクリーチャーとのバトルに負けて破壊される時、そのクリーチャーを墓地に置くかわりに持ち主の手札に戻してもよい$/, // 続き6：無敵巨兵パラディーンS（handprot の battleLoseTo：handmay）
  /^このクリーチャーのBR能力を使った時、それがこのターン中3回目なら、(?:自分のマナゾーンのカードをすべてアンタップする|コストの合計が6以下になるよう、呪文を2枚まで自分の手札から選び、コストを支払わずに唱えてもよい)$/, // 続き6：ファビュラス一番ドリップ（SoloPlay の doUse：brCntRef）
  /^(?:自分のシールドを相手が選ぶ時、相手が選ぶかわりに自分が選ぶ|相手のシールドを自分が選ぶ時、自分が選ぶかわりに相手自身が選ぶ|相手が自分のシールドを選ぶ時、かわりに自分が選んでもよい|自分のシールドが相手クリーチャーにブレイクされる時、ブレイクされるシールドを裏向きのまま自分で選ぶ)$/, // 続き6：メロッペ・「古の守護者」・アル・バビロン（SoloPlay の shSelfPick：ブレイクの受け取り）
  /^このクリーチャーがバトルを始める時、バトルゾーンにある自分の他のドリームメイトをかわりにバトルさせてもよい$/, // 続き6：囚われのパコネコ（SoloPlay の s7Guard）
  /^自分のマナゾーンのカードをタップして呪文を唱える時、そのうちの好きな枚数のカードの、マナの数字を2にしてもよい$/, // 沸天混成 ジョバンセン・ガロウズ（SoloPlay の支払い：jobaOn）
  /^自分が唱えたナイト呪文のKM能力を、追加でもう一度使ってもよい$/, // 氷牙の魔筆マクシミリアン王（SoloPlay の rep：knight／knightone を1回ふやす）
  /^このクリーチャーは、バトルゾーンにある自分の他の、名前が《スペース・セブ・ポセイドン》ではないエイリアンのSC能力をすべて得る$/, // スペース・セブ・ポセイドン（SoloPlay の scCheck）
  /^この(?:フィールド|クリーチャー)が(?:GP|V)?覚醒リンクした時、自分の山札の上から10枚を見る(?:。その中から2枚まで選び、手札に加える。その後、自分の山札をシャッフルする)?$/, // エンジョイプレイ!（SoloPlay の awlink の後）
  /^(?:V|GP)覚醒リンク[:：](?:バトルゾーンに)?自分の(?:《[^》]+》(?:と|、)?)+がある時、それら1体ずつとこのクリーチャーを裏返しリンクさせる$/, // 勝利のプリンプリンなど（SoloPlay の eCheck：awlink）
  /^SF[−\-ー―]自分がカードを引く時、かわりにその2倍の枚数のカードを引いてもよい$/, // ピロロン（SoloPlay の drawDblEff）
  /^バトルゾーンにある間、このクリーチャーは名前に《[^》]+》を追加する$/, // ボルメテウス・剣誠・ドラゴン（effects の matchFilter：バトルゾーンでは名前を2つ）
  /^このクリーチャーのコストを支払う時、自分のマナゾーンにある無色カードのみタップできる$/, // 教化のクリス ハラ＆ミッタ（SoloPlay の支払い：colorlessPayOnly）
  /^自分が呪文を唱える時、自分のクリーチャーを好きな数タップしてもよい(?:。こうしてタップしたクリーチャー1体につき、その呪文を唱えるコストを1少なくする)?$/, // カエルB ジャック（SoloPlay の redsFor：kaeru）
  /^[<＜]鬼タイム[>＞]自分と相手のシールドの数が合計6つ以下なら、このクリーチャーの攻撃中、自分のカードはシールドゾーンを離れない$/, // キズグイ変怪（SoloPlay の place）
  /^相手が、?クリーチャーによる攻撃以外の方法でゲームに勝つ時、かわりに自分の手札にあるこのカードを捨ててもよい$/, // 完全防御革命（SoloPlay の loseSave：oppwin）
  /^相手のクリーチャーが出るか攻撃することによってその能力がトリガーする時、これが進化クリーチャーなら、かわりにその能力はトリガーしない$/, // 「GG」-001（SoloPlay の dblEffs：相手の画面で出た時・攻撃する時の効果を外す）
  /^相手のクリーチャーが自分のシールドをブレイクする時、そのシールドを手札に加えるかわりに墓地に置いてもよい$/, // 魔聖デス・アルカディア（SoloPlay の vsTake：gk）
  /^自分のシールドがブレイクされる時、そのシールドを見る(?:。それを手札に加えるかわりに(?:自分の)?墓地に置いてもよい。そうしたら、こうして墓地に置いたカードのいずれかと同じコストのハンター・サイキック・クリーチャーを1体、自分の超次元ゾーンから出す)?$/, // ガイアール・カイザー（SoloPlay の vsTake：gk）
  /^このクリーチャーが破壊される時、このクリーチャーの下にあるカード1枚につき、相手は自身のクリーチャーを1体選んで破壊する$/, // フレデリック・ショーイン（SoloPlay の place：相手に破壊を頼む）
  // ゲームの処理がない文（お祝い・冗談のカード）：何もしない
  /^このカードを手に入れた時、松本大先生をお祝いする気持ちになり、デュエル・マスターズを好きになる$/, // デュエルマンガ家・キング
  /^大先生にこのカードを見せ、「おめでとうー[!！]」と叫んでもよい(?:。そうしたら、大先生に「ありがとうー[!！]」と言ってもらう)?$/, // デュエルマンガ家・キング
  /^Jブレイカー[:：]このカードがアタックする時、常識を覆す漫画を産み出すことが出来る$/, // デュエルマンガ家・キング
  /^超無限っぽい進化[:：]ぷにるに砂鉄を飲ませることで進化するかもしれない$/, // 悪魔っぽい世界ワルイプニル
  /^このスライムが出た時、相手のコタローはおこづかいの数字が0になるかもしれない$/, // 悪魔っぽい世界ワルイプニル
  /^シールド・フォース[:：]このクリーチャーに「バトルゾーンを離れる時、パワーが0より大きければ、かわりにとどまる。?」と「自分のターン終了時、アンタップする。?」を与える$/, // 八重の精霊（cleanText：SF のアンタップ／SoloPlay の cantLeave：とどまる）
  /^誰も、?山札からバトルゾーンに、?裏向きのままカードを置けない$/, // 八重の精霊パーフェクト・エイティー（SoloPlay の place）
  /^このクリーチャーがバトルゾーンを離れる時、一番上のカードだけがバトルゾーンから離れる$/, // 太陽王ソウル・フェニックス（SoloPlay の place：sfTop）
  /^(?:[A-Z]{2}[−\-―])?(?:どの|どんな|好きな)(?:種族|文明)の進化クリーチャーを、?このクリーチャーの上に置いてもよい$/, // 式神イノセント（s1 の evoAnyS1：進化の重ね先）
  /^自分の名前に《[^》]+》とある進化クリーチャーを、?このクリーチャーの上に置いてもよい$/, // 翔天幻風ラルック（s1 の evoNameS1）
  /^自分のD2フィールドがバトルゾーンにある時、誰もD2フィールドをバトルゾーンに出せない$/, // 族長の魂友 ワチャゴナ（SoloPlay の place：wcgOn・相手には wcg）
  /^このカードがどのクリーチャーにもクロスされていない時、クリーチャーは攻撃1回につきシールドを1枚しかブレイクできない$/, // インパクト・アブソーバー（SoloPlay の iaOn：ブレイクの数・相手には ia）
  /^自分のタップしているクリーチャーを1体アンタップして、相手クリーチャーの攻撃先をそのクリーチャーまたは自分のタップしているクリーチャーに変更してもよい$/, // 大審絆官 イマムーグ（s2 の redirS2：SoloPlay の攻撃先の変更）
  /^各ターンに一度、コスト\d+以下のクリーチャーを1体以上自分の手札から捨てる時、それらを墓地に置くかわりにすべて出してもよい$/, // グラディアン・バレット・ドラゴン（handes2 の h2BattleRepl）
  /^相手のターン中、自分の手札を捨てる時、その手札のかわりにこのクリーチャーを破壊すれば1枚も捨てなくてよい$/, // 円舞の使徒ラストル（handes2 の h2IsLastoru）
];
const done5 = (x) => DONE5.some((r) => r.test(x));
function doneElsewhere(card, s) {
  if (done5(s)) return true;
  if (/^自分の「シールド・プラス」能力を使った後、そのシールドを見てもよい$/.test(s)) return true;
  if (/^このクリーチャーを「G・ストライク」で相手に見せた時、自分の山札の上から1枚目を表向きにする。それが進化ではないレクスターズなら出してもよい。そうしたら、このクリーチャーをその上に置く$/.test(s)) return true; // 続き12：ミノガミ ＜サガ.Star＞（a18 の gsA18 で rev0） // 続き12：蒼神龍アル・バビロン（SoloPlay の shieldstack の後でそのシールドを見せる）
  if (/^KZ\s*[−\-ー:―]/.test(s)) { const kz = kzOf(card); if (kz && kz.steps.length && !kz.steps.some((x) => ["manual", "opp", "note", "ask"].includes(x.k))) return true; } // 常在2：KZ能力（キズナで使う）が読めているもの
  if (/^これを装備したクリーチャーは、?攻撃されない$/.test(s)) return true;
  if (/^クリーチャーの封印を外せない$/.test(s)) return true; // 502：禁断（SoloPlay の unsealOne）
  if (/^このクリーチャーが破壊される時、このクリーチャーの下に重ねたカードをすべて自分のマナゾーンに置き、このクリーチャーを墓地に置くかわりに裏向きにしてシールドに加える$/.test(s)) return true; // 587：霊流星バルファート（SoloPlay の place）
  if (/^自分のターン中、自分の水または火の、進化ではないクリーチャーが召喚によって出た時、そのクリーチャーを表向きにして山札の上に置いてもよい(?:。そうしたら、そのクリーチャーを山札の上から出す)?$/.test(s)) return true; // 586：激沸騰！オンセン・ガロウズ（SoloPlay の差分）
  if (/^このクリーチャーをアンタップする時、かわりに自分の山札の上から1枚目を表向きにする(?:。それがドリームメイトなら、出してもよい。それ以外なら、マナゾーンに置く)?$/.test(s)) return true; // 584：眠りの森のメイ様（ターンのはじめのアンタップ：SoloPlay）
  if (/^名前に《モモキング》とある、コスト6以上の進化クリーチャーが出た時、このクリーチャーを自分の手札からその上に置いてもよい$/.test(s)) return true; // 583：究極英雄 キング・モモキング（SoloPlay：手札から）
  if (/^自分が「マジボンバー」能力を使ってクリーチャーをバトルゾーンに出した時、相手のクリーチャーを1体選んでもよい。?(?:その2体をバトルさせる)?$/.test(s)) return true; // 582：砕砕-スプレー（SoloPlay の fxDo：mjb）
  if (/^OVERハイパー化[:：]自分の他のクリーチャーを\d+体タップする$/.test(s)) return true; // 580：ジャシン帝（effects の hyperPair）
  if (/^このカードが自分のシールドゾーンで表向きであれば、自分のクリーチャーを召喚した時または呪文を唱えた時、カードを1枚引いてもよい$/.test(s)) return true; // 579：百識 アカシック（SoloPlay の useLog の差分）
  if (/^各ターンに(?:一|1)度、相手がクリーチャーではないカードを実行する時、(?:このエレメントがタップしていれば、)?かわりにそのカードを持ち主のマナゾーンに置いてもよい$/.test(s)) return true; // 576：うららかもも＆ミノマル・デル・フィンの虹勲章（SoloPlay の useCard：相手の側で）
  if (/^<?キリフダReVo>?[:：]?このクリーチャーが「キリフダッシュ」能力によってバトルゾーンに出たターンの間、相手がクリーチャーをバトルゾーンに出す時、相手はかわりにそれをマナゾーンに置く$/.test(s)) return true; // 575：スパダチ ケントナークR（vsSnapOf の kfm）
  if (/^自分のターンに1度、相手のクリーチャーが出る時、自分の手札が1枚以下なら、かわりにそのクリーチャーを墓地に置いてもよい$/.test(s)) return true; // 574：楽蛇の虚 フミガルド（SoloPlay の place：相手の側で）
  if (/^自分のNEO進化クリーチャーは、カードが3枚以上含まれていて、そのパワーが0より大きければ離れない$/.test(s)) return true; // 573：PERFE910-御代紅海（SoloPlay の cantLeave）
  if (/^マナ武装(\d+)[:：]自分のマナゾーンに自然のカードが\1枚以上あれば、自分の自然のクリーチャーは、それよりパワーが小さいクリーチャーにブロックされ(?:ない|ず、破壊される時、かわりにマナゾーンに置く)$/.test(s)) return true; // 571：豪勇者「猛攻の面」（atk の bsm）
  if (/^このクリーチャーを出す時、自分のクロスギアを好きな枚数これにクロスする$/.test(s)) return true; // 570：試作品 クロコギア（effects の cleanText で出た時に）
  if (/^デュエリスト(?:・リンク)?[:：][^:：、。]{1,12}$/.test(s)) return true; // デュエリスト（SoloPlay の zoneOpts と dmLink）
  if (/^(?:各ターンに1度、)?自分の超次元ゾーンから、?(?:クリーチャーを召喚|カードを実行)してもよい$/.test(s)) return true; // 566：スリヴァーの女王・ムロク・旧パンドラ（SoloPlay の zsh）
  if (/^すべてのクリーチャーは、?「スピードアタッカー」を得、ブロックできない$/.test(s)) return true; // 565：終剣連結 アビスハリケーン（effects の cleanText で2行に：staticBuffs と playerRestrictions）
  if (/^相手がクリーチャーを選ぶ時、これが付いている、?タップしているクリーチャーは選べない$/.test(s)) return true; // 564：肆幻ウナバレズ（vsSnapOf の condNs）
  if (/^相手が自身の山札を1枚以上見る時または表向きにする時、相手はかわりに自身の山札の上から1枚目を表向きにする$/.test(s)) return true; // 563：飛ベル津バサ「曲通風」（vsSnapOf の rv1）
  if (/^自分のGRクリーチャーが3体以上あれば、このクリーチャーの攻撃先は変更できない$/.test(s)) return true; // 557：“極限駆雷”ブランド（atk の nrd）
  if (/^マナドライブ\d+[:：]自分のマナゾーンのカードが\d+枚以上で(?:光|水|闇|火|自然)文明があれば、各ターン、相手がはじめて攻撃する時、可能ならこのクリーチャーを攻撃する$/.test(s)) return true; // 556：イイネIV（vsSnapOf の lu）
  if (/^相手は、?自身の山札を見れず(?:、表向きにでき(?:ず|ない))?(?:、順序を変えられない)?$/.test(s)) return true; // 555：山札を見られない（vsSnapOf の ndl）
  if (/^このカードを自分の手札から捨てる時、墓地に置くかわりに自分のNEOクリーチャー1体の下に置いてもよい$/.test(s)) return true; // 533：貝獣 ヒヨク（effects の cleanText で selfdisc に）
  if (/^相手のターンに、このクリーチャーが自分の手札から自分の墓地に置かれるとき、墓地に置くかわりにバトルゾーンに置く$/.test(s)) return true; // 532：ダバ・トーレ（effects の cleanText で selfdisc に）
  if (/^自分の山札の最後の1枚を引く時、かわりに好きな枚数の呪文を自分の墓地から山札の一番上に好きな順序で置き、その後カードを1枚引く$/.test(s)) return true; // 529：ドロダブル Bros．（SoloPlay の draw）
  if (/^自分の墓地にどこからでもカードが置かれる時、かわりに超次元ゾーンに置く$/.test(s)) return true; // 529：超兄弟！アクア・アッセンブル（SoloPlay の place）
  if (/^このクリーチャーがシールドをブレイクする時またはバトルに勝つ時、かわりに相手の山札の上から\d+枚を墓地に置く$/.test(s)) return true; // 529：先導のクリス アジャリ（brkMill・battleLoseTo）
  if (/^このクリーチャーの下のカードが\d+枚以下なら、このクリーチャーはバトルを行えず、離れない$/.test(s)) return true; // 525：ARC REALITY COMPLEX（underLock・vsBattle の nbat）
  if (/^このクリーチャーは、自分の他のクリーチャーを1体破壊しなければ、自分のターンのはじめにアンタップしない$/.test(s)) return true; // 518：凶鬼68号 ボンスケ（SoloPlay のターンのはじめ）
  if (/^自分の、名前に《リュウセイ》とあるクリーチャーと《ガイアール》とあるクリーチャーがあれば、相手はクリーチャーの能力によって、自分の、ハンターとエイリアンを選べない$/.test(s)) return true; // 518：夏の日王女プリン（vsSnapOf の nxc）
  if (/^自分のマナゾーンにある裏向きのカードの枚数以下のコストを持つ相手のクリーチャーは、自分または自分のクリーチャーを攻撃できない$/.test(s)) return true; // 518：クリス＝タブラ＝デ（SoloPlay の restrictionsOf）
  if (/^このクリーチャーの攻撃中、自分の手札の枚数以下のコストを持つクリーチャーを、相手はバトルゾーンに出せない$/.test(s)) return true; // 518：メテヲシャワァ・ヲヲロラシアタァ（SoloPlay の restrictionsOf）
  if (/^このクリーチャーの攻撃中、相手はコスト\d+以下の呪文によってこのクリーチャーを選べない$/.test(s)) return true; // 518：ボルシャック・モモキング・クロス（vsSnapOf の nxsK）
  if (/^相手がバトルゾーンにあるクロスギアを1枚選ぶ時、このクリーチャーにクロスしてあるクロスギアを選ぶことはできない$/.test(s)) return true; // 518：聖騎士ウラヌス（vsSnapOf の condNs）
  if (/^バトルゾーンに出たターンの間、クリーチャーは相手プレイヤーを攻撃できない$/.test(s)) return true; // 518：龍装車 ピオドーロ（SoloPlay の plHaste）
  if (/^覚醒[−\-―]このクリーチャーがバトルゾーンを離れる時、バトルゾーンを離れるかわりに、コストの大きいほうに裏返す$/.test(s)) return true; // 502：時空の不滅ギャラクシー（SoloPlay の place）
  if (/^SF[−\-ー―](?:自分のクリーチャーは離れない|このクリーチャーが離れる時、離れるかわりにとどまる)$/.test(s)) return true; // 502：インビンシブル・ギャラクシー・パーフェクト・ギャラクシー（SoloPlay の cantLeave）
  if (/^このクリーチャーがカード\d+枚でリンクしていれば、自分のシールドはブレイクされない$/.test(s)) return true; // 502：神人類 ヨミ（SoloPlay のブレイクの受け取り）
  if (/^このクリーチャーがカード3枚でリンクしていれば、リンクしているゴッドのカードは離れない$/.test(s)) return true; // 502：無法神類 G・イズモ（SoloPlay の cantLeave）
  if (/^SF\s*[−\-]\s*このクリーチャーは攻撃されない$/.test(s)) return true;
  if (/^自分の最後のシールドがブレイクされる時、カードを1枚引いてから、そのシールドをブレイクする/.test(s)) return true;
  if (/^(?:水晶武装\d+[:：]自分のマナゾーンに裏向きのカードが\d+枚以上あれば、相手のクリーチャーの「このクリーチャーが出た時」で始まる能力がトリガーする時、かわりにトリガーしない|シビルカウント\d+[:：]自分の自然の、クリーチャーまたはタマシードが合計\d+つ以上あれば、相手のターン中、相手の、クリーチャーまたはタマシードが出てその能力がトリガーする時、かわりにその能力はトリガーしない)$/.test(s)) return true; // 464：ワスプメリサ・オービーメイカー（SoloPlay の noCip）
  if (/^相手のターン中に、相手のクリーチャーが召喚以外の方法で出る時、相手はかわりにそのクリーチャーを超次元ゾーンに置く$/.test(s)) return true; // 464：次世代龍覇 グラッサ＆タレット（SoloPlay の place）
  if (/^自分のアンタップしているクリーチャーのバトルは行われない$/.test(s)) return true; // 464：海遊妖精アルメリア（SoloPlay の vsBattle）
  if (/^マスターJGR[:：]このクリーチャーがシールドを1つ以上ブレイクする前に、/.test(s)) return true; // 464：ジョギラスタ・ザ・ジョニー（SoloPlay の breakerExtras）
  if (/^各ターンはじめて自分のシールドが1つ以上ブレイクされる時、かわりに(?:このクリーチャーは)?相手のシールドを1つブレイクする$/.test(s)) return true; // 464：ジョギラスタ・ザ・ジョニー（SoloPlay のブレイクの受け取り）
  if (/^自分の、表向きのカードを含むシールドがブレイクされる時、かわりにそのシールドに含まれる表向きのカードをすべて裏返す/.test(s)) return true; // 464：煌終龍 サッヴァーク（SoloPlay のブレイクの受け取り）
  if (/^各ターン、自分のシールドがはじめてブレイクされる時、かわりに自分の山札の上から1枚目を裏向きのまま、新しいシールドとして自分のシールドゾーンに置いてもよい/.test(s)) return true; // 464：王家の精霊 ネメス・テーベ（SoloPlay の discSaveN）
  if (/^自分のシールドがブレイクされる時、「シールド・ゴー」を持つカードがそのシールドに表向きであれば、そのシールドのかわりに自分の他のシールドを手札に加えてもよい/.test(s)) return true; // 464：反転する不完全 ギャラクシー（SoloPlay の castleSw）
  if (/^この城を付けて要塞化したシールドが(?:他の城によって要塞化されていなければ、そのシールドが)?相手のクリーチャーにブレイクされる時、(?:そのシールドが他の城によって要塞化されていなければ、)?かわりに(?:自分の|他の)シールドを1(?:枚|つ)手札に加えてもよい/.test(s)) return true; // 464：城の置換（SoloPlay の castleSw）
  if (/^自分のクリーチャーがブレイクしたシールドを、相手は見せる$/.test(s)) return true; // 464：宣凶師ルベルス（SoloPlay のブレイクの受け取り）
  if (/^(?:このクリーチャーがバトルゾーンまたは表向きで自分のシールドゾーンにあれば、)?自分のシールドがブレイクされる時、(?:かわりに)?自分の(?:手札を\d+枚捨て|クリーチャーを1体タップし)てもよい/.test(s)) return true; // 464：グライス・メジキューラ・「雷光の聖騎士」（SoloPlay の discSaveN） // 464：ラスト・アヴァタール（SoloPlay の相手の攻撃の受け取り）
  if (/^このクリーチャーがリンクしている間、自分のシールドゾーンにあるゴッドすべてに「S・トリガー」を与える$/.test(s)) return true; // 460：双魔左機 ミルク（SoloPlay の strigGrant）
  if (/^相手のクリーチャーが攻撃する時、可能なら自分を攻撃する$/.test(s)) return true; // 455：指示虫アロー・ワーム（vsSnapOf の mpl）
  if (/^呪文の効果によって、このターン、相手がバトルゾーンにあるクリーチャーを選ぶ時、自分のクリーチャーを選ぶことはできない$/.test(s)) return true; // 454：カンクロウ・ブラスター
  if (/^このクリーチャーが(?:バトルゾーンにある|タップしている)間、(?:その|選ばれた)クリーチャーはアンタップしない$/.test(s) && /相手のクリーチャーを1体選び、タップする/.test(String(card.e || ""))) return true; // 442
  if (/^このクリーチャーがバトルゾーンにある間、相手の攻撃クリーチャーは、?可能であれば[^、。]{1,20}を攻撃する$/.test(s)) return true; // 439：戦いの化身（vsSnapOf の lu）
  if (/^これを付けたクリーチャーの攻撃の終わりに、その攻撃中にブレイクしたシールド1つにつきカードを1枚引く$/.test(s)) return true; // 436：極幻罪 バグ・アード（aura.js）
  if (/^これをクリーチャーに付けた時、そのクリーチャーに付いているオーラ1枚につき、カードを1枚引く$/.test(s)) return true; // 436：極幻智 ガニメ・デ（aura.js の withCount で付いているオーラの数） // 436：コンコーン（vsSnapOf の na）
  if (/^カードが相手の超次元ゾーンに置かれた時、相手は自身の山札の上から\d+枚を墓地に置く$/.test(s) && /相手のクリーチャーを\d+体選び、持ち主の超次元ゾーンに置く/.test(String(card.e || ""))) return true; // 435：仙足竜 ACE-Murked（effects.js で自分の効果の後に足す）
  if (/^(?:自分の他のジョーカーズ・クリーチャーがバトルゾーンに出て、その能力がトリガーする時、このクリーチャーをタップしてもよい。そうしたら、その能力は1度のかわりに2度トリガーする|各ターンに一度、自分のクリーチャーがバトルゾーンに出てその能力がトリガーする時、その能力を1度のかわりに2度トリガーしてもよい|各ターンはじめて、自分の水のタマシードが出て、その能力がトリガーする時、その能力を1度のかわりに2度トリガーしてもよい|自分のクリーチャーが破壊された時にトリガーする自分のクリーチャーの能力は、1度のかわりに2度トリガーする|自分のクリーチャーが破壊された時またはバトルゾーンを離れた時にトリガーする自分のクリーチャーの能力はすべて、1度のかわりに2度トリガーする|自分のクリーチャーが攻撃することによって、攻撃クリーチャー自身の能力がトリガーする時、1度のかわりに2度トリガーする)$/.test(s)) return true; // 410
  if (/^(?:このクリーチャーがリンクしていて、相手がクリーチャーを選ぶ時、相手はこのクリーチャーを選ぶことはできない|相手がバトルゾーンにあるクリーチャーを選ぶ時、「シールド・ゴー」を持つカードが自分のシールドゾーンに表向きであれば、このクリーチャーを選ぶことはできない|相手がクリーチャーを選ぶ時、バトルゾーンに自分のGRクリーチャーが3体以上あれば、相手はこれを付けたクリーチャーを選べない|呪文の効果で相手がバトルゾーンのクリーチャーを選ぶ時、相手はこのカードをクロスしたクリーチャーを選ぶことはできない|自分の他のクリーチャーに、クロスギアがクロスされているかウエポンが装備されていれば、相手はこのクリーチャーを呪文で選べない)$/.test(s)) return true; // 407：条件つきの「選べない」（SoloPlay の盤面送信 condNs）
  if (/^G・G・G[:：]\s*自分の手札が1枚以下なら、相手のクリーチャーは1体のかわりにすべて、次の相手のターンに可能なら攻撃する$/.test(s)) return true; // 394：“K-狩” コンビ（呪文の手順で分ける）
  if (/^これがNEO進化クリーチャーなら、次の相手のターン中、相手は手札に戻したクリーチャーとコストが同じクリーチャーを召喚できない$/.test(s)) return true; // 384：第4新都市 ウツボイド（出た時の手順で制限する）
  if (/^相手の呪文の効果またはクリーチャーの能力によって、自分のカードが山札の一番下に置かれた時、カードを1枚引いてもよい$/.test(s)) return true; // 332：帰還の精霊シュマヌマージ（相手の効果を受けた時：applyAct）
  if (/^《ボルメテウス・武者・ドラゴン》の能力によって、相手のパワー6000以下のクリーチャーを1体破壊する時、かわりに相手のパワー12000以下のクリーチャーを1体破壊する$/.test(s)) return true; // 328：ボルシャック・大和・ドラゴン（効果の手順で上限を変える）
  if (/^自分の他の、?名前に《[^》]+》とある(?:エグザイル・)?クリーチャー(?:は|を)、?(?:バトルゾーンに)?出(?:せない|すことはできない)$/.test(s)) return true; // 327：エグザイルの名前の制限（a20 の exileBlocked）
  if (/^このクリーチャーが自分の手札またはバトルゾーンにある時、自分のエグザイル・クリーチャーの持つ、エグザイル・クリーチャーを出せないようにする能力を無視する$/.test(s)) return true; // 327：チーム・エグザイル（a20 の EX_IGN）
  if (/^相手がカードを引く時、それがそのターンに相手が引く1枚目でなければ、相手はそれを手札に加えるかわりにマナゾーンに置く$/.test(s)) return true; // 325：魔素縫合 アモデゴラス（相手の画面の place）
  if (/^このクリーチャーがバトルゾーンを離れる時、その下に重ねたカードをすべて自分の手札に加える$/.test(s)) return true;
  if (/^自分のシールドを1枚選び、その後、このクリーチャーは自分の残りのシールドをすべてブレイクする$/.test(s)) return true; // 343：終末の覇王アザファウスト（315 の HR 手順）
  if (/^パワーがこのクリーチャーより大きい他のクリーチャーがバトルゾーンに出た時、このクリーチャーを自分のマナゾーンに置く$/.test(s)) return true;
  if (/^このクリーチャーよりパワーが小さいクリーチャーは、?タップして(?:バトルゾーンに)?出る$/.test(s)) return true; // 341：闇誦のイザナイ チリ（tapInHit・相手の ti の lowp） // 337：クイック・アボガド（place） // 337：英知ザクス・コット（place）
  if (/^バトルゾーンにあるクリーチャーは、シールドゾーンとマナゾーンに置けない$/.test(s)) return true; // 325：バリバリ・ケドケド（place）
  if (/^相手のターン中にシールドが墓地または山札に置かれる時、かわりに持ち主の手札に加える$|^いずれかのプレイヤーの山札から、手札以外のゾーンにカードが置かれる時、そのプレイヤーはかわりにそのカードを自身の山札に加えてシャッフルする$|^相手のカードの効果によって、相手が自身のカードをシールドゾーンに置く時、かわりに墓地に置く$|^相手のターン中、相手がマナゾーンにカードを置く時、それがそのターンはじめてマナゾーンに置くカードでなければ、かわりにそれを山札の下に置く$/.test(s)) return true; // 326：ゾロスター・カレイコ・ザビ・ポルック・マティーニ（SoloPlay の place）
  if (/^このクリーチャーが破壊される時、自分の山札の上から1枚目をすべてのプレイヤーに見せる$/.test(s) && /それがヒューマノイドであれば、このクリーチャーは墓地に置かれるかわりにバトルゾーンにとどまる/.test(String(card.e || "").normalize("NFKC"))) return true; // 309：黄金世代 鬼丸「爆」（SoloPlay の place）
  if (/^こうして召喚したGRクリーチャーは、?バトルゾーンにタップして出る$/.test(s)) return true;
  if (/^このクリーチャーが相手のシールドをブレイクする時、相手は(?:かわりにそのシールドをすべてのプレイヤーに|そのシールドを手札に加えるかわりに)見せる$/.test(s)) return true; // 289：ブレイクしない（noBreak）
  if (/^相手の呪文の効果またはクリーチャーの能力によって、カードが自分の山札から離れる時、離れるかわりにとどまる$/.test(s)) return true; // 289：ドラグ変怪（相手からの山札の操作を受けない）
  if (/^(?:このクリーチャーがバトルゾーンにある間、)?自分のシールドが1枚ブレイクされる(?:時|とき)、かわりにこのクリーチャーを(?:破壊し|自分の墓地に置い)てもよい$/.test(s)) return true; // 301：シールド・セイバーと同じ
  if (/^.+?(?:あれば|なら)、このクリーチャーの召喚コストを\[[^\]]*?\]にしてもよい$/.test(s)) return true; // 275：使う方法（altAbilities の condn） // 254：サクスメロディ（gr の tap）
  if (deckRedirect({ e: s })) return true; // 担当 常在2：handprot の deckRedirect
  if (/^相手の呪文の効果またはクリーチャーの能力によって、自分のクリーチャーはタップされない$/.test(s)) return true; // 担当 常在2：弩闘！桃天守閣（SoloPlay の noTapAll）
  if (/^自分のクリーチャーがタップして出る時、かわりにアンタップして出る$/.test(s)) return true; // 担当 常在2：弩闘！桃天守閣（SoloPlay の noTapAll）
  if (/^同じ名前のウエポンを2(?:つ|枚)以上、このクリーチャーに装備できない$/.test(s)) return true;
  if (/^このクリーチャーは、?相手の.{2,40}?によって選ばれない$/.test(s)) return true;
  if (/^自分の呪文を唱えた時、唱えた後で墓地に置くかわりにマナゾーンに置いてもよい$/.test(s)) return true;
  if (/^自分の手札から呪文を唱えた時、唱えた後で墓地に置くかわりに、?このクリーチャーの下に置いてもよい$/.test(s)) return true; // 常在2：不夜城艦 クランヴィア（doUse の finish）
  if (/^多色カードをタップして自分のマナゾーンに置く時、かわりにアンタップして置く$/.test(s)) return true;
  if (/^(?:このクリーチャーに封印を付けることはできない|自分のクリーチャーは封印されない)$/.test(s)) return true;
  if (/^自分のターンのはじめに、自分のマナゾーンにあるカードをアンタップできない$/.test(s)) return true;
  if (/^相手は、?呪文を自分自身の墓地から手札に戻すことができない$/.test(s)) return true;
  if (/^相手のドラグハートは龍解できない$/.test(s)) return true;
  if (/^相手は、?このクリーチャーがブレイクしたシールドの「S・トリガー」を使うことができない$/.test(s)) return true;
  if (/^(?:バトルゾーンにあるクリーチャーは、?ターンのはじめにアンタップされない|メカではないクリーチャーはアンタップしない)$/.test(s)) return true;
  if (/^自分はゲームに勝てず、相手はゲームに負けない$/.test(s)) return true;
  if (/^追加ターンにこの呪文を唱えられない$/.test(s)) return true;
  if (/^零龍カードは離れない$/.test(s)) return true;
  if (/^自分のドラゴンがバトルゾーンを離れる時、自分の山札の上から1枚目を墓地に置く/.test(s)) return true; // 担当 常在2：インフィニティ・ドラゴン（place）
  if (/^自分のターン中に、相手のクリーチャーが出る時、自分の他の火のコマンドがあれば、その相手のクリーチャーはかわりに持ち主の墓地に置かれる$/.test(s)) return true; // 担当 常在2：レッドゾーンZ（出る側の place）
  if (/^バトルゾーンにある自分の封印は、各ターン1つだけ、闇または火のコスト5以上のコマンドを召喚または「侵略ZERO」を使って出すことによってのみ、外すことができる/.test(s)) return true; // 担当 常在2：FORBIDDEN STAR（unsealFor で処理済み）
  if (/^これを付けたクリーチャーは(?:「[^」]+」を得、)?(?:相手プレイヤーを)?攻撃できない$/.test(s)) return true;
  if (/^これをクロスしたクリーチャーは、?攻撃(?:することが)?できない$/.test(s)) return true;
  if (/^これをクロスしたクリーチャーは、?パワー\d+以下のクリーチャーに(?:攻撃|ブロック)されない$/.test(s)) return true;
  if (/^これをクロスしたクリーチャーは、?そのクリーチャーよりパワーの小さいクリーチャーにブロックされない$/.test(s)) return true; // 担当 常在2：SoloPlay の crossBmax // 担当 常在2：SoloPlay の auraNoAtk
  if (/^(?:自分のシールドが1枚もない場合、)?このクリーチャーよりパワーが?の?小さい(?:相手の)?クリーチャーは攻撃できない$/.test(s)) return true; // 担当 常在2：SoloPlay の powAtkBan
  if (/^自分は、?このクリーチャーよりパワーが小さいクリーチャーに攻撃されない$/.test(s)) return true; // 担当 常在2：playerGuards（ltSrc） // 担当 常在2：SoloPlay の auraNoAtk
  if (/^相手のターンの終わりに、相手がそのターン中、マナゾーンのカードをタップせずに、クリーチャーを出すか呪文を唱えていて、自分の《流星のガイアッシュ・カイザー》がなければ/.test(s)) return true; // 担当 常在2：oppAttackEnd（oppFreeT）
  if (/^(?:相手がクリーチャーではないカードを実行する時、かわりに自分のシールドゾーンにある表向きのカードを1枚裏向きにし、その実行するカードを持ち主の墓地に置いてもよい.*|相手のクリーチャーがシールドを1つ以上ブレイクする時、かわりにこのシールドをブレイクさせてもよい)$/.test(s)) return true; // 担当 常在2：割り込み（doUse・守る側のブレイク） // 担当 常在2：零無（place）
  if (/^自分が手札を捨てる時、墓地に置くかわりにマナゾーンに置いてもよい$/.test(s)) return true; // 担当 常在2：place
  if (/^(?:次の相手の?ターンのはじめに、それらはアンタップされない|相手は次の自分自身のターンのはじめに、そのクリーチャーをアンタップできない)$/.test(s)) return true; // 担当 常在2：前の文の選んだクリーチャーのフリーズ（effects の cleanText）
  if (/^(?:相手は、?自分の手札の枚数以下のコストを持つクリーチャーまたは呪文を実行できない|このオーラがバトルゾーンから自分の墓地に置かれた時、マナゾーンに置く)$/.test(s)) return true; // 担当 常在2：サファイア・ウィズダム（restrictionsOf）・ブロロッコ（place） // 担当 常在2：無双と竜機の伝説（doUse・inXT）
  if (/^(?:カードが自分のマナゾーンから墓地に置かれる時、墓地に置くかわりに手札に加えてもよい|自分のマナゾーンのカードが、?相手によって墓地に置かれる時、そのカードは墓地に置かれるかわりにマナゾーンに.{0,10})$/.test(s)) return true; // 担当 常在2：パロロ・テルス・ルース（place） // 担当 常在2：スペルビア（負ける側の loseSave） // 担当 常在2：ルナ・フォートレス・神化計画完遂（ターンのはじめ） // 担当 常在2：霊騎ガリウム（守る側の trigDecl） // 担当 常在2：ザ＝デッドブラッキオ（flipself） // 担当 常在2：陰陽の伝道士セイメイ // 担当 常在2：緑神龍クスダルフ // 担当 常在2：noSealOf // 担当 常在2：幻獣妖精（place） // 担当 常在2：ブロッケン・ヴォーン（doUse）
  if (/^メテオバーン[−\-―]このクリーチャーがバトルゾーンを離れる時、かわりに、?このクリーチャーの下にあるカードを1枚選び墓地に置いてもよい$/.test(s)) return true; // 担当 常在2：place の置換 // 担当 常在2：Kl'avia Tune（sel） // 担当 常在2：グレンモルト「王」など（装備先の候補から外す）
  if (/^各ターン、相手(?:のクリーチャー)?がはじめて(?:クリーチャーで)?攻撃する時、可能ならクリーチャーを攻撃する$/.test(s)) return true;
  if (/^自分の他のクリーチャーは、パワーを\+\d+され、シールドをさらに\d+つブレイクし、可能であれば毎ターン、クリーチャーを攻撃する$/.tests) return true; // 常在2：チョモランマッチョ
  if (/^相手が自分のクリーチャーを選ぶ時、相手は可能ならこのクリーチャーを選ぶ$|^マナ武装3[―−-]相手が自分のクリーチャーを選ぶ時、自分のマナゾーンに水のカードが3枚以上あれば、相手は《[^》]+》しか選べない$/.test(s)) return true; // 常在2：歓楽のタギャースツ・アクア特攻兵 デコイ（vsSnapOf の pr） // 担当 常在2：仁義の超刃（対戦の盤面の mcf）
  if (/出る時、かわりに/.test(s) && (() => { try { return entryMetas(card).some((m) => String(m.text || "").replace(/\s+/g, "").startsWith(s)); } catch (e) { return false; } })()) return true; // 担当 常在2：2文にまたがる出る時の置換（ゾロ・ア・スタート）
  if (/^相手のターンに相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが出る時、自分の、ジョーカーズとマナゾーンにあるジョーカーズ・カードが合計\d+つ以上なら、相手はかわりにそのクリーチャーを山札の下に置き、その後、このクリーチャーを山札の下に置く$/.test(s)) return true; // 担当 常在2：ベイビーポンの助（SoloPlay の place）
  if (/^相手のターンのはじめに、相手は自身のマナゾーン(?:にある|の)カードを\d+枚までしかアンタップできない$/.test(s)) return true; // 担当 常在2：卍月 ガ・リュザーク 卍（SoloPlay のターンのはじめ）
  if (/^このクリーチャーの(?:アタック|攻撃)中、相手はクリーチャーをバトルゾーンに出せない$/.test(s)) return true; // 担当 常在2：メガ・タイマン・ドラゴン
  if (/^自分のターン中に、このクリーチャーがタップされていた場合、相手のクリーチャーがバトルゾーンに出る時、そのクリーチャーはバトルゾーンに出るかわりに持ち主の墓地に置かれる$/.test(s)) return true; // 担当 常在2：ダブル・リボルバードラゴン（SoloPlay の place）
  if (/^革命\d+[−\-―]自分のシールドが\d+つ以下なら、相手のターンのはじめに、相手は自身のクリーチャーを\d+体しかアンタップできない$/.test(s)) return true; // 担当 常在2：聖霊龍王 スタルリード
  if (/^相手は、?次の自分自身のターンにクリーチャーを召喚できず、呪文を唱えることもできない$/.test(s)) return true; // 担当 常在2：デビル・リンク・タブー（効果の手順で処理）
  if (/^相手が、?自身のマナゾーンにあるカードの枚数よりコストが大きいクリーチャーを出す時、相手はそれをかわりにマナゾーンに置き、その後、自分はこのクリーチャーをマナゾーンに置く$/.test(s)) return true; // 担当 常在2：ベイB セガーレ（SoloPlay の place）
  { const im = s.replace(/^バラバラエティ(\d+)[:：]/, "コストが異なる自分のエレメントが$1体以上あれば、").match(/^(.{2,40}?(?:あれば|なければ|なら))、(?:このクリーチャーは、?バトル中、?|バトル中、このクリーチャーは)破壊されない$/); if (im && s7CondKnown(im[1])) return true; } // 常在2：条件つきの「バトル中破壊されない」（SoloPlay の battleMods）
  if (/^S\s*[−\-―]/.test(s) && /スーパー・S・トリガー/.test(String(card.e || ""))) return true; // 担当 常在2：S能力の行は出た時・唱えた時に【SST】で処理
  if (/^このクリーチャーが相手のシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに見せる$/.test(s) && brkStrigOnly(card)) return true; // 担当 常在2：P・サファイア（対戦）
  if (/^このクリーチャーがシールドをブレイクする時、かわりに相手の山札の上から\d+枚を、?(?:持ち主の)?墓地に置く$/.test(s)) return true; // 担当 常在2：handprot の brkMill（対戦）
  if (/^相手のクリーチャーがこのクリーチャーと(?:の)?バトル(?:によって|で|して)破壊される時、(?:相手は)?(?:そのクリーチャーを(?:自身の|持ち主の)?墓地に置くかわりに(?:持ち主の)?(?:マナゾーン|山札の一番下)に置く|破壊するかわりにタップする)$/.test(s)) return true; // 担当 常在2：handprot の battleLoseTo（対戦のバトルで）
  if (/^自分の他の、?名前に[《「][^》」]+[》」]とある(?:エグザイル・)?クリーチャーを(?:バトルゾーンに)?出すことはできない$/.test(s)) return true; // 担当 常在2：fx/a20.js の exileBlocked
  if (/^(?:(?:相手|自分)のターン中、)?(?:相手|自分)が(?:自身の)?(?:手札以外から)?(?:自身の)?マナゾーンにカードを置く時、かわりに(?:持ち主の)?(?:墓地|山札の下|手札)に置く$/.test(s)) return true; // 担当 常在2：handprot の manaRedirect // 担当 常在2：SoloPlay の対戦の盤面（qa）で止める
  if (S2_NOTE.test(s) && !/時、|たび、|かわりに|^ただし|^その|^それ|^そう|^これを(?:装備|クロス)|このターン|次の(?:自分|相手)のターン|^[^、]{1,12}[:：]/.test(s)) return true; // s2 の一覧に出る
  { const h = normH2Mad(s + "。"); if (h !== s + "。" && (normS4(h) !== h || /捨てられた時、このクリーチャーを自分の墓地から/.test(h))) return true; } // 常在2：手札から捨てられる時のかわり（selfdisc で処理）
  if (/^このクリーチャーがリンクしている間、シールドをさらに1枚ブレイクする$|^このカードが自分のシールドゾーンに表向きであれば、自分のクリーチャーすべてのパワーを\+\d+する$/.test(s)) return true; // 常在2：極大左神 マックス・裁キノ聖堂 レ・リョーカク（SoloPlay のブレイク数・パワー）
  if (/^これをクロスしたクリーチャーのパワーは、そのクリーチャーのコストの数だけ\+1000され(?:る|、それよりパワーの小さいクリーチャーにブロックされない)$/.test(s)) return true; // 常在2：鬼装 オーガ・フィスト（SoloPlay のパワー・crossBmax）
  if (/^これをクロスしたクリーチャーのパワーは、そのクリーチャーにクロスされているクロスギア1枚につき、\+1000される$/.test(s)) return true; // 常在2：天装 ニチリーン・ニョライ（SoloPlay のパワー）
  if (/^このクリーチャーは、このクリーチャーにクロスされたクロスギア1枚につき、シールドをさらに1枚ブレイクする$|^このクリーチャーがタップされている時、クロスギアをクロスしている自分のクリーチャーはすべて、シールドをさらに1枚ブレイクする$/.test(s)) return true; // 常在2：維新の超人・鬼神装甲クロウ・トドロキ（SoloPlay のブレイク数）
  if (/^このクリーチャーは、?.{1,24}?クリーチャーとのバトルに負けても、?墓地には置かれない$/.test(s)) return true;
  if (/^このクリーチャーが破壊された時、そのターン、相手がバトルゾーンにあるクリーチャーを選ぶ時、自分のクリーチャーは選ばれない$/.test(s)) return true;
  if (/^このクリーチャーがシールドをブレイクする時、かわりに自分の山札の上から1枚目をシールド化する$/.test(s)) return true;
  if (/^相手のターン中、相手が自分の他のクリーチャーを選ぶ時、可能ならこのクリーチャーを選ぶ$/.test(s)) return true;
  if (/^自分の山札の最後の1枚を引く時、かわりにカードを1枚、自分の墓地から手札に戻してもよい$/.test(s)) return true;
  if (/^自分がカードを引く時、自分の山札が3枚以下なら、かわりにカードを1枚、自分の墓地から手札に戻してもよい$/.test(s)) return true;
  if (/^このクリーチャーがリンクしていて、相手が自分のクリーチャーを選ぶ時、このクリーチャーを選ぶことはできない$/.test(s)) return true;
  if (/^このクリーチャーがバトルゾーンにある間、S・トリガーを使って自分の呪文を唱えたとき、その呪文を墓地に置くかわりに自分の手札に戻す$/.test(s)) return true;
  if (/^自分の、サイキックではないクリーチャーは、超次元ゾーンに置かれない$/.test(s)) return true;
  if (/^自分は、光の呪文を唱えられなくする能力を無視する$/.test(s)) return true;
  if (/^このクリーチャーがバトルに負ける時、このクリーチャーを墓地に置くかわりに、そのバトルをしているクリーチャーを2体とも持ち主のマナゾーンに置く$/.test(s)) return true; // 常在2：剛勇傀儡ガシガシ（vsBattle）
  if (/^このクリーチャーがバトルゾーンにある間、他のクリーチャーがバトルゾーンから墓地に置かれるとき、そのクリーチャーは墓地に置かれるかわりにバトルゾーンにとどまる$/.test(s)) return true; // 常在2：天光の精霊ミハイル（place）
  if (/^自分は呪文を唱えられなくする効果を無視して、魔導具呪文またはドルスザク呪文を唱えてもよい$/.test(s)) return true; // 常在2：卍 新世壊 卍（blockedBy） // 常在2：音響の精霊ルルフーラ（blockedBy） // 常在2：魂蟲ヤヤ・ヘラクレス（place） // 常在2：超神龍バイラス・ゲイル（doUse） // 常在2：魔光神レオパルドII世（対戦の盤面の ns） // 常在2：邪幽 ジャジーガイスト（効果で引く時）
  if (/^自分がカードを引く時、自分の山札にカードがなければ、かわりにクリーチャーを1体、墓地から出してもよい$/.test(s)) return true;
  if (/^自分がこのクリーチャーを見せてガチンコ・ジャッジに勝った時、このクリーチャーを山札の一番下に置くかわりにバトルゾーンに出す$|^ガチンコ・ジャッジでこのクリーチャーを見せた時、山札の一番下に置くかわりにバトルゾーンに出してもよい$/.test(s)) return true; // 常在2：おやすみヒッポポさん・綺羅王女プリン（gachiDone）
  if (/^自分のターンに1枚目のカードを引く時、かわりに自分の山札を見てもよい/.test(s)) return true; // 続き16：サイバー・O・ホーリー（SoloPlay の drawNowRef）
  if (/^自分のターン中、1枚目のカードを引く時、かわりに自分の手札をシャッフルして山札の下に置き、その後、その手札の枚数より1枚多くカードを引く$/.test(s)) return true; // 常在2：結晶龍 プロタゴニスト（ターンのはじめのドロー） // 常在2：不死鳥縫合 ブラック・ビッグバン（効果で引く時） // 常在2：世界の果て ターミネーター（効果で引く時） // 常在2：パス・オクタン（対戦の盤面の pr） // 常在2：回帰の守護者タテフ・エール（vsSend の nobrk）
  if (/^自分の他のクリーチャーのパワーを\+\d+し、「スピードアタッカー」と「パワード・ブレイカー」と「相手のカードの効果によってバトルゾーンから自分の墓地以外のゾーンに置かれる時、かわりにバトルゾーンにとどまる。?」を与える$/.test(s)) return true; // 常在2：神羅ボルシャック・ライジング・NEX // 常在2：慈愛の守護者キュップルン // 常在2：聖清の精霊アムニス（battleMods）
  if (/^クリーチャーが、このクリーチャーとのバトルに負けて破壊される時、そのクリーチャーは破壊されずバトルゾーンに留まる$|^バトルゾーンにある自分のクリーチャーがブレイクするシールドの数を2倍にする$/.test(s)) return true; // 常在2：封魔ボルティス・紫電城 バルザーク
  if (/^コスト1のクリーチャーは、それよりパワーの大きいクリーチャーに攻撃されない$/.test(s)) return true; // 常在2：メリーボーイラウンド（s7AtkBan）
  if (/^このクリーチャーのバトル中、バトルしている相手クリーチャーは破壊されない$/.test(s)) return true; // 常在2：アクア・カスケード（SoloPlay の vsBattle）
  if (/^相手のクリーチャーの、カードに書かれた一番大きいパワーを、このクリーチャーのパワーに追加する$/.test(s)) return true; // 常在2：イッスン・スモールワールド（SoloPlay のパワー）
  if (/^このクリーチャーは、バトルゾーンにある相手の文明ひとつにつき1枚、シールドを追加でブレイクする$/.test(s)) return true; // 常在2：混沌の魔将ヴァジュータ（SoloPlay のブレイク数）
  if (/^(?:レインボーナス|マナ武装\s*\d+)\s*[:：]\s*[^、。]{2,40}?あれば、選んだクリーチャーは(?:すべて、)?次の相手のターンのはじめにアンタップ(?:しない|されない)$/.test(s)) return true; // 常在2：ストリート・スパーク・聖歌の聖堂ゾディアック（a2 の【AFRZ】）
  if (/^SC\s*[-−―ーｰ]\s*(?:[^:：]+[:：])?このターン、(?:バトルゾーンにある)?自分のクリーチャー1体はブロックされない$/.test(s)) return true; // 常在2：鎧亜戦隊ディス・ボクサー（effects の cleanText で選んで付ける）
  if (/^(?:レインボーナス\s*[:：]\s*)?(?:各ターン、)?自分が(?:はじめて)?カードを(?:1枚)?引く時、(自分の多色クリーチャーがあれば、)?(?:1枚のかわりに|かわりにカードを|かわりに)、?2枚引い(てから自分の手札を1枚捨て)?てもよい$/.test(s)) return true; // 常在2：SoloPlay の drawDblEff
  if (/^(?:相手のカードの効果によって、)?自分のシールドは、?手札以外のゾーンに置かれない$|^自分のシールドが、?シールドゾーンから手札以外のゾーンに置かれる時、かわりにシールドゾーンにとどまる$/.test(s)) return true; // 常在2：SoloPlay の vsApply（相手の効果でシールドが動く時）
  const one = { ...card, e: s + "。", b: [] };
  try {
    if (normS4(s + "。") !== s + "。" || leaveRedirect(one, "grave") || leaveRedirect(one, "mana")) return true;
    if (/^相手のクリーチャーはすべて、?シールドをひとつ少なくブレイクする$/.test(s) || /^このクリーチャーは、?.{1,24}?クリーチャーとの?バトル中、?破壊されない$/.test(s) || handNoDiscard(one) || strigBans(one).length || zoneLocks(one).length || !!atkTgtRule(one) || noBreak(one) || shieldBans(one).length || selfSummonBan(one).length || mustAtkS2(one) || (noStartUntapCond(one) && s7CondKnown(noStartUntapCond(one))) || s4Repl(one).length || s4BreakTo(one) || s4CipLock(one) || s4LoseOnLeave(one) || selBanS2(one, PERM) || lureOf(one) || mustAtkCrB3(one) || noBlockS2(one, DUMMY, { bp: 0, ap: 1 }) || unattackS2(one, DUMMY) || untapAtkS2(one) || playerRestrictions(one).length) return true;
  } catch (e) {
    return false;
  }
  return handledInline(s) || handledByWatch(card, s);
}
// SoloPlay.jsx や effects.js の中で、文を直接読んで処理している（または、その時に「手で処理」を出している）もの
const LBL_DONE = /^(?:龍回避|解除|エターナル・[ΩΚ]|ウルトラ・セイバー|セイバー|L・ゲート|.{0,6}S-MAX進化|パラレル解除)$/;
function handledInline(s0) {
  const { lbl, s } = splitLbl(s0);
  const l = s0.replace(/^[^:：、]{1,12}[:：]/, "");
  if (lbl && LBL_DONE.test(lbl)) return true; // 離れる時の置換：SoloPlay.jsx の離れる時の処理（龍回避・解除・エターナル・セイバーなど）
  // 負けない・勝てない（SoloPlay.jsx の loseSave）
  if (!/時、|時に、/.test(l) && /^すべてのプレイヤーは、?クリーチャーで攻撃する以外の方法でゲームに勝たず、負けない/.test(l)) return true;
  {
    const m = !/時、|時に、/.test(l) && l.match(/^(?:(.+?)、)?(?:自分は|誰も)((?:クリーチャーで)?攻撃される以外の方法で)?ゲームに負け(?:ない|ず)/);
    if (m && !/まで|そうしたら|場合|はじめに|終わりに|時/.test(m[1] || "")) return true;
  }
  if (/^(?:(?:各ターンに[1一]度)、)?(?:[<＜]鬼タイム[>＞])?(?:相手のターン中に)?(?:このクリーチャーが離れる時または)?自分がゲームに負ける時(?:、?または相手が(?:ゲームに)?勝つ時)?、(?:.+?、)?かわりに/.test(l)) return true;
  if (/^相手の(?:クリーチャーの)?攻撃(?:クリーチャー)?によって、?相手がゲームに勝つ時、(?:.+?、)?かわりに/.test(l)) return true;
  // 「このクリーチャーが破壊される時、かわりに自分の他の X を1つ破壊してもよい」（クイーン・ルピアなど）
  if (/^このクリーチャーが破壊される時、(?:墓地に置く)?かわりに(?:、)?自分の他の.+?を\d+(?:つ|体|枚)破壊して/.test(s)) return true;
  // 双光の使徒カリュート（c7.js）・創世と終焉のゼニスパーク（c7.js）
  if (/バトルゾーンに《[^》]+》が他に1体でもあれば、このクリーチャーを墓地に置くかわりに自分の手札に戻す/.test(s)) return true;
  if (/^相手がクリーチャーを選ぶ時、かわりに自分が選ぶ$/.test(s)) return true; // 神帝の黒月 ジ・オリジナル（SoloPlay.jsx の oc）
  // 12-27：別の所で自動で処理しているのに「手で処理」と出ていた物（gb.js の normGB で言いかえる8枚・newBanS2・封印の数・カワイさ）
  if (/^このクリーチャーが破壊される時、墓地に置くかわりに、?(?:(?:バトルゾーンにある)?自分の(?:NEO|進化)クリーチャー(?:1体)?の下に置いてもよい|表向きのまま、自分のシールド1つの上に置く|このクリーチャーとその下にあるカードをすべて裏向きにして、新しい1つのシールドにまとめて自分のシールドゾーンに置く)$/.test(s)) return true;
  if (/^相手の進化ではないクリーチャーは、?出たターン、?攻撃できない$/.test(s) || /^このArtifactの封印がすべてなくなった時、これを墓地に置く$/.test(s) || /カワイさが一番のクリーチャーを選ぶ$|^このクリーチャーは、下に重ねたカード1枚につき、カワイさ\+1される$/.test(s)) return true;
  if (/^相手が(?:バトルゾーンのカード|バトルゾーンにあるクリーチャー)を選ぶ時、かわりに自分が選ぶ$|^相手がクリーチャーを選ぶ時、自分と相手のシールドの数が合計\d+つ以下なら、相手のかわりに自分が選ぶ$/.test(s)) return true; // 担当 常在2（oc）
  // 効果の一部（1回だけの効果。effectsOf で読む）：常在の能力ではない
  if (/^(?:選んだ|選ばれた|見せたカード|このようにして|こうして|自分が勝ったら|偶数なら|奇数なら|►|▶|自分のターン中にこの呪文を唱えた|それら|これがNEO進化クリーチャーなら、選んだ|支払えなければ)/.test(s)) return true;
  return false;
}
// 文を1つだけ持つカードで、ほかの読み取り（出る時の置換・下のカード・きっかけの能力など）が読めるか。きっかけの能力は、その時に手順か「手で処理」を出す
function handledByWatch(card, s) {
  const one = { ...card, e: s + "。", b: [] };
  const ctl = { ...card, e: "", b: [] };
  const ne = (f) => {
    try {
      const a = f(one);
      if (!a || (Array.isArray(a) && !a.length)) return false;
      return JSON.stringify(a) !== JSON.stringify(f(ctl));
    } catch (e) {
      return false;
    }
  };
  if (ne(entryMetas) || ne(underLock) || ne(manaToBattle) || ne((c) => atkBanS2(c))) return true;
  if (ne(leaveWatchers) || ne(enterWatchers) || ne(manaWatchers) || ne(shieldWatchers) || ne(bwinWatchers) || ne(oppDiscardWatchers) || ne(s1Watchers) || ne(s5Watchers)) return true;
  // 常在のブレイクの数（リンクしている間、シールドをさらに1枚ブレイクする など）
  if (/ブレイクする$/.test(s) && !/かわりに|代わりに|とどま|留ま|ブロック|攻撃され|選(?:ば|べ)|離れ/.test(s) && ne(staticBuffs)) return true;
  return false;
}
const noteCache = new Map();
export function s7Notes(card) {
  if (!card || !card.e) return [];
  const key = (card.n || "") + "\u0000" + card.e;
  if (noteCache.has(key)) return noteCache.get(key);
  const auto = new Set(rulesRaw(card).filter((r) => r.k !== "manual" && !r.lbl).map((r) => r.text));
  replRaw(card).forEach((r) => auto.add(r.text));
  const out = sentsS7(card, true).filter((s) => !auto.has(s) && W4_RX.test(s) && noteable(s) && !doneElsewhere(card, s));
  noteCache.set(key, out);
  return out;
}
// 担当 常在2：文 s を、s7 か、ほかの読み取り（制限・置換など）が自動で処理しているか（a15 の一覧の文にも使う）
export function s7Handled(card, s0) {
  const s = nk(s0).replace(/\s+/g, "").replace(/。$/, "");
  const one = { ...card, e: s + "。", b: [] };
  try {
    if (rulesRaw(one).some((r) => r.k !== "manual" && !r.lbl) || replRaw(one).length) return true;
  } catch {
    return false;
  }
  return doneElsewhere(card, s);
}
// 手で処理と知らせる文：置換（かわりに・とどまる）・選ばれない・ブロック/攻撃の制限・特殊な勝ち負け・まれな仕組み
function noteable(s0) {
  const s = splitLbl(s0).s;
  if (/^(?:次の|このターン|そのターン|その|それ|そう|ただし|こうして|もし)|次の(?:自分|相手)のターン(?:のはじめ|開始時)?まで|ターンのはじめに、|ターンの終わりに、/.test(s)) return false;
  if (/を得る|を得、|マナの数字|召喚コストを支払う時|を召喚する時|ゲームに負ける時/.test(s)) return false;
  const trig = /(?:時|とき)、/.test(s);
  // 置換（〜時、かわりに・とどまる）・能力のトリガーの置換
  if (/(?:時|とき)、[^。]*(?:かわりに|代わりに)|とどまる$|留まる$|とどま(?:る|り)|トリガーする時|2度トリガー|トリガーしない/.test(s)) return !/(?:コスト|攻撃する|攻撃)(?:を支払う)?(?:かわりに|代わりに)|支払って|パンドラ・シフト/.test(s);
  if (/選(?:べない|ばれない|ぶことはできない)$/.test(s) && (!trig || /選ぶ時、/.test(s))) return true;
  if (/(?:ブロックされ(?:ない|ず)|攻撃(?:され|を受け)ない)$|可能(?:なら|であれば)[^。]*(?:攻撃|ブロック)(?:する|される)$/.test(s) && (!trig || /攻撃する(?:時|場合)、可能/.test(s))) return true;
  if (trig) return false;
  if (/ゲームに負けない|ゲームに勝てず|ゲームに勝てない|ゲームに負ける$/.test(s)) return true;
  if (/クロスギア1枚につき|2倍になる|リンクしてい(?:る時|る間|れば)、|トライ・G・リンク|フリー・クロス|超次元ゾーンから、?(?:クリーチャーを召喚|呪文を1枚|カードを実行)/.test(s)) return true;
  if (/アンタップしない$|アンタップさせなく/.test(s)) return true;
  if (/(?:できない|られない|せない|けない|れない|出ない|戻らない|置かれない|捨てられない|ブレイクしない|ブレイクできない)$/.test(s)) return true;
  return false;
}
// いま起きたことにかかわる「手で処理」の文。ev："leave"（バトルゾーンを離れる）・"destroy"・"draw"・"discard"・"break"・"battle"・"shield"・"mana"
// o（そのカードの持ち主から見た）：
//   self    … このカード自身がかかわった（動いた・バトルした・ブレイクした）
//   mine    … かかわった自分側のカード（なければ null）。true だけでもよい（カードの条件は見ない）
//   opp     … かかわった相手側のカード（なければ null）
//   shMine  … break：ブレイクされたシールドが自分のもの
//   byOpp   … 相手の効果で起きた（「相手の呪文によって〜」の文は、この時だけ）
const EV_RX = {
  leave: /(?:離れる|戻される|置かれる)時[^。]*(?:かわりに|代わりに|とどま|留ま)|離れるかわりに/,
  destroy: /破壊される時[^。]*(?:かわりに|代わりに|とどま|留ま)/,
  draw: /引く時[^。]*(?:かわりに|代わりに)|カードを引く時/,
  discard: /捨て(?:られる|る)時[^。]*(?:かわりに|代わりに)|手札は[^。]*捨てられない/,
  break: /ブレイク(?:する|される)(?:時|とき|たび)|ブレイクしない|ブレイクできない/,
  battle: /バトルする時|バトルに負けて|とのバトル(?:に|で|によって)|バトルを始める時/,
  shield: /シールドゾーンに(?:カードを)?置く時|シールドゾーンに置けない|シールドゾーンに置かれる時/,
  mana: /マナゾーンに(?:カードを)?置く時|マナゾーンにカードを置く時|マナゾーンに置かれる時/,
};
// 主語の言葉が、かかわったカード c に合うか（読めない言葉は、わかる所だけ見る）
function subjFits(w, c, self) {
  if (!c || c === true || !w) return true;
  const x = fl(w);
  if (x) return !(x.other && self) && fits(x, c);
  const nm = w.match(/《([^》]+)》/) || w.match(/名前に「([^」]+)」/);
  if (nm && !String(c.n || "").includes(nm[1])) return false;
  const kw = w.match(/「([^」]+)」を持つ/);
  if (kw && !String(c.e || "").includes(kw[1]) && !(c.a || []).some((a) => String(a).includes(kw[1]))) return false;
  if (/クリーチャー$/.test(w) && c.t && !/クリーチャー/.test(c.t)) return false;
  if (/^他の/.test(w) && self) return false;
  return true;
}
// 文の、いま起きたこと（rx に合う所）の主語 → { who: "self"|"mine"|"opp"|"any", w, shield }
function evSubj(s0, rx, ev) {
  const s = splitLbl(s0).s;
  const m = rx.exec(s);
  if (!m) return null;
  const parts = s.slice(0, m.index).split("、");
  let seg = parts.pop() || "";
  while (parts.length && /の$/.test(parts[parts.length - 1])) seg = parts.pop() + seg;
  seg = seg.replace(/^(?:各ターン(?:に[1一]度)?|相手のターン中に?|自分のターン中に?)/, "").replace(/^(?:はじめて|初めて)/, "");
  const shield = ev === "break" && (/される/.test(m[0]) || /シールドが/.test(seg));
  if (/このクリーチャーとの?バトル/.test(s)) return { who: "self", w: "", shield };
  const sm = seg.match(/^(.*?)(?:が|は)/);
  const subj = sm ? sm[1] : "";
  // 主語がなく「〜を自分のマナゾーンに置く時」のように行き先が自分（相手）のゾーンなら、そのプレイヤーの時だけ（《幻獣妖精ユキゴン》など）
  if (!subj && !/^(?:この|これ)/.test(s) && /(?:^|[をにでて])自分の$/.test(seg)) return { who: "mine", w: "", shield };
  if (!subj && !/^(?:この|これ)/.test(s) && /(?:^|[をにでて])相手の$/.test(seg)) return { who: "opp", w: "", shield };
  if (!subj) return { who: /^(?:この|これ)/.test(s) || ev === "leave" || ev === "destroy" ? "self" : "any", w: "", shield };
  if (/^(?:この|これ)/.test(subj)) return { who: "self", w: "", shield };
  if (/^名前に《[^》]+》とある(?:自分|相手)の/.test(subj)) return { who: /とある自分/.test(subj) ? "mine" : "opp", w: subj.replace(/(?:自分|相手)の/, ""), shield };
  if (/^相手/.test(subj)) return { who: "opp", w: subj.replace(/^相手の?/, ""), shield };
  if (/^自分/.test(subj)) return { who: "mine", w: subj.replace(/^自分の?/, ""), shield };
  return { who: "any", w: subj.replace(/^(?:バトルゾーンにある|すべての)/, ""), shield };
}
export function s7EvNotes(card, ev, o = {}) {
  const rx = EV_RX[ev];
  if (!rx) return [];
  return s7Notes(card).filter((s) => {
    if (!rx.test(s)) return false;
    // 「相手の呪文（クリーチャーの能力）によって〜」は、相手の効果で起きた時だけ
    if (/相手の、?[^。]{0,30}?によって|相手の呪文で|相手の(?:呪文|カード)の効果で/.test(s) && !o.byOpp) return false;
    // バトルゾーン以外のゾーン（山札・マナ・シールド・手札）から置かれる時の文は、バトルゾーンを離れる時には出さない
    if ((ev === "leave" || ev === "destroy") && /(?:山札|マナゾーン|シールドゾーン|手札)から[^。]*置かれる時/.test(s)) return false;
    const sj = evSubj(s, rx, ev);
    if (!sj) return false;
    if (sj.shield) {
      if (sj.who === "mine") return !!o.shMine;
      if (sj.who === "opp") return o.shMine === false;
      return true;
    }
    if (sj.who === "self") return !!o.self;
    if (sj.who === "mine") return !!o.mine && subjFits(sj.w, o.mine, o.self);
    if (sj.who === "opp") return !!o.opp && subjFits(sj.w, o.opp, false);
    return (!!o.mine && subjFits(sj.w, o.mine, o.self)) || (!!o.opp && subjFits(sj.w, o.opp, false));
  }).map((s) => contA15(card, s)); // 担当 a15
}
// s2 の「手で確かめる」の文 t（空白なし）を、s7 が自動で処理しているか
export function s7Auto(card, t) {
  if (!card || typeof t !== "string" || !t) return false;
  const k = nk(t).replace(/\s+/g, "").replace(/。$/, "");
  if (done5(k)) return true;
  if (/^こうして召喚したGRクリーチャーは、?バトルゾーンにタップして出る$/.test(k)) return true; // 254
  if (/^SF[−\-]このクリーチャーは攻撃されない$/.test(k)) return true;
  if (/^クリーチャーの封印を外せない$/.test(k)) return true; // 502：禁断（SoloPlay の unsealOne）
  if (/^このクリーチャーが破壊される時、このクリーチャーの下に重ねたカードをすべて自分のマナゾーンに置き、このクリーチャーを墓地に置くかわりに裏向きにしてシールドに加える$/.test(k)) return true; // 587：霊流星バルファート（SoloPlay の place）
  if (/^自分のターン中、自分の水または火の、進化ではないクリーチャーが召喚によって出た時、そのクリーチャーを表向きにして山札の上に置いてもよい(?:。そうしたら、そのクリーチャーを山札の上から出す)?$/.test(k)) return true; // 586：激沸騰！オンセン・ガロウズ（SoloPlay の差分）
  if (/^このクリーチャーをアンタップする時、かわりに自分の山札の上から1枚目を表向きにする(?:。それがドリームメイトなら、出してもよい。それ以外なら、マナゾーンに置く)?$/.test(k)) return true; // 584：眠りの森のメイ様（ターンのはじめのアンタップ：SoloPlay）
  if (/^名前に《モモキング》とある、コスト6以上の進化クリーチャーが出た時、このクリーチャーを自分の手札からその上に置いてもよい$/.test(k)) return true; // 583：究極英雄 キング・モモキング（SoloPlay：手札から）
  if (/^自分が「マジボンバー」能力を使ってクリーチャーをバトルゾーンに出した時、相手のクリーチャーを1体選んでもよい。?(?:その2体をバトルさせる)?$/.test(k)) return true; // 582：砕砕-スプレー（SoloPlay の fxDo：mjb）
  if (/^OVERハイパー化[:：]自分の他のクリーチャーを\d+体タップする$/.test(k)) return true; // 580：ジャシン帝（effects の hyperPair）
  if (/^このカードが自分のシールドゾーンで表向きであれば、自分のクリーチャーを召喚した時または呪文を唱えた時、カードを1枚引いてもよい$/.test(k)) return true; // 579：百識 アカシック（SoloPlay の useLog の差分）
  if (/^各ターンに(?:一|1)度、相手がクリーチャーではないカードを実行する時、(?:このエレメントがタップしていれば、)?かわりにそのカードを持ち主のマナゾーンに置いてもよい$/.test(k)) return true; // 576：うららかもも＆ミノマル・デル・フィンの虹勲章（SoloPlay の useCard：相手の側で）
  if (/^<?キリフダReVo>?[:：]?このクリーチャーが「キリフダッシュ」能力によってバトルゾーンに出たターンの間、相手がクリーチャーをバトルゾーンに出す時、相手はかわりにそれをマナゾーンに置く$/.test(k)) return true; // 575：スパダチ ケントナークR（vsSnapOf の kfm）
  if (/^自分のターンに1度、相手のクリーチャーが出る時、自分の手札が1枚以下なら、かわりにそのクリーチャーを墓地に置いてもよい$/.test(k)) return true; // 574：楽蛇の虚 フミガルド（SoloPlay の place：相手の側で）
  if (/^自分のNEO進化クリーチャーは、カードが3枚以上含まれていて、そのパワーが0より大きければ離れない$/.test(k)) return true; // 573：PERFE910-御代紅海（SoloPlay の cantLeave）
  if (/^マナ武装(\d+)[:：]自分のマナゾーンに自然のカードが\1枚以上あれば、自分の自然のクリーチャーは、それよりパワーが小さいクリーチャーにブロックされ(?:ない|ず、破壊される時、かわりにマナゾーンに置く)$/.test(k)) return true; // 571：豪勇者「猛攻の面」（atk の bsm）
  if (/^このクリーチャーを出す時、自分のクロスギアを好きな枚数これにクロスする$/.test(k)) return true; // 570：試作品 クロコギア（effects の cleanText で出た時に）
  if (/^デュエリスト(?:・リンク)?[:：][^:：、。]{1,12}$/.test(k)) return true; // デュエリスト（SoloPlay の zoneOpts と dmLink）
  if (/^(?:各ターンに1度、)?自分の超次元ゾーンから、?(?:クリーチャーを召喚|カードを実行)してもよい$/.test(k)) return true; // 566：スリヴァーの女王・ムロク・旧パンドラ（SoloPlay の zsh）
  if (/^すべてのクリーチャーは、?「スピードアタッカー」を得、ブロックできない$/.test(k)) return true; // 565：終剣連結 アビスハリケーン（effects の cleanText で2行に：staticBuffs と playerRestrictions）
  if (/^相手がクリーチャーを選ぶ時、これが付いている、?タップしているクリーチャーは選べない$/.test(k)) return true; // 564：肆幻ウナバレズ（vsSnapOf の condNs）
  if (/^相手が自身の山札を1枚以上見る時または表向きにする時、相手はかわりに自身の山札の上から1枚目を表向きにする$/.test(k)) return true; // 563：飛ベル津バサ「曲通風」（vsSnapOf の rv1）
  if (/^自分のGRクリーチャーが3体以上あれば、このクリーチャーの攻撃先は変更できない$/.test(k)) return true; // 557：“極限駆雷”ブランド（atk の nrd）
  if (/^マナドライブ\d+[:：]自分のマナゾーンのカードが\d+枚以上で(?:光|水|闇|火|自然)文明があれば、各ターン、相手がはじめて攻撃する時、可能ならこのクリーチャーを攻撃する$/.test(k)) return true; // 556：イイネIV（vsSnapOf の lu）
  if (/^相手は、?自身の山札を見れず(?:、表向きにでき(?:ず|ない))?(?:、順序を変えられない)?$/.test(k)) return true; // 555：山札を見られない（vsSnapOf の ndl）
  if (/^このカードを自分の手札から捨てる時、墓地に置くかわりに自分のNEOクリーチャー1体の下に置いてもよい$/.test(k)) return true; // 533：貝獣 ヒヨク（effects の cleanText で selfdisc に）
  if (/^相手のターンに、このクリーチャーが自分の手札から自分の墓地に置かれるとき、墓地に置くかわりにバトルゾーンに置く$/.test(k)) return true; // 532：ダバ・トーレ（effects の cleanText で selfdisc に）
  if (/^自分の山札の最後の1枚を引く時、かわりに好きな枚数の呪文を自分の墓地から山札の一番上に好きな順序で置き、その後カードを1枚引く$/.test(k)) return true; // 529：ドロダブル Bros．（SoloPlay の draw）
  if (/^自分の墓地にどこからでもカードが置かれる時、かわりに超次元ゾーンに置く$/.test(k)) return true; // 529：超兄弟！アクア・アッセンブル（SoloPlay の place）
  if (/^このクリーチャーがシールドをブレイクする時またはバトルに勝つ時、かわりに相手の山札の上から\d+枚を墓地に置く$/.test(k)) return true; // 529：先導のクリス アジャリ（brkMill・battleLoseTo）
  if (/^このクリーチャーの下のカードが\d+枚以下なら、このクリーチャーはバトルを行えず、離れない$/.test(k)) return true; // 525：ARC REALITY COMPLEX（underLock・vsBattle の nbat）
  if (/^このクリーチャーは、自分の他のクリーチャーを1体破壊しなければ、自分のターンのはじめにアンタップしない$/.test(k)) return true; // 518：凶鬼68号 ボンスケ（SoloPlay のターンのはじめ）
  if (/^自分の、名前に《リュウセイ》とあるクリーチャーと《ガイアール》とあるクリーチャーがあれば、相手はクリーチャーの能力によって、自分の、ハンターとエイリアンを選べない$/.test(k)) return true; // 518：夏の日王女プリン（vsSnapOf の nxc）
  if (/^自分のマナゾーンにある裏向きのカードの枚数以下のコストを持つ相手のクリーチャーは、自分または自分のクリーチャーを攻撃できない$/.test(k)) return true; // 518：クリス＝タブラ＝デ（SoloPlay の restrictionsOf）
  if (/^このクリーチャーの攻撃中、自分の手札の枚数以下のコストを持つクリーチャーを、相手はバトルゾーンに出せない$/.test(k)) return true; // 518：メテヲシャワァ・ヲヲロラシアタァ（SoloPlay の restrictionsOf）
  if (/^このクリーチャーの攻撃中、相手はコスト\d+以下の呪文によってこのクリーチャーを選べない$/.test(k)) return true; // 518：ボルシャック・モモキング・クロス（vsSnapOf の nxsK）
  if (/^相手がバトルゾーンにあるクロスギアを1枚選ぶ時、このクリーチャーにクロスしてあるクロスギアを選ぶことはできない$/.test(k)) return true; // 518：聖騎士ウラヌス（vsSnapOf の condNs）
  if (/^バトルゾーンに出たターンの間、クリーチャーは相手プレイヤーを攻撃できない$/.test(k)) return true; // 518：龍装車 ピオドーロ（SoloPlay の plHaste）
  if (/^覚醒[−\-―]このクリーチャーがバトルゾーンを離れる時、バトルゾーンを離れるかわりに、コストの大きいほうに裏返す$/.test(k)) return true; // 502：時空の不滅ギャラクシー（SoloPlay の place）
  if (/^SF[−\-ー―](?:自分のクリーチャーは離れない|このクリーチャーが離れる時、離れるかわりにとどまる)$/.test(k)) return true; // 502：インビンシブル・ギャラクシー・パーフェクト・ギャラクシー（SoloPlay の cantLeave）
  if (/^このクリーチャーがカード\d+枚でリンクしていれば、自分のシールドはブレイクされない$/.test(k)) return true; // 502：神人類 ヨミ（SoloPlay のブレイクの受け取り）
  if (/^(?:水晶武装\d+[:：]自分のマナゾーンに裏向きのカードが\d+枚以上あれば、相手のクリーチャーの「このクリーチャーが出た時」で始まる能力がトリガーする時、かわりにトリガーしない|シビルカウント\d+[:：]自分の自然の、クリーチャーまたはタマシードが合計\d+つ以上あれば、相手のターン中、相手の、クリーチャーまたはタマシードが出てその能力がトリガーする時、かわりにその能力はトリガーしない)$/.test(k)) return true; // 464：ワスプメリサ・オービーメイカー（SoloPlay の noCip）
  if (/^相手のターン中に、相手のクリーチャーが召喚以外の方法で出る時、相手はかわりにそのクリーチャーを超次元ゾーンに置く$/.test(k)) return true; // 464：次世代龍覇 グラッサ＆タレット（SoloPlay の place）
  if (/^自分のアンタップしているクリーチャーのバトルは行われない$/.test(k)) return true; // 464：海遊妖精アルメリア（SoloPlay の vsBattle）
  if (/^マスターJGR[:：]このクリーチャーがシールドを1つ以上ブレイクする前に、/.test(k)) return true; // 464：ジョギラスタ・ザ・ジョニー（SoloPlay の breakerExtras）
  if (/^各ターンはじめて自分のシールドが1つ以上ブレイクされる時、かわりに(?:このクリーチャーは)?相手のシールドを1つブレイクする$/.test(k)) return true; // 464：ジョギラスタ・ザ・ジョニー（SoloPlay のブレイクの受け取り）
  if (/^バトルゾーンに自分のクリーチャーが5体以上あれば、自分の要塞化されたシールドはブレイクされない$/.test(k)) return true; // 464：完璧城 シルヴァー・グローリー（SoloPlay のブレイクの受け取り）
  if (/^自分の、表向きのカードを含むシールドがブレイクされる時、かわりにそのシールドに含まれる表向きのカードをすべて裏返す/.test(k)) return true; // 464：煌終龍 サッヴァーク（SoloPlay のブレイクの受け取り）
  if (/^各ターン、自分のシールドがはじめてブレイクされる時、かわりに自分の山札の上から1枚目を裏向きのまま、新しいシールドとして自分のシールドゾーンに置いてもよい/.test(k)) return true; // 464：王家の精霊 ネメス・テーベ（SoloPlay の discSaveN）
  if (/^自分のシールドがブレイクされる時、「シールド・ゴー」を持つカードがそのシールドに表向きであれば、そのシールドのかわりに自分の他のシールドを手札に加えてもよい/.test(k)) return true; // 464：反転する不完全 ギャラクシー（SoloPlay の castleSw）
  if (/^この城を付けて要塞化したシールドが(?:他の城によって要塞化されていなければ、そのシールドが)?相手のクリーチャーにブレイクされる時、(?:そのシールドが他の城によって要塞化されていなければ、)?かわりに(?:自分の|他の)シールドを1(?:枚|つ)手札に加えてもよい/.test(k)) return true; // 464：城の置換（SoloPlay の castleSw）
  if (/^選んだクリーチャーとこのクリーチャーが両方バトルゾーンにある間、それらは攻撃もブロックもできない$/.test(k)) return true; // 464：地のぬし コイザムライ（SoloPlay の lockBy・lk）
  if (/^自分のクリーチャーがブレイクしたシールドを、相手は見せる$/.test(k)) return true; // 464：宣凶師ルベルス // 464：隠れんぼの達人コンコーン（436 で SoloPlay の vsSnapOf の na に入れてある）
  if (/^(?:このクリーチャーがバトルゾーンまたは表向きで自分のシールドゾーンにあれば、)?自分のシールドがブレイクされる時、(?:かわりに)?自分の(?:手札を\d+枚捨て|クリーチャーを1体タップし)てもよい/.test(k)) return true; // 464：グライス・メジキューラ・「雷光の聖騎士」（SoloPlay の discSaveN）
  if (/^このクリーチャーがリンクしている間、自分のシールドゾーンにあるゴッドすべてに「S・トリガー」を与える$/.test(k)) return true; // 460：双魔左機 ミルク（SoloPlay の strigGrant）
  if (/^相手のクリーチャーが攻撃する時、可能なら自分を攻撃する$/.test(k)) return true; // 455：指示虫アロー・ワーム（vsSnapOf の mpl）
  if (/^呪文の効果によって、このターン、相手がバトルゾーンにあるクリーチャーを選ぶ時、自分のクリーチャーを選ぶことはできない$/.test(k)) return true; // 454：カンクロウ・ブラスター（effects.js で「呪文によって選ばれない」に）
  if (/^このクリーチャーが(?:バトルゾーンにある|タップしている)間、(?:その|選ばれた)クリーチャーはアンタップしない$/.test(k) && /【FRZSRC|相手のクリーチャーを1体選び、タップする/.test(String(card.e || ""))) return true; // 442：レゴミール・フットンダ（相手の画面の frz.by）
  if (/^このクリーチャーがバトルゾーンにある間、相手の攻撃クリーチャーは、?可能であれば[^、。]{1,20}を攻撃する$/.test(k)) return true; // 439：戦いの化身（vsSnapOf の lu）
  if (/^このクリーチャーよりパワーが小さいクリーチャーは、?タップして(?:バトルゾーンに)?出る$/.test(k)) return true; // 341：闇誦のイザナイ チリ
  if (/^自分の闇のクリーチャーを1体破壊しなければ、この呪文を唱えることはできない$/.test(k)) return true;
  if (/^自分の他のクリーチャーに、クロスギアがクロスされているかウエポンが装備されていれば、相手はこのクリーチャーを呪文で選べない$/.test(k)) return true; // 407：仙界一の天才 ミロク
  if (/^(?:自分の他のジョーカーズ・クリーチャーがバトルゾーンに出て、その能力がトリガーする時、このクリーチャーをタップしてもよい。そうしたら、その能力は1度のかわりに2度トリガーする|各ターンに一度、自分のクリーチャーがバトルゾーンに出てその能力がトリガーする時、その能力を1度のかわりに2度トリガーしてもよい|各ターンはじめて、自分の水のタマシードが出て、その能力がトリガーする時、その能力を1度のかわりに2度トリガーしてもよい|自分のクリーチャーが破壊された時にトリガーする自分のクリーチャーの能力は、1度のかわりに2度トリガーする|自分のクリーチャーが破壊された時またはバトルゾーンを離れた時にトリガーする自分のクリーチャーの能力はすべて、1度のかわりに2度トリガーする|自分のクリーチャーが攻撃することによって、攻撃クリーチャー自身の能力がトリガーする時、1度のかわりに2度トリガーする)$/.test(k)) return true; // 410：2度トリガー（SoloPlay の dblEffs）
  if (/^カードをこのクリーチャーの上に置くことはできない$/.test(k)) return true; // 342：スペリオル・シルキード（進化元に選べない） // 341：魔流毒（effects の cleanText で唱えた時の最初の手順に）
  if (/^このクリーチャーが相手のシールドをブレイクする時、相手は(?:かわりにそのシールドをすべてのプレイヤーに|そのシールドを手札に加えるかわりに)見せる$/.test(k)) return true; // 289
  if (/^相手の呪文の効果またはクリーチャーの能力によって、カードが自分の山札から離れる時、離れるかわりにとどまる$/.test(k)) return true; // 289：ドラグ変怪（相手からの山札の操作を受けない）
  if (/^(?:このクリーチャーがバトルゾーンにある間、)?自分のシールドが1枚ブレイクされる(?:時|とき)、かわりにこのクリーチャーを(?:破壊し|自分の墓地に置い)てもよい$/.test(k)) return true; // 301：シールド・セイバーと同じ
  if (/^.+?(?:あれば|なら)、このクリーチャーの召喚コストを\[[^\]]*?\]にしてもよい$/.test(k)) return true; // 275
  { const k2 = k.replace(/^((?!これ|この|それ)(?:バトルゾーンにある)?(?:自分の|すべての)?[^、。「」]{1,24}?)は(?:すべて)?、?「[^」]+」を得、(.+?)(。|$)/, "$1は$2"); if (k2 !== k) return s7Auto(card, k2); } // 担当 常在2
  { const pr = playerRestrictions({ e: k + "。" }); if (pr.length && pr.every((r) => r.cond && s7CondKnown(r.text.slice(0, r.text.indexOf("、"))))) return true; } // 常在2：条件つきの行動の制限（条件を盤面で調べる：SoloPlay の condRules）
  { const h = normH2Mad(k + "。"); if (h !== k + "。" && (normS4(h) !== h || /捨てられた時、このクリーチャーを自分の墓地から/.test(h))) return true; } // 常在2：手札から捨てられる時のかわり（ビンゴレ・サンフィストなど：selfdisc で処理）
  { const k3 = k.replace(/^バラバラエティ(\d+)[:：]/, "コストが異なる自分のエレメントが$1体以上あれば、").replace(/このクリーチャーは種族に[^、。]{1,20}を追加し、(バトル中、?破壊されない)/, "このクリーチャーは$1"); const im = k3.match(/^(.{2,40}?(?:あれば|なければ|なら))、(?:このクリーチャーは、?バトル中、?|バトル中、このクリーチャーは)破壊されない$/); if (im && s7CondKnown(im[1])) return true; } // 常在2：条件つきの「バトル中破壊されない」（SoloPlay の battleMods）
  if (/^バトルゾーンに自分のクリーチャーが\d+体以上あれば、このクリーチャーはブロックされず、このクリーチャーが攻撃する時カードを\d+枚引き、相手がバトルゾーンにあるクリーチャーを選ぶ時このクリーチャーは選べない$/.test(k)) return true; // 常在2：ワルスラナイトS（sentsS7 で2文・攻撃時は effects）
  if (/^自分の他のクリーチャーは、パワーを\+\d+され、シールドをさらに\d+つブレイクし、可能であれば毎ターン、クリーチャーを攻撃する$/.test(k)) return true; // 常在2：チョモランマッチョ
  if (/^相手が自分のクリーチャーを選ぶ時、相手は可能ならこのクリーチャーを選ぶ$|^マナ武装3[―−-]相手が自分のクリーチャーを選ぶ時、自分のマナゾーンに水のカードが3枚以上あれば、相手は《[^》]+》しか選べない$/.test(k)) return true; // 常在2：歓楽のタギャースツ・アクア特攻兵 デコイ（SoloPlay の vsSnapOf の pr）
  if (/^相手は、?次の自分自身のターンにクリーチャーを召喚できず、呪文を唱えることもできない$/.test(k)) return true; // 担当 常在2：デビル・リンク・タブー（効果の手順で処理）
  if (/^相手のターンのはじめに、相手は自身のマナゾーン(?:にある|の)カードを\d+枚までしかアンタップできない$/.test(k)) return true; // 担当 常在2：卍月 ガ・リュザーク 卍
  if (/^相手の呪文の効果またはクリーチャーの能力によって、自分のクリーチャーはタップされない$/.test(k)) return true;
  if (/^このクリーチャーは、?.{1,24}?クリーチャーとのバトルに負けても、?墓地には置かれない$/.test(k)) return true;
  if (/^このクリーチャーが破壊された時、そのターン、相手がバトルゾーンにあるクリーチャーを選ぶ時、自分のクリーチャーは選ばれない$/.test(k)) return true;
  if (/^このクリーチャーがシールドをブレイクする時、かわりに自分の山札の上から1枚目をシールド化する$/.test(k)) return true;
  if (/^相手のターン中、相手が自分の他のクリーチャーを選ぶ時、可能ならこのクリーチャーを選ぶ$/.test(k)) return true;
  if (/^自分の山札の最後の1枚を引く時、かわりにカードを1枚、自分の墓地から手札に戻してもよい$/.test(k)) return true;
  if (/^自分がカードを引く時、自分の山札が3枚以下なら、かわりにカードを1枚、自分の墓地から手札に戻してもよい$/.test(k)) return true;
  if (/^このクリーチャーがリンクしていて、相手が自分のクリーチャーを選ぶ時、このクリーチャーを選ぶことはできない$/.test(k)) return true;
  if (/^このクリーチャーがバトルゾーンにある間、S・トリガーを使って自分の呪文を唱えたとき、その呪文を墓地に置くかわりに自分の手札に戻す$/.test(k)) return true;
  if (/^自分の、サイキックではないクリーチャーは、超次元ゾーンに置かれない$/.test(k)) return true;
  if (/^自分は、光の呪文を唱えられなくする能力を無視する$/.test(k)) return true;
  if (/^このクリーチャーがバトルに負ける時、このクリーチャーを墓地に置くかわりに、そのバトルをしているクリーチャーを2体とも持ち主のマナゾーンに置く$/.test(k)) return true; // 常在2：剛勇傀儡ガシガシ（vsBattle）
  if (/^このクリーチャーがバトルゾーンにある間、他のクリーチャーがバトルゾーンから墓地に置かれるとき、そのクリーチャーは墓地に置かれるかわりにバトルゾーンにとどまる$/.test(k)) return true; // 常在2：天光の精霊ミハイル（place）
  if (/^自分は呪文を唱えられなくする効果を無視して、魔導具呪文またはドルスザク呪文を唱えてもよい$/.test(k)) return true; // 常在2：卍 新世壊 卍（blockedBy） // 常在2：音響の精霊ルルフーラ（blockedBy） // 常在2：魂蟲ヤヤ・ヘラクレス（place） // 常在2：超神龍バイラス・ゲイル（doUse） // 常在2：魔光神レオパルドII世（対戦の盤面の ns） // 常在2：邪幽 ジャジーガイスト（効果で引く時）
  if (/^自分がカードを引く時、自分の山札にカードがなければ、かわりにクリーチャーを1体、墓地から出してもよい$/.test(k)) return true;
  if (/^自分がこのクリーチャーを見せてガチンコ・ジャッジに勝った時、このクリーチャーを山札の一番下に置くかわりにバトルゾーンに出す$|^ガチンコ・ジャッジでこのクリーチャーを見せた時、山札の一番下に置くかわりにバトルゾーンに出してもよい$/.test(k)) return true; // 常在2：おやすみヒッポポさん・綺羅王女プリン（gachiDone）
  if (/^自分のターン中、1枚目のカードを引く時、かわりに自分の手札をシャッフルして山札の下に置き、その後、その手札の枚数より1枚多くカードを引く$/.test(k)) return true; // 常在2：結晶龍 プロタゴニスト（ターンのはじめのドロー） // 常在2：不死鳥縫合 ブラック・ビッグバン（効果で引く時） // 常在2：世界の果て ターミネーター（効果で引く時） // 常在2：パス・オクタン（対戦の盤面の pr） // 常在2：回帰の守護者タテフ・エール（vsSend の nobrk）
  if (/^自分の他のクリーチャーのパワーを\+\d+し、「スピードアタッカー」と「パワード・ブレイカー」と「相手のカードの効果によってバトルゾーンから自分の墓地以外のゾーンに置かれる時、かわりにバトルゾーンにとどまる。?」を与える$/.test(k)) return true; // 常在2：神羅ボルシャック・ライジング・NEX（place で残す） // 常在2：慈愛の守護者キュップルン（破壊された時の grant と相手の画面の ns） // 常在2：聖清の精霊アムニス（battleMods）
  if (/^クリーチャーが、このクリーチャーとのバトルに負けて破壊される時、そのクリーチャーは破壊されずバトルゾーンに留まる$|^バトルゾーンにある自分のクリーチャーがブレイクするシールドの数を2倍にする$/.test(k)) return true; // 常在2：封魔ボルティス・紫電城 バルザーク
  if (/^コスト1のクリーチャーは、それよりパワーの大きいクリーチャーに攻撃されない$/.test(k)) return true; // 常在2：メリーボーイラウンド（s7AtkBan）
  if (/^このクリーチャーのバトル中、バトルしている相手クリーチャーは破壊されない$/.test(k)) return true; // 常在2：アクア・カスケード（vsBattle の foeSafe）
  if (/^自分のクリーチャーがタップして出る時、かわりにアンタップして出る$/.test(k)) return true;
  if (/^同じ名前のウエポンを2(?:つ|枚)以上、このクリーチャーに装備できない$/.test(k)) return true;
  if (/^(?:このクリーチャーに封印を付けることはできない|自分のクリーチャーは封印されない)$/.test(k)) return true;
  if (/^自分のターンのはじめに、自分のマナゾーンにあるカードをアンタップできない$/.test(k)) return true;
  if (/^相手は、?呪文を自分自身の墓地から手札に戻すことができない$/.test(k)) return true;
  if (/^相手のドラグハートは龍解できない$/.test(k)) return true;
  if (/^相手は、?このクリーチャーがブレイクしたシールドの「S・トリガー」を使うことができない$/.test(k)) return true;
  if (/^(?:バトルゾーンにあるクリーチャーは、?ターンのはじめにアンタップされない|メカではないクリーチャーはアンタップしない)$/.test(k)) return true;
  if (/^自分はゲームに勝てず、相手はゲームに負けない$/.test(k)) return true;
  if (/^追加ターンにこの呪文を唱えられない$/.test(k)) return true;
  if (/^零龍カードは離れない$/.test(k)) return true;
  if (/^自分のドラゴンがバトルゾーンを離れる時、自分の山札の上から1枚目を墓地に置く/.test(k)) return true; // 担当 常在2：インフィニティ・ドラゴン（place）
  if (/^自分のターン中に、相手のクリーチャーが出る時、自分の他の火のコマンドがあれば、その相手のクリーチャーはかわりに持ち主の墓地に置かれる$/.test(k)) return true; // 担当 常在2：レッドゾーンZ（出る側の place）
  if (/^バトルゾーンにある自分の封印は、各ターン1つだけ、闇または火のコスト5以上のコマンドを召喚または「侵略ZERO」を使って出すことによってのみ、外すことができる/.test(k)) return true; // 担当 常在2：FORBIDDEN STAR（unsealFor で処理済み）
  if (/^これを付けたクリーチャーは(?:「[^」]+」を得、)?(?:相手プレイヤーを)?攻撃できない$/.test(k)) return true;
  if (/^これをクロスしたクリーチャーは、?攻撃(?:することが)?できない$/.test(k)) return true;
  if (/^これをクロスしたクリーチャーは、?パワー\d+以下のクリーチャーに(?:攻撃|ブロック)されない$/.test(k)) return true;
  if (/^これをクロスしたクリーチャーは、?そのクリーチャーよりパワーの小さいクリーチャーにブロックされない$/.test(k)) return true; // 担当 常在2：SoloPlay の crossBmax // 担当 常在2：SoloPlay の auraNoAtk
  if (/^(?:自分のシールドが1枚もない場合、)?このクリーチャーよりパワーが?の?小さい(?:相手の)?クリーチャーは攻撃できない$/.test(k)) return true; // 担当 常在2：SoloPlay の powAtkBan
  if (/^自分は、?このクリーチャーよりパワーが小さいクリーチャーに攻撃されない$/.test(k)) return true; // 担当 常在2：playerGuards（ltSrc） // 担当 常在2：SoloPlay の auraNoAtk
  if (/^相手のターンの終わりに、相手がそのターン中、マナゾーンのカードをタップせずに、クリーチャーを出すか呪文を唱えていて、自分の《流星のガイアッシュ・カイザー》がなければ/.test(k)) return true; // 担当 常在2：oppAttackEnd（oppFreeT）
  if (/^(?:相手がクリーチャーではないカードを実行する時、かわりに自分のシールドゾーンにある表向きのカードを1枚裏向きにし、その実行するカードを持ち主の墓地に置いてもよい.*|相手のクリーチャーがシールドを1つ以上ブレイクする時、かわりにこのシールドをブレイクさせてもよい)$/.test(k)) return true; // 担当 常在2：割り込み（doUse・守る側のブレイク） // 担当 常在2：零無（place）
  if (/^自分が手札を捨てる時、墓地に置くかわりにマナゾーンに置いてもよい$/.test(k)) return true; // 担当 常在2：place
  if (/^(?:次の相手の?ターンのはじめに、それらはアンタップされない|相手は次の自分自身のターンのはじめに、そのクリーチャーをアンタップできない)$/.test(k)) return true; // 担当 常在2：前の文の選んだクリーチャーのフリーズ（effects の cleanText）
  if (/^(?:相手は、?自分の手札の枚数以下のコストを持つクリーチャーまたは呪文を実行できない|このオーラがバトルゾーンから自分の墓地に置かれた時、マナゾーンに置く)$/.test(k)) return true; // 担当 常在2：サファイア・ウィズダム（restrictionsOf）・ブロロッコ（place） // 担当 常在2：無双と竜機の伝説（doUse・inXT）
  if (/^(?:カードが自分のマナゾーンから墓地に置かれる時、墓地に置くかわりに手札に加えてもよい|自分のマナゾーンのカードが、?相手によって墓地に置かれる時、そのカードは墓地に置かれるかわりにマナゾーンに.{0,10})$/.test(k)) return true; // 担当 常在2：パロロ・テルス・ルース（place） // 担当 常在2：スペルビア（負ける側の loseSave） // 担当 常在2：ルナ・フォートレス・神化計画完遂（ターンのはじめ） // 担当 常在2：霊騎ガリウム（守る側の trigDecl） // 担当 常在2：ザ＝デッドブラッキオ（flipself） // 担当 常在2：陰陽の伝道士セイメイ（place） // 担当 常在2：緑神龍クスダルフ（manaLockA12 で処理済み） // 担当 常在2：noSealOf
  if (/^(?!相手|自分|すべて|各)[^、。]{1,24}?は、?このクリーチャーを攻撃できない$/.test(k) && s7Rules(card).some((r) => r.k === "noatk" && r.who === "self" && r.by && r.by.x)) return true; // 担当 常在2：光器マーシャ // 担当 常在2：グレンモルト「王」など // 担当 常在2：弩闘！桃天守閣 // 担当 常在2：弩闘！桃天守閣
  if (/^このクリーチャーの(?:アタック|攻撃)中、相手はクリーチャーをバトルゾーンに出せない$/.test(k)) return true; // 担当 常在2：メガ・タイマン・ドラゴン（SoloPlay の restrictionsOf）
  if (/^自分のターン中に、このクリーチャーがタップされていた場合、相手のクリーチャーがバトルゾーンに出る時、そのクリーチャーはバトルゾーンに出るかわりに持ち主の墓地に置かれる$/.test(k)) return true; // 担当 常在2：ダブル・リボルバードラゴン
  if (/^革命\d+[−\-―]自分のシールドが\d+つ以下なら、相手のターンのはじめに、相手は自身のクリーチャーを\d+体しかアンタップできない$/.test(k)) return true; // 担当 常在2：聖霊龍王 スタルリード
  return s7Rules(card).some((r) => r.k !== "manual" && !r.lbl && splitLbl(r.text).s === k.replace(/^[^、。:：]{1,12}[:：―−-]/, (a) => (INLINE_LBL.test(a.slice(0, -1)) ? "" : a))) || s7Rules(card).some((r) => r.k !== "manual" && !r.lbl && r.text === k);
}
