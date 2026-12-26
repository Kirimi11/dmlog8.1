// 担当 evozone：進化元を選ぶゾーン（墓地進化・マナ進化・手札進化・シールド進化・山札（デッキ）進化・S-NEO進化（墓地））
// evoInfo（effects.js）が返す { name, from, froms?, top?, n, many, upTo?, opt, cond, alts } を扱う純粋な関数。
// ・froms：いくつかのゾーンから選べる進化（S-NEO進化（墓地）＝バトルゾーンまたは墓地。公式Q&A 47944）
// ・upTo：「3体まで」＝1〜n体（超神龍バリアント・バデス）
// ・山札進化は「効果で出す」ときも山札の上を進化元にする（総合ルール 801.1：有効な進化元に重ねて出す。進化元がなければ出せない）

import { evoMatch } from "../effects.js";
export const EVO_ZONE = { バトルゾーン: "battle", 墓地: "grave", マナゾーン: "mana", マナ: "mana", 手札: "hand", シールドゾーン: "shield", シールド: "shield" };

// 進化元を選べるゾーンの一覧
export function evoZones(info) {
  if (!info) return [];
  if (info.top) return ["deck"];
  return info.froms && info.froms.length ? info.froms : [info.from];
}

// 手札・墓地・マナゾーンなどの進化元：文に「呪文」「カード」「シールド」と書いてなければ、クリーチャーのカードだけ（ツインパクトはクリーチャーの面があればよい）。
// タマシードの「シンカライズ」はバトルゾーンにある間だけなので、墓地進化・マナ進化などの進化元にはできない（公式Q&A 41081）。裏向きのマナもクリーチャーではない
export function evoSrcOk(info, card) {
  if (/呪文|カード|シールド/.test((info && info.cond) || "")) return true;
  const c = card && card.c;
  if (!c || card.up === false) return false;
  return [c, ...(c.b || [])].some((f) => /クリーチャー/.test((f && f.t) || ""));
}

const isCr = (c) => !!c && [c, ...(c.b || [])].some((f) => /クリーチャー/.test((f && f.t) || ""));
// 進化元の候補（id の一覧）。s：盤面 { z, cards }、id：出す進化クリーチャー、isHost(c)：バトルゾーンで進化元になれるか（クリーチャー・シンカライズ）
export function evoPoolOf(s, id, info, isHost) {
  if (!info || !s || !s.z) return [];
  if (info.top) return (s.z.deck || []).slice(0, info.top).filter((x) => x !== id);
  const out = [], seen = new Set();
  const gear = /クロスギア/.test(info.cond || ""); // 進化クロスギア：バトルゾーンのクロスギアの上に置く（クリーチャーでなくてよい）
  for (const z of evoZones(info)) {
    for (const x of s.z[z] || []) {
      if (x === id || seen.has(x)) continue;
      if (z === "battle" && ((s.cards[x] || {}).seal || []).length && isCr(s.cards[x].c)) continue; // 封印されているクリーチャーは無視される（Q&A 37771）
      if (z === "battle" && isHost && !gear && !isHost((s.cards[x] || {}).c || {})) continue;
      if (z !== "battle" && !evoSrcOk(info, s.cards[x])) continue;
      seen.add(x);
      out.push(x);
    }
  }
  return out;
}

// 「墓地の」「バトルゾーンか墓地の」など、画面に出すゾーンの名前
export function evoZoneLabel(info, ZN) {
  return evoZones(info).map((z) => (ZN && ZN[z]) || z).join("か");
}

