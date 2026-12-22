// 続き14：手札・マナゾーンで働く「自分のクリーチャーが攻撃する時」（龍装者 バルチュリス・爆裂英雄 C・T・7・黒魔誕ダーク・ジオス・切札連結 バロムレイズ）
// 返す形：{ zone: "hand"|"mana", nth（このターン何度目の攻撃か）, draw（このターン引いた枚数の下限）, notEnt（このターンに出ていない名前）,
//          noneBattle（バトルゾーンにない名前）, after（攻撃の後に出す）, f（攻撃クリーチャーの条件）, pay（{ civ, n } 支払って召喚）, text }
const CR = "クリーチャ[ーｰ―−\\-]";
export function zoneAtkLine(l0) {
  const l = String(l0 || "").normalize("NFKC").replace(/^\s*[■●]\s*/, "").trim();
  let m;
  if ((m = l.match(new RegExp(`^自分の${CR}が攻撃する時、この${CR}が自分の手札にあり、その攻撃がこのターン(\\d+)度目の${CR}による攻撃であれば、攻撃の後、このターン自分の《(.+?)》が出ていなければ、この${CR}を出してもよい。?$`))))
    return { zone: "hand", nth: +m[1], notEnt: m[2], after: true, text: l };
  if ((m = l.match(new RegExp(`^自分の${CR}が攻撃する時、この${CR}が自分の手札にあり、このターン自分がカードを(\\d+)枚以上引いていて、このターン自分の《(.+?)》が出ていなければ、この${CR}を出してもよい。?$`))))
    return { zone: "hand", draw: +m[1], notEnt: m[2], text: l };
  if ((m = l.match(new RegExp(`^自分の${CR}が攻撃する時、そのターン(\\d+)度目の${CR}の攻撃で、自分の《(.+?)》がなければ、この${CR}を自分のマナゾーンから出してもよい。?$`))))
    return { zone: "mana", nth: +m[1], noneBattle: m[2], text: l };
  if ((m = l.match(new RegExp(`^自分のコスト(\\d+)以上の進化${CR}が攻撃する時、この${CR}を\\[(.)(?:\\((\\d+)\\))?\\]支払って召喚してもよい。?$`))))
    return { zone: "hand", f: { min: +m[1], evo: true }, pay: { civ: m[2], n: m[3] ? +m[3] : 1 }, text: l };
  return null;
}
export function zoneAtkInfo(card) {
  if (!card || !card.e) return [];
  return String(card.e).split("\n").map(zoneAtkLine).filter(Boolean);
}
// 今の攻撃で誘発するか（s：盤面、h：手札かマナのカード、info：zoneAtkLine の結果、fit：攻撃クリーチャーがフィルタに合うか）
export function zoneAtkFires(s, h, info, fit) {
  if (!s || !s.z || !(s.z[info.zone] || []).includes(h)) return false;
  if (info.nth && (s.atkN || 0) !== info.nth) return false;
  if (info.draw && (s.drawT || 0) < info.draw) return false;
  if (info.notEnt && (s.entT || []).some((id) => s.cards[id] && s.cards[id].n === info.notEnt)) return false;
  if (info.noneBattle && (s.z.battle || []).some((id) => s.cards[id] && s.cards[id].n === info.noneBattle && s.cards[id].up !== false)) return false;
  if (info.f && !(fit && fit({ min: info.f.min, evo: true, type: "進化" }))) return false;
  return true;
}
