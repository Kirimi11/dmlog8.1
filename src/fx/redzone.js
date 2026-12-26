// 担当 redzone：「攻撃できない効果を無視する」能力（《轟く邪道 レッドゾーン》《切札電融 リュウセール・カイザー》《仮面のマジン・クロスノーム》《震空の鎖 メタルモグラ》など）
// ・「自分のクリーチャーは、相手のカードによる攻撃できない効果を無視して攻撃できる」（レッドゾーン・リュウセール・カイザー）：
//   相手のカードの効果だけを無視する。G・ストライク・カルマ コットンなどの「このターン攻撃できない」、やせ蛙などの制限、
//   相手の「攻撃されない」（ジャストダイバー・ロック・ポロン・ギガンディダノスの「自分は〜に攻撃されない」）も無視できる（公式Q&A 47380・47376）
// ・効果を無効にするのではなく、そのカードがバトルゾーンにいる間だけ無視する。離れたら制限はまた働く（公式Q&A 47377・47378）
// ・ブロッカーなど「攻撃先を変える」効果は無視しない（公式Q&A 47379）。召喚酔い・アンタップしているクリーチャーを攻撃できないルールも無視しない（47376）
// ・「相手のカードの効果によって、このクリーチャーが攻撃できない時、その効果を無視する」（クロスノーム）：このクリーチャーだけ・相手のカードの効果だけ
// ・「自分のクリーチャーが攻撃できない効果をすべて無視する」（メタルモグラ）：自分のカードの効果も含めてすべて（召喚酔いは除く）。「攻撃されない」は無視しない
// ・「〜の攻撃できない効果は（すべて）無効になる」（白騎士の開眼者ウッズ：「ブロッカー」を持つもの、音奏 バグバイブス・アサラト：GRクリーチャー3体以上）も同じ扱い
// ・「相手プレイヤーを攻撃できない」だけを無視するもの（ダイヤモンド・エイヴン・ケシキングなど）・自分の「能力」だけを無視するもの（s2.js の atkIgnoreS2）は、G・ストライクなどには効かない

const norm = (card) =>
  String((card && card.e) || "")
    .normalize("NFKC")
    .replace(/\([^()]*\)|（[^（）]*）/g, "")
    .replace(/[ \t　]+/g, "");

const hasBlocker = (card) => /(?:^|\n)ブロッカー/.test(norm(card)) || /(?:^|\n)\s*ブロッカー/.test(String((card && card.e) || "").normalize("NFKC"));

// カード1枚が持つ「攻撃できない効果を無視する」能力の一覧
// who：team（自分のクリーチャー）／self（このクリーチャーだけ）、opp：相手のカードの効果だけ、tgt：相手の「攻撃されない」も無視する
// blk：「ブロッカー」を持つクリーチャーだけ、gr：自分のGRクリーチャーがこの数以上ある時だけ
export function atkIgnoreRules(card) {
  const out = [];
  const e = norm(card);
  if (!e) return out;
  e.split("\n").forEach((l) => {
    if (/^[A-Z]{1,3}[-−ー]/.test(l)) return; // HF−・OD光− など、条件で働く能力は自動では扱わない
    if (/自分のクリーチャーは、?相手のカードによる攻撃できない効果を無視して攻撃できる/.test(l)) out.push({ who: "team", opp: true, tgt: true });
    else if (/相手のカードの効果によって、?このクリーチャーが攻撃できない時、?その効果を無視する/.test(l)) out.push({ who: "self", opp: true, tgt: true });
    else if (/^自分のクリーチャーが攻撃できない効果をすべて無視する/.test(l)) out.push({ who: "team", opp: false, tgt: true }); // メタルモグラ：「攻撃されない」クリーチャーも攻撃できる（Q&A 39079）
    else {
      const m = l.match(/^(?:バトルゾーンに自分のGRクリーチャーが(\d+)体以上あれば、?(?:[^、]*、)*?)?(自分の「ブロッカー」を持つクリーチャー|自分のクリーチャー|このクリーチャー)の、?攻撃できない効果は(?:すべて)?無効になる/);
      if (m) out.push({ who: m[2] === "このクリーチャー" ? "self" : "team", opp: false, tgt: false, ...(/ブロッカー/.test(m[2]) ? { blk: 1 } : {}), ...(m[1] ? { gr: +m[1] } : {}) });
    }
  });
  return out;
}

// 攻撃するクリーチャー atk に働く無視の能力をまとめる
// own：自分のバトルゾーンの（封印されていない・表向きの）カード [{ c, n, self }]（self＝攻撃するクリーチャー自身）。gr：自分のGRクリーチャーの数
// → { any：自分のものも含めてすべての「攻撃できない効果」を無視、opp：相手のカードの効果を無視、tgt：相手の「攻撃されない」を無視、by：能力を持つカードの名前 }
export function atkIgnore(atk, own, gr = 0) {
  const r = { any: false, opp: false, tgt: false, by: "" };
  (own || []).forEach((o) => {
    if (!o || !o.c) return;
    atkIgnoreRules(o.c).forEach((x) => {
      if (x.who === "self" && !o.self) return;
      if (x.blk && !hasBlocker(atk)) return;
      if (x.gr && gr < x.gr) return;
      if (!x.opp) r.any = true;
      r.opp = true;
      if (x.tgt) r.tgt = true;
      if (!r.by) r.by = o.n || "";
    });
  });
  return r;
}

// このターン攻撃できない印（G・ストライク・カルマ コットンは相手の効果 noAtkT/noAtkAll、自分の効果は noAtkOwn も付く）が、無視の能力 ig のあとも残るか
export function noAtkLeft(card, s0, ig) {
  if (!card || !s0) return false;
  const own = card.noAtkOwn === s0.turn;
  const opp = (card.noAtkT === s0.turn && !own) || s0.noAtkAll === s0.turn;
  const i = ig || {};
  if (own && !i.any) return true;
  return opp && !i.any && !i.opp;
}

// 印はあるが無視して攻撃できる（画面に「無視して攻撃できる」と出す）
export function noAtkIgnored(card, s0, ig) {
  return !!card && !!s0 && (card.noAtkT === s0.turn || s0.noAtkAll === s0.turn) && !noAtkLeft(card, s0, ig);
}