// 選んだ数で「進化して出す」を押せるか。picks（[{ z, c, under }]）を渡すと、Ω・コストの合計・文明が揃う・進化元の枚数も見る
export function evoEnough(info, n, picks) {
  if (!info) return false;
  const ok = info.many ? n >= (info.n || 1) : info.upTo ? n >= 1 && n <= info.n : n === info.n;
  return ok && (!picks || evoRuleOk(info, picks));
}
const costN = (c) => { const v = parseInt(String((c && c.k) != null ? c.k : "").replace(/[^\d]/g, ""), 10); return Number.isFinite(v) ? v : 0; };
const civsN = (c) => [c, ...((c && c.b) || [])].flatMap((f) => (f && Array.isArray(f.c) ? f.c : []));
// 全カード点検 gb：「A 1体と B 1体」：選んだもの（2体まで）を A と B に1体ずつ割り当てられるか
const pairFit = (info, ps) => {
  const h = (p, i) => evoMatch({ alts: info.pair[i], cn: info.cn }, p.c);
  return ps.length === 1 ? h(ps[0], 0) || h(ps[0], 1) : ps.length === 2 && ((h(ps[0], 0) && h(ps[1], 1)) || (h(ps[0], 1) && h(ps[1], 0)));
};
// 選んだ進化元が、数のほかの決まり（Ω：各ゾーンから1体ずつ・コストの合計・文明が揃う・進化元のカードの枚数）を満たすか
export function evoRuleOk(info, picks) {
  if (!info) return false;
  const ps = picks || [];
  if (info.pair && !(ps.length === 2 && pairFit(info, ps))) return false;
  if (info.each) {
    const zs = ps.map((p) => p.z);
    if (new Set(zs).size !== zs.length || !evoZones(info).every((z) => zs.includes(z))) return false;
  }
  if (info.costSum && ps.reduce((a, p) => a + costN(p.c), 0) < info.costSum) return false;
  if (info.civSet && info.civSet.some((v) => !ps.some((p) => civsN(p.c).includes(v)))) return false;
  if (info.underMin && ps.reduce((a, p) => a + 1 + (p.under || 0), 0) < info.underMin) return false;
  return true;
}
// もう1枚選べるか（Ω：同じゾーンからは1体まで・決まった数に届いたらおしまい）
export function evoCanAdd(info, picks, p) {
  if (!info) return false;
  const ps = picks || [];
  if (!info.many && ps.length >= info.n) return false;
  if (info.each && p && ps.some((q) => q.z === p.z)) return false;
  if (info.pair && p && !pairFit(info, [...ps, p])) return false;
  return true;
}
// 条件に合う候補（[{ z, c, under }]）から、決まりを満たす選び方があるか（CPU が出せるか・召喚する前に見る）
export function evoCanMeet(info, cands) {
  if (!info) return false;
  const cs = cands || [];
  const need = info.many ? info.n || 1 : info.upTo ? 1 : info.n;
  if (cs.length < need) return false;
  if (info.each) return evoZones(info).every((z) => cs.some((p) => p.z === z));
  if (info.pair) return cs.some((a, i) => cs.some((b, j) => i !== j && pairFit(info, [a, b])));
  return evoRuleOk({ ...info, each: false }, cs);
}
// 画面に出す決まりの説明（なければ ""）
export function evoRuleText(info) {
  if (!info) return "";
  const out = [];
  if (info.each) out.push(`${evoZones(info).map((z) => ({ battle: "バトルゾーン", grave: "墓地", mana: "マナゾーン", hand: "手札", shield: "シールドゾーン" })[z] || z).join("・")}から1体ずつ`);
  if (info.pair) out.push("1体ずつ");
  if (info.costSum) out.push(`コストの合計が${info.costSum}以上`);
  if (info.civSet) out.push(`${info.civSet.join("・")}がすべて揃う`);
  if (info.underMin) out.push(`進化元のカードが${info.underMin}枚以上`);
  return out.join("・");
}

