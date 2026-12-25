// 12-25：唱え終わった呪文を墓地に置く時の、場のカードによる「墓地のかわりに〜」。置く時に、そのカードがバトルゾーンにいるかで決める（公式Q&A 42927・総合ルール 604.2・609.1）。
// 呪文自身の文（チャージャーなど）で行き先が決まっている時は、ここは使わない（公式Q&A 42365・総合ルール 609.8a）
const n = (c) => String((c && c.e) || "").normalize("NFKC");
const RULES = [
  { re: /自分の呪文を唱えた時、唱えた後で墓地に置くかわりにマナゾーンに置いてもよい/, to: "mana" }, // ブロッケン・ヴォーン
  { re: /(?:^|\n)自分の墓地から呪文を唱えた後、墓地のかわりに山札の下に置く/, to: "deck", bottom: true, on: (o) => o.from === "grave" }, // 龍素記号wD サイクルペディア
  { re: /(?:^|\n)自分が唱える呪文は「チャージャー」を得る/, to: "mana" }, // 龍素記号Cg ダイシャリン
  { re: /S・トリガーを使って自分の呪文を唱えたとき、その呪文を墓地に置くかわりに自分の手札に戻す/, to: "hand", on: (o) => o.strig }, // 超神龍バイラス・ゲイル
  { re: /自分の手札から呪文を唱えた(?:時、唱えた後で|後、)墓地に置くかわりに、?このクリーチャーの下に置いてもよい/, to: "under", on: (o) => o.from === "hand" }, // 不夜城艦 クランヴィア・氷牙要塞クランヴィアV世
  { re: /(?:^|\n)自分の魔導具呪文を唱えた後、墓地のかわりにこのフィールドの下に置いて、カードを1枚引いてもよい/, to: "under", draw: true, on: (o) => o.madogu }, // 卍 新世壊 卍
];
// field: [{ id, n, c }] いま働いている自分の場のカード、o: { from：唱え始めたゾーン, strig, madogu } → 行き先の候補（同じ行き先は1つ）。空なら墓地
export function castDests(field, o) {
  const out = [];
  for (const r of RULES) {
    if (r.on && !r.on(o)) continue;
    for (const f of field) if (r.re.test(n(f.c)) && !out.some((x) => x.to === r.to && (r.to !== "under" || x.host === f.id))) out.push({ to: r.to, ...(r.bottom ? { bottom: true } : {}), ...(r.to === "under" ? { host: f.id } : {}), ...(r.draw ? { draw: true } : {}), by: f.n });
  }
  return out;
}
export const castDestLabel = (d) => (d.to === "deck" ? "山札の下" : d.to === "mana" ? "マナゾーン" : d.to === "hand" ? "手札" : `《${d.by}》の下`);
