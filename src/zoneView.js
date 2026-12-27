// 12-25：場・手札・マナ・墓地・シールド・超次元を1つの窓で見る（ZoneView.jsx）時の中身。見せてよい物だけを並べる：
// 相手の裏向きのカードの名前は、送られてきていても出さない。自分のシールドの裏向きも出さない
export const ZONES = [["battle", "場", "#c2413a"], ["hand", "手札", "#4a6fd0"], ["mana", "マナ", "#d0822a"], ["grave", "墓地", "#8b4fd6"], ["shield", "シールド", "#2f93c4"], ["hyper", "超次元", "#c2553a"], ["dt", "山札の上", "#4a8f6a"]];
export const ownZone = (st, k) => (st.z[k] || []).map((id, i) => {
  const c = st.cards[id], up = c.up !== false && !!c.c;
  return { k: String(id), id, i, tap: !!c.tap, under: (c.under || []).length, ...(up ? { c: c.c, n: c.n, img: c.art } : {}) };
});
const nameOf = (x) => (typeof x === "string" ? x : x && x.n) || null;
export const oppZone = (o, k, oppCard, handN) => {
  const back = (n) => Array.from({ length: Math.max(0, n || 0) }, (_, i) => ({ k: `${k}${i}`, i }));
  if (k === "hand") return o.ho ? o.ho.map((n, i) => ({ k: `h${i}`, i, n, c: oppCard(n) })) : back(handN);
  if (k === "hyper") return back(o.hz);
  return (o[k] || []).map((x, i) => {
    const n = nameOf(x), hid = !n || (x && typeof x === "object" && (x.dn || (k === "battle" && x.sl)));
    return { k: `${k}${i}`, i, tap: !!(x && x.tap), ...(k === "shield" ? { under: ((o.sb || [])[i] || 0) } : {}), ...(hid ? {} : { n, c: oppCard(n), img: x && x.art }) };
  });
};
// 切り替えの札。空でも出すが、超次元と山札の上は、ある時だけ
export const zoneTabs = (cnt) => ZONES.filter(([k]) => (k !== "hyper" && k !== "dt") || cnt[k] > 0).map(([k, l, col]) => ({ k, l, col, n: cnt[k] || 0 }));
// 相手が今していること（12-25）：相手の画面から送られる短い印を字にする。カードの名前や、S・トリガーがあるかどうかは送らない
export const DOING = { shield: "シールドを選んでいます", brk: "ブレイクされたシールドを見ています", atk: "攻撃のしかたを選んでいます", def: "攻撃を受けるか選んでいます", fx: "効果を処理しています", pay: "コストに使うマナを選んでいます", think: "考え中" };
export const doingOf = ({ trig, fx, tell, payM, oppAtk, atk, oppSh }) => (trig ? "brk" : payM ? "pay" : fx ? (tell ? `fx|${tell}` : "fx") /* 12-26：| の後ろは「どのカードの分か」 */ : oppAtk ? "def" : atk ? (atk.target === "player" && oppSh > 0 ? "shield" : "atk") : "");
// マナを置いていない自分の番か（置き忘れの光）
export const canCharge = ({ my, turn, ended, hand, done, busy, atkN }) => !!my && turn > 0 && !ended && hand > 0 && !done && !busy && !atkN;
