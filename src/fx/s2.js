import { costNum } from "../numSet.js";
// 担当 s2：攻撃・ブロック・選ぶことの制限と許可、タップして出る、攻撃先の変更（読み取りだけ。盤面の処理は SoloPlay.jsx の小さなフック）
//   atkBanS2(card, ctx)     … 「攻撃できない。」（主語なし）・「〜なければ、このクリーチャーは攻撃できない」（条件つき）など
//   atkIgnoreS2(src, card)  … 「自分の（「ブロッカー」を持つ）クリーチャーの、攻撃できない能力を無効にする」
//   mustAtkS2(card)         … 「このクリーチャーは、可能であれば毎ターン攻撃する」（self）・「すべてのクリーチャーは、可能なら攻撃する」（all）
//   noBlockS2(ac, bc, o)    … 攻撃しているクリーチャー自身の「ブロックされない」の書き方のゆれ・「攻撃もブロックもされない」
//   teamNoBlockS2(src, ac, o) … 攻撃する側の場のカードの「自分の〜はブロックされない」
//   unattackS2(tc, ac)      … 「攻撃もブロックもされない」「これよりコストが小さいクリーチャーに攻撃されない」
//   teamUnattackS2(src, tc) … 守る側の場のカードの「自分の火のコマンドは攻撃されない」
//   untapAtkS2(card)        … 「タップされていないクリーチャーを攻撃できる」
//   plHasteS2(card)         … 「このクリーチャーは、出たターンに相手プレイヤーを攻撃できる」
//   teamHasteS2(src, card)  … 「自分のクリーチャーは、出たターンに相手プレイヤーを攻撃できる」
//   newBanS2(src, card, kws) … 「ドラゴンではないクリーチャーは、出たターンに攻撃できない」（どちらのプレイヤーにも効く）
//   selBanS2(card, how)     … 「このクリーチャーは、呪文によって相手に選ばれない」など（相手が選ぶ時）
//   teamSelBanS2(src, card, how) … 「自分のドラゴンは、呪文によって相手に選ばれない」
//   redirS2(card)           … 「このクリーチャーをアンタップして、相手クリーチャーの攻撃先を〜に変更してもよい」
//   restrictionS2(line)     … restrictionOf が読まない書き方（「各ターン、相手は〜」「自分のターン中、相手は〜」）
//   battleSafeS2(card, o)   … 「バトル中、このクリーチャーは破壊されない」（ブロック中・攻撃中も）
import { fcText } from "./fc.js"; // 全カード点検
import { selfSummonBan } from "./selfban.js"; // 担当 常在2
import { shieldBans } from "./statban.js";
import { handNoDiscard, strigBans, zoneLocks, atkTgtRule, noBreak } from "./handprot.js";
import { parseFilter, matchFilter, restrictionOf, oppTapIn, noStartUntap, noStartUntapCond } from "../effects.js";
import { s7CondKnown } from "./s7.js"; // 担当 常在2

const sentCache = new Map();
// カードの（表の面の）文を、行の頭の ■ と（ ）の説明を除いて、文ごとに分ける
export function sentsS2(card) {
  const e = String((card && card.e) || "");
  if (!e) return [];
  if (sentCache.has(e)) return sentCache.get(e);
  const out = [];
  fcText(e.normalize("NFKC"))
    .replace(/\([^()]*\)|（[^（）]*）/g, "")
    .split("\n")
    .forEach((l0) => {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").replace(/する事が/g, "することが").replace(/(相手のクリーチャーの数が自分より多)い時、このクリーチャーは攻撃することができない/g, "$1いなら、このクリーチャーは攻撃できない") // 担当 常在2：奇襲兵ブルレイザー
        .replace(/自分の他のクリーチャーは、パワーを\+\d+され、シールドをさらに\d+つブレイクし、(可能であれば毎ターン、クリーチャーを攻撃する)/g, "自分の他のクリーチャーは、$1") // 常在2：チョモランマッチョ（パワーとブレイクは staticBuffs）
        .replace(/(自分の超GRにカードがあれば、)このクリーチャーは攻撃できず、離れる時、かわりにとどまる/g, "$1このクリーチャーは攻撃できない") // 常在2：白皇世の意志 御嶺（離れない方は s7）
        .replace(/このクリーチャーは、?カードが(\d+)枚以上含まれていなければ、攻撃できず、相手に選ばれない/g, (m0, n) => `このクリーチャーの下にカードが${n - 1}枚以上なければ、このクリーチャーは攻撃できない。このクリーチャーの下にカードが${n - 1}枚以上なければ、このクリーチャーは相手に選ばれない`) // 担当 常在2：禁断英雄 モモキングダムX（含まれるカード＝このカードと下のカード）
        .trim(); // 担当 常在2：「攻撃する事ができない」
      if (!l) return;
      l.split("。").forEach((x) => x && out.push(x));
    });
  sentCache.set(e, out);
  return out;
}
const fitW = (w, card) => {
  if (!w) return true;
  const f = parseFilter(w);
  return !f.loose && !!card && matchFilter(f, card);
};
// 「自分の水のコマンド」「自分のリキッド・ピープル」→ そのクリーチャーに合うか（読めない言葉は合わないことにする）
const teamFits = (w0, card) => {
  let w = String(w0 || "").replace(/^、/, "").replace(/すべて$/, "");
  if (!w || w === "クリーチャー") return true;
  if (!/クリーチャー$/.test(w)) w += "・クリーチャー";
  return fitW(w.replace(/の・クリーチャー$/, "クリーチャー"), card);
};

