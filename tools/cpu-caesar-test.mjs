// シーザー（src/cpuCaesar.js）：盤面のまね（カードの文どおりか）と、先まで試して選ぶ道すじ
import { N, codeOf, czDeck, acts, plan, score, czNew, declare, see } from "../src/cpuCaesar.js";
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(c ? "OK" : "NG", m); };
const X = (o) => ({ b: [], h: "", s: "", g: "", d: "BSKPXLJWDAEZBSKPXLJW", u: "", q: [], t: [], o: "", om: 0, oc: 0, oh: 0, m: 0, ...o });
const go = (x, ...w) => w.reduce((y, k) => { const [n, v] = k.split(":"), f = y && acts(y).find(([a]) => a.k === n && (v === undefined || (a.c ?? a.v) === v)); return f && f[1]; }, x);
ok(czDeck([N.E, N.C, N.B, N.S]) && !czDeck([N.E, N.C, N.B]), "デッキの見分け");
ok(codeOf("ボルシャック・ドラゴン") === "F", "知らないカード");
{ // クロウラー：手札を置いて、同じ数をブレイクし、S・トリガーで使う
  const x = go(X({ b: ["E"], h: "CSK", s: "?", u: "N", m: 8, om: 3 }), "play:C", "pend:c", "place:KS", "brk:KS", "trig:KS");
  ok(x && x.t.join("") === "KS" && x.s === "?" && !x.h, "クロウラー：置いた2枚をブレイクして、S・トリガーを宣言");
  const y = go(x, "pend:K");
  ok(y && y.om === 2 && y.g === "K", "コラプス・ウェーブ：相手のマナが1枚減って墓地へ");
}
{ // 覚醒がいなければ、もともとS・トリガーのない呪文は手札に入るだけ
  const x = go(X({ b: ["C"], h: "SK", o: "c" }), "pend:c", "place:KS", "brk:KS");
  ok(x && x.q[0] === "TK" && x.h === "S", "覚醒なし：真気楼は手札へ、コラプス・ウェーブだけS・トリガー");
}
{ // 覚醒：シールドのナイト（ロマイオンなど）にもS・トリガー
  const x = go(X({ b: ["E", "C"], h: "R", o: "c" }), "pend:c", "place:R", "brk:R", "trig:R", "pend:R");
  ok(x && x.b.some((y) => y[0] === "R" && y.length === 2) && x.o.includes("r"), "覚醒あり：シールドのロマイオンが出て、EXシールドが付く");
}
{ // 真気楼で墓地から唱えた呪文は山札の下、ロマイオンは破壊のかわりにEXシールドが離れて呪文を唱えられる
  const x = go(X({ b: ["E"], h: "S", g: "K", m: 5, om: 2 }), "play:S", "mode:22", "g2:K");
  ok(x && x.d.endsWith("K") && x.om === 1, "真気楼：墓地から唱えたコラプス・ウェーブは山札の下へ");
  const y = go(X({ b: ["E", "RB"], h: "XS", m: 2, oc: 1 }), "play:X", "kill:R");
  ok(y && y.b.includes("R") && y.o === "x" && y.g.includes("B") && !y.oc, "ゼノミックナウ：ロマイオンはEXシールドが身代わり・相手も1体減る");
}
{ // コラプス・ウェーブを自分のマナに：戻したカードは山札の一番上。覚醒の攻撃でシールドに置いて、ブレイクして使える
  const x = go(X({ b: ["E"], h: "K", m: 5, om: 5, mn: "CPPPP", a: 1 }), "play:K", "wave:C");
  ok(x && x.d[0] === "C" && x.mn === "PPPP" && x.om === 5, "コラプス・ウェーブ：自分のマナのカードを山札の上へ戻せる");
  const y = go(x, "atk", "pend:e");
  ok(y && y.s === "?" && y.u === "C" && !y.a, "覚醒の攻撃：戻したカードがそのままシールドに置かれる");
  const one = (o) => { const y = go(X({ b: ["E"], h: "K", m: 5, om: 5, a: 1, d: "WWWWWWWWWWWW", ...o }), "play:K"), r = plan(y, { w: 120, n: 160, max: 25000, ms: 1e9 }); return r.path[0][0].c; };
  ok(one({ mn: "RPPPP", g: "SB" }) === "R", "得な時は自分のマナを選ぶ（ロマイオンを戻して、攻撃で出す）");
  ok(one({ mn: "NNNNN", a: 0 }) === "", "得がない時は相手のマナを選ぶ");
}
{ // 山札が切り直されたら、覚えていたカードの場所は忘れる
  const R = czNew(), cards = Object.fromEntries([..."abcdef"].map((c) => [c, { n: N.B }])), st = (deck, mana) => ({ cards, z: { hand: [], battle: [], shield: [], grave: [], mana, deck } });
  see(R, st(["b", "c", "d", "e"], ["a"])); see(R, st(["a", "b", "c", "d", "e"], []));
  ok(R.known.has("a"), "山札の上に戻したカードは覚えている");
  see(R, st(["c", "a", "e", "b", "d"], []));
  ok(!R.known.has("a"), "切り直したら忘れる");
}
ok(score(X({ dead: 1 })) < -900, "山札切れは負け");
{ // 先まで試す：手札がそろっていれば、相手の場を空にするところまで続ける
  const r = plan(X({ b: ["E"], h: "CSSBKXRL", s: "??", u: "NP", g: "B", d: "BSKPXLJWDAEZBSKPXLJW", om: 6, oc: 2, oh: 3, m: 8 }), { w: 120, n: 160, max: 25000, ms: 1e9 });
  ok(r.path.length > 25 && r.x.oc === 0 && r.x.om < 6 && r.x.d.length >= 2, `続ける：${r.path.length}手・相手のクリーチャー${r.x.oc}・相手のマナ${r.x.om}・山札${r.x.d.length}`);
}
{ // 宣言：見えていない山札の並びは使わない（覚えているカードだけ known）
  const cs = [N.E, N.S, N.K, N.B, N.P], cards = Object.fromEntries(cs.map((n, i) => ["c" + i, { n }])), R = czNew();
  const l = declare(R, { cards, z: { hand: ["c1", "c2"], battle: ["c0"], shield: [], grave: [], mana: [], deck: ["c3", "c4"] } }, ["c1", "c2"], { mana: 3, battle: [], hand: 2 });
  ok(l.includes("c2") && !R.known.has("c3") && !R.known.has("c4"), "S・トリガーの宣言：使えるものを宣言し、山札の中身は見ていない");
}
console.log(ng ? `NG ${ng}` : "全部OK");
process.exit(ng ? 1 : 0);
