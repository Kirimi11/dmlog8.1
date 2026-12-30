// マナの色の逆算（flag:civ。src/cpuCiv.js）・場に残るメタを先読みで数える（flag:field。cpuTiming.js・cpuSim.js）・方針の部品 open と last（cpuJoseki.js）：node tools/cpu-civ-test.mjs
const { civCharge, nextV } = await import("../src/cpuCiv.js"), T = await import("../src/cpuTiming.js"), S = await import("../src/cpuSim.js"), J = await import("../src/cpuJoseki.js"), P = await import("../src/cpuDeckPlan.js"), { weighTaught } = await import("../src/cpu.js"), { lookup } = await import("./cpu-rl/common.mjs");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const c = (n, cost, ...civ) => ({ id: n, n, cost, civ }), w = (x) => 1 + 0.5 * x.cost + (/^主/.test(x.n) ? 5 : 0);
const M = [["自然"], ["水", "自然"]], main = c("主", 3, "光", "水", "自然"), low = c("軽", 2, "自然"), mid = c("中", 4, "自然"), two = c("二", 6, "光", "火"), mono = c("単", 5, "光");
const go = (l, o = {}) => { const g = civCharge(l, 0, { m: M, free: 2, rest: [["自然"], ["水"]], w, ...o }); return g && l[g.j].n; };
ok(go([low, mid, main, two]) === "二", "次の番の主役に足りない文明を、手札の多色で足す");
ok(go([low, mid, main, { ...main, id: "主2" }]) === "主", "同じ主役が2枚あれば、1枚を色のために置く");
ok(go([two, low, mid, main]) === "二", "もう正しい札を選んでいる時は、それを支える");
ok(go([low, mid, main, mono]) === null, "単色が手札にあれば、出す番に置けば間に合うので急がない");
ok(go([low, mid, main]) === null && go([low, mid]) === null, "足せる札がなければ、今までの決め方のまま");
ok(go([low, mid, main, two], { m: [...M, ["光"]] }) === null, "もう色がそろっていれば何もしない");
ok(go([low, mid, main, two], { rest: Array(10).fill(["光"]) }) === null, "単色を引けそうなら急がない（自分のデッキの残りから数える）");
ok(nextV(low, [main, mid], M, [["光"], ["水"]], w).g.n === "主" && nextV(low, [main, mid], M, [["光"], ["水"]], w).p === 0.5, "引ける見込みは、残りの割合");

ok(T.stopSwap("バトルゾーンにある相手のカードが離れる時、かわりに持ち主のマナゾーンに置いてもよい。") && !T.stopSwap("自分のカードが離れる時、かわりにマナゾーンに置く。"), "離れる先を変えるカードは、革命チェンジを止める（公式Q&A 42489）");
{ const gate = [{ k: "swap", turn: "any", to: "no", f: 1 }], G = (fd) => ({ opt: { tm: 1, ...(fd ? { fd: 1 } : {}) }, first: 0, T: 0, P: [{ board: [], mana: [] }, { board: [{ c: { tm: { gate } } }], mana: [] }] });
  ok(S.swapShut(G(1), 0) && !S.swapShut(G(0), 0) && !S.swapShut(G(1), 1), "先読みで革命チェンジが止まるのは、強化を入れた時の相手だけ"); }
{ const x = lookup("我竜塔第七層 ハッスル・キャッスル"), s = S.simCard(x), G = (fd) => ({ opt: { tm: 1, ...(fd ? { fd: 1 } : {}) }, first: 0, T: 0, P: [{ board: [], mana: [] }, { board: [{ c: s }], mana: [] }] }), cr = { creature: true, cost: 7 };
  ok(S.gateFor(G(1), 0, cr, "free") === "mana" && !S.gateFor(G(0), 0, cr, "free") && !S.gateFor(G(1), 0, cr, "cast"), "城など場に残るカードのメタも、先読みで数える"); }

const ps = [{ k: "open", n: "見る", m: "主", l: ["当1", "当2"] }, { k: "stand", n: "主", t: 2 }], st = (o) => ({ t: 6, hand: ["主", "他"], mana: [], battle: ["主"], grave: [], used: new Set(), now: [], free: 4, costOf: (n) => ({ 主: 3, 見2: 2, 止: 2 })[n] || 1, ...o });
ok(J.joOpen(ps, st(), { n: "見る", k: 1, free: 4, costOf: st().costOf }) && !J.joOpen(ps, st(), { n: "見る", k: 1, free: 3, costOf: st().costOf }) && !J.joOpen(ps, st(), { n: "見る", k: 3, free: 9, costOf: st().costOf }), "安く見る手は、使った後も主役の分のマナが残る時だけ先に使う");
ok(J.joUse(ps, st({ openN: "見る", seen: ["当2"] }), ["主", "他"], "他") === "主" && J.joUse(ps, st({ openN: "見る", seen: ["外"] }), ["主", "他"], "他") === "主" && J.joUse(ps.slice(0, 1), st({ openN: "見る", seen: ["外"] }), ["主", "他"], "他") === "他", "見えたら進む・見えなければ、ほかの教わった動きのまま");
const la = [{ k: "last", n: "止", l: ["見2"] }];
ok(J.joUse(la, st(), ["止", "見2", "他"], "他") === "見2" && J.joUse(la, st({ now: ["見2"], free: 2 }), ["止", "見2"], "見2") === "止" && J.joUse(la, st({ free: 3 }), ["止", "見2"], "見2") === "止" && J.joUse(la, st({ battle: ["止"] }), ["他"], "他") === "他", "止める札：先に見て、マナを残して張る。もうあれば何もしない");
const names = [..."甲乙丙丁戊己庚辛"].map((x) => "試し" + x), pl = { id: "x", dn: "試し", say: "a", d: names, c: [{ k: "open", n: names[0], m: names[1], l: [names[2], names[3]] }, { k: "last", n: names[4], l: [names[5]] }] }, g = P.readPlanText(P.planToText(pl)).plan;
ok(g && JSON.stringify(g.c) === JSON.stringify(pl.c) && P.planLines(g).every((t) => t && !/undefined/.test(t)), "貼る文でも、同じ形で読む");
const pj = (j) => ({ v: j, j, why: "デッキの方針" });
ok(weighTaught({ best: 0, rate: [0.5, 0.35], n: 16 }, [null, pj(1)].map((x) => x || { v: 0 })).best === 1 && weighTaught({ best: 0, rate: [0.8, 0.35], n: 16 }, [{ v: 0 }, pj(1)]).best === 0, "回数の少ない試し打ちの小さな差では、方針を曲げない。はっきり悪ければ曲げる");
const { sureLook } = await import("../src/cpu.js"), sl = (d, n, best = 1) => sureLook({ best, rate: [0.5, 0.5 + d], n });
ok(!sl(0.125, 16) && sl(0.1875, 16) && sl(0.15, 16), "先読みの差がわずかなら替えない（16回は15%から）");
ok(!sl(0.25, 4) && sl(0.375, 4), "試し打ちの回数が少ないほど、大きい差が要る");
ok(sl(0, 16, 0) && sureLook({ best: 0, n: 0 }), "ふつうの手のままなら、何も変えない");
console.log(ng ? `NG ${ng}` : "全部 OK");
process.exit(ng ? 1 : 0);
