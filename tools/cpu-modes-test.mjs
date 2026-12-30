// CPU の「次の中から選ぶ」（src/cpuModes.js）：node tools/cpu-modes-test.mjs
import { modePick, discWant, numPick, namePick, borrowVal } from "../src/cpuModes.js";
let ng = 0; const ok = (c, m) => (console.log(c ? "OK" : "NG", m), c || ng++);
const O = ["数字を1つ選ぶ。次の自分のターンのはじめまで、相手はその数字と同じコストの呪文を唱えられない。", "相手のパワー8000以下のクリーチャーを1体選び、破壊する。", "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを2倍にし、「パワード・ブレイカー」を与える。"].map((text) => ({ text }));
const q = { foe: [{ p: 7500, cost: 5, cre: true }, { p: 3000, cost: 3, cre: true }], ohand: 3, osh: 5, sh: 5, deck: 25, hand: 3, turn: 5, mana: 6, mine: true, ready: 0, my: 0, cand: {} };
ok(modePick(O, 2, true, q).join() === "1,1", "倒せる相手が2体いれば、2回とも破壊");
ok(modePick(O, 2, true, { ...q, foe: [q.foe[0]] }).join() === "1,0", "1体なら、破壊とほかの1つ");
ok(!modePick(O, 2, true, { ...q, foe: [{ p: 12000, cost: 8, cre: true }] }).includes(1), "倒せない相手しかいなければ破壊を選ばない");
ok(modePick(O, 2, true, { ...q, foe: [], ready: 2, my: 2, osh: 3 }).length === 2, "2回まで選ぶ");
{ const P = ["自分の山札の上から4枚を見る。その中から1枚をマナゾーンに、残りを墓地に置く。", "このターン、相手のクリーチャーすべてのパワーを、自分の墓地にあるカード1枚につき-1000する。"].map((text) => ({ text }));
  ok(modePick(P, 2, true, { ...q, foe: [{ p: 9000, cost: 7, cre: true }], grave: 5 }).join() === "1,1" && !modePick(P, 2, true, { ...q, foe: [{ p: 9000, cost: 7, cre: true }], grave: 2 }).includes(1), "墓地1枚につき：2回合わせて倒せる時だけ"); }
const L = "自分の手札を1枚捨て、カードを2枚引く。こうしてパワー6000以上のクリーチャーを捨てたら、コストの合計が6以下になるように相手のエレメントを好きな数選び、破壊する。";
const w = discWant(L, q);
ok(w && w({ p: 15000 }) && !w({ p: 4000 }), "ドファドファ：パワー6000以上を捨てる");
ok(!discWant(L, { foe: [] }), "相手にいなければ、ふつうに捨てる");
ok(numPick('数字を1つ選ぶ。その数字と同じコストの相手のエレメントをすべて破壊する。', [{ cost: 5 }, { cost: 5 }, { cost: 8 }]) === 5, 'いちばん多く倒せる数字');
ok(namePick(['切札混成 光隼 蒼斬丸', '烈しき切札 ドギラゴン逆'], [{ n: '烈しき切札 ドギラゴン逆', cost: 8 }, { n: '切札混成 光隼 蒼斬丸', cost: 6 }]) === 1, '相手の場でいちばん重いクリーチャーの名前');
// 捨てたカードなどの「出た時」の能力を使ってもよい（旅路 → メラベンチャー）
const MERA = "ジョーカーズ・クリーチャーを2体まで自分の手札から出し、それらに「スピードアタッカー」を与える。このターンの終わりに、それらを好きな順序で山札の下に置き、こうして下に置いたクリーチャー1体につき、カードを1枚引く。";
const bq = { foe: [{ p: 5000, cost: 5, cre: true }], ohand: 4, osh: 4, sh: 4, deck: 20, hand: 4, turn: 6, mana: 6, mine: true, my: 2, ready: 1, cand: { hand: [], mana: [], grave: [] } };
ok(borrowVal(MERA, bq, [8, 5]) > borrowVal(MERA, bq, [5]) && borrowVal(MERA, bq, [5]) > 1, "手札から出せる：使う（2体出せるほうが得）");
ok(borrowVal("カードを3枚引く。", { ...bq, deck: 4 }) < 0, "引くと山札が切れる：使わない");
ok(borrowVal("自分のクリーチャーを1体破壊する。", bq) <= 0, "自分だけが損：使わない");
process.exit(ng ? 1 : 0);
