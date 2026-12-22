// 担当 常在2：カード自身の召喚の制限（「このクリーチャーは、召喚できない」「自分の手札から召喚できない」「呪文を唱えたターンのみ、召喚できる」）
//   selfSummonBan(card) → [{ k: "never" | "hand" | "spellTurn", text }]（読めなければ []）
//   selfSummonBlocked(card, { zone, castN }) → 止める理由の文か null
const nk = (s) => String(s || "").normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
export function selfSummonBan(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of nk(card.e).split("\n")) {
    for (const s0 of l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const s = s0.replace(/する事/g, "すること");
      let m;
      if (/^このクリーチャー(?:は、?召喚できない|を召喚することは(?:でき|出来)ない)$/.test(s)) out.push({ k: "never", text: s });
      else if (/^このクリーチャーは、?自分の手札から召喚(?:でき|すること(?:は|が)でき)ない$/.test(s)) out.push({ k: "hand", text: s });
      else if ((m = s.match(/^このクリーチャーは、?自分の手札が(\d+)枚以下なら(?:、)?召喚(?:できる|することができる)$/))) out.push({ k: "handMax", n: +m[1], text: s }); // 担当 常在2：“BC” ヒット（数えるのはこのカードを除いた手札）
      else if (/^このクリーチャーは、?召喚以外の方法で(?:バトルゾーンに)?出(?:ない|せない|すことはできない)$/.test(s)) out.push({ k: "summonOnly", text: s }); // 担当 常在2：効果で出す時は出ない（SoloPlay の place で止める）
      else if (/^このクリーチャーは、?このターン自分がクリーチャーではないカードを実行していなければ召喚できない$/.test(s)) out.push({ k: "ncUsed", text: s }); // 562：～卿騒の蒸気大作戦～
      else if (/^呪文を唱えたターン(?:のみ|だけ)、?このクリーチャーを召喚(?:できる|することができる)$/.test(s)) out.push({ k: "spellTurn", text: s });
    }
  }
  return out;
}
export function selfSummonBlocked(card, o = {}) {
  for (const r of selfSummonBan(card)) {
    if (r.k === "never") return r.text;
    if (r.k === "hand" && o.zone === "hand") return r.text;
    if (r.k === "spellTurn" && !(o.castN > 0)) return r.text;
    if (r.k === "ncUsed" && o.ncUsed === false) return r.text; // 562
    if (r.k === "handMax" && o.zone === "hand" && o.hand != null && o.hand - 1 > r.n) return r.text;
  }
  return null;
}
