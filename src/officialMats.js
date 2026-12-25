// 公式のラバーマット（https://dm.takaratomy.co.jp/product/supplies/ の「カード周辺商品」）を、カード画像と同じ読み込み方（/prodimg/）で使う。
// 画像はリポジトリに入れない。ここにあるのは番号と名前だけ。
// 全部やめる時：このファイルの OFF_MATS を空（[]）にすれば、一覧・自分の表示・相手の表示の全部から消える。
// 新しい商品：python3 tools/carddata/mats.py で一覧を作り直して、下に貼る
// [番号, 名前, [左右, 上下]]。最後の2つは、写真の四隅に残る白い角（マットの角の丸み）が出ないように、端から切る割合。0 は切らない（白い所がない）
export const OFF_MATS = [
  [169, "逆転こそが、カードゲームだ。モノクロver.", [0.012, 0.016]],
  [168, "ドギラゴン＆レッドゾーン", [0.012, 0.016]],
  [141, "ドラゴン娘になりたくないっ！ アオハル組ver.", [0, 0]],
  [132, "ドラゴン娘になりたくないっ！ Jack-Pot ver.", [0.012, 0.016]],
  [119, "ドラゴン娘になりたくないっ！", [0.022, 0.014]],
];
const byId = new Map(OFF_MATS.map(([n, label, cut]) => [`o${n}`, { id: `o${n}`, n, label, cut, src: `/prodimg/protect/${n}_o.jpg`, thumb: `/prodimg/protect/${n}.jpg` }]));
export const offMatList = [...byId.values()];
export const offMat = (id) => (typeof id === "string" && byId.get(id)) || null; // 知っている番号だけ
export const offCrop = ({ cut: [x, y] }) => (x || y ? [x, y, 1 - 2 * x, 1 - 2 * y] : null);
