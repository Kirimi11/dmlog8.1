// 担当 常在2：「相手の呪文の効果またはクリーチャーの能力によって、自分の手札は捨てられない」（相手の効果で手札を捨てさせられない）
const nk = (s) => String(s || "").normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
const RX = [
  /^相手の、?(?:呪文の効果|呪文|クリーチャーの能力|カードの効果)(?:(?:または|や)、?(?:相手の)?(?:呪文の効果|呪文|クリーチャーの能力))?(?:によって|で)、?自分の手札は捨てられない$/,
  /^自分の手札は、?相手の(?:呪文の効果|呪文|クリーチャーの能力|カードの効果)(?:(?:または|や)(?:相手の)?(?:呪文の効果|呪文|クリーチャーの能力))?(?:によって|で)捨てられない$/,
];
export function handNoDiscard(card) {
  if (!card || !card.e) return false;
  return nk(card.e).split("\n").some((l) => l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。").some((s) => RX.some((r) => r.test(s))));
}
// 担当 常在2：「自分は「S・トリガー」能力を使えない」（me）・「相手は「S・トリガー」能力を使えない」（opp）・「相手はS能力を使えない」（opp・S能力すべて）
//   → [{ who: "me"|"opp"|"both", all（S能力すべて） }]
export function strigBans(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const m = s.match(/^(自分|相手|誰も|各プレイヤー)は?、?(「S・トリガー」(?:能力)?|S能力)を使(?:え|うことはでき|うことができ)ない$/);
      if (m) out.push({ who: m[1] === "自分" ? "me" : m[1] === "相手" ? "opp" : "both", all: m[2] === "S能力" });
    }
  return out;
}
