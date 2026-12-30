// CPUのループの「導入」（2026-12-24。cpuFlags().intro の時だけ）。
// ループの手順を回すだけでなく、最初のターンから「あと何が足りないか」を数えて、置く・探す・残すを決め、そろった番に必ず始める。
// 手順の確かなループだけ（ユーザーの証明＝src/cpuLoopKit.js の KIT2）。部品と条件はデータで持つ。
//
// 創世竜ループの導入：前のCPUは「マナ10枚＋全部の部品」を待っていて、始める前に負けていた（44試合で0回）。
// 創世竜が2体いればタマシードのコストは1（3・5からの−2が2つ、最低1）。スコーピオン（1・マナを4枚アンタップ）＋アトランティス（1・
// 創世竜の下のカードをぜんぶ手札へ）で1周ごとにアンタップのマナが2枚増える（ユーザーの証明の周）。
// 同じ周にタマシードを1枚足して同じ創世竜の下へ置けば、それも手札へ戻る：
//   パーリ騎士の心絵（シンカパワー：山札の上から2枚をマナへ、マナから1枚を手札へ）＝1周でマナ+1、足りない部品をマナから拾える
//   ジャスミンの地版（出た時：山札の上から1枚をマナへ）＝1周でマナ+1／グレートブルーの海幻（出た時：上から3枚を見て、部品を手札へ）
// なので、マナ4枚から始めて、残りの部品とマナ10枚はループの中でそろえる。
import { KIT2 } from "./cpuLoopKit.js";

export const JAS = "ジャスミンの地版";
export const EM = "エメラルの海幻"; // 出た時1枚引く・シンカパワー：手札1枚をシールドへ、シールド1つを手札へ（シールドにある部品を取り出せる）
// parts：導入に要る部品（need 枚。zone：どこにあれば使えるか）。any はどれか1つ
export const INTROS = [
  { id: "sousei", name: "創世竜ループ", key: KIT2.host, mana: 4,
    parts: [
      { n: KIT2.host, need: 2, zone: ["battle", "hand"] },
      { n: KIT2.untap, need: 1, zone: ["hand", "mana"] },
      { n: KIT2.bounce, need: 1, zone: ["hand", "mana"] },
      { any: [KIT2.pearl, JAS, KIT2.blue], need: 1, zone: ["hand", "under", "mana"] }, // under：創世竜の下（1周目で手札へ戻る）
    ], manaMax: 2 /* 創世竜1体につき各ターン1つ：マナから使える部品は2つまで */ },
  // ジョーカーズの大きなターン（ブランド→旅路→メラベンチャー）も同じ形で測ったが、部品を残すほど勝ちが減ったので入れない（docs/reports/loop-intro.md）
];
export const introOf = (names) => { const s = new Set(names || []); return INTROS.find((d) => s.has(d.key) && d.parts.every((p) => (p.any || [p.n]).some((n) => s.has(n)))) || null; };

// 今の盤面から、足りない部品。st：{ hand, mana, battle：名前の配列 } → { miss:[{ n か any, k }], n：足りない枚数の合計, mana：足りないマナ }
export function introNeed(d, st) {
  const cnt = (p) => p.zone.reduce((t, z) => t + (st[z] || []).filter((n) => (p.any || [p.n]).includes(n)).length, 0);
  const miss = d.parts.map((p) => ({ n: p.n, any: p.any, k: Math.max(0, p.need - cnt(p)) })).filter((x) => x.k > 0);
  // 部品がぜんぶマナにあると、マナから使える数をこえる：1つは手札に要る
  if (d.manaMax && !miss.some((x) => x.n !== d.key)) {
    const only = d.parts.filter((p) => p.zone.includes("mana") && !p.zone.some((z) => z !== "mana" && (st[z] || []).some((n) => (p.any || [p.n]).includes(n)))).length;
    if (only > d.manaMax) miss.push({ any: d.parts.filter((p) => p.any).flatMap((p) => p.any), k: 1 });
  }
  return { miss, n: miss.reduce((t, x) => t + x.k, 0), mana: Math.max(0, d.mana - (st.mana || []).length) };
}
// このカードがどれくらい欲しいか（探す・拾う・捨てる・マナに置く時に使う）。0＝とくに要らない
export function introWant(d, st, n) {
  const q = introNeed(d, st);
  const m = q.miss.find((x) => x.n === n || (x.any && x.any.includes(n)));
  if (!m) return 0;
  return m.n ? (n === d.key ? 3 : 2.5) : 1.5;
}
// 今持っているこのカードを手放すと部品が足りなくなるか（マナで使える部品をマナに置くのは手放すに入れない）
export function introHold(d, st, n, to = "grave") {
  if (!d.parts.some((x) => (x.any || [x.n]).includes(n)) || !(st.hand || []).includes(n)) return false;
  const h = st.hand.slice();
  h.splice(h.indexOf(n), 1);
  return introNeed(d, { ...st, hand: h, [to]: [...(st[to] || []), n] }).n > introNeed(d, st).n;
}
// 足す部品だけない時：スコーピオン＋アトランティスで何度もマナを起こしながら、手札の「引く・探す」カードを使って探す（使う順）
export const DIGS = [KIT2.host, "地龍神の魔陣", "宇宙妖精エリンギ", "切札混成 光隼 蒼斬丸"];
// 導入を始めてよいか：全部ある、か、足りないのが「足す部品」だけで探すカードが手札にある
export function introReady(d, st) {
  const q = introNeed(d, st);
  return !q.n || (q.n === 1 && !!q.miss[0].any && (st.mana || []).length >= 7 && st.hand.some((n) => DIGS.slice(1).includes(n) || (n === d.key && st.hand.filter((x) => x === n).length + (st.battle || []).filter((x) => x === n).length > 2)));
}

