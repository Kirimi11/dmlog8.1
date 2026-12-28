// 相手から見て分かっている手札（12-28）：node tools/pub-hand-test.mjs。src/pubHand.js（数え方）・src/cpuKnown.js（打点の見積もり）・src/cpuLook.js（先読みの配り方）
const { lookup } = await import("./cpu-rl/common.mjs");
const { pubTrack, pubPeek, pubSnap } = await import("../src/pubHand.js");
const { knownOf, nextBreaks, swapOf } = await import("../src/cpuKnown.js");
const L = await import("../src/cpuLook.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const Z = ["deck", "hand", "battle", "mana", "shield", "grave", "look", "use"];
// 盤面：{ 場所: "abc" }（1文字＝1枚。大文字と小文字は同じ名前の別のカード）
const mk = (o) => { const s = { z: {}, cards: {} }; Z.forEach((z) => (s.z[z] = [...(o[z] || "")])); Z.forEach((z) => s.z[z].forEach((i) => (s.cards[i] = { id: i, n: i.toLowerCase(), up: !["deck", "shield"].includes(z), under: [] }))); return s; };
const step = (s, fn, o) => { const n = structuredClone(s); fn(n); pubTrack(s, n, o); return n; };
const mv = (id, to, x = {}) => (s) => { Z.forEach((z) => (s.z[z] = s.z[z].filter((i) => i !== id))); s.z[to][x.bottom ? "push" : "unshift"](id); s.cards[id] = { ...s.cards[id], up: x.up != null ? x.up : !["deck", "shield"].includes(to) }; };
const S = (s) => { const p = pubSnap(s); return [(p.kh || []).join(""), (p.km || []).map((x) => x[0] + x[1]).join(","), (p.kt || []).join(""), (p.kb || []).join("")].join("|"); };
let s = mk({ deck: "defgh", hand: "ab", battle: "c", grave: "k", mana: "m", shield: "xy" });
s = step(s, mv("c", "hand")); ok(S(s) === "c|||", "場から手札に戻ったカードを覚える");
s = step(s, mv("k", "hand")); s = step(s, mv("m", "hand")); ok(S(s) === "ckm|||", "墓地・マナから回収したカードを覚える");
s = step(s, mv("d", "hand")); s = step(s, mv("x", "hand")); ok(S(s) === "ckm|||", "引いたカード・裏向きのシールドから加えたカードは、分からないまま");
ok(S(step(s, mv("c", "battle"))) === "km|||" && S(step(s, mv("k", "grave"))) === "cm|||" && S(step(s, mv("m", "mana"))) === "ck|||", "出した・捨てた・マナに置いたら忘れる");
let t = step(s, mv("a", "shield")); ok(S(t) === "|c0.86,k0.86,m0.86||", "裏向きで手札から出たら、残っている見込みに落とす（どれが出たかは送らない）");
ok(S(step(s, mv("c", "shield"))) === S(t), "分かっているカードが裏向きで出ても、送る中身は同じ（漏れない）");
ok(S(step(t, mv("c", "battle"))) === "|k0.86,m0.86||", "そのあと出てきたら、見込みからも消す");
t = mk({ deck: "cde", hand: "Cb", battle: "", grave: "" }); t.cards.C.n = "c"; t.kh = [{ i: "z", n: "c" }];
ok(S(step(t, mv("C", "battle"))) === "|||", "同じ名前の別の1枚が出ても、1枚減らす");
ok(S(step(step(s, (n) => n.z.hand.slice().forEach((i) => mv(i, "grave")(n))), mv("e", "hand"))) === "|||", "手札が0枚になったら全部忘れる");
s = mk({ deck: "defgh", hand: "ab", battle: "c" });
t = step(s, mv("c", "deck")); ok(S(t) === "||c|", "山札の上に見えて置いたカードを覚える");
t = step(t, mv("c", "hand")); ok(S(t) === "c|||", "それを引いたら、手札にあると分かる");
t = step(s, mv("c", "deck", { bottom: 1 })); ok(S(t) === "|||c" && S(step(t, mv("d", "hand"))) === "|||c", "山札の下に置いたカードは、山札にあると分かる");
ok(S(step(t, (n) => (n.z.deck = ["g", "c", "d", "h", "f", "e"]))) === "|||", "山札を切り直したら忘れる");
t = step(s, (n) => ((n.z.deck = ["d", "f", "g", "h"]), n.z.hand.push("e"), (n.khIn = ["e"]))); ok(S(t) === "e|||", "見せて手札に加えたカードを覚える");
t = step(step(s, (n) => ((n.z.deck = ["f", "g", "h"]), (n.z.look = ["d", "e"]), (n.reveal = true))), mv("d", "hand")); ok(S(t) === "d|||", "公開した山札から加えたカードを覚える");
t = step(step(s, (n) => ((n.z.deck = ["f", "g", "h"]), (n.z.look = ["d", "e"]))), mv("d", "hand")); ok(S(t) === "|||", "自分だけが見た山札から加えたカードは、分からないまま");
t = structuredClone(s); pubPeek(t, "hand"); ok(S(t) === "ab|||" && S(step(t, mv("a", "deck"), { byOpp: true })) === "b||a|", "見られた手札は全部覚える。相手が選んで山札に戻させた物は、手札から消える");
ok(S(step(t, mv("a", "deck"))) === "|a0.5,b0.5||", "自分で選んで裏向きに戻した時は、どれか分からない");

// ---- CPUの読み ----
const DG = "蒼き団長 ドギラゴン剣";
ok(JSON.stringify(knownOf({ hand: 3, kh: ["a"], km: [["b", 0.5]] })) === '{"sure":["a"],"may":[["b",0.5]],"top":[],"bot":[]}' && !knownOf({ hand: 5 }) && knownOf({ hand: 1, ho: ["q"], kh: [] }).sure[0] === "q", "送られた公開の情報を読む");
const w = swapOf(lookup(DG).e); ok(w.k === "rev" && w.min === 5 && w.civ.join("") === "火自然" && w.race.join() === "ドラゴン", "革命チェンジの条件を読む");
ok(!swapOf("侵略ZERO：相手のターンの終わりに、唱えてもよい。") && swapOf("侵略：火のコマンド").race[0] === "コマンド", "侵略も読む（侵略ZERO は別の物）");
const DR = "ボルシャック・ドラゴン", o = { mana: [{ c: lookup(DR) }], board: [{ c: lookup(DR), b: 2 }], card: lookup };
ok(nextBreaks({ sure: [DG] }, o).join() === "3" && nextBreaks(null, o).join() === "2" && nextBreaks({ sure: ["青銅の鎧"] }, o).join() === "2", "次の相手のターンの打点に、見えている革命チェンジの分を足す");
// 先読みの配り方：見えている手札はいつも入る。見えていない分は今までどおり
const pool = [DG, DR, "青銅の鎧", "デーモン・ハンド", "スパイラル・ゲート", "ホーリー・スパーク"].flatMap((n) => [n, n, n, n]);
const cards = Object.fromEntries([...new Set(pool)].map((n) => [n, lookup(n)]));
const view = (pub) => ({ me: { hand: [DR, "青銅の鎧"], mana: Array(5).fill({ n: DR }), board: [], shield: Array(2).fill(DR), deck: Array(20).fill(DR), grave: [], turn: 5 }, opp: { hand: 3, mana: Array(5).fill({ n: DR }), board: [{ n: DR }], shield: 3, deck: 20, grave: [], turn: 5, pool, read: null, ...(pub ? { pub } : {}) }, used: [], cur: "me" });
const deal = (pub, k = 300) => { const { G, opool, pub: p } = L.simFromView(view(pub), cards); const out = []; for (let i = 0; i < k; i++) { const H = L.cloneFor(G, 0, L.mulberry(i + 1), { opool, pub: p }); out.push(H.P[1]); } return out; };
const has = (P, n) => P.hand.some((x) => x.c.n === n);
const pub = { sure: [DG], may: [["青銅の鎧", 0.5]], top: ["デーモン・ハンド"], bot: ["幻緑の双月"] };
const a = deal(null), b = deal({ sure: [DG], may: [], top: [], bot: [] }), c = deal({ ...pub, may: [] });
const r0 = a.filter((P) => has(P, DG)).length / 300;
ok(r0 > 0.2 && r0 < 0.7 && b.every((P) => has(P, DG) && P.hand.length === 3 && P.shield.length === 3), `見えている手札は、試し打ちの全部で相手の手札に入る（前は${Math.round(r0 * 100)}%だけ）`);
cards["幻緑の双月"] = lookup("幻緑の双月");
ok(deal({ ...pub, may: [] }, 60).every((P) => P.deck[0].c.n === "デーモン・ハンド" && P.deck.length === 20 && !has(P, "幻緑の双月") && !P.shield.some((x) => x.c.n === "幻緑の双月")) && c.length, "山札の上・中にあると分かっているカードは、手札とシールドに入れない");
const m = deal({ sure: [], may: [["幻緑の双月", 0.5]], top: [], bot: [] }).filter((P) => has(P, "幻緑の双月")).length / 300;
ok(m > 0.4 && m < 0.7, `見込みだけのカードは、その割合で入れる（${Math.round(m * 100)}%）`);
if (ng) process.exit(1);
