// 公式のラバーマット（https://dm.takaratomy.co.jp/product/supplies/ の「カード周辺商品」）を、カード画像と同じ読み込み方（/prodimg/）で使う。
// 画像はリポジトリに入れない。ここにあるのは番号と名前だけ。
// 全部やめる時：このファイルの OFF_MATS と EVENT_MATS を空（[]）にすれば、一覧・自分の表示・相手の表示の全部から消える。
// 新しい商品：python3 tools/carddata/mats.py で一覧を作り直して、下に貼る
// [番号, 名前, [左右, 上下]]。最後の2つは、写真の四隅に残る白い角（マットの角の丸み）が出ないように、端から切る割合。0 は切らない（白い所がない）
export const OFF_MATS = [
  [169, "逆転こそが、カードゲームだ。モノクロver.", [0.012, 0.016]],
  [168, "ドギラゴン＆レッドゾーン", [0.012, 0.016]],
  [141, "ドラゴン娘になりたくないっ！ アオハル組ver.", [0, 0]],
  [132, "ドラゴン娘になりたくないっ！ Jack-Pot ver.", [0.012, 0.016]],
];
// 大会の賞品などの、実物のあるマット（番号・組・名前・絵の所 [左, 上, 幅, 高さ]）。画像は、それぞれのサイトの決まった1枚だけを /matimg/番号.jpg で読む
// 読み込み先の住所は vercel.json の rewrites に1枚ずつ書く（まとめて通す形にはしない。手元の vite も同じ所を読む）。足す時は、ここと vercel.json の両方に1行ずつ
// 絵に「SAMPLE」の文字が入った物は、消したり切り取りで避けたりしない。住所と番号の表：共有の reports/mats-list.md
export const EVENT_MATS = [
  // このページの画像は、期が変わると同じ住所のまま次の絵に変わる
  ["dmp-top", "DMPランキング", "全国TOP100", [0.0187, 0.0315, 0.9635, 0.94]],
  ["gp231a", "グランプリ", "GP2023-1st 流星のガイアッシュ・カイザー", [0.003, 0.005, 0.994, 0.99]],
  ["gp231b", "グランプリ", "GP2023-1st キユリのASMラジオ", [0.003, 0.005, 0.994, 0.99]],
  ["gp231c", "グランプリ", "GP2023-1st ヘブンズ・ゲート", [0.003, 0.005, 0.994, 0.99]],
  // セットの写真なので、左下の箱が重ならない上の所だけ
  ["cs9a", "超CS", "超CSⅨ ウルの天宝", [0.0225, 0.037, 0.583, 0.392]],
];
const all = [
  ...OFF_MATS.map(([n, label, [x, y]]) => ({ id: `o${n}`, group: "公式の商品", label, crop: x || y ? [x, y, 1 - 2 * x, 1 - 2 * y] : null, src: `/prodimg/protect/${n}_o.jpg`, thumb: `/prodimg/protect/${n}.jpg` })),
  ...EVENT_MATS.map(([k, group, label, crop]) => ({ id: `e-${k}`, group, label, crop, src: `/matimg/${k}.jpg`, thumb: `/matimg/${k}.jpg` })),
];
const byId = new Map(all.map((o) => [o.id, o]));
export const offMatList = all;
export const offMat = (id) => (typeof id === "string" && byId.get(id)) || null; // 知っている番号だけ
