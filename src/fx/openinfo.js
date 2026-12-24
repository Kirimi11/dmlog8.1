// 12-24：手札や山札の上を表向きにしてプレイする（対戦）
//  《光神龍スペル・デル・フィン》「相手は、手札を表向きにしてプレイする」→ 持ち主の相手の手札を、持ち主に見せる
//  《ラグーン・マーメイド》「各プレイヤーは、山札の上から1枚目を表向きにしてプレイする」→ どちらの山札の上も両方に見せる
const NK = (s) => String(s || "").normalize("NFKC");
export const OPEN_HAND = /(?:^|\n)\s*相手は、?手札を表向きにしてプレイする/;
export const OPEN_TOP = /(?:^|\n)\s*各プレイヤーは、?山札の上から1枚目を表向きにしてプレイする/;
const has = (cards, re) => (cards || []).some((c) => c && [c, ...(c.b || [])].some((f) => f && re.test(NK(f.e))));
// mine：自分のバトルゾーンの表向きのカード（封印なし）、opp：相手のバトルゾーンの表向きのカード
// → { hand：自分の手札を相手に見せる, top：自分の山札の上を見せる }
export function openInfo(mine, opp) {
  return { hand: has(opp, OPEN_HAND), top: has(mine, OPEN_TOP) || has(opp, OPEN_TOP) };
}
