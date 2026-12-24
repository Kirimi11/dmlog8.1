// 担当 handes3（2026-12-24）：CPU が「相手の手札を見て N枚まで選び、捨てさせる」で選ぶ枚数。
// ユーザー「CPU がダークマスターズのハンデスで1枚しかハンデスをしていなかったので、特に理由がない場合は最大枚数ハンデスした方が効率がいい」。
// 前は、相手の手札を見て選ぶ画面に CPU の決まった選び方がなく、ふつうの「決定（N）」の画面と同じに1枚選んだらすぐ決定していた。
// items：[{ d（クリックする物）, v（強さ。data-opick）, bad（捨てさせると相手が得をする：マッドネス・手札から捨てられた時など） }]（まだ選んでいないもの）
// lim：選べる最大の枚数、selN：もう選んだ枚数、upTo：「〜枚まで」（少なく選んでよい）
// → 次に選ぶ item か null（null なら決定する）。理由がなければ最大まで選ぶ。少なく止めるのは、残りが相手の得になるものだけの時（「まで」の時だけ）
export function handesNext(items, lim, selN, upTo) {
  const list = (items || []).slice().sort((a, b) => (b.v || 0) - (a.v || 0));
  if (selN >= lim || !list.length) return null;
  const good = list.filter((x) => !x.bad);
  if (good.length) return good[0];
  return upTo ? null : list[list.length - 1]; // 選ばないといけない：得をさせるもののうち、いちばん弱いもの
}

// 担当 handes3：同じ穴（自分のカードを選ぶ「N枚まで」）。前は1枚選んだらすぐ決定していた（「山札を見て2枚まで手札へ」で1枚だけ）。
// 自分が得をする行き先（手札・バトルゾーン・唱える・残す・アンタップ）なら、選べる限り最大まで選ぶ。損をする行き先（墓地・山札・マナなど）や
// 相手の効果で自分のカードを手放す時（forOpp）は、今までどおり少なく（1枚で決定）。
// x：手順（{ k, to, from, upTo, n, forOpp }）、dest：行き先（fx.dest があれば）、sel：もう選んだ数、cands：[{ v }]（まだ選んでいない候補）→ 次に選ぶ候補か null
export const PICK_GAIN = ["hand", "battle", "cast", "keep", "untap"];
export function pickMore(x, dest, sel, cands) {
  if (!x || x.k !== "pick" || !x.upTo || x.forOpp) return null;
  const to = String(dest || x.to || "");
  if (!PICK_GAIN.includes(to) || (x.from === "battle" && to === "hand")) return null;
  const lim = x.n >= 99 ? Infinity : x.n || 1;
  if (sel >= lim) return null;
  return (cands || []).filter((c) => (c.v || 0) > 0).sort((a, b) => b.v - a.v)[0] || null;
}
