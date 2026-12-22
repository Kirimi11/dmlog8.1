// 担当 相手に頼む2：相手のカードを選んで動かす文の型（src/fx/oall2.js）のテスト（node tools/oall2-test.mjs）
const { effectsOf } = await import(new URL("../src/effects.js", import.meta.url).href);
let ng = 0;
const st = (e, t = "呪文") => effectsOf({ n: "テスト", t, e }, t === "呪文" ? "spell" : "creature").steps;
const ok = (c, m) => { console.log((c ? "OK " : "NG ") + m); if (!c) ng++; };
const bad = (s) => s.some((x) => x.k === "opp" || x.k === "manual" || (x.k === "note" && x.memo));
const oa = (e, want, t) => { const s = st(e, t); const o = s.find((x) => x.k === "oact"); ok(!!o && !bad(s) && Object.entries(want).every(([k, v]) => JSON.stringify(k === "f" ? Object.fromEntries(Object.keys(v).map((q) => [q, o.f[q]])) : o[k]) === JSON.stringify(v)), `${e} → ${o ? JSON.stringify({ who: o.who, zone: o.zone, n: o.n, to: o.to, upTo: o.upTo, may: o.may, f: o.f, frz: o.frz, shuf: o.shuf }) : JSON.stringify(s).slice(0, 140)}`); };
// 1. クロスギア
oa("バトルゾーンにある相手のクロスギアを1枚選び、持ち主の墓地に置く。", { who: "me", zone: "battle", n: 1, to: "grave", f: { word: "クロスギア" } });
oa("バトルゾーンにある相手のクロスギアを1枚選び、持ち主の墓地に置いてもよい。", { may: true, to: "grave" });
// 2. クリーチャーまたはタマシード
oa("相手のコスト3以下のクリーチャー1体または相手のコスト3以下のタマシードを1枚破壊する。", { n: 1, to: "grave", f: { max: 3 } });
oa("バトルゾーンにある相手の、アンタップしているクリーチャー1体またはアンタップしているタマシードを1枚、持ち主の手札に戻す。", { to: "hand", tapf: "untapped" });
// 3. 裏向きのシールドにする（表向きは読まない）
oa("相手の進化ではないクリーチャーを1体選び、裏向きにし、新しいシールドとして持ち主のシールドゾーンに加える。", { to: "shield", f: { noEvo: true } });
oa("相手の進化ではないクリーチャーを2体まで選び、新しいシールドとして持ち主のシールドゾーンに裏向きにして加えてもよい。", { n: 2, upTo: true, to: "shield" });
ok(st("相手のクリーチャーを1体選び、表向きのまま新しいシールドとして持ち主のシールドに置く。").some((x) => x.k === "oact" && x.to === "shield" && x.faceUp), "表向きのまま新しいシールドにする（faceUp）");
// 4. 相手の手札を見ないで選ぶ
oa("相手の手札を1枚見ないで選び、持ち主のマナゾーンに置く。", { who: "rand", zone: "hand", n: 1, to: "mana" });
oa("相手の手札からランダムに1枚をマナゾーンに置く。", { who: "rand", to: "mana" });
oa("相手の手札を1枚見ないで選び、持ち主の超次元ゾーンに置く。", { who: "rand", to: "hyper" });
oa("各相手の手札を1枚見ないで選び、捨てさせる。", { who: "rand", to: "grave" });
// 5. 相手のシールドを見る（対戦では相手に見せてもらう）
{ const s = st("相手のシールドを1枚見てもよい。その後、そのシールドを元の場所に戻す。"); ok(s.length === 1 && s[0].k === "oshv", "シールドを1枚見る（戻す文は何もしない）"); }
{ const s = st("相手のシールドを3枚まで見る。"); ok(s.length === 3 && s.every((x) => x.k === "oshv"), "シールドを3枚まで見る：3回見せてもらう"); }
{ const s = st("相手のシールドを1枚見る。それを持ち主の墓地に置いてもよい。そうした場合、相手は自分自身の山札の上から1枚目を裏向きのままシールドに加える。"); ok(s.length === 1 && s[0].k === "oshv" && s[0].grave && s[0].refill, "見たシールドを墓地に置いたら、相手は1枚シールドを足す（アイズ・カノープス）"); }
ok(bad(st("相手のシールドをひとつ選んで見る。そのシールドを持ち主の山札の一番下に置かせてもよい。")), "山札の下に置かせる：手順がないので相手に頼む（ガチャンコ ミニロボ3号）");
// 6. 相手の墓地
oa("相手の墓地にあるカードを2枚選び、好きな順序で持ち主の山札の下に置く。", { who: "me", zone: "grave", n: 2, to: "deck", bottom: true });
oa("カードを1枚相手の墓地から選び、持ち主の山札の一番下に置く。", { zone: "grave", n: 1, to: "deck" });
oa("相手の墓地にあるカードをすべて、ランダムな順番で山札の一番下に置く。", { who: "all", zone: "grave", to: "deck" });
oa("相手の墓地のカードを好きな数選び、持ち主の山札の下に置く。", { zone: "grave", n: 99, upTo: true });
// 7. このクリーチャーよりパワーが小さい
oa("このクリーチャーよりパワーが小さい相手のクリーチャーを2体まで破壊する。", { n: 2, upTo: true, to: "grave", f: { dyn: { key: "pmax", srcPower: true, add: -1 } } });
oa("このクリーチャー以下のパワーを持つ相手クリーチャー1体を破壊してもよい。", { may: true, f: { dyn: { key: "pmax", srcPower: true, add: 0 } } });
// 8. 2つに分ける
{ const s = st("このクリーチャーをアンタップし、相手のシールドを2つブレイクする。"); ok(!bad(s) && s.some((x) => x.k === "oact" && x.zone === "shield" && x.brk && x.n === 2), "アンタップして、相手のシールドを2つブレイク"); }
{ const s = st("カードを1枚引き、その後、相手のクリーチャーを1体選んで持ち主の手札に戻す。"); ok(!bad(s) && s[0].k === "draw" && s[1].k === "oact" && s[1].to === "hand", "1枚引いて、相手のクリーチャーを手札に戻す"); }
// 9. 山札に加えてシャッフル
oa("相手のクリーチャーを1体選び、相手はそれを山札に加えてシャッフルする。", { to: "deck", shuf: true });
// 10. 種族
oa("相手のドラゴンをすべて破壊する。", { who: "all", to: "grave", f: { word: "ドラゴン", type: "クリーチャー" } });
oa("相手のコマンドを1体破壊する。", { who: "me", n: 1, f: { word: "コマンド" } });
// 11. ゆれ
oa("相手のシールド1つを墓地に置く。", { zone: "shield", to: "grave" });
oa("相手のクリーチャーを1体のかわりに3体まで選び、持ち主の手札に戻す。", { n: 3, upTo: true, to: "hand" });
oa("相手のパワー2000以下のクリーチャーをすべて、バトルゾーンから持ち主のマナゾーンに置く。", { who: "all", to: "mana", f: { pmax: 2000 } });
// 12. フリーズの続き（条件つきは読まない）
oa("相手のクリーチャーを1体選び、タップする。次の自分のターンのはじめまで、そのクリーチャーはアンタップしない。", { to: "tap", frz: true });
oa("このクリーチャーが攻撃する時、自分のマナゾーンに多色カードが2枚以上あれば、相手のクリーチャーを1体選び、タップする。そのクリーチャーは次の相手のターンのはじめにアンタップしない。", { to: "tap", frz: true });
{ const s = st("相手のクリーチャーを2体まで選び、タップする。これがNEO進化クリーチャーなら、選んだクリーチャーは次の相手のターンのはじめにアンタップしない。"); ok(s.every((x) => !(x.k === "oact" && x.frz) || x.ig) && s.some((x) => x.k === "oact" && x.elsePrev && !x.frz), "条件つきのフリーズは、条件が合う時だけ付ける（龍装者 ヴァルハ）"); } // 担当 常在2：条件の時だけ・そうでなければタップだけ
// 2回目
oa("相手のクリーチャーを2体選び、その2体をバトルさせる。", { n: 2, to: "battle", fighter: "none" });
oa("相手のコスト3以下のタマシードを1枚選び、破壊する。", { to: "grave", f: { max: 3, word: "タマシード" } });
oa("相手の多色カードを1枚破壊する。", { to: "grave", f: { multi: true } });
oa("相手は手札を1枚ではなくすべて捨てる。", { who: "all", zone: "hand", to: "grave" });
oa("相手は自分自身の手札からパワー3000以下のクリーチャーをすべて捨てる。", { who: "all", zone: "hand", f: { pmax: 3000 } });
oa("相手は自身のマナゾーンにあるカードの枚数よりコストが大きい自身のクリーチャーをすべて、好きな順序で持ち主の山札の一番下に置く。", { who: "all", to: "deck", bottom: true, f: { dyn: { key: "min", cnt: { opp: "mana" }, add: 1 } } });
oa("自分の山札の上から1枚目を墓地に置く。その後相手は自分自身の山札の上から2枚を裏向きのままシールドに加える。", { who: "top", zone: "deck", n: 2, to: "shield" });
oa("相手は自身の山札の上から1枚目を見せ、その後、山札の一番下に置く。", { who: "top", to: "deck", bottom: true });
oa("このターン、バトルゾーンにある相手のクリーチャーすべてのパワーは-7000される。", { who: "all", to: "tmp", power: -7000 });
oa("相手のクリーチャーを1体選ぶ。相手はそれを持ち主の墓地に置く。", { n: 1, to: "grave" });
oa("相手のシールドを1つ選び、相手はそれを自身の手札に加える。", { zone: "shield", to: "hand" });
oa("相手は自身のシールドを1つ選ぶ。そのシールドをブレイクする。", { who: "opp", zone: "shield", brk: true });
oa("相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーは、自分の墓地にある呪文1枚につき-1000される。", { to: "tmp", dynPow: { per: { zone: "grave", f: { type: "呪文" }, w: "呪文", tapf: null, other: false }, n: -1000 } });
oa("このクリーチャーのコスト以下の相手クリーチャーを1体選び、破壊する。", { to: "grave", f: { dyn: { key: "max", cnt: ["srcCost"], add: 0 } } });
oa("相手の「ブロッカー」を持つクリーチャーを1体選び、 破壊する。", { to: "grave", f: { kw: "ブロッカー" } });
// 3回目
oa("次の相手のターン、相手のクリーチャーはすべて、可能なら攻撃する。", { who: "all", to: "tmp", until: "mystart" });
oa("相手のクリーチャーを1体選ぶ。次の相手のターン、そのクリーチャーは可能であれば攻撃する。", { n: 1, to: "tmp", until: "mystart" });
oa("ランダムな相手のクリーチャー1体を破壊する。", { who: "rand", zone: "battle", to: "grave" });
oa("バトルゾーンにある相手のタップされているクリーチャーはすべて、次の相手のターンのはじめにアンタップされない。", { who: "all", to: "tap", frz: true, tapf: "tapped" });
{ const s = st("相手と自分のパワー5000以下のクリーチャーを1体ずつ破壊する。"); ok(!bad(s) && s[0].k === "pick" && s[1].k === "oact", "相手と自分のクリーチャーを1体ずつ破壊する"); }
{ const s = st("カードを5枚まで引き、その後、相手は自身の手札を5枚選んで捨てる。"); ok(!bad(s) && s[0].k === "draw" && s[1].k === "oact" && s[1].who === "opp", "引いてから、相手が手札を選んで捨てる"); }
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
