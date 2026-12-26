// 12-26：宣言の画面（ユーザー「宣言の必要な効果はアタックするタイミングでまとめて宣言し、そのあと処理する順を決める」）
// 侵略・革命チェンジ・アタック・チャンス・D・D・D・ニンジャ・ストライク類・鬼エンド・逆転撃・革命0トリガー・無月の門など、手札などから使う能力を1つの形で扱う。
//   宣言の時に見るもの：誘発の条件だけ（侵略・革命チェンジは攻撃しているクリーチャーの種族・文明・コスト・パワー。公式Q&A 46398・48946）
//   処理の時に見るもの：使うための条件（マナの枚数・シールドの数・マナの文明など。41804・41650・45270・47948）
// 宣言した物は、手順 atkdecl を1つ持つ効果（DECL_FX）か、もとからある効果（鬼エンドなど）として待機に入り、順番は待機の一覧で選ぶ
export const DCL = { invade: "侵略", change: "革命チェンジ", chance: "アタック・チャンス", ddd: "D・D・D", ninja: "ニンジャ・ストライク", nchange: "ニンジャ・チェンジ", ninjaK: "ニンジャ・K", oni: "鬼エンド", gyaku: "逆転撃", rev0: "革命0トリガー", mg: "無月の門", hand: "手札の能力", oalt: "手札の能力" };
export const dcName = (x) => (x.kind === "ninja" && x.a && x.a.ura ? "ウラ・ニンジャ・ストライク" : DCL[x.kind] || "能力");
// 何が起きるか（1行）
export const dcDo = (x, sp) => {
  const a = x.a || {}, civ = a.civs && a.civs.length ? `・マナゾーンに${a.civs.join(a.anyCiv ? "か" : "と")}文明` : "";
  switch (x.kind) {
    case "invade": return `攻撃しているクリーチャーの上に重ねる${a.cond ? `（${a.cond}）` : ""}`;
    case "change": return `攻撃しているクリーチャーと入れ替える${a.cond ? `（${a.cond}）` : ""}`;
    case "chance": return `コストを支払わずに唱える${a.cond ? `（${a.cond}）` : ""}`;
    case "ddd": return `${a.alt ? "代わりのコスト" : `${(a.civs || []).join("/")}(${x.cost != null ? x.cost : a.n})`}を支払って${sp ? "唱える" : "召喚する"}`;
    case "ninja": return `マナ${a.n}枚以上${civ}で、コストを支払わずに召喚する`;
    case "nchange": return `マナ${a.n}枚以上で、コスト${a.n}以上のメカかシノビと入れ替える`;
    case "ninjaK": return `マナ${a.n}枚以上で、コスト${a.n}以上のメカかシノビを手札に戻して唱える`;
    case "gyaku": return `いまは支払わずに唱え、次の自分のターンのはじめに${(a.civs || []).join("/")}(${a.n})を支払う`;
    default: return "";
  }
};
// 待機中の、宣言した効果か
export const dcOf = (e) => (e && e.kind === "atkdecl" && e.steps && e.steps[0] && e.steps[0].k === "atkdecl" && e.steps[0].kind !== "jswap" ? e.steps[0] : null);
// 記録の字（strigOrder の declText に渡す { 種類: [カードの名前] }）
export const dcGroup = (items, name) => { const g = {}; for (const i of items) { const k = i.kind === "oalt" ? "hand" : i.kind; (g[k] = g[k] || []).push(name(i.h)); } return g; };
