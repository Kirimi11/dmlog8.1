// 逆転龍神ループ（2026-12-25）。カードの文と本物の処理で確かめた手順（docs/reports/loop-more.md）。CPUが選ぶ所だけを決める（処理は本物のまま）。
// 部品：《逆転龍神ヘヴィ・ウィン・メタル》（自分のクリーチャーが破壊された時、シールドを1つブレイクしてもよい＝自分のシールドでもよい）、
//   《月を閉じ込めたヒバナ》（破壊された時、墓地のカード1枚を表向きのシールドに）、《宝魂剣と獄門盾の決断》（パワー5000以上がいればS・トリガー）
// 1周：宝魂剣（①墓地のヒバナを出す ②バトルさせてヒバナを破壊）→ ヒバナで宝魂剣をシールドへ → ヘヴィ・ウィン・メタルでその宝魂剣をブレイク → S・トリガーでまた唱える
// 1周ごとに余るブレイクで相手のシールドを減らす：
//   ・ヘヴィ・ウィン・メタルが2体なら、2体目の分がいつも余る
//   ・1体でも、ヒバナ2体どうしをバトルさせれば破壊が2回。《ブラック・エクスプロード》（置かれた時・離れた時に墓地からヒバナを出す）を1周ごとに置く／離すと、2周に1回余る
export const GY = { hwm: "逆転龍神ヘヴィ・ウィン・メタル", hib: "月を閉じ込めたヒバナ", ken: "宝魂剣と獄門盾の決断", be: "覇王の前線基地 ブラック・エクスプロード" };
export const gyDeck = (names) => { const s = new Set(names || []); return Object.values(GY).every((n) => s.has(n)); };
const cnt = (l, n) => (l || []).filter((x) => x === n).length;
// st：{ hand, grave, up（表向きの自分のシールド）, battle：名前の配列、osh：相手のシールドの数、canAtk：とどめに行けるヘヴィ・ウィン・メタルがいるか }
// 相手のシールドを減らし切れる形か。st.deck：自分の山札の枚数
//   ヘヴィ・ウィン・メタル2体とヒバナ／1体なら、場のヒバナ＋もう1枚のヒバナ（ブラック・エクスプロードがまだなら、回しながら山札を3枚ずつ墓地に置いて探す）／残り2つまでなら1枚で足りる
const DIG = 12; // 探すために山札を落としてよい残り枚数
export function gyReady(st) {
  const w = cnt(st.battle, GY.hwm), hb = cnt(st.battle, GY.hib), hg = cnt(st.grave, GY.hib) + cnt(st.hand, GY.hib), e = cnt(st.grave, GY.be) + cnt(st.up, GY.be);
  if (!cnt(st.hand, GY.ken) || !w) return false;
  if (!st.canAtk && !e && !(hb && hb + hg >= 2 && (st.deck || 0) >= DIG + 6)) return false; // とどめに行けない
  if ((st.osh || 0) <= 2 && st.canAtk && !st.blk) return true; // 割り切って、そのまま攻撃が通る（相手にブロッカーがいない）
  if (!(hb + hg)) return false;
  return w >= 2 || (hb >= 1 && hb + hg >= 2 && (e >= 1 || (st.deck || 0) >= DIG + 6));
}
// 攻撃から始める形：宝魂剣が墓地にあり、ヒバナが2体（ヘヴィ・ウィン・メタルが2体なら1体）いれば、ヘヴィ・ウィン・メタルの「攻撃する時、自分の他のクリーチャーを1体破壊してもよい」で
// ヒバナを破壊 → 宝魂剣をシールドへ → ブレイク → S・トリガーで1周目に入れる。相手のシールドがなくなったあと、その攻撃がそのままとどめになる
export const GY_ATK = "attack";
const gyAtk = (st) => {
  const w = cnt(st.battle, GY.hwm), hb = cnt(st.battle, GY.hib), e = cnt(st.grave, GY.be) + cnt(st.up, GY.be);
  return !!st.canAtk && w > 0 && cnt(st.grave, GY.ken) > 0 && (w >= 2 ? hb >= 1 : hb >= 2 && (e >= 1 || (st.deck || 0) >= DIG + 6));
};
// このターンのマナで何を使えば始められるか：最初に使うカードの名前（そのまま始められるなら宝魂剣、攻撃から始めるなら GY_ATK）、そろわなければ null
const COST = { [GY.hwm]: 5, [GY.hib]: 3, [GY.ken]: 3, [GY.be]: 4 };
const take = (l, n) => { const r = (l || []).slice(); r.splice(r.indexOf(n), 1); return r; };
const raise = (s, hand) => (cnt(s.grave, GY.hib) ? { ...s, grave: take(s.grave, GY.hib), battle: [...s.battle, GY.hib] } : hand && cnt(s.hand, GY.hib) ? { ...s, hand: take(s.hand, GY.hib), battle: [...s.battle, GY.hib] } : s);
export function gyPlan(st, mana, depth = 0) {
  if (st.atkOk !== false && gyAtk(st)) return GY_ATK;
  if (mana >= 3 && gyReady(st)) return GY.ken;
  if (depth > 2) return null;
  for (const n of [GY.hib, GY.ken, GY.be, GY.hwm]) {
    if (!cnt(st.hand, n) || mana < COST[n]) continue;
    let t = { ...st, hand: take(st.hand, n) };
    if (n === GY.hib || n === GY.hwm) t = { ...t, battle: [...t.battle, n] };
    else if (n === GY.be) t = raise({ ...t, up: [...(t.up || []), n] });
    else { if (!cnt(t.battle, GY.hwm) || cnt(st.grave, GY.hib) + cnt(st.hand, GY.hib) < 1) continue; t = raise(raise({ ...t, grave: [...t.grave, n] }, 1), 1); }
    if (gyPlan(t, mana - COST[n], depth + 1)) return n;
  }
  return null;
}
// 効果の順番：ヒバナ → ブラック・エクスプロード → 宝魂剣 → ヘヴィ・ウィン・メタル
// 1体の時の周：ヒバナで宝魂剣を置いたら、先にブラック・エクスプロードをブレイクする（墓地に置かれてヒバナが戻る）→ 2体目のヒバナでまた置く（もう1体戻る）→ 宝魂剣をブレイク
export const gyOrder = (n) => (n === GY.hib ? 0 : n === GY.be ? 1 : n === GY.ken ? 2 : n === GY.hwm ? 3 : 4);
export function gyNext(st, wait) {
  if (cnt(wait, GY.be) && cnt(st.grave, GY.hib)) return GY.be;
  if (cnt(wait, GY.hib) && cnt(wait, GY.hwm) >= 2 && beFirst({ ...st, hibW: cnt(wait, GY.hib), left: cnt(wait, GY.hwm) - 1 })) return GY.hwm;
  return (wait || []).slice().sort((x, y) => gyOrder(x) - gyOrder(y))[0] || null;
}
// ブラック・エクスプロードの「各ターンに1度、自分の他のシールドを1つブレイクしてもよい（→自分のクリーチャー1体にスピードアタッカー）」でブレイクするカード：
// 宝魂剣があればそれ（1周分が得になる）。なければ、とどめに行けるようになる時だけ、ほかのシールド（null＝何でもよい）。false＝使わない
// st.sick：出したばかりで、スピードアタッカーがあれば攻撃できるヘヴィ・ウィン・メタルがいる。st.fin：今すぐ攻撃できるクリーチャーがいる
export function gyCastle(st) {
  const other = () => (st.up || []).find((n) => ![GY.ken, GY.be].includes(n)) || null;
  if ((st.osh || 0) <= 0) return st.fin ? false : other(); // 相手のシールドがなくなったら、だれでもよいので攻撃できるようにする（G・ストライクで止められた時など）
  if (cnt(st.up, GY.ken)) return GY.ken;
  return st.canAtk || !st.sick ? false : other();
}
const beFirst = (st) => cnt(st.battle, GY.hwm) < 2 && st.hibW > 0 && st.left > 0 && cnt(st.up, GY.ken) > 0 && cnt(st.up, GY.be) > 0;
// 宝魂剣の「2回選ぶ」：[選ぶ番号]（0＝コスト3以下を出す・1＝バトル・2＝相手のシールドをブレイク）
export function gyModes(st) {
  const w = cnt(st.battle, GY.hwm), hb = cnt(st.battle, GY.hib), hg = cnt(st.grave, GY.hib) + cnt(st.hand, GY.hib);
  if ((st.osh || 0) <= 0) return st.fin || st.stall || !w ? [0, 0] : hg ? [0, 1] : [1, 0]; // 攻撃できるクリーチャーがいなければ、もう1周
  // 残り2つまでなら、この1枚で割り切れる。ただし回し続けられる形なら回す（最後のシールドのG・ストライクなどで止められても、もう1周して別のクリーチャーで攻撃できる）
  const on = w >= 2 ? hb + hg >= 1 : hb + hg >= 2 && cnt(st.up, GY.be) + cnt(st.grave, GY.be) > 0;
  if (!w || st.stall || (st.osh <= 2 && !on)) return [2, 2];
  if (st.prep) return [0, 0]; // 始める前の1枚：ヒバナを2体出す
  if (hg) return [0, 1];
  if (hb >= 2 && st.blk && w) return [1, 1]; // ヒバナどうしのバトルのあと、ヘヴィ・ウィン・メタルで相手のブロッカーを倒す
  if (hb) return [1, 2];
  return [2, 2];
}
// 2回目のバトルか（ヒバナどうしのバトルのあと。相手のブロッカーとバトルする）
// ヒバナが場にいなくなった時（出た後に相手の能力で離れたなど）も、ヘヴィ・ウィン・メタルどうしをバトルさせないよう相手を選ぶ。st.foes：相手のクリーチャーの数
export const gyFoe = (st) => (!!st.blk && st.hibW > 0) || (!!(st.foes || st.blk) && !cnt(st.battle, GY.hib));
// バトルさせる2体：ヒバナどうし（2回破壊される）、なければヒバナとヘヴィ・ウィン・メタル
// （ブラック・エクスプロードがまだ見えていなければ、ヒバナを1体残す＝宝魂剣がシールドを離れるたびに山札の上から3枚を墓地に置いて探せる）
export const gyFight = (st) => (cnt(st.battle, GY.hib) >= 2 && (cnt(st.battle, GY.hwm) > 1 || cnt(st.grave, GY.be) + cnt(st.up, GY.be) || (st.deck || 0) < DIG) ? [GY.hib, GY.hib] : [GY.hib, GY.hwm]);
// ヒバナの「山札の上から3枚を墓地に置いてもよい」：まだ部品を探している時だけ
export const gyMill = (st) => cnt(st.battle, GY.hwm) < 2 && !(cnt(st.grave, GY.be) + cnt(st.up, GY.be)) && (st.deck || 0) >= 5; // 決めるターンなので、3枚落としても次に引ける枚数まで
// ヒバナでシールドに置くカード：先に宝魂剣、次にブラック・エクスプロード（置くとヒバナが戻る）、あとは増やしても困らない物
export function gyPut(st) {
  if (cnt(st.grave, GY.ken) && !cnt(st.up, GY.ken)) return GY.ken;
  if (cnt(st.grave, GY.be) && !cnt(st.up, GY.be)) return GY.be;
  return (st.grave || []).find((n) => ![GY.hib, GY.hwm, GY.ken].includes(n)) || (cnt(st.grave, GY.ken) ? GY.ken : null);
}
// ヘヴィ・ウィン・メタルのブレイク：{ side:"own", n } か { side:"opp" } か null。st.left：このあとに残っているヘヴィ・ウィン・メタルの分
// 最後の1回で宝魂剣をブレイクしてもう1周。その前の分は、ヒバナが場にいなければブラック・エクスプロード（離れるとヒバナが戻る）、いれば相手のシールド
export function gyBreak(st) {
  if ((st.osh || 0) <= 0) { // もう攻撃するだけ。攻撃できるクリーチャーがいなければ、もう1周してブラック・エクスプロードを置き直す（スピードアタッカーを与える）
    if (st.fin || st.stall) return null;
    if (beFirst(st) || (st.left > 0 && cnt(st.up, GY.be) && cnt(st.grave, GY.hib))) return { side: "own", n: GY.be };
    return !st.left && cnt(st.up, GY.ken) && cnt(st.up, GY.be) + cnt(st.grave, GY.be) ? { side: "own", n: GY.ken } : null;
  }
  if (!cnt(st.up, GY.ken)) return { side: "opp" };
  if (!st.left) return { side: "own", n: GY.ken };
  if (beFirst(st)) return { side: "own", n: GY.be };
  if (cnt(st.battle, GY.hwm) < 2 && !cnt(st.battle, GY.hib) && cnt(st.up, GY.be) && cnt(st.grave, GY.hib)) return { side: "own", n: GY.be };
  return { side: "opp" };
}
// このカードがどれくらい欲しいか（墓地・手札・山札から選ぶ時）と、手放してはいけないか（マナに置く・捨てる時）
export function gyWant(st, n) {
  const w = cnt(st.battle, GY.hwm), all = [...(st.hand || []), ...(st.battle || [])];
  if (n === GY.hwm) return w ? 2 : 3;
  if (n === GY.ken) return cnt(st.hand, GY.ken) ? 1 : 3;
  if (n === GY.hib) return cnt([...all, ...(st.grave || [])], GY.hib) < 2 ? 2 : 0;
  return 0;
}
// to：マナ・墓地。ヒバナとブラック・エクスプロードは墓地で使えるので、捨てるのはよい
export function gyHold(st, n, to) {
  if (n === GY.ken) return cnt(st.hand, GY.ken) <= 1;
  if (n === GY.hwm) return cnt(st.hand, GY.hwm) + cnt(st.battle, GY.hwm) + cnt(st.grave, GY.hwm) <= 2 && to === "mana";
  if (n === GY.hib) return to === "mana" && cnt(st.hand, GY.hib) + cnt(st.battle, GY.hib) + cnt(st.grave, GY.hib) <= 2;
  return false;
}
// 測って入れなかったもの（docs/reports/loop-more.md）：ヘヴィ・ウィン・メタルを先に場に出す（場に出る試合は61→85回に増えたが勝ちは増えない）・部品を残さない・そろう直前だけ残す
