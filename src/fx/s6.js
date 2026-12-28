import { costNum } from "../numSet.js";
// 担当 s6：常在のコスト・パワー・能力・種族の読み取りと、代わりの支払い（src/fx/s3.js の続き）
// - s6Buffs：staticBuffs が読めない常在のパワー（「〜1体につき+N」「パワーは、〜につき+Nされる」）・パワーがN以上の時のブレイカー・
//   条件つきの能力（「〜あれば、「スピードアタッカー」を得る」「自分の他の〜に「〜」を与える」）・種族の追加（表示だけ）
//   （effects.js の staticBuffs の最後で足す。数え方は per.s6 → SoloPlay.jsx の s6CountIn）
// - s6BattleBuffs：「攻撃中、〜1枚につき+N」「〜とバトルする時、パワーは+N」など、バトル中だけ効くパワー（SoloPlay.jsx の battleMods）
// - s6PowGate：「パワーが6000以上の時、「W・ブレイカー」を得る」をパワーを数えた後に効かせる（boardStats）
// - s6CostRows：costStatics が読めない「各ターンに一度、〜のコストを1少なくしてもよい」「初めて召喚する〜」「〜を召喚する時、そのコストを2少なくしてもよい」
//   と、カード自身の「〜あれば、召喚コストを最大N少なくしてもよい」、「ただし、〜より少なくならない」（コストの下限）を支払いの行にする（redsFor）
// - s6AltOptions：「このクリーチャーを[水(5)]支払って召喚してもよい」などの代わりの支払い（altOptions。条件と「そうしたら、〜」も）
// - s6ManaAny：「マナゾーンにあるカードをすべての文明を持つかのようにタップしてもよい」（支払いの文明がいらなくなる）
// ルールのメモは docs/rules-notes.md の「コストの増減」「代わりの支払い（担当 s6）」
import { cleanText, expandKw, parseIf, ifVariant, keywordsOf, parseBody, selfZoneUse, reducersOf, matchFilter } from "../effects.js";
import { s3Filter, s3AllBuffs, s3BattleBuffs, costStatics, s3CostRows, s3SplitBuff, s3BodyOf } from "./s3.js";

const N = (s) => String(s || "").normalize("NFKC");
const linesOf = (card, kw) =>
  card && card.e
    ? cleanText(kw ? expandKw(card.e) : card.e)
        .split("\n")
        .map((l) => l.replace(/^\s*[■●▶►]\s*/, "").trim())
        .filter(Boolean)
    : [];
const sentsOf = (l) => l.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
const civsC = (c) => [...new Set(N((c && c.c) || []).match(/光|水|闇|火|自然/g) || [])];
const sameS = (a, b) => N(a).replace(/[。\s]/g, "") === N(b).replace(/[。\s]/g, "");

// ---- 対象の言葉 → 条件（s3Filter に「「ブロッカー」を持つ」「A、B、またはCの」「〜または種族に〜とある」を足したもの）----
export function s6Filter(w0) {
  let w = N(w0).trim().replace(/^、/, "");
  let m;
  if ((m = w.match(/^「([^」]+)」を持つ(クリーチャー|カード)?$/))) {
    const k = m[1].replace(/\s+/g, "");
    return { parts: [{ kw: k }], test: (c) => !!c && [...keywordsOf(c)].some((x) => String(x).replace(/\s+/g, "") === k) }; // 担当 tsweep（12-24）：keywordsOf は Set（前は .some で例外。スマッシュブロウ・ドラグーンなど「〜を持つクリーチャー」）
  }
  if ((m = w.match(/^(.+?)または種族に(.+?)とあるクリーチャー$/))) {
    const a = s3Filter(m[1]);
    const r = m[2];
    return a ? { parts: [1], test: (c) => !!c && (a.test(c) || ((c.r || []).some((x) => x.includes(r)) && /クリーチャー/.test(c.t || ""))) } : null;
  }
  // 「水、闇、または火のクリーチャー」→「水または闇または火のクリーチャー」
  w = w.replace(/^((?:光|水|闇|火|自然)(?:、(?:光|水|闇|火|自然))*)、または/, (x, a) => a.split("、").join("または") + "または");
  return s3Filter(w);
}