// ---------- 攻撃できない ----------
// ctx.ok(cond, neg) → true / false / null（条件を SoloPlay の parseIf で調べる。null は読めない）
// ctx.atkd：このターンに攻撃した、ほかのクリーチャーのカード。ctx.link：リンクしている。ctx.evo：進化クリーチャー
const ATK_PRE = /^(.{2,60}?)(なければ|あれば|ければ|ないなら|なら)、(?:このクリーチャーは、?)?(相手プレイヤーを|プレイヤーを|クリーチャーを)?攻撃(?:することが)?できない$/;
const ATK_IN = /^このクリーチャーは、?(.{2,60}?)(なければ|あれば)、?(相手プレイヤーを)?攻撃(?:することが)?できない$/;
export function atkBanS2(card, ctx = {}) {
  let player = false;
  let creature = false;
  let why = "";
  const unk = [];
  for (const s of sentsS2(card)) {
    if (/^(?:このクリーチャーは、?)?攻撃(?:することが|も)?(?:ブロックも)?できない$/.test(s) && !/^このクリーチャーは、?攻撃(?:することが)?できない$/.test(s)) {
      player = creature = true; // 主語のない「攻撃できない。」・「攻撃もブロックもできない」（「このクリーチャーは攻撃できない」は atkBan が読む）
      continue;
    }
    let m = s.match(ATK_PRE) || s.match(ATK_IN);
    let what = m && m[3];
    let neg = m && /なけれ|ない/.test(m[2]);
    let cond = m && m[1];
    if (!m && (m = s.match(/^このクリーチャーは、?(.{2,30}?)である時しか攻撃できない$/))) (cond = m[1] + "であれ"), (neg = true), (what = "");
    if (!cond) continue;
    let hit = null;
    let q;
    if (/^このクリーチャーは?リンクしてい$/.test(cond)) hit = ctx.link == null ? null : !ctx.link;
    else if (/^進化クリーチャーであれ$/.test(cond)) hit = ctx.evo == null ? null : !ctx.evo;
    else if ((q = cond.match(/^(?:この|その)ターン(?:中に)?、?(?:自分の)?(他の)?([^、]{0,12}?)クリーチャーが攻撃してい$/))) {
      if (!ctx.atkd) hit = null;
      else {
        const w = q[2].replace(/の$/, "");
        const n = ctx.atkd.filter((c) => !w || fitW(w + "のクリーチャー", c)).length;
        hit = neg ? n === 0 : n > 0;
      }
    } else if (typeof ctx.ok === "function") {
      const r = ctx.ok(cond.replace(/^このターン中に、/, "このターン中に、"), neg);
      hit = r == null ? null : !!r;
    }
    if (hit == null) {
      unk.push(s);
      continue;
    }
    if (!hit) continue;
    why = why || s;
    if (what === "相手プレイヤーを" || what === "プレイヤーを") player = true;
    else if (what === "クリーチャーを") creature = true;
    else player = creature = true;
  }
  if (!player && !creature) return unk.length ? { player: false, creature: false, unk } : null;
  return { player, creature, why, unk };
}
// 「自分の「ブロッカー」を持つクリーチャーの、攻撃できない能力を無効にする」「自分の「ガードマン」を持つクリーチャーすべてに〜、それらが持つ攻撃できない能力を無視する」
export function atkIgnoreS2(src, card) {
  for (const s of sentsS2(src)) {
    const m = s.match(/自分の(「[^」]+」を持つ)?([^、。]{0,16}?)クリーチャー(?:すべて)?(?:が持つ、?|の、?|に[^。]*それらが持つ)攻撃できない能力を(?:すべて)?(?:無効にする|無視する)/); // 中途半端の点検 1：「〜をすべて無視する」（喜びの夜 エルボロム・ハッピー）
    if (!m) continue;
    if (m[1]) {
      const kw = m[1].slice(1, -4);
      if (!new RegExp(`(?:^|\\n)\\s*${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(String(card.e || "").normalize("NFKC"))) continue;
    }
    if (m[2] && !teamFits(m[2], card)) continue;
    return true;
  }
  return false;
}

// ---------- 可能なら攻撃する ----------
// → "self"（このクリーチャー）・"selfCr"（クリーチャーを攻撃する）・"all"（すべてのクリーチャー）・null
// all を渡すと、読めた種類をすべて配列で返す（ペリオンブレス・ドラグーンのように2つ持つカード：前は1つ目だけだった）
export function mustAtkS2(card, all) {
  if (all) return [...new Set(sentsS2(card).map((s) => mustAtk1S2([s])).filter(Boolean))];
  return mustAtk1S2(sentsS2(card));
}
function mustAtk1S2(list) {
  for (const s of list) {
    if (/^このクリーチャーは、?可能(?:なら|であれば)、?毎ターン、?クリーチャーを攻撃する$/.test(s)) return "selfCr";
    if (/^このクリーチャーは、?(?:可能(?:なら|であれば)、?(?:毎ターン、?)?|毎ターン、?可能(?:なら|であれば)、?)(?:相手プレイヤーを)?攻撃する$|^このクリーチャーは、?可能なら各ターン2度攻撃する$/.test(s)) return "self";
    if (/^(?:このクリーチャーがバトルゾーンにある間、)?(?:すべての)?クリーチャーは(?:すべて)?、?可能(?:なら|であれば)、?(?:毎ターン、?)?攻撃する$/.test(s)) return "all"; // 担当 常在2：闘将バグザグール
    // 担当 常在2：自分のクリーチャー（team）・相手のクリーチャー（opp）・このクリーチャーがタップしていれば相手のクリーチャー（oppTap）
    if (/^自分の他のクリーチャーは(?:すべて)?、?可能(?:なら|であれば)、?毎ターン、?クリーチャーを攻撃する$/.test(s)) return "teamCr"; // 常在2：チョモランマッチョ
    if (/^(?:バトルゾーンにある)?自分のクリーチャーは(?:すべて)?、?可能(?:なら|であれば)、?(?:毎ターン、?)?攻撃する$/.test(s)) return "team";
    if (/^(?:バトルゾーンにある)?相手のクリーチャーは(?:すべて)?、?可能(?:なら|であれば)、?(?:毎ターン、?)?攻撃する$/.test(s)) return "opp";
    if (/^相手のターン(?:中)?に、?(?:相手は可能(?:なら|であれば)1度は攻撃する|クリーチャーがそのターンまだ一度も攻撃していなければ、相手のクリーチャーは(?:すべて)?、?可能(?:なら|であれば)攻撃する)$/.test(s)) return "oppOnce"; // 308：エル・ドラード・オラオラ・レオ（そのターンに1体も攻撃していなければ）
    if (/^このクリーチャーが攻撃したターン、自分の他のクリーチャー(?:も|は)(?:すべて)?、?可能(?:なら|であれば)攻撃する$/.test(s)) return "afterAtk";
    if (/^(?:相手のターン(?:中)?に?、?)?このクリーチャーがタップされてい(?:れば|たら|る時)、相手のクリーチャーは(?:すべて)?、?可能(?:なら|であれば)攻撃する$/.test(s)) return "oppTap";
  }
  return null;
}

// ---------- ブロックされない ----------
const SMALLER = /^(?:このクリーチャーよりパワーが小さい|このクリーチャーよりパワーの小さい|これよりパワーが小さい|パワーがこのクリーチャーより小さい|それよりパワーが小さい)$/;
const blockWho = (w, bc, o) => {
  let m;
  if (SMALLER.test(w)) return o.bp != null && o.ap != null && o.bp < o.ap;
  if ((m = w.match(/^パワー(\d+)(以下|以上)の$/))) return o.bp != null && (m[2] === "以下" ? o.bp <= +m[1] : o.bp >= +m[1]);
  return false;
};
export function noBlockS2(ac, bc, o = {}) {
  if (!ac) return false;
  for (const s of sentsS2(ac)) {
    if (/^(?:このクリーチャーは、?)?(?:ブロックされない|攻撃もブロックもされない|ブロックされず、.*)$/.test(s) && !/^このクリーチャーは、?ブロックされない$/.test(s)) return true;
    if (/^このクリーチャーの攻撃先は変更(?:でき|され)ない$/.test(s)) return true; // 担当 常在2：攻撃先を変えられない＝ブロックで攻撃先を変えられない
    let m;
    if ((m = s.match(/^このクリーチャーは、?(.{2,24}?)クリーチャーにブロックされない$/)) && blockWho(m[1], bc, o)) return true;
  }
  return false;
}
// 「このクリーチャーは、出たターンの間、ブロックされない」（出たターンかどうかは呼ぶ側で見る）
export function newNoBlockS2(card) {
  return sentsS2(card).some((s) => /^このクリーチャーは、?(?:バトルゾーンに)?出たターン(?:の間)?、?ブロックされない$/.test(s));
}
// 攻撃する側の場の src の「自分の〜はブロックされない」が、攻撃しているクリーチャー ac に効くか（o.self：src が ac 自身）
export function teamNoBlockS2(src, ac, o = {}) {
  if (!src || !ac) return false;
  for (const s of sentsS2(src)) {
    let m;
    if ((m = s.match(/^自分の(他の)?([^、。]{0,20}?)は、?(?:すべて)?(?:ブロックされない|攻撃もブロックもされない)$/)) && !(m[1] && o.self) && teamFits(m[2], ac)) return true;
    if ((m = s.match(/^自分の([^、。]{0,20}?)は、?(.{2,24}?)クリーチャーにブロックされない$/)) && teamFits(m[1], ac) && blockWho(m[2], null, o)) return true;
  }
  return false;
}
// 攻撃されない：「攻撃もブロックもされない」「このクリーチャーは、これよりコストが小さいクリーチャーに攻撃されない」（ac：攻撃するクリーチャー）
export function unattackS2(tc, ac) {
  for (const s of sentsS2(tc)) {
    if (/^このクリーチャーは、?攻撃もブロックもされない$|^このクリーチャーは、?ブロックされず、攻撃されない$/.test(s)) return true;
    if (/^このクリーチャーは、?(?:これ|このクリーチャー)よりコストが小さいクリーチャーに攻撃されない$/.test(s) && ac) return costNum(ac.k) < costNum(tc.k);
    // 「このクリーチャーは、火または自然のクリーチャーから攻撃されない」「コスト6以下のクリーチャーに攻撃されない」
    const m = s.match(/^このクリーチャーは、?(.{1,20}?)クリーチャー(?:から|に)攻撃されない$/);
    if (m && ac && !/より|それ|これ/.test(m[1]) && fitW(m[1].replace(/の$/, "") + "クリーチャー", ac)) return true;
  }
  return false;
}
export function teamUnattackS2(src, tc, o = {}) {
  if (!src || !tc) return false;
  for (const s of sentsS2(src)) {
    const m = s.match(/^自分の(他の)?([^、。]{0,20}?)は、?(?:攻撃されない|攻撃もブロックもされない)$/);
    if (m && !(m[1] && o.self) && teamFits(m[2], tc)) return true;
  }
  return false;
}

// ---------- 攻撃できる ----------
export function untapAtkS2(card) {
  return sentsS2(card).some((s) => /^このクリーチャーは、?(?:タップされていない|アンタップしている|アンタップされている)(?:相手の)?クリーチャーを(?:も)?攻撃できる$/.test(s));
}
const HASTE = /^このクリーチャーは、?(?:バトルゾーンに)?出たターン(?:に|、|の間、?)?相手プレイヤーを攻撃できる$|^このクリーチャーは、?(?:バトルゾーンに)?出たターン、?相手プレイヤーに攻撃できる$/;
export function plHasteS2(card) {
  return sentsS2(card).some((s) => HASTE.test(s));
}
export function teamHasteS2(src, card) {
  return sentsS2(src).some((s) => {
    const m = s.match(/^自分の([^、。]{0,20}?)は、?(?:すべて、?)?(?:バトルゾーンに)?出たターン(?:に|、|の間、?)?相手プレイヤーを攻撃できる$/);
    return m && !/墓地から|出した/.test(m[1]) && teamFits(m[1], card);
  });
}
// Q&A 45142：「自分の墓地から出たクリーチャーはすべて、出たターンに相手プレイヤーを攻撃できる」（邪魂龍 ジャビビルブラッド）。このカードより先に出ていた物にも働く
export const gvHasteS2 = (src) => sentsS2(src).some((s) => /^自分の墓地から出たクリーチャーは、?(?:すべて、?)?出たターン(?:に|、|の間、?)?相手プレイヤーを攻撃できる$/.test(s));
// 出たターンに攻撃できない（場のカード src が、どちらのプレイヤーのクリーチャー card にも効かせる）。kws：card の能力（Set）
// side（担当 silent）："opp"＝src は card の持ち主の相手のカード（「相手のクリーチャーは、出たターン、攻撃できない」が効く）／"own"＝同じ持ち主
export function newBanS2(src, card, kws, side) {
  for (const s of sentsS2(src)) {
    let m;
    // 担当 silent：「相手の（進化）クリーチャーは、（すべて）出たターン（に／、）攻撃できない」（全能ゼンノー・改竄の炎 ボルメテウス・ハック・巨魔天 アオフェシー・Dの天災 海底研究所）
    if ((m = s.match(/^相手の(進化)?クリーチャーは、?(?:すべて、?)?(?:バトルゾーンに)?出たターン(?:に|、)?攻撃できない$/))) {
      if (side === "opp" && (!m[1] || /進化/.test((card && card.t) || ""))) return s;
      continue;
    }
    if ((m = s.match(/^(.{1,20}?)ではないクリーチャーは、?(?:バトルゾーンに)?出たターン(?:に|、)?攻撃できない$/))) {
      if (/^相手の/.test(m[1])) { if (side === "opp" && !fitW(m[1].replace(/^相手の、?/, "") + "クリーチャー", card)) return s; continue; } // Q&A 47676：《爆熱王DX バトガイ銀河》は、自分のクリーチャーは止めない
      if (!fitW(m[1] + "クリーチャー", card)) return s;
      continue;
    }
    if (/^「スピードアタッカー」を持つクリーチャーは、?(?:バトルゾーンに)?出たターン(?:に|、)?攻撃できない$/.test(s) && kws && kws.has("スピードアタッカー")) return s;
  }
  return null;
}

// ---------- 選ばれない（相手が選ぶ時） ----------
// how：{ spell: 呪文の効果か, cost: 効果のもとのカードのコスト, civs: その文明 }
const selOk = (s, how) => {
  // 「呪文によって」「呪文の効果によって」：呪文の時だけ
  const sp = /呪文(?:の効果)?によって|呪文で/.test(s) && !/クリーチャーの能力または呪文/.test(s);
  if (sp && !how.spell) return false;
  if (how.gz && /クリーチャーの能力/.test(s)) return false; // Q&A 39639
  let m;
  if ((m = s.match(/コスト(\d+)以下の/)) && !(how.cost != null && how.cost <= +m[1])) return false;
  if ((m = s.match(/(光|水|闇|火|自然)以外の呪文/)) && (how.civs || []).includes(m[1])) return false;
  return true;
};
const SEL_SELF = [
  /^このクリーチャーは、?(?:(?:コスト\d+以下の、?)?(?:クリーチャーの能力または呪文|呪文(?:の効果)?)によって、?)?相手(?:に|によって)選ばれない$/,
  /^このクリーチャーは、?ブロックされず、相手に選ばれない$/,
  /^相手は、?(?:呪文によって)?このクリーチャーを(?:呪文で)?選べない$/,
  /^(?:(?:コスト\d+以下の|(?:光|水|闇|火|自然)以外の)?呪文(?:の効果)?によって、?)?相手が(?:バトルゾーンにある)?(?:自分の)?クリーチャーを選ぶ時、このクリーチャー(?:を選ぶことはできない|は選べない|は選ばれない|を選べない)$/,
  /^(?:バトルゾーンにある)?自分のクリーチャーを相手が選ぶ時、このクリーチャー(?:を選ぶことはできない|は選べない)$/,
  /^すべてのプレイヤーは、?コスト\d+以下のカードの効果によって、?このクリーチャーを選べない$/,
];
export function selBanS2(card, how = {}) {
  return sentsS2(card).find((s) => SEL_SELF.some((re) => re.test(s)) && selOk(s, how)) || null;
}
export function teamSelBanS2(src, card, how = {}) {
  for (const s of sentsS2(src)) {
    const m = s.match(/^(?:名前に《([^》]+)》とある)?自分の(他の)?([^。]{0,40}?)は、?(?:すべて、?)?(?:(?:コスト\d+以下の、?)?(?:クリーチャーの能力または呪文|呪文(?:の効果)?)によって、?)?相手に選ばれない$/);
    if (!m || (m[2] && how.self)) continue;
    if (m[1] && !String(card.n || "").includes(m[1])) continue;
    const ws = m[3].replace(/^、/, "").split("、");
    if (!m[1] && !ws.some((w) => (/^名前に《([^》]+)》とあるクリーチャー$/.test(w) ? String(card.n || "").includes(w.match(/《([^》]+)》/)[1]) : teamFits(w, card)))) continue;
    if (m[1] && !(m[3] === "クリーチャー" || teamFits(m[3], card))) continue;
    if (selOk(s, how)) return s;
  }
  return null;
}

// ---------- 攻撃先の変更（書き出したガードマンのような能力） ----------
// → { any: 自分のタップしているクリーチャーをアンタップする（大審絆官 イマムーグ）, more: 自分のクリーチャーが相手より多い時だけ }
export function redirS2(card) {
  const ss = sentsS2(card);
  // 手が空いた時の点検 A：《鬼の轟き 参角》「ラビリンス：相手のクリーチャーが攻撃する時、自分のシールドの数が相手より多ければ、自分のクリーチャーを1体アンタップしてもよい。そうしたら、相手クリーチャーの攻撃先をそのクリーチャーに変更する」
  // → same：アンタップしたクリーチャーへ変える・shMore：自分のシールドが相手より多い時だけ
  for (let i = 0; i + 1 < ss.length; i++) if (/^ラビリンス[:：]相手のクリーチャーが攻撃する時、自分のシールドの数が相手より多ければ、自分のクリーチャーを1体アンタップしてもよい$/.test(ss[i]) && /^そうしたら、相手(?:の)?クリーチャーの攻撃先をそのクリーチャーに変更する$/.test(ss[i + 1])) return { any: true, same: true, shMore: true, text: `${ss[i]}。${ss[i + 1]}` };
  for (const s of ss) {
    const m = s.match(/^(バトルゾーンにある自分のクリーチャーの数が相手より多ければ、)?(このクリーチャーを|自分のタップしているクリーチャーを1体を?)アンタップして、相手(?:の)?クリーチャーの攻撃(?:先)?を、?((?:この|その)クリーチャーまたは)?自分のタップしているクリーチャーに変更してもよい$/);
    if (m) return { any: m[2] !== "このクリーチャーを", more: !!m[1], noSelf: !m[3], text: s }; // noSelf：「このクリーチャーまたは」と書いていない《月の輝き 夢幻》は、アンタップした自分自身へは変えられない
  }
  return null;
}

// ---------- プレイヤーの制限（restrictionOf が読まない書き方） ----------
export function restrictionS2(line) {
  const l = String(line || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
  let m;
  // 「各ターン、相手はクリーチャーを2体までしか出せない」→「相手は各ターン、〜」
  if ((m = l.match(/^各ターン、(相手|自分|各プレイヤー)は、?(.*)$/))) {
    return restrictionOf(`${m[1]}は各ターン、${m[2]}`); // 文は「相手は各ターン、〜」の形で（restrictRules が回数の制限として読む）
  }
  // 「自分のターン中、相手は〜」「このクリーチャーのパワーが12000以上なら、相手は〜」：条件つき（表示だけ）
  if ((m = l.match(/^((?:自分|相手)のターン中|このクリーチャーの攻撃中)、((?:相手|自分|各プレイヤー)は.*)$/)) || (m = l.match(/^(このクリーチャー[^、]{1,30}?)(?:なら|であれば|あれば)、((?:相手|自分|各プレイヤー)は.*)$/))) {
    const r = restrictionOf(m[2]);
    return r && { ...r, text: l, cond: m[1] };
  }
  // 「誰もターンを追加できない」「誰も光以外の呪文を唱えることができない」
  if ((m = l.match(/^誰も、?(.*)$/)) && /できない|唱えられない|出せない/.test(m[1])) {
    const r = restrictionOf(`各プレイヤーは${m[1].replace(/唱えることができない$/, "唱えられない")}`);
    return r ? { ...r, text: l } : { who: "both", text: l, cond: "（手で確かめる）" };
  }
  if ((m = l.match(/^相手は、?(.*?)(?:ことが)?できない$/)) && !/選べない|選ぶことはできない|まで|ターン(?!を追加)/.test(m[1])) {
    const r = restrictionOf(`相手は${m[1].replace(/唱える$/, "唱えられない").replace(/追加$/, "追加できない")}`);
    if (r) return { ...r, text: l };
  }
  return null;
}

// ---------- バトル中、破壊されない ----------
// o.atk：攻撃中 / o.blk：ブロック中
export function battleSafeS2(card, o = {}) {
  return sentsS2(card).some(
    (s) =>
      /^(?:このクリーチャーは、?バトル中、?破壊されない|バトル中、このクリーチャーは破壊されない)$/.test(s) ||
      (o.atk && /^このクリーチャーは、?攻撃中、?破壊されない$/.test(s)) ||
      (o.blk && /^(?:このクリーチャーは、?ブロック中、?破壊されない|ブロック中、このクリーチャーは破壊されない)$/.test(s))
  );
}
export function teamBattleSafeS2(src, card, o = {}) {
  return sentsS2(src).some((s) => {
    const m = s.match(/^(?:バトル中、自分の([^、。]{0,16}?)は破壊されない|自分の([^、。]{0,16}?)は、?(バトル|ブロック)中、?破壊されない)$/);
    if (!m) return false;
    if (m[3] === "ブロック" && !o.blk) return false;
    return teamFits(m[1] || m[2], card);
  });
}

// ---------- 相手のカードはタップして置かれる（effects.js の oppTapIn から） ----------
// l：空白を除いた1行 → { k: "" }（いつも）・{ k: "down", n }（自分のマナゾーンに裏向きのカードが n 枚以上）・null
export function oppTapInS2(l) {
  const t = String(l || "").replace(/^(?:■|●)/, "").replace(/。$/, "");
  let m;
  if (/^(?:相手のカードは、?(?:マナゾーンとバトルゾーンに|マナゾーンにタップして置かれ、バトルゾーンに)タップして(?:置かれる|出る)|相手のクリーチャーは、?タップしてバトルゾーンに置かれる)$/.test(t)) return { k: "", ...(/^相手のカード/.test(t) ? { ts: 1 } : {}) }; // ts：タマシードもタップして出る（Q&A 48475）
  if ((m = t.match(/^水晶武装\d+[:：]自分のマナゾーンに裏向きのカードが(\d+)枚以上あれば、相手のカードはマナゾーンとバトルゾーンにタップして置かれる$/))) return { k: "down", n: +m[1], ts: 1 };
  return null;
}
// 相手のカードはマナゾーンにタップして置かれる（対戦の盤面の印 mt）。down：自分のマナの裏向きのカードの数（水晶武装）
export function manaTapS2(card) {
  for (const s of sentsS2(card)) {
    let m;
    if (/^相手のカードは、?(?:マナゾーンとバトルゾーンに|マナゾーンに)タップして置かれ/.test(s) || /^相手のカードは、?タップしてマナゾーンに置く$/.test(s)) return { n: 0 }; // 中途半端の点検 28：弾丸のリュウセイ・リボルバー
    if ((m = s.match(/^水晶武装\d+[:：]自分のマナゾーンに裏向きのカードが(\d+)枚以上あれば、相手のカードはマナゾーンとバトルゾーンにタップして置かれる$/))) return { n: +m[1] };
  }
  return null;
}

// ---------- 自動で処理できない常在の制限を、見える形にする（行動の制限の一覧に「手で確かめる」で出す） ----------
// → まだどこも読んでいない「〜できない」「〜されない」「選ばれない」「アンタップしない」「可能なら攻撃する」の文
const NOTE_RX = /(?:できない|できず|されない|されず|選ばれない|選べない|アンタップしない|可能(?:なら|であれば)[^。]*攻撃する|タップして(?:バトルゾーンに)?(?:出る|置かれる)|破壊されない|扱わない)$/;
const noteCache = new Map();
export function restrictNotesS2(card) {
  const e = String((card && card.e) || "");
  if (!e) return [];
  if (noteCache.has(e)) return noteCache.get(e);
  const dummy = { n: "", k: "1", c: [], t: "クリーチャー", r: [], e: "ブロッカー\nスピードアタッカー" };
  const out = sentsS2(card).filter((s) => {
    // 担当 silent：ほかで自動で処理している文は「手で確かめる」に出さない
    //   エグザイルの名前の制限（a20 の exileBlocked）・タマシード/クリーチャーの「〜なければクリーチャーとして扱わない」（SoloPlay の tamaCreRule）
    if (/^自分の他の、?名前に《[^》]+》とある(?:エグザイル・)?クリーチャー(?:は|を)、?(?:バトルゾーンに)?出(?:せない|すことはできない)$/.test(s)) return false;
    // 相手のクリーチャーはタップして出る（effects.js の oppTapIn が読み、SoloPlay が対戦で相手に伝える）
    if (/タップして(?:バトルゾーンに)?出る$|タップして置かれる$/.test(s) && oppTapIn({ e: s + "。" }).length) return false;
    if (/^相手のカードはマナゾーンにタップして置かれる$/.test(s)) return false; // SoloPlay の盤面の送り（mt）で相手に伝える
    if (/^(?:自分の、?(?:光|水|闇|火|自然)の、?クリーチャーまたは(?:(?:光|水|闇|火|自然)の)?タマシードが合計\d+つ以上|自分の墓地にカードが\d+枚以上)なければ、バトルゾーンにあるこのタマシードはクリーチャーとして扱わない$/.test(s)) return false;
    if (!NOTE_RX.test(s) || /時、|たび、|かわりに|^ただし|^その|^それ|^そう|^これを(?:装備|クロス)|このターン|次の(?:自分|相手)のターン|^[^、]{1,12}[:：]/.test(s)) return false;
    const one = { ...card, e: s + "。", b: [] };
    const hit =
      atkBanS2(one, { ok: () => true, atkd: [], link: false, evo: false }) ||
      atkIgnoreS2(one, dummy) ||
      mustAtkS2(one) ||
      selfSummonBan(one).length ||
      noStartUntap(one) ||
      /^このクリーチャーは、?.{1,24}?クリーチャーとの?バトル中、?破壊されない$/.test(s) ||
      handNoDiscard(one) || strigBans(one).length || zoneLocks(one).length || !!atkTgtRule(one) || noBreak(one) || shieldBans(one).length || // 担当 常在2：シールド化できない
      /^相手は、?ターンを追加(?:できない|することはできない)$/.test(s) ||
      /^相手は、?このクリーチャーをタップ(?:できない|することはできない)$/.test(s) || // 担当 常在2：対戦の盤面（nt）で選ばせない // 担当 常在2：SoloPlay の xturn で止める
      /^自分の他の、?名前に[《「][^》」]+[》」]とある(?:エグザイル・)?クリーチャー(?:は、?(?:バトルゾーンに)?出せない|を(?:バトルゾーンに)?出すことはできない)$/.test(s) || // 担当 常在2：fx/a20.js の exileBlocked
      (noStartUntapCond(one) && s7CondKnown(noStartUntapCond(one))) ||
      noBlockS2(one, dummy, { bp: 0, ap: 1 }) ||
      newNoBlockS2(one) ||
      /ブロックされない$/.test(s) ||
      /^(?:このクリーチャーは、?)?(?:相手に)?攻撃されない$/.test(s) ||
      unattackS2(one, dummy) ||
      /^自分の[^。]*は、?(?:攻撃されない|攻撃もブロックもされない)$/.test(s) ||
      selBanS2(one, { spell: true, cost: 0, civs: [] }) ||
      newBanS2(one, dummy, new Set(["スピードアタッカー"])) ||
      newBanS2(one, { ...dummy, r: ["__"] }, null) ||
      newBanS2(one, { ...dummy, t: "進化クリーチャー" }, null, "opp") ||
      plHasteS2(one) ||
      teamHasteS2(one, { ...dummy }) ||
      untapAtkS2(one) ||
      redirS2(one) ||
      /^このクリーチャーは、?.{1,20}?クリーチャー(?:から|に)攻撃されない$/.test(s) ||
      /^(?:名前に《[^》]+》とある)?自分の[^。]*相手に選ばれない$/.test(s) ||
      restrictionS2(s) ||
      restrictionOf(s) ||
      battleSafeS2(one, { atk: 1, blk: 1 }) ||
      /^(?:バトル中、自分の|自分の[^、。]{0,16}?は、?(?:バトル|ブロック)中)/.test(s) ||
      oppTapInS2(s) ||
      /^このクリーチャーは、?(?:バトルゾーンに)?タップして/.test(s) ||
      /^相手の[^。]*クリーチャーは、?(?:すべて)?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?出る$/.test(s) ||
      /アンタップしない$/.test(s) && /^(?:このクリーチャーは、?(?:自分のターンのはじめに)?|自分のターン(?:開始時|のはじめ)に、このクリーチャーは)アンタップしない$/.test(s) ||
      /可能(?:なら|であれば)、?このクリーチャーを攻撃する$|可能(?:なら|であれば)、?クリーチャーを攻撃する$/.test(s) ||
      /^(?:このクリーチャーは、?)?(?:相手プレイヤーを|プレイヤーを|クリーチャーを)?攻撃(?:することが)?できない$/.test(s) ||
      /自分は攻撃されない|自分を攻撃できない/.test(s);
    return !hit;
  });
  noteCache.set(e, out);
  return out;
}