// 導入の周：部品がそろったら（マナ4枚から）、マナと残りの部品をそろえる。kit2Next と同じ形の盤面を受け取る。
// st：kit2Next の盤面＋ manaOk(id)：マナからそのタマシードを実行できるか（創世竜1体につき各ターン1つ）
// → { id, n, from, why:"feed"|"untap"|"bounce", host } / null（始められない・もう十分）
const FEED = [KIT2.pearl, KIT2.blue, JAS, EM];
export const FEED_KEEP = 8; // マナを増やすだけの時、自分の山札はこれより減らさない
export const NEED_MANA = 10; // スパーク8＋スコーピオン1＋アトランティス1（1周の最後はアトランティスの1枚だけタップ）
export const SEEK_KEEP = 5; // 見えていない部品を探す時
export function introNext(st) {
  const { b = [], hand = [], m = [], deck = [], grave = [], cost = {}, manaOk = () => true, left = 2, kit: k = {} } = st;
  const C = (n) => cost[n] ?? 1;
  const hosts = b.filter((x) => x.n === KIT2.host && x.up !== false);
  if (hosts.length < 2 || C(KIT2.untap) + C(KIT2.bounce) >= 4) return null;
  if ((k.acts || 0) > 240) return { stop: "acts" };
  const src = (n) => { const h = hand.find((x) => x.n === n); if (h) return { ...h, from: "hand" }; const x = m.filter((y) => y.n === n && manaOk(y.id)).sort((a, c) => (c.tap ? 1 : 0) - (a.tap ? 1 : 0))[0]; return x ? { ...x, from: "mana" } : null; };
  const free = m.filter((x) => !x.tap);
  const has = (h) => (h.under || []).some((n) => FEED.includes(n));
  const host = hosts.find((h) => String(h.id) === String(k.rhost)) || hosts.slice().sort((a, c) => (has(c) ? 1 : 0) - (has(a) ? 1 : 0) || (a.under || []).length - (c.under || []).length)[0];
  const under = host.under || [];
  const sc = src(KIT2.untap), at = src(KIT2.bounce);
  const go = (x, why) => ({ id: x.id, n: x.n, from: x.from, why, host: host.id, ramp: 1, aim: "none" });
  const pays = (x, civ) => free.length - (x.from === "mana" && !x.tap ? 1 : 0) >= C(x.n) && free.some((y) => y.id !== x.id && (y.civ || []).includes(civ));
  if (!k.rmid && hosts.some((h) => (h.under || []).includes(KIT2.untap))) return null; // ふつうの手順（kit2Next）の周の途中
  if (under.includes(KIT2.untap)) return at ? (pays(at, "水") ? go(at, "bounce") : { stop: "r-nowater" }) : { stop: "r-noat" };
  if (!sc || !at) return k.acts ? { stop: "r-noparts" } : null;
  const parts = [KIT2.spark, KIT2.pearl, KIT2.blue];
  const inHB = (n) => hand.some((x) => x.n === n) || b.some((x) => x.n === n);
  const miss = parts.filter((n) => !inHB(n) && !(n === KIT2.spark && grave.includes(n)));
  const tot = m.length - (sc.from === "mana" ? 1 : 0) - (at.from === "mana" ? 1 : 0);
  // この周で足すタマシード：もう下に置いた（under）ものは使えない
  const known = [...m, ...b.flatMap((x) => [x, ...(x.under || []).map((n) => ({ n }))]), ...hand].map((x) => x.n).concat(grave);
  const inM = miss.some((n) => m.some((x) => x.n === n)), inG = miss.some((n) => grave.includes(n)), unseen = miss.some((n) => !known.includes(n)); // unseen：まだ見えていない（山札かシールド。どちらにあるかは見ない）
  if (!miss.length && tot >= NEED_MANA) return null; // もうそろった：ふつうの手順（kit2Next）へ
  const em = !!src(EM), seen = k.blk != null && k.blk > Math.ceil(deck.length / 3); // seen：海幻で山札をひと回り見た（ない部品はシールド）
  // 自分の山札をどこまで使うか：マナが足りる見込み・探す部品がある時は少なく残す。シールドから取り出せるなら、その分（1回1枚引く）を残す
  const can = tot + Math.floor((deck.length - SEEK_KEEP) / 2) >= NEED_MANA;
  // 部品がぜんぶ見えていて、足りないのがマナだけ：この番に決め切れるなら、山札を2枚まで使ってよい（ジャスミンは1枚、心絵は2枚でマナが増える）（12-30）
  const last = !miss.length && tot < NEED_MANA && deck.length - (NEED_MANA - tot) * (src(JAS) ? 1 : 2) >= 2;
  const room = !k.noMill && deck.length > (last ? 2 : unseen && em ? FEED_KEEP + 1 : can || (unseen && !seen) ? SEEK_KEEP : FEED_KEEP);
  const feeds = [];
  if (inG && !inM) feeds.push([KIT2.pearl, 4.5]); // 墓地の部品は心絵で山札へ戻して探す
  else if (inM || (room && (tot < NEED_MANA || (unseen && !seen && !src(KIT2.blue))))) feeds.push([KIT2.pearl, inM ? 5 : 3]);
  if (unseen && !seen && deck.length > 3) feeds.push([KIT2.blue, 4]);
  if (room && tot < NEED_MANA) feeds.push([JAS, last || deck.length <= FEED_KEEP + 2 ? 4 : 2.5]);
  if (unseen && em && deck.length > 2 && hand.length > 2 && (k.emN || 0) < 7) feeds.push([EM, 1]);
  const sat = pays(sc, "自然");
  const pick = (x) => {
    if (under.includes(x.n)) return false;
    const fr = free.filter((y) => y.id !== x.id && y.id !== sc.id), nat = fr.filter((y) => (y.civ || []).includes("自然")).length, wat = fr.filter((y) => (y.civ || []).includes("水")).length;
    return fr.length >= C(x.n) + C(KIT2.untap) && nat >= (x.n === KIT2.blue || x.n === EM ? 1 : 2) && ((x.n !== KIT2.blue && x.n !== EM) || wat >= 1);
  };
  // マナから使えるのは、まだ能力を使っていない創世竜の数まで（left）：スコーピオン・アトランティスの分を残す
  const need = (sc.from === "mana" ? 1 : 0) + (at.from === "mana" ? 1 : 0);
  const f = feeds.sort((a, c) => c[1] - a[1]).map(([n]) => src(n)).filter(Boolean).find((x) => pick(x) && (x.from === "hand" ? 0 : 1) + need <= left + (x.n === KIT2.pearl && need ? 1 : 0) /* 心絵はマナから1枚を手札に戻せる */);
  // 前の周で足したタマシードが、もう創世竜の下に入ったか（使えなかった時は入っていない）
  const fed = k.rf && String(k.rf.host) === String(host.id) && under.filter((n) => n === k.rf.n).length > k.rf.c;
  if (f && !fed) return { ...go(f, "feed"), miss };
  if (fed) return sat ? { ...go(sc, "untap"), miss } : { stop: "r-nonature" };
  // 足すものを払えない・まだ創世竜の下にある：アンタップを増やす周（同じ形のくり返しはやめる）
  if (need > left) return { stop: "r-manaonce" };
  const any = feeds.some(([n]) => src(n) || under.includes(n));
  const tapped = m.length - free.length;
  // 足すものがない：マナを起こして、手札の探すカードを使う
  const digs = (st.digs || []).filter((x) => x.n !== KIT2.host || m.some((y) => FEED.includes(y.n)));
  if (!any && digs.length && deck.length > SEEK_KEEP + 3) {
    const x = digs.find((y) => y.cost <= free.length - 1);
    if (x && (sc.from === "hand" || tapped < 4)) return { id: x.id, n: x.n, from: "hand", why: "dig", host: host.id, ramp: 1, aim: "none", miss };
    if (tapped >= 2 && (k.rpure || 0) < 5 && sat) return { ...go(sc, "untap"), pure: 1, miss };
  }
  if (any && (tapped >= 2 || has(host)) && (k.rpure || 0) < 5 && sat) return { ...go(sc, "untap"), pure: 1, miss };
  return k.acts ? { stop: "r-nofeed" } : null;
}
// 導入の周の間に、山札・マナ・シールドから拾うカードの点（足りない部品が先）。0 以下は取らない（海幻：取ると自分の山札が減る）
export const introGet = (miss, n, hand = [], from = "mana") => {
  if (n === KIT2.untap || n === KIT2.bounce) return hand.includes(n) ? -1 : 80; // 周の部品は手札に
  const i = (miss || []).indexOf(n);
  if (i >= 0) return 60 - i;
  if (n === EM && (miss || []).length && !hand.includes(n)) return 40;
  if (n === JAS && !hand.includes(n)) return from === "look" && !([KIT2.pearl, KIT2.blue].every((x) => (miss || []).includes(x))) ? -1 : 12;
  return n === KIT2.host ? (from === "look" ? -1 : 8) : from === "look" ? -1 : 2;
};
// エメラルで手札からシールドに置くカード：部品でないもの・2枚目以降から
export const introPut = (hand, n) => (([KIT2.host, KIT2.untap, KIT2.bounce, KIT2.spark, KIT2.blue, KIT2.pearl, EM, JAS].includes(n) && hand.filter((x) => x === n).length < 2) ? -10 : FEED.includes(n) ? -2 : 1);
