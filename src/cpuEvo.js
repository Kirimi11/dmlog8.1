// CPU の進化元の選び方（担当 cpureal・2026-12-24。cpuFlags().evo の時だけ）。前は、選べるカードのいちばん前にいつも重ねていた。
// 《創世竜 Drache der'Zen》を1体目の創世竜や《蒼斬丸》の上に重ねてしまい、2体目が並ばずループに入れなかった（44試合で2体並んだのは0回）。
// self：出すカード { n, cost, p, gneo, opt（重ねなくてもよい＝NEO） }、b：進化元の候補 [{ id, n, zone, cost, p, tap, sick（出たターンで攻撃できない）, pow（進化元になる時の能力がある）, cre }]
// mine：自分の番か。→ { id } か { none: true }（重ねずに出す）
export function evoValue(self, b, mine = true) {
  // 墓地・マナなど：体が減らずにすぐ攻撃できるので、バトルゾーンのクリーチャーに重ねるより先（《アビスラブ＝ジャシン帝》のS-NEO進化（墓地）。前は場のクリーチャーを先に選び、重いカードしかない時は重ねなかった）
  if (b.zone !== "battle") return 4 + (b.soul ? 2 : 0) + (b.pow ? 1 : 0) - Math.min(20, b.cost || 0) * 0.1; // 軽いものから
  let v = 0;
  if (!b.tap && b.sick && mine) v += 2.2 + (self.p || 0) / 8000; // すぐ攻撃できるようになる
  else if (!b.tap) v += ((self.p || 0) - (b.p || 0)) / 4000; // もう攻撃できるクリーチャーの入れかえ：強くなる分だけ
  else v += (self.p || 0) / 8000; // タップしているものに重ねるとタップして出る
  if (self.gneo) v += 0.6; // 下にカードがあれば、離れるかわりに下のカードを離せる
  if (b.pow) v += 1.5;
  if (b.cre !== false) v -= 0.8 + (b.cost || 0) * 0.35 + (b.p || 0) / 8000; // 体が1つ減る
  if (self.keepPair && b.n === self.n) v -= 6; // 2体並べたいカードは、同じカードの上に重ねない
  return v;
}
export function evoPick(self, cands, mine = true) {
  const l = cands.map((b) => ({ b, v: evoValue(self, b, mine) })).sort((x, y) => y.v - x.v);
  if (!l.length) return { none: true };
  return self.opt && l[0].v <= 0 ? { none: true } : { id: l[0].b.id, v: l[0].v };
}
