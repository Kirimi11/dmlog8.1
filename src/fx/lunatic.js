// 続き14：ルナティック進化[文明(コスト)]：このクリーチャーを《X》に究極進化させる（羅月デス・フェニックス・羅月ボルシャック・NEX）
// 自分のメインステップ中に使う起動型の能力。コストを支払うと、カードの上の面（究極進化）になる。召喚の一種で、新しく出たクリーチャーとして扱う（dmwiki・FAQ No.242）
export const LUNA_RX = /^ルナティック進化\s*\[([^\]()]+?)(?:\((\d+)\))?\]\s*[:：]\s*このクリーチャーを《(.+?)》に究極進化させる。?$/;
export function lunaLine(l) {
  const m = String(l || "").normalize("NFKC").trim().match(LUNA_RX);
  return m ? { civs: m[1].split("/").map((x) => x.trim()).filter(Boolean), cost: m[2] ? +m[2] : null, to: m[3] } : null;
}
// バトルゾーンのカード（下の面として出ているもの。上の面は c._sw）から：{ civs, cost, to, up }
export function lunaOf(c) {
  if (!c || !c.e) return null;
  for (const l of String(c.e).split("\n")) {
    const r = lunaLine(l);
    if (!r) continue;
    const up = c._sw && c._sw.n === r.to ? c._sw : null;
    return { ...r, up, cost: r.cost != null ? r.cost : up ? +up.k || 0 : 0 };
  }
  return null;
}
// 支払えるか：アンタップのマナが cost 枚以上で、書かれた文明がそれぞれ1枚以上ある（mana：[{ tap, civs:[...] }]）
export function lunaPayable(info, mana) {
  const free = (mana || []).filter((m) => !m.tap);
  return free.length >= info.cost && info.civs.every((cv) => free.some((m) => (m.civs || []).includes(cv)));
}
