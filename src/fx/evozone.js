// 担当 evozone：進化元を選ぶゾーン（墓地進化・マナ進化・手札進化・シールド進化・山札（デッキ）進化・S-NEO進化（墓地））
// evoInfo（effects.js）が返す { name, from, froms?, top?, n, many, upTo?, opt, cond, alts } を扱う純粋な関数。
// ・froms：いくつかのゾーンから選べる進化（S-NEO進化（墓地）＝バトルゾーンまたは墓地。公式Q&A 47944）
// ・upTo：「3体まで」＝1〜n体（超神龍バリアント・バデス）
// ・山札進化は「効果で出す」ときも山札の上を進化元にする（総合ルール 801.1：有効な進化元に重ねて出す。進化元がなければ出せない）

export const EVO_ZONE = { バトルゾーン: "battle", 墓地: "grave", マナゾーン: "mana", マナ: "mana", 手札: "hand", シールドゾーン: "shield", シールド: "shield" };

// 進化元を選べるゾーンの一覧
export function evoZones(info) {
  if (!info) return [];
  if (info.top) return ["deck"];
  return info.froms && info.froms.length ? info.froms : [info.from];
}

// 進化元の候補（id の一覧）。s：盤面 { z, cards }、id：出す進化クリーチャー、isHost(c)：バトルゾーンで進化元になれるか（クリーチャー・シンカライズ）
export function evoPoolOf(s, id, info, isHost) {
  if (!info || !s || !s.z) return [];
  if (info.top) return (s.z.deck || []).slice(0, info.top).filter((x) => x !== id);
  const out = [];
  for (const z of evoZones(info)) {
    for (const x of s.z[z] || []) {
      if (x === id || out.includes(x)) continue;
      if (z === "battle" && isHost && !isHost((s.cards[x] || {}).c || {})) continue;
      out.push(x);
    }
  }
  return out;
}

// 「墓地の」「バトルゾーンか墓地の」など、画面に出すゾーンの名前
export function evoZoneLabel(info, ZN) {
  return evoZones(info).map((z) => (ZN && ZN[z]) || z).join("か");
}

// 選んだ数で「進化して出す」を押せるか
export function evoEnough(info, n) {
  if (!info) return false;
  if (info.many) return n >= 1;
  if (info.upTo) return n >= 1 && n <= info.n;
  return n === info.n;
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
  if (!info) return info;
  let out = info;
  const c0 = String(info.cond || "");
  const c1 = c0.replace(/^(?:自分の)?(?:バトルゾーン|墓地|マナゾーン|手札|シールドゾーン)に(?:ある|いる)、?/, "").trim();
  if (c1 !== c0 && c1) out = { ...out, cond: c1, alts: alts ? alts(c1) : out.alts };
  const t = String((card && card.e) || "").normalize("NFKC");
  const name = String(info.name || "").replace(/[-−\\^$.*+?()[\]{}|]/g, (ch) => "\\" + ch);
  if (name && !out.many && !out.top && new RegExp(`(?:^|\\n)\\s*${name}\\s*[:：−\\-―][^\\n]*?\\d+(?:体|枚)まで`).test(t)) out = { ...out, upTo: true };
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
