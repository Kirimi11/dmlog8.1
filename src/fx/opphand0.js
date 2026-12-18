// 担当 opphand0：相手の手札・マナ・墓地・山札・バトルゾーンの数の条件
// ①読み取り（condOppH0）：parseIf で読めず「手で確認」になっていた書き方を、相手の盤面で確かめる条件にする
//   「相手の墓地にクリーチャーが20体以上あれば」（暗黒の騎士ザガーン）「相手の墓地にクリーチャーが6体以上あれば」（黒龍王ダーク・ジオス）
//   「相手の山札が13枚以下なら」（刻解人形ジェニー・ジェーン）「相手の手札がなければ／あれば」
//   「相手のマナゾーンのカードが5枚以上」など
// ②数え方（oppZoneN）：対戦で届いた相手の盤面（oppSnap）から、そのゾーンの数を出す。
//   手札・山札は枚数（数）で届く。バトルゾーンの「クリーチャー」の数には、クリーチャーでないカード（nc：フィールド・オーラなど）を入れない。
//   一人回しでは相手の盤面がないので null（呼ぶ側は今までどおり「満たすものとして扱う」）。

const Z = { 墓地: "grave", マナゾーン: "mana", 手札: "hand", 山札: "deck" };

export function condOppH0(c) {
  const s = String(c || "");
  let x;
  // 「相手の手札がなければ」「相手の手札があれば」：1枚以上あるか
  if (/^相手の手札(?:が|に(?:カードが)?)?$/.test(s)) return { who: "opp", zone: "hand", n: 1, op: "以上" };
  // 「相手の手札が0枚」「相手の手札がちょうどN枚」などは今は読まない（カードにない）
  // 「相手の山札が13枚以下」
  if ((x = s.match(/^相手の山札(?:の枚数)?が(\d+)枚(以上|以下)$/))) return { oppZ: "deck", n: +x[1], op: x[2] };
  // 「相手のマナゾーン（墓地）のカードが5枚以上」「相手のマナゾーンにあるカードが5枚以上」
  if ((x = s.match(/^相手の(墓地|マナゾーン)(?:のカード|にあるカード)(?:の枚数)?が(\d+)枚(以上|以下)$/))) return { oppZ: Z[x[1]], n: +x[2], op: x[3] };
  // 「相手の墓地にクリーチャーが20体以上」「相手のマナゾーンに火のカードが3枚以上」
  if ((x = s.match(/^相手の(墓地|マナゾーン)に(?:ある)?(.+?)が(?:合計)?(\d+)(?:体|枚|つ)(以上|以下)$/)) && !/相手|自分/.test(x[2])) return { oppZ: Z[x[1]], w: x[2], n: +x[3], op: x[4] };
  // 「相手のバトルゾーンにクリーチャーが3体以上」
  if ((x = s.match(/^相手のバトルゾーンに(?:ある)?(?:(アンタップしている|タップしている))?クリーチャーが(\d+)体(以上|以下)$/)))
    return { oppZ: "battle", tapf: x[1] ? (/^アンタップ/.test(x[1]) ? "untapped" : "tapped") : null, n: +x[2], op: x[3] };
  return null;
}

// 相手の盤面のゾーンの中身（数える対象）。数で届くゾーン（手札・山札）は { n } を返す
export function oppZoneList(os, zone) {
  if (!os) return null;
  const v = os[zone];
  if (typeof v === "number") return { n: v };
  if (!Array.isArray(v)) return { list: [] };
  // バトルゾーンの「クリーチャー」：クリーチャーでないカード（nc）は数えない
  return { list: zone === "battle" ? v.filter((o) => o && !o.nc) : v };
}

// 相手のゾーンの数（フィルターなし）。一人回し（os なし）は null
export function oppZoneN(os, zone) {
  const r = oppZoneList(os, zone);
  if (!r) return null;
  return r.list ? r.list.length : Math.max(0, r.n | 0);
}

// 「以上」「以下」の比べ方
export function cmpN(v, op, n) {
  return op === "以下" ? v <= n : v >= n;
}