// 超無限進化・Ω／進化GV・Ω：「バトルゾーン、墓地、またはマナゾーンから、自分のガーディアンを1体以上選び」「墓地、マナゾーン、バトルゾーンから自分のクリーチャーを1体ずつ選び」
const ZW = "(?:バトルゾーン|墓地|マナゾーン|手札|シールドゾーン)";
export function omegaEvo(card, alts) {
  if (!card || !card.e) return null;
  for (const l0 of String(card.e).normalize("NFKC").split("\n")) {
    const m = l0.trim().match(/^((?:超無限進化|進化GV)・Ω)\s*[:：−\-―]\s*(.*)$/);
    if (!m) continue;
    const body = m[2];
    const zm = body.match(new RegExp(`(?:自分の)?(${ZW}(?:(?:、|、?または|か)${ZW})*)から、?`));
    if (!zm) continue;
    const froms = [...new Set(zm[1].split(/、?または|、|か/).map((w) => EVO_ZONE[w]).filter(Boolean))];
    const b2 = body.replace(zm[0], "");
    const cm = b2.match(/^(?:自分の)?(.+?)を、?(\d+)体(以上|ずつ)?/);
    if (!cm) continue;
    const cond = cm[1].replace(/^自分の/, "").trim();
    const each = cm[3] === "ずつ";
    return { name: m[1], from: froms[0], froms, opt: false, n: each ? froms.length : +cm[2], many: cm[3] === "以上", ...(each ? { each: true } : {}), cond, alts: alts ? alts(cond) : [], cn: card.n };
  }
  return null;
}

// S-NEO進化（墓地）：「バトルゾーンまたは墓地の、アビス・クリーチャー1体の上に重ねつつ出してもよい」
// alts(cond)：条件の文 → フィルタの一覧（effects.js の evoAlts を渡す）
export function sNeoEvo(card, alts) {
  if (!card || !card.e) return null;
  for (const l0 of String(card.e).normalize("NFKC").split("\n")) {
    const l = l0.trim();
    const m = l.match(/^(S-NEO進化\s*[(（]([^)）]*)[)）])\s*[:：−\-―]\s*(.*)$/);
    if (!m) continue;
    const body = m[3];
    const zm = body.match(/^((?:バトルゾーン|墓地|マナゾーン|手札|シールドゾーン)(?:(?:または|か|、)(?:バトルゾーン|墓地|マナゾーン|手札|シールドゾーン))*)の、?/);
    const froms = zm ? zm[1].split(/または|か|、/).map((w) => EVO_ZONE[w]).filter(Boolean) : ["battle", ...String(m[2]).split(/・|、/).map((w) => EVO_ZONE[w]).filter(Boolean)];
    const rest = zm ? body.slice(zm[0].length) : body;
    const nm = rest.match(/(\d+)(?:体|枚)/);
    const cond = rest.replace(/(?:のいずれか)?\s*\d+(?:体|枚).*$/, "").replace(/^自分の/, "").trim() || "クリーチャー";
    const uniq = [...new Set(froms)];
    return { name: m[1].replace(/\s+/g, ""), from: uniq[0] || "battle", froms: uniq, opt: true, n: nm ? +nm[1] : 1, many: false, cond, alts: alts ? alts(cond) : [] };
  }
  return null;
}

// evoInfo の結果を整える：条件の頭の「墓地にある」「マナゾーンにある、」を外す・「3体まで」を upTo にする
export function evoFix(info, card, alts) {
  { const om = omegaEvo(card, alts); if (om) return om; } // 超無限進化・Ω・進化GV・Ω（いくつかのゾーンから）
  if (!info) return info;
  let out = info;
  out = evoMore(out, card, alts);
  const c0 = String(info.cond || "");
  const c1 = c0.replace(/^(?:自分の)?(?:バトルゾーン|墓地|マナゾーン|手札|シールドゾーン)に(?:ある|いる)、?/, "").trim();
  if (c1 !== c0 && c1) out = { ...out, cond: c1, alts: alts ? alts(c1) : out.alts };
  const t = String((card && card.e) || "").normalize("NFKC");
  const name = String(info.name || "").replace(/[-−\\^$.*+?()[\]{}|]/g, (ch) => "\\" + ch);
  if (name && !out.many && !out.top && new RegExp(`(?:^|\\n)\\s*${name}\\s*[:：−\\-―][^\\n]*?\\d+(?:体|枚)まで`).test(t)) out = { ...out, upTo: true };
  return out;
}

