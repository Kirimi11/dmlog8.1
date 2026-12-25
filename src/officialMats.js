// 公式のラバーマット（https://dm.takaratomy.co.jp/product/supplies/ の「カード周辺商品」）を、カード画像と同じ読み込み方（/prodimg/）で使う。
// 画像はリポジトリに入れない。ここにあるのは番号と名前だけ。
// 全部やめる時：このファイルの OFF_MATS を空（[]）にすれば、一覧・自分の表示・相手の表示の全部から消える。
// 新しい商品：python3 tools/carddata/mats.py で一覧を作り直して、下に貼る
export const OFF_MATS = [
  [169, "逆転こそが、カードゲームだ。モノクロver."],
  [168, "ドギラゴン＆レッドゾーン"],
  [141, "ドラゴン娘になりたくないっ！ アオハル組ver."],
  [132, "ドラゴン娘になりたくないっ！ Jack-Pot ver."],
  [119, "ドラゴン娘になりたくないっ！"],
];
// 写真の中の、マットの絵の所 [左, 上, 幅, 高さ]（0〜1）。どれも真上からの絵で、角の丸みの分だけ少し内側を使う。違う物は番号ごとに書く
const CROP = [0.012, 0.016, 0.976, 0.968], CROP_BY = {};
const byId = new Map(OFF_MATS.map(([n, label]) => [`o${n}`, { id: `o${n}`, n, label, src: `/prodimg/protect/${n}_o.jpg`, thumb: `/prodimg/protect/${n}.jpg` }]));
export const offMatList = [...byId.values()];
export const offMat = (id) => (typeof id === "string" && byId.get(id)) || null; // 知っている番号だけ
export const offCrop = (o) => CROP_BY[o.n] || CROP;
