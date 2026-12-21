// 担当 全カード自動化：言い回しのゆれを読めるようにした文のテスト（node tools/oall-test.mjs）
const { effectsOf } = await import(new URL("../src/effects.js", import.meta.url).href);
let ng = 0;
const st = (e, t = "呪文") => effectsOf({ n: "テスト", t, e }, t === "呪文" ? "spell" : "creature").steps;
const ok = (c, m) => { console.log((c ? "OK " : "NG ") + m); if (!c) ng++; };
const oa = (e, want, t) => { const s = st(e, t); const o = s.find((x) => x.k === "oact"); ok(!!o && !s.some((x) => x.k === "opp" || x.k === "manual") && Object.entries(want).every(([k, v]) => JSON.stringify(k === "f" ? Object.fromEntries(Object.keys(v).map((q) => [q, o.f[q]])) : o[k]) === JSON.stringify(v)), `${e} → ${o ? JSON.stringify({ who: o.who, n: o.n, to: o.to, upTo: o.upTo, may: o.may, f: o.f, frz: o.frz, power: o.power, sumPow: o.sumPow }) : JSON.stringify(s).slice(0, 120)}`); };
// 1. 相手への基本の効果
oa("相手のパワー4000以下のクリーチャー1体を破壊する。", { who: "me", n: 1, to: "grave", f: { pmax: 4000 } });
oa("パワー7000以下の相手のクリーチャーを1体破壊する。", { who: "me", n: 1, to: "grave", f: { pmax: 7000 } });
oa("相手のクリーチャー1体を手札に戻してもよい。", { n: 1, to: "hand", may: true });
oa("相手のクリーチャーを1体選びタップする。", { n: 1, to: "tap" });
oa("相手のクリーチャーすべてをタップする。", { who: "all", to: "tap" });
oa("コスト6以下の相手の、「ブロッカー」を持つクリーチャーを1体破壊する。", { n: 1, to: "grave", f: { max: 6, kw: "ブロッカー" } });
oa("相手の無色でないクリーチャー1体をシールド化する。", { to: "shield", f: { notColorless: true } });
ok(st("相手のランダムなクリーチャー4体を破壊する。").some((x) => x.k === "oact" && x.who === "rand" && x.zone === "battle" && x.n === 4), "ランダムは相手の画面でランダムに選ぶ（who rand）"); // 担当 常在2
// 1b. 各プレイヤーの相手のぶん
{ const s = st("各プレイヤーは自身の手札を2枚選び、捨てる。"); ok(s[0].k === "pick" && s[1].k === "oact" && s[1].who === "opp" && s[1].zone === "hand" && s[1].n === 2, "各プレイヤーは手札を2枚捨てる：自分は選んで捨て、相手は相手の画面で"); }
{ const s = st("各プレイヤーはカードを1枚引く。"); ok(s[0].k === "draw" && s[1].k === "oact" && s[1].special === "h3", "各プレイヤーは1枚引く：相手のぶんも自動"); }
// 2. フリーズ
oa("相手のクリーチャー1体をタップする。次の相手のターンのはじめに、そのクリーチャーはアンタップしない。", { to: "tap", frz: true });
oa("相手のクリーチャーを1体選び、タップしてもよい。そのクリーチャーは、次の相手のターン開始時にアンタップされない。", { to: "tap", frz: true });
// 3. パワー減・攻撃とブロックの制限
oa("このターン、相手のクリーチャー1体のパワーを-2000する。", { to: "tmp", power: -2000 });
oa("相手のクリーチャーを1体選び、このターン、そのパワーを-2000する。", { to: "tmp", power: -2000 });
oa("相手のクリーチャーを2体まで選ぶ。次の自分のターンのはじめまで、それらのクリーチャーは攻撃もブロックもできない。", { n: 2, upTo: true, to: "tmp" });
// 4. 手札・超次元・バトル
oa("相手の手札をランダムに1枚捨てさせる。", { who: "rand", n: 1, to: "grave" });
oa("相手の手札から2枚見ないで選び、捨てさせる。", { who: "rand", n: 2, to: "grave" });
oa("相手のサイキック・クリーチャーを1体選び、持ち主の超次元ゾーンに戻す。", { to: "hyper" });
oa("相手のクリーチャー1体を選び、このクリーチャーとバトルさせてもよい。", { to: "battle", upTo: true });
// 5. パワーの合計
oa("相手のクリーチャーを、パワーの合計が6000以下になるように好きな数選び、破壊する。", { n: 99, upTo: true, to: "grave", sumPow: 6000 });
oa("相手のクリーチャーを、パワーの合計が6000以下になるよう2体まで破壊する。", { n: 2, to: "grave", sumPow: 6000 });
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