// 「〜いずれかのクリーチャー」「コストの合計が20以上になるように」「光・水・火がすべて揃うように」「進化元のカードが2枚以上になるように」・頭の「、」
function evoMore(info, card, alts) {
  let out = info;
  let c = String(out.cond || "");
  const re = (cond, x) => ({ ...out, ...x, cond, alts: alts ? alts(cond) : out.alts });
  if (/を持つ自分のクリーチャー$/.test(c)) (c = c.replace("を持つ自分のクリーチャー", "を持つクリーチャー")), (out = re(c, {})); // 全カード点検 gb：無限の聖霊王アルカイザム（どれにも重ねられなかった）
  { // 全カード点検 gb：進化V「A 1体と B 1体（を重ねた上に置く）」（星狼凰マスター・オブ・デスティニー・暗黒凰ゼロ・フェニックスなど13枚。前は A 1体だけの上に出せた）
    const pm = String((card && card.e) || "").normalize("NFKC").match(/(?:^|\n)\s*進化V\s*[:：−\-―]\s*(?:自分の)?([^\n、。]+?)1体と(?:自分の)?([^\n、。]+?)1体(?:を重ねた上|の上)/);
    if (pm && info.name === "進化V" && alts) return { ...out, n: 2, cond: `${pm[1]}と${pm[2]}`, alts: [...alts(pm[1]), ...alts(pm[2])], pair: [alts(pm[1]), alts(pm[2])] };
  }
  if (/^、/.test(c)) (c = c.replace(/^、+/, "")), (out = re(c, {}));
  const im = c.match(/^(進化ではない、?)?(.+?)いずれかの(?:クリーチャー)?$/);
  if (im) {
    const c2 = im[2].replace(/、$/, "");
    out = re(c2, {});
    if (im[1]) out = { ...out, cond: "進化ではない、" + c2, alts: out.alts.map((f) => ({ ...f, noEvo: true })) };
    c = c2;
  }
  const sm = c.match(/^(.+?)がすべて揃うように(?:自分の)?クリーチャーを$/);
  if (sm) out = { ...re("クリーチャー", {}), civSet: sm[1].split(/・|、/).filter(Boolean) };
  const t = String((card && card.e) || "").normalize("NFKC");
  const um = /^進化元のカードが/.test(c) && t.match(/進化元のカードが(\d+)枚以上になるように/);
  if (um) out = { ...re("クリーチャー", {}), n: 1, underMin: +um[1] };
  const name = String(info.name || "").replace(/[-−\\^$.*+?()[\]{}|]/g, (ch) => "\\" + ch);
  const cs = name && t.match(new RegExp(`(?:^|\\n)\\s*${name}\\s*[:：−\\-―]\\s*コストの合計が(\\d+)以上になるように`));
  if (cs) out = { ...out, costSum: +cs[1] };
  return out;
}
// 山札進化の段取り（手札から召喚する時は SoloPlay.jsx の doUse、効果・手で出す時は evoAsk が使う）
// de：deckEvoA14(card) の結果、gv：「デッキ進化GV：山札の上から3枚の上に置きつつ出す」の枚数
// → { evo: [id…] }（重ねる）| { miss: id }（表向きにしたカードがクリーチャーではない）| { shuffle: true }（OMG：先にシャッフル）| { pick: { n, pick } }（Mデッキ進化：選ぶ）| null
export function deckEvoPlan(s, de, gv, isCre, id) {
  const deck = ((s && s.z && s.z.deck) || []).filter((x) => x !== id);
  if (!deck.length) return null;
  if (de && de.kind === "omg") return { shuffle: true };
  if (de && de.kind === "top") {
    const top = deck[de.n - 1];
    return top != null && isCre((s.cards[top] || {}).c) ? { evo: [top] } : { miss: top == null ? null : top };
  }
  if (de && de.kind === "pick") return { pick: { n: de.n, pick: de.pick } };
  if (gv) return { evo: deck.slice(0, gv) };
  return null;
}
// 「デッキ進化（GV/V）：〜山札の上から N 枚の上に〜」の N（表向きにするデッキ進化は deckEvoA14 が読む）
export function deckEvoCount(card) {
  const m = String((card && card.e) || "").normalize("NFKC").match(/(?:^|\n)\s*デッキ進化(?:GV|V)?\s*[:：−\-―][^\n]*?山札の上から(\d+)枚の上に/);
  return m ? +m[1] : 0;
}