// ---- 「〜1体につき」「〜の文明ひとつにつき」の数え方 → { side: "me"|"opp"|"both", zone, other, tap, f, n, unit: "n"|"civ"|"race", text } か null ----
const ZN = { 墓地: "grave", マナゾーン: "mana", シールドゾーン: "shield", 超次元ゾーン: "hyper", 手札: "hand", バトルゾーン: "battle" };
export function s6Per(text) {
  let t = N(text).replace(/[、,]$/, "").trim();
  const src = t;
  if (/^このターンに自分が引いたカードの数$/.test(t)) return { special: "drawT", text: "このターンに引いたカード1枚" };
  if (/^このターンにいずれかのプレイヤーが引いたカード(?:1枚|の数)$/.test(t)) return { special: "drawTAll", text: "このターンにいずれかのプレイヤーが引いたカード1枚" }; // 12-24：サイバー・S・マリン
  if (/このターン|こうして|選んだ|リンク|下に|進化元|同じ種族|名前|イラスト/.test(t)) return null;
  let unit = "n";
  let n = 1;
  let m;
  if ((m = t.match(/^(.*?)(?:の|が持つ|にある)?文明(?:ひとつ|1つ|一つ)$/))) (unit = "civ"), (t = m[1]);
  else if ((m = t.match(/^(.*?)の種族(?:ひとつ|1つ|一つ)$/))) (unit = "race"), (t = m[1]);
  else if ((m = t.match(/^(.*?)(\d+)(?:枚|体|つ|匹)$/))) (n = +m[2]), (t = m[1]);
  else return null;
  if (unit === "n" && /コストが異なる/.test(t)) (unit = "cost"), (t = t.replace(/、?コストが異なる、?/, "")); // Q&A 45925：「コストが異なる自分のクリーチャー1体につき」（ストーム・ハイパーXX）。前は「自分」という種族を探して0になり、出てすぐパワー0で破壊されていた
  let side = null;
  let zone = null;
  let other = false;
  let tap = null;
  for (let k = 0; k < 8; k++) {
    const t0 = t;
    t = t.replace(/^、/, "");
    if ((m = t.match(/^バトルゾーンにある、?/))) (zone = "battle"), (t = t.slice(m[0].length));
    if ((m = t.match(/^すべての(墓地|マナゾーン|プレイヤーの手札)(?:にある|の)?、?/))) (side = "both"), (zone = m[1] === "プレイヤーの手札" ? "hand" : ZN[m[1]]), (t = t.slice(m[0].length));
    if (!side && (m = t.match(/^(自分と相手|自分|相手)の、?/))) (side = m[1] === "自分" ? "me" : m[1] === "相手" ? "opp" : "both"), (t = t.slice(m[0].length));
    if ((m = t.match(/^他の、?/))) (other = true), (t = t.slice(m[0].length));
    if ((m = t.match(/^(墓地|マナゾーン|シールドゾーン|超次元ゾーン|バトルゾーン)(?:にある|の)、?/))) (zone = ZN[m[1]]), (t = t.slice(m[0].length));
    if ((m = t.match(/^マナゾーンで(タップされていない|タップされている)/))) (zone = "mana"), (tap = !/ていない/.test(m[1])), (t = t.slice(m[0].length));
    if ((m = t.match(/^(タップされていない|タップされてない|タップしていない|アンタップしている)/))) (tap = false), (t = t.slice(m[0].length));
    else if ((m = t.match(/^(タップされている|タップしている)/))) (tap = true), (t = t.slice(m[0].length));
    if (t === t0) break;
  }
  let w = t.trim().replace(/の$/, "");
  if (/^(墓地|マナゾーン|シールドゾーン|超次元ゾーン|バトルゾーン)$/.test(w)) (zone = ZN[w]), (w = "");
  if (/^手札(?:のカード)?$/.test(w)) (zone = "hand"), (w = "");
  if (/^シールド$/.test(w)) (zone = "shield"), (w = "");
  if (/^カード$/.test(w)) w = "";
  if (!zone) zone = "battle";
  if (!side) {
    if (zone !== "battle") return null;
    side = "both";
  }
  const f = w ? s6Filter(w) : { all: true, test: () => true };
  if (!f) return null;
  return { side, zone, other, tap, f, n, unit, text: src };
}
// 数える：view = { me: { battle: [{ id, c, tap }], mana, grave, shield, hand, hyper }, opp: 同じ形か null, drawT }（me は効果の持ち主）
export function s6Count(per, view, src) {
  if (!per || !view) return 0;
  if (per.special === "drawT") return view.drawT || 0;
  if (per.special === "drawTAll") return (view.drawT || 0) + (view.oppDrawT || 0);
  const items = [];
  for (const sd of per.side === "both" ? ["me", "opp"] : [per.side]) {
    const z = view[sd] && view[sd][per.zone];
    if (!Array.isArray(z)) continue;
    for (const x of z) {
      if (!x) continue;
      if (per.other && sd === "me" && src != null && x.id === src) continue;
      if (per.tap != null && !!x.tap !== per.tap) continue;
      if (!per.f.all && !(x.c && per.f.test(x.c))) continue;
      items.push(x);
    }
  }
  if (per.unit === "civ") return new Set(items.flatMap((x) => civsC(x.c))).size;
  if (per.unit === "race") return new Set(items.flatMap((x) => (x.c && x.c.r) || [])).size;
  if (per.unit === "cost") return Math.floor(new Set(items.map((x) => String((x.c && x.c.k) ?? "").normalize("NFKC"))).size / (per.n || 1));
  return Math.floor(items.length / (per.n || 1));
}

