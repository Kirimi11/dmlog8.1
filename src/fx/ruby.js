// カード名を見る時は、ルビ（ふりがな）も見る（公式Q&A 48124・40784・42474・44103・31740）
// カードのデータにルビがないので、Q&Aではっきりしている名前だけをここに書く
const RUBY = { "BOLSHA9-銅鑼-5": "ボルシャック", 超竜Bクリムゾン: "ボルメテウス", "Napo獅子-Vi無粋": "レオ", ドンジャングルS7: "トロン", 英知と追撃の宝剣: "エターナル・ソード", 魂と記憶の盾: "エターナル・ガード" }; // 33227
const nk = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
const MAP = new Map(Object.entries(RUBY).map(([k, v]) => [nk(k), v]));
export function rubyOf(n) {
  const k = nk(n);
  return MAP.get(k) || (/罠$/.test(k) ? "トラップ" : "");
}
// 名前 n に w が（ルビも含めて）入っているか
export function nameHas(n, w) {
  return !!w && (String(n || "").includes(w) || nk(n).includes(nk(w)) || k2(n).includes(nk(w)));
}
const k2 = (n) => nk(rubyOf(n));