// ================= パワー・能力 =================
const HEAD = /^((?:攻撃中|バトル中|自分のターン中|相手のターン中)、)?/;
const turnCond = (h) => (/自分のターン中/.test(h || "") ? { cond: { myTurn: true }, condText: "自分のターン中" } : /相手のターン中/.test(h || "") ? { cond: { oppTurn: true, turnOnly: true }, condText: "相手のターン中" } : { cond: null, condText: "" });
const role = (h) => (/攻撃中/.test(h || "") ? "attack" : /バトル中/.test(h || "") ? "battle" : "");
const sg = (x) => (x === "+" ? 1 : -1);
// 「このクリーチャーのパワーは、〜1体につき+2000される」など → { head, per, power, target, f } か null
function perPower(s) {
  const t = N(s).replace(/。$/, "").replace(/^(?:このクリーチャーが)?バトルゾーンにある間、/, "").replace(/^このクリーチャーのパワーは(?=自分の|相手の|バトルゾーン)/, "このクリーチャーのパワーは、"); // 中途半端の点検 1：シェル・キャノン・紅神龍オグリストヴァル・超神龍アブゾ・ドルバ
  let m;
  const h = (t.match(HEAD) || [])[1] || "";
  const b = t.slice(h.length);
  if ((m = b.match(/^このクリーチャーのパワーは、(.+?)につき、?(?:パワー)?([+\-−])(\d+)され(?:る)?$/)) || (m = b.match(/^このクリーチャーのパワーを、(.+?)につき、?([+\-−])(\d+)する$/)) || (m = b.match(/^(.+?)につき、?(?:このクリーチャーの)?パワーを([+\-−])(\d+)する$/)) || (m = b.match(/^(.+?)につき、?このクリーチャーのパワーは([+\-−])(\d+)され(?:る)?$/))) // 中途半端の点検 1：邪帝類強欲目 カリグラーティ「〜につき、このクリーチャーのパワーは+2000される」
    return { head: h, per: s6Per(m[1]), power: sg(m[2]) * +m[3], target: "self", f: null };
  if ((m = b.match(/^(このターンに自分が引いたカードの数)だけパワーを\+(\d+)する$/))) return { head: h, per: s6Per(m[1]), power: +m[2], target: "self", f: null };
  // 「自分の火のクリーチャーが攻撃中、自分の墓地にある火のカード1枚につき、そのクリーチャーのパワーを+1000する」
  if ((m = t.match(/^自分の(.+?)が攻撃中、(.+?)につき、そのクリーチャーのパワーを([+\-−])(\d+)する$/))) {
    const f = s6Filter(m[1]);
    return f ? { head: "攻撃中、", per: s6Per(m[2]), power: sg(m[3]) * +m[4], target: "all", f } : null;
  }
  return null;
}
// 「〜とバトルする時、このクリーチャーのパワーは+Nされる」など → s3BattleBuffs と同じ形か null
function battlePow(s) {
  const t = N(s).replace(/。$/, "");
  let m;
  if ((m = t.match(/^(?:このクリーチャーが)?(.+?)と(?:の)?バトル(?:する(?:時|とき)|中)(?:、そのバトル中)?、(?:このクリーチャーの)?パワー(?:は|を)、?\+(\d+)(?:される|する)$/))) {
    const foe = s6Filter(m[1]);
    return foe ? { role: "battle", turn: null, foe, target: "self", f: null, power: +m[2] } : null;
  }
  if ((m = t.match(/^(.+?)(あれば|なら)、自分の(.+?)すべてのパワーをバトル中\+(\d+)する$/))) {
    const f = s6Filter(m[3]);
    const cond = parseIf(m[1]);
    return f && cond ? { role: "battle", turn: null, foe: null, target: "all", f, power: +m[4], cond, neg: false, condText: m[1] } : null;
  }
  if ((m = t.match(/^バトル中の自分の(.+?)のパワーを\+(\d+)する$/))) {
    const f = s6Filter(m[1]);
    return f ? { role: "battle", turn: null, foe: null, target: "all", f, power: +m[2] } : null;
  }
  if (/^自分のターン中、バトルしているこのクリーチャーのパワーを∞にする$/.test(t)) return { role: "battle", turn: "own", foe: null, target: "self", f: null, power: 0, inf: true };
  return null;
}
// 「〜あれば、「スピードアタッカー」を得る」（主語なし）・「自分の他の〜に「〜」を与える」などを、s3 が読める書き方にそろえる
function normGrant(s0) {
  let s = N(s0).replace(/。$/, "");
  // 中途半端の点検 25：「自分の墓地に呪文が5枚以上あれば、「ブロッカー」を得る」（ヴィヌフィース）は、条件の文ではなく得る側の文で見る
  const gpart = /^(?:[^:：、。「」]{1,16}[:：]\s*)?(?:自分の墓地に.+?(?:枚以上|枚以下)あれば、)?(.*)$/.exec(s)[1];
  if (/S・トリガー|S・バック|シールド|手札|墓地|マナゾーンにある|山札|唱える呪文|カードは|このカードは/.test(gpart)) return null;
  // メタモーフ：自分のマナゾーンにカードが7枚以上あれば
  s = s.replace(/^メタモーフ\s*[:：]\s*/, "自分のマナゾーンにカードが7枚以上あれば、");
  s = s.replace(/^マナ武装\s*\d+\s*[:：]\s*/, "");
  s = s.replace(/^((?:[^:：、。「」]{1,16}[:：]\s*)?(?:.+?(?:あれば|なら)、)?)(「[^」]+」(?:(?:と|、)「[^」]+」)*を得る)$/, (x, a, b) => `${a}このクリーチャーは${b}`);
  s = s.replace(/^((?:.+?(?:あれば|なら)、)?)自分の(他の)?(.+?)に(「[^」]+」(?:(?:と|、)「[^」]+」)*)を与える$/, (x, a, o, w, k) => `${a}自分の${o || ""}${w}は${k}を得る`);
  s = s.replace(/^バトルゾーンにある自分の、(.+?)はすべて「/, "自分の$1はすべて「");
  return sameS(s, s0) ? null : s;
}
// 「種族に〜を追加する」：盤面では SoloPlay の raceStatApply がカードの種族に足す（全カード点検 fc）
function raceAdd(s0) {
  const s = N(s0).replace(/。$/, "");
  const m = s.match(/^(?:([^。]+?)(あれば|なら)、)?(?:SF\s*[−\-―]\s*)?(?:バトルゾーンにある、?)?(自分の)?(他の)?(.*?)(?:はすべて|すべては|は)、?種族に「?(.+?)」?を追加する$/);
  if (!m) return null;
  const races = m[6].split(/と|、/).map((x) => x.trim()).filter(Boolean);
  const w = m[5].replace(/^クリーチャー$/, "");
  if (/^このクリーチャー$/.test(m[5])) return { target: "self", f: {}, race: races, condText: m[1] || "" };
  if (/^(?:これ|このクロスギア|このウエポン)を(?:クロス|装備)したクリーチャー$/.test(m[5])) return { target: "equip", f: {}, race: races, condText: m[1] || "" }; // 全カード点検 fc
  if (!m[3] && !/^バトルゾーン/.test(s)) return null;
  const f = s6Filter(w || "クリーチャー");
  if (!f) return null;
  return { target: m[4] ? "others" : "all", f: { s3f: f }, race: races, condText: m[1] || "" };
}
const brCache = new Map();
// staticBuffs の最後で足す（done：それまでに読めた強化）
export function s6Buffs(card, done) {
  if (!card || !card.e) return [];
  if (!brCache.has(card.e)) {
    const out = [];
    let have = [];
    try {
      have = s3AllBuffs(card).map((b) => b.sent);
    } catch (e) {
      have = [];
    }
    for (const l0 of linesOf(card, true)) {
      if (/^超魂X/.test(l0)) break;
      for (const s of sentsOf(l0)) {
        if (have.some((x) => sameS(x, s))) continue;
        const base = { label: "", cond: null, condText: "", neg: false, unknown: false, target: "self", f: {}, power: 0, kws: [], per: null, bplus: 0, side: "own", tapOnly: false, s6: true, text: l0, sent: N(s).replace(/。$/, "") };
        let m;
        // パワーがN以上の時「W・ブレイカー」を得る（パワーを数えた後で s6PowGate が効かせる）
        if ((m = N(s).match(/^(このクリーチャー|これをクロスしたクリーチャー|自分の(.+?))は、?パワー(?:が)?(\d+)以上の時、「([WTQ])・ブレイカー」(?:のかわりに「([WTQ])・ブレイカー」)?を得る。?$/))) {
          const f = m[2] ? s6Filter(m[2]) : null;
          if (m[2] && !f) continue;
          out.push({ ...base, target: m[1] === "このクリーチャー" ? "self" : m[1] === "これをクロスしたクリーチャー" ? "equip" : "all", f: f ? { s3f: f } : {}, kws: [`${m[5] || m[4]}・ブレイカー`], pmin: +m[3], unknown: true, condText: `パワーが${m[3]}以上` });
          continue;
        }
        // 「〜1体につき+N」
        const pp = perPower(s);
        if (pp) {
          if (!pp.per || role(pp.head)) continue; // 攻撃中・バトル中は s6BattleBuffs
          const tc = turnCond(pp.head);
          out.push({ ...base, ...tc, target: pp.target, f: pp.f ? { s3f: pp.f } : {}, power: pp.power, per: { s6: pp.per } });
          continue;
        }
        // 種族の追加（表示だけ）
        const ra = raceAdd(s);
        if (ra) {
          let cond = ra.condText ? parseIf(ra.condText) : null;
          if (ra.condText && !cond) { const v = ifVariant(ra.condText); if (v && !v.flip) cond = v.cond; } // 全カード点検 fc
          out.push({ ...base, target: ra.target, f: ra.f, race: ra.race, condText: ra.condText, cond, unknown: !!ra.condText && !cond });
          continue;
        }
        // 「すべての文明を持つ」（表示だけ）
        if ((m = N(s).match(/^(?:([^、。]+?)なら、)?このクリーチャーは、?(?:バトルゾーンまたは自分の墓地にある間、)?すべての文明を持つ。?$/))) {
          const cond = m[1] ? parseIf(m[1]) : null;
          out.push({ ...base, allCiv: true, condText: m[1] || "", cond, unknown: !!m[1] && !cond });
          continue;
        }
        // 条件つきの能力：書き方をそろえて s3 で読む
        const g = normGrant(s);
        if (g) {
          const h = s3SplitBuff(g);
          const b = h && !h.battle ? s3BodyOf(h.rest) : null;
          if (!b || b.side === "opp" || (!b.kws.length && !b.power)) continue;
          let cond = h.cond;
          let condText = h.condText;
          let unknown = h.unknown;
          if (h.turn) {
            condText = `${h.turn === "opp" ? "相手" : "自分"}のターン中${condText ? "、" + condText : ""}`;
            if (cond) unknown = true;
            else cond = h.turn === "opp" ? { oppTurn: true, turnOnly: true } : { myTurn: true };
          }
          out.push({ ...base, label: h.label, cond, condText, neg: h.neg, unknown, target: b.target, f: b.f ? { s3f: b.f } : {}, power: b.power, kws: b.kws, bplus: b.bplus, side: b.side, tapOnly: b.tap });
        }
      }
    }
    brCache.set(card.e, out);
  }
  const doneT = (done || []).map((b) => N(b.text || ""));
  return brCache.get(card.e).filter((b) => !doneT.some((t) => t && (t === b.sent || t.includes(b.sent))));
}
// パワーを数えた後：「パワーがN以上の時」のブレイカーを効かせる（res は boardStats の結果）
export function s6PowGate(res) {
  Object.values(res || {}).forEach((r) => {
    (r.fx || []).forEach((x) => {
      if (!x.b || !x.b.s6 || x.b.pmin == null) return;
      x.on = r.power >= x.b.pmin;
      if (x.on) x.b.kws.forEach((k) => r.kws.add(k));
    });
    (r.give || []).forEach((g) => g.b && g.b.s6 && g.b.pmin != null && (g.on = true));
  });
}
const bbCache = new Map();
// バトル中・攻撃中だけ効くパワー（s3BattleBuffs と同じ形。数え方は per6）
export function s6BattleBuffs(card) {
  if (!card || !card.e) return [];
  if (bbCache.has(card.e)) return bbCache.get(card.e);
  const out = [];
  let have = [];
  try {
    have = s3BattleBuffs(card).map((b) => b.text);
  } catch (e) {
    have = [];
  }
  for (const l0 of linesOf(card)) {
    for (const s of sentsOf(l0)) {
      if (have.some((x) => sameS(x, s))) continue;
      const pp = perPower(s);
      if (pp && pp.per && role(pp.head)) {
        out.push({ role: role(pp.head), turn: null, foe: null, target: pp.target, f: pp.f, power: pp.power, mult: 0, inf: false, per: null, per6: pp.per, cond: null, neg: false, condText: "", unknown: false, text: s });
        continue;
      }
      const bp = battlePow(s);
      if (bp) out.push({ mult: 0, inf: false, per: null, cond: null, neg: false, condText: "", unknown: false, ...bp, text: s });
    }
  }
  bbCache.set(card.e, out);
  return out;
}

// ================= コスト =================
// costStatics が読めない文を、読める書き方にそろえる → [{ s（そろえた文）, once, first, kill, text（元の文） }]
const cnCache = new Map();
function costNorm(card) {
  if (!card || !card.e) return [];
  if (cnCache.has(card.e)) return cnCache.get(card.e);
  const out = [];
  let known = [];
  try {
    known = [...reducersOf(card), ...costStatics(card)].map((r) => N(r.text || ""));
  } catch (e) {
    known = [];
  }
  for (const l of linesOf(card)) {
    const ss = sentsOf(l);
    ss.forEach((s0, i) => {
      let s = N(s0);
      if (!/コスト/.test(s) || !/少なく|多く/.test(s)) return;
      if (known.some((k) => k && (sameS(k, s0) || k.includes(N(s0).replace(/。$/, ""))))) return; // もう読めている文
      const r = { once: false, first: false, kill: false, text: s0 };
      if (/^各ターンに(?:一|1)度、/.test(s)) (r.once = true), (s = s.replace(/^各ターンに(?:一|1)度、/, ""));
      if (/^自分のターン中、初めて召喚する/.test(s)) (r.first = true), (s = s.replace(/^自分のターン中、初めて召喚する(?:自分の)?/, "自分のターン中、自分の"));
      s = s
        .replace(/^(?:このクロスギア|このカード)が(?:どのクリーチャーにも)?クロスされて(?:い)?ない時、/, "このカードがどのクリーチャーにもクロスされていない時、")
        .replace(/^自分の(.+?)を召喚する時、そのコストを(\d+)少なくしてもよい/, "自分の$1の召喚コストを$2少なくしてもよい")
        .replace(/^自分の(.+?)を召喚する時、コストを(\d+)少なくしてもよい/, "自分の$1の召喚コストを$2少なくしてもよい")
        .replace(/コストを最大(\d+)、少なく/, "コストを最大$1少なく")
        .replace(/^((?:.+?(?:あれば|なら)、)?自分の)(.+?(?:カード|クリーチャー|呪文))のコストを(\d+)少なくしてもよい/, (x, a, w, n) => (/召喚|唱える|使う|実行/.test(w) ? x : `${a}${w}を使うコストを${n}少なくしてもよい`));
      // 「自分の水、闇、または火のクリーチャー」
      s = s.replace(/自分の((?:光|水|闇|火|自然)(?:、(?:光|水|闇|火|自然))*)、または/, (x, a) => `自分の${a.split("、").join("または")}または`);
      if (/ハンター\/エイリアン/.test(s)) s = s.replace(/ハンター\/エイリアン/, "ハンターとエイリアン");
      if (sameS(s, s0)) return;
      const nx = ss[i + 1] ? N(ss[i + 1]) : "";
      if (/^そうしたら、このクリーチャーを破壊する/.test(nx)) r.kill = true;
      else if (/^そうしたら/.test(nx)) return; // ほかの「そうしたら」は読まない
      out.push({ ...r, s: s.replace(/。?$/, "。") });
    });
  }
  cnCache.set(card.e, out);
  return out;
}
const pcCache = new Map();
// そろえた文だけのカード（costStatics に読ませる）
const pseudo = (c) => {
  if (!c || !c.e) return null;
  if (pcCache.has(c.e)) return pcCache.get(c.e);
  const ns = costNorm(c);
  const p = ns.length ? { ...c, b: undefined, e: ns.map((x) => x.s).join("\n"), _s6: ns } : null;
  pcCache.set(c.e, p);
  return p;
};
// 「ただし、0以下にならない」「1より少なくならず、かつそのクリーチャーの持つ文明の数より少なくならない」→ [{ min, civ, text }]
const flCache = new Map();
export function s6Floors(card) {
  if (!card || !card.e) return [];
  if (flCache.has(card.e)) return flCache.get(card.e);
  const out = [];
  for (const l of linesOf(card)) {
    for (const s of sentsOf(l)) {
      const t = N(s);
      let m = t.match(/^ただし、?(?:その(?:\S+?)の)?(?:コストは|そのコストは)?(?:コスト)?(\d+)以下には?ならない/);
      if (m) out.push({ min: +m[1] + 1, civ: false, text: s });
      else if ((m = t.match(/^ただし、?(?:コストは)?(\d+)より(?:少な|小さ)くならず、かつその\S+?の持つ文明の数より少なくならない/))) out.push({ min: +m[1], civ: true, text: s });
      else if ((m = t.match(/^ただし、?(?:コストは)?(\d+)より(?:少な|小さ)くならない/))) out.push({ min: +m[1], civ: false, text: s });
      else if (/^ただし、?その\S+?の持つ文明の数よりコストは少なくならない/.test(t)) out.push({ min: 1, civ: true, text: s });
    }
  }
  flCache.set(card.e, out);
  return out;
}
// カード自身の「〜あれば、このクリーチャーの召喚コストを最大N少なくしてもよい」「このクリーチャーを召喚するコストを1少なくしてもよい。そうしたら、タップして出る」
const scCache = new Map();
export function s6SelfCost(card) {
  if (!card || !card.e) return [];
  if (scCache.has(card.e)) return scCache.get(card.e);
  const out = [];
  for (const l of linesOf(card)) {
    const t = N(l);
    let m = t.match(/^([^。]+?)(あれば|なら)、このクリーチャーの召喚コストを最大(\d+)少なくしてもよい。?$/);
    if (m) out.push({ red: +m[3], cond: m[1] + (m[2] === "なら" ? "" : ""), opt: true, text: l });
    m = t.match(/^このクリーチャーを召喚するコストを(\d+)少なくしてもよい。そうしたら、このクリーチャーはタップしてバトルゾーンに出る。?$/);
    if (m) out.push({ red: +m[1], opt: true, tapIn: true, text: l });
  }
  scCache.set(card.e, out);
  return out;
}
// 支払いの画面の行を足す（ctx は s3CostRows と同じ。s0.redOnce で「各ターンに一度」を見る）。rows：すでにある行（下限を付ける）
export function s6CostRows(ctx, rows = []) {
  const { card, mode } = ctx;
  const out = [];
  const once = (ctx.s0 && ctx.s0.redOnce) || {};
  const turn = ctx.s0 ? ctx.s0.turn : null;
  // バトルゾーンのカード：そろえた文を s3 の行にする
  const mine = (ctx.mine || []).map((b) => ({ ...b, c: pseudo(b.c) })).filter((b) => b.c);
  const opp = (ctx.opp || []).map((b) => ({ ...b, c: pseudo(b.c) })).filter((b) => b.c);
  // 「〜の召喚コストを1少なくしてもよい」の形（reducersOf が読む）
  const face = card;
  mine.forEach((b) => {
    let rs = [];
    try {
      rs = reducersOf(b.c);
    } catch (e) {
      rs = [];
    }
    rs.forEach((r, i) => {
      if (r.free || r.shCost || r.sasage || !r.n) return;
      if (!(r.kind === "any" || r.kind === mode)) return;
      if (r.zone && ctx.zone !== r.zone) return; // 担当 jsabyss：「墓地にある〜」は墓地から使うときだけ
      if (!(r.f.loose || matchFilter(r.f, face))) return;
      const meta = b.c._s6.find((x) => sameS(x.s, r.text)) || {};
      const key = `s6b${b.id}_${i}`;
      if (meta.once && once[key] === turn) return;
      const cok = r.cond ? ctx.condEval(r.cond, b.id, ctx.s0) : true;
      if (cok === false) return;
      out.push({ key, type: "toggle", red: r.n, s6: true, once: !!meta.once, killSrc: !!meta.kill, label: `《${b.c.n || ""}》：コストを${r.upTo ? "最大" : ""}${r.n}少なく`, note: [meta.once ? "各ターンに一度" : "", meta.first ? "このターン初めての召喚なら使う（手で確認）" : "", meta.kill ? `使うと《${b.c.n || ""}》を破壊` : "", r.opt ? "使うか選べる" : "強制", r.cond ? `条件：${r.cond}${cok === true ? "（満たしています）" : "（手で確認）"}` : ""].filter(Boolean).join("・"), on: !r.opt && !meta.first && !meta.kill && cok === true, src: b.id, ...(r.zone ? { zone: r.zone } : {}) });
    });
  });
  if (mine.length || opp.length) {
    let r3 = { rows: [] };
    try {
      r3 = s3CostRows({ ...ctx, mine, opp: ctx.opp ? opp : null });
    } catch (e) {
      r3 = { rows: [] };
    }
    r3.rows.forEach((r) => {
      if (!/^s3[mo]/.test(r.key)) return;
      const b = r.src != null ? mine.find((x) => x.id === r.src) : null;
      const i = +r.key.split("_")[1];
      const st = b ? costStatics(b.c)[i] : null;
      const meta = st && b ? b.c._s6.find((x) => sameS(x.s, st.text)) : null;
      const key = "s6" + r.key.slice(2);
      const row = { ...r, key, s6: true };
      if (meta && meta.once) {
        if (once[key] === turn) return;
        row.once = true;
        row.note = `各ターンに一度・${row.note}`;
      }
      if (meta && meta.first) {
        row.on = false;
        row.note = `このターン初めての召喚なら使う（手で確認）・${row.note}`;
      }
      if (meta && meta.kill) {
        row.killSrc = true;
        row.on = false;
        row.note = `使うと《${(b && b.c.n) || ""}》を破壊・${row.note}`;
      }
      out.push(row);
    });
  }
  // カード自身
  if (mode === "creature" && ctx.zone === "hand")
    s6SelfCost(card).forEach((r, i) => {
      const ok = r.cond ? ctx.condEval(r.cond, ctx.id, ctx.s0) : true;
      if (ok === false) return;
      out.push({ key: `s6s${i}`, type: "toggle", red: r.red, s6: true, label: `コストを${r.cond ? "最大" : ""}${r.red}少なく`, note: `使うか選べる${r.cond ? `・条件：${r.cond}${ok === true ? "（満たしています）" : "（手で確認）"}` : ""}${r.tapIn ? "・使うとタップして出る" : ""}`, on: false, src: null, tapIn: !!r.tapIn });
    });
  // 「ただし、〜より少なくならない」：その行の軽減の下限（floor）と、文明の数の下限（floorUp）
  const civN = civsC(card).length;
  [...rows, ...out].forEach((r) => {
    if (r.type !== "toggle" || !(r.red > 0) || r.src == null) return;
    const b = (ctx.mine || []).find((x) => x.id === r.src);
    const fl = b ? s6Floors(b.c) : [];
    if (!fl.length) return;
    const up = Math.max(...fl.map((x) => Math.max(x.min, x.civ ? civN : 0)));
    if (up > 1) {
      r.floorUp = up;
      r.note = `${r.note}・コストは${up}より少なくならない`;
    }
  });
  return out;
}
// 「マナゾーンにあるカードをすべての文明を持つかのようにタップしてもよい」→ { kind: "creature"|"any", f, text } か null
export function s6ManaAny(card) {
  for (const l of linesOf(card)) {
    const m = N(l).match(/^自分の(.+?)を(召喚|実行)する(?:時|とき)、自分のマナゾーンにあるカードをすべての文明を持つかのようにタップしてもよい。?$/);
    if (m) {
      const f = s6Filter(m[1]);
      if (f) return { kind: m[2] === "召喚" ? "creature" : "any", f, text: l };
    }
  }
  return null;
}

// ================= 代わりの支払い =================
// 「(条件、)(自分の墓地から)このクリーチャーを[水(5)]支払って(自分のマナゾーンから)召喚してもよい。そうしたら、〜」
// → [{ civs, n, cond, zone: "hand"|"grave"|"mana", then（続きの文）, text }]
const apCache = new Map();
export function s6AltPay(card) {
  if (!card || !card.e) return [];
  if (apCache.has(card.e)) return apCache.get(card.e);
  const out = [];
  let zu = [];
  try {
    zu = selfZoneUse(card).map((u) => u.text);
  } catch (e) {
    zu = [];
  }
  for (const l0 of N(card.e).split("\n")) {
    const l = l0.trim().replace(/、このクリーチャーをコストを\[/, "、このクリーチャーを["); // 担当 idle-B：「このクリーチャーをコストを[自然(3)]支払って」（愛銀河）
    if (zu.includes(l0.trim())) continue;
    // 担当 magnum：呪文の「自分の墓地にカードが6枚以上あれば、この呪文を[水/闇/火(4)]支払って唱えてもよい」（炎氷渦と鎮魂禍の決断）も読む（spell）
    const m = l.match(/^(?:([^（(：:。]+?(?:あれば|なければ|ければ|ていれば|なら))、)?(?:自分の(墓地|マナゾーン)から)?この(クリーチャー|呪文)を、?(?:自分の(墓地|マナゾーン)から)?\[([^\]]*?)\((\d+)\)\](?:を)?支払って、?(?:自分の(墓地|マナゾーン)から)?(召喚し|唱え)て(?:も)?よい。?(?:そうしたら、|そうした場合、)?(.*)$/); // 担当 silent：12-19 の magnum の直しで「召喚して」の「し」が抜け、クリーチャーの代わりの支払いが全部読めなくなっていた（92枚）。「多ければ」「持っていれば」・「召喚してよい」も読む
    if (!m) continue;
    const spell = m[3] === "呪文";
    if (spell !== (m[8] === "唱え")) continue;
    const z = m[2] || m[4] || m[7];
    const civs = m[5].split("/").map((x) => x.trim()).filter(Boolean);
    out.push({ civs, n: +m[6], cond: m[1] || "", zone: z === "墓地" ? "grave" : z === "マナゾーン" ? "mana" : "hand", then: (m[9] || "").trim(), text: l, spell, apl: spell && !!m[9] /* 12-29：「そうしたら、〜」つきの呪文（ペダンティック）。続きは唱えた時の効果にある（fx/a.js の ALTPAY） */ });
  }
  apCache.set(card.e, out);
  return out;
}
// 「自分のクリーチャーを[光/水/闇/火/自然(5)]支払って召喚してもよい」：手札のクリーチャー全部に（バトルゾーンのカードから）
export function s6AltGrant(card) {
  for (const l of N((card && card.e) || "").split("\n")) {
    const m = l.trim().match(/^自分のクリーチャーを\[([^\]]*?)\((\d+)\)\]支払って召喚してもよい。?(?:そうしたら、(.*))?$/);
    if (m) return { civs: m[1].split("/").map((x) => x.trim()), n: +m[2], then: (m[3] || "").trim(), text: l.trim() };
    // 中途半端の点検 28：《レディゴ・カリゾミダーマ》「自分がコスト4以下の、クリーチャーまたタマシードを使う時、コストのかわりに[光(2)]を支払ってもよい」
    const m2 = l.trim().match(/^自分がコスト(\d+)以下の、?クリーチャーまた(?:は)?タマシードを使う時、コストのかわりに\[([^\]]*?)\((\d+)\)\]を支払ってもよい。?$/);
    if (m2) return { civs: m2[2].split("/").map((x) => x.trim()), n: +m2[3], max: +m2[1], then: "", text: l.trim() };
  }
  return null;
}
// 続きの文 → 出た後に使う手順（読めなければ「手で処理」）
const thenSteps = (t) => {
  const s = N(t).replace(/^このクリーチャーが出た時、/, "").trim();
  if (!s) return [];
  let st = [];
  try {
    st = parseBody(s);
  } catch (e) {
    st = [];
  }
  return st.length ? st : [{ k: "manual", text: s }];
};
// altOptions に足す選択肢：ctx = { id, c, zone（いまのゾーン）, battle: [{ id, c }]（自分のバトルゾーン）, condEval(text) }
// → [{ key, zone, spell, cost, title, note, free, alt }]（run は SoloPlay で付ける）
export function s6AltOptions(ctx) {
  const { c, zone } = ctx;
  const out = [];
  if (!c || !/クリーチャー|呪文/.test(c.t || "")) return out;
  const ZL = { hand: "手札", grave: "墓地", mana: "マナゾーン" };
  s6AltPay(c).forEach((a, i) => {
    if (a.zone !== zone) return;
    const ok = a.cond ? ctx.condEval(a.cond) : true;
    if (ok === false) return;
    const anyC = a.civs.includes("無色");
    const then = a.then && !a.apl ? thenSteps(a.then) : [];
    const lab = `[${a.civs.join("/")}(${a.n})]支払い`;
    out.push({
      key: "s6alt" + i,
      zone: zone !== "hand",
      spell: !!a.spell,
      cost: a.n,
      title: `${zone !== "hand" ? `${ZL[zone]}から` : ""}[${a.civs.join("/")}(${a.n})]を支払って${a.spell ? "唱える" : "召喚"}`,
      note: [a.cond ? `条件：${a.cond}${ok === true ? "（満たしています）" : "（手で確認）"}` : "", a.then ? `そうしたら：${a.then}` : ""].filter(Boolean).join("・") || "代わりの支払い",
      free: false,
      alt: { label: lab, cost: a.n, civs: anyC ? [] : a.civs, anyCiv: anyC, fromZone: zone !== "hand", s6then: then, ...(a.apl ? { apl: true } : {}) },
    });
  });
  if (zone === "hand")
    (ctx.battle || []).forEach((b) => {
      const g = s6AltGrant(b.c);
      if (!g || b.id === ctx.id) return;
      if (g.max != null && !(costNum(c.k) <= g.max && /クリーチャー|タマシード/.test(c.t || ""))) return; // 中途半端の点検 28：コストN以下だけ
      out.push({ key: "s6grant" + b.id, zone: false, spell: false, cost: g.n, title: `《${b.c.n || ""}》の能力：[${g.civs.join("/")}(${g.n})]を支払って${/クリーチャー/.test(c.t || "") ? "召喚" : "使う"}`, note: g.then ? `そうしたら：${g.then}` : "代わりの支払い", free: false, alt: { label: `《${b.c.n || ""}》で[${g.n}]支払い`, cost: g.n, civs: g.civs, ...(g.max != null ? { fix: true } : {}) /* Q&A 42517：コストの増減を受けない */, s6then: g.then ? [{ k: "manual", text: g.then.replace(/^このターンの終わりに、そのクリーチャー/, "このターンの終わりに、このクリーチャー") }] : [] } });
    });
  return out;
}
// テスト用：そろえた文と、そこから読めたコストの増減
export function s6CostPseudo(card) {
  const p = pseudo(card);
  if (!p) return [];
  return [...reducersOf(p).map((r) => ({ via: "reducer", n: r.n, text: r.text })), ...costStatics(p).map((r) => ({ via: "s3", n: r.n * r.sign, text: r.text }))];
}
