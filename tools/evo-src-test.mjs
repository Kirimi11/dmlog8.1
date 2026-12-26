// 12-25 ユーザーの報告4件：進化元にできるカード・S-MAX進化・CPUの S-NEO進化（墓地）・離れたクリーチャーのメテオバーン
// 使い方：node tools/evo-src-test.mjs（場面は別々に同時に動かす。約40秒）
import { spawn } from "node:child_process";
import fs from "node:fs";
const ME = process.argv[1], PART = process.env.PART;
const J = "アビスラブ＝ジャシン帝", G = "アビスガルド＝ジャシン帝", SF = "愛銀河マーキュリー・スターフォージ", F = "A・ザラシー", K = "一王二命三眼槍の封", CS = "CRY-S-MAX ジャオウガ", GR = "鬼黒皇グレイテスト・ジャオウガ";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + x}`); };
const SC = ["cpu", "leave", "back", "over", "wait", "none", "vortex", "all", "yobi"];
if (!PART) {
  const run = process.env.UNIT ? [] : Promise.all(SC.map((p) => new Promise((r) => { const q = spawn(process.execPath, [ME], { env: { ...process.env, PART: p } }); let o = ""; q.stdout.on("data", (x) => (o += x)); q.stderr.on("data", (x) => (o += x)); q.on("close", (code) => r({ code, o })); })));
  const { findCard } = await import("./cpu-cards.mjs");
  const { evoInfo, evoMatch } = await import("../src/effects.js");
  const { evoPoolOf } = await import("../src/fx/evozone.js");
  const { evoPick } = await import("../src/cpuEvo.js");
  const { loseEvoPI, loseEvoOkPI } = await import("../src/fx/pI.js");
  const { evoOkIds } = await import("../src/fx/ga.js");
  const c = (n) => findCard(n) || (() => { throw new Error("カードがない：" + n); })();
  const d = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8")), tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
  const L = (Array.isArray(d) ? d : d.list).map((x) => { const t = tx[x.n] || []; return { ...x, e: t[0] || "", ...(x.b ? { b: x.b.map((f, i) => ({ ...f, e: t[i + 1] || "" })) } : {}) }; });
  const cre = (x) => [x, ...(x.b || [])].some((f) => /クリーチャー/.test(f.t || ""));
  // ① 全カード：バトルゾーン以外からの進化で、文にない「クリーチャーではないカード」が候補に出ない
  const s = { z: {}, cards: {} }, ids = L.map((x, i) => ((s.cards["i" + i] = { c: x, n: x.n, up: true }), "i" + i));
  let bad = [], n = 0;
  for (const x of L) {
    const i = evoInfo(x); if (!i || (i.froms || [i.from]).every((z) => z === "battle")) continue; n++;
    if (/呪文|カード|シールド/.test(i.cond)) continue;
    const z = (i.froms || [i.from]).find((q) => q !== "battle"); s.z = { [z]: ids, battle: [] };
    const h = evoPoolOf(s, "x", i, cre).filter((y) => !cre(s.cards[y].c)); if (h.length) bad.push(x.n);
    if (!evoPoolOf(s, "x", i, cre).some((y) => evoMatch(i, s.cards[y].c))) bad.push(x.n + "（候補なし）");
  }
  ok(!bad.length && n > 50, `墓地・手札・マナなどからの進化${n}枚：クリーチャーだけが候補`, bad.slice(0, 5).join("、"));
  const pool = (name, z, l) => { const t = { z: { [z]: l.map((_, j) => "h" + j), battle: [] }, cards: Object.fromEntries(l.map((y, j) => ["h" + j, { c: c(y), n: y, up: true }])) }, i = evoInfo(c(name)); return evoPoolOf(t, "x", i, cre).filter((y) => evoMatch(i, t.cards[y].c)).map((y) => t.cards[y].n); };
  ok(pool(SF, "hand", [F, "邪侵入", K, "フットレス＝トレース／「力が欲しいか？」"]).join() === [F, "フットレス＝トレース／「力が欲しいか？」"].join(), "スターフォージ：呪文・タマシードは選べず、ツインパクトは選べる");
  ok(pool("「魔力」の極 ダークマター", "grave", [F, "邪侵入"]).join() === "邪侵入", "墓地呪文進化は呪文のまま");
  ok(pool("愛銀河ヴィーナス・コズミックノヴァ", "shield", [F, "邪侵入", K]).length === 3, "シールド進化（カードを3枚）は何でも");
  ok(pool(J, "grave", [G, "月に彷徨うアビス", F]).join() === G, "アビス・クリーチャーは種族で見る");
  // ② S-MAX進化はどのカードの上にも置けない
  const sm = L.filter((x) => /S-MAX進化/.test(x.t || ""));
  ok(sm.length > 10 && sm.every((x) => evoInfo(x) === null && !evoOkIds(["a"], { a: { c: x } }, c(K), evoInfo, evoMatch).length), `S-MAX進化${sm.length}枚は、カードの上に置けない`);
  { const sp = loseEvoPI("このタマシードから進化できるコスト5以下のデモニオ・クリーチャーを1体、自分の手札からこの上に置いてもよい"), can = (y) => loseEvoOkPI(sp, c(y), c(K), evoInfo, evoMatch);
    ok(!can(CS) && can(GR), "三眼槍の負けるかわりに：CRY-S-MAX は置けず、グレイテスト（スター進化）は置ける"); }
  // ③ CPU：墓地に重ねられるなら、場のクリーチャーを減らさない
  const pk = (l) => evoPick({ n: J, cost: 5, p: 9000, opt: true }, l);
  ok(pk([{ id: "b", n: "邪魂のジャシン帝", zone: "battle", cost: 4, p: 6000, sick: true }, { id: "g", n: G, zone: "grave", cost: 7, p: 9000 }]).id === "g", "CPU：場より墓地を先に選ぶ");
  ok(pk([{ id: "g", n: "深淵の禁忌 アビスベル＝ジャシン帝", zone: "grave", cost: 13, p: 1 }]).id === "g", "CPU：重いカードしかなくても重ねる");
  const rs = await run;
  rs.forEach((r) => (r.code && ng++, process.stdout.write(r.o)));
  console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
}
const { two } = await import("./pvp/two.mjs");
const T = await two("es" + PART, { cpu: true }); if (!(await T.start())) { console.log("NG 対戦が始まらない"); process.exit(1); }
const { A, B } = T, labs = (P, h) => P.S().hist.entries.slice(h).map((e) => e.label).join(" / ");
const under = (P, i) => (P.st().cards[i].under || []).map((u) => P.st().cards[u].n);
const NG0 = /バトルゾーンを離れたので/;
if (PART === "cpu") {
  A.set({ hand: 0, mana: 1 }); B.set({ hand: [J], grave: [G, F], mana: Array(6).fill(J), battle: ["邪魂のジャシン帝"] }); await T.run(2);
  A.click(/^ターン終了/); for (let i = 0; i < 24 && !B.names("battle").includes(J); i++) await T.run(1); await T.run(1);
  const j = B.z().battle.find((i) => B.st().cards[i].n === J);
  ok(j && under(B, j).join() === G && B.names("battle").includes("邪魂のジャシン帝"), "CPU：S-NEO進化（墓地）で墓地のアビスに重ね、場のクリーチャーは残す", labs(B, 0).slice(-300));
} else if (PART === "none") { // 進化元なしでは出せない（総合ルール 801.1）
  const D1 = "死神術士デスマーチ", D2 = "死神竜凰ドルゲドス", NB = /^進化元なしで出す/, free = () => A.z().mana.filter((i) => !A.st().cards[i].tap).length, clear = async () => { A.S().setF(null); A.S().clearUI(); await T.run(0.5); };
  const put = async (names) => { const S = A.S(), ids = names.map((n) => A.z().hand.find((i) => A.st().cards[i].n === n)), x = A.z().battle[0]; S.queue([S.mkEff(x, "点検", [{ k: "pick", from: "hand", to: "battle", n: names.length, f: {}, upTo: true, src: x }], "creature")]); await T.run(1); if (A.fx()) A.S().fxDo(ids); /* 選べる物がなければ、画面を出さずに進んでいる */ await T.run(1.5); };
  B.set({ battle: [F], hand: 3 });
  A.set({ battle: [F], hand: [D1], grave: [], mana: Array(6).fill(D2) }); await T.run(2);
  const id = A.z().hand[0], m0 = free();
  A.S().useCard(id, "battle", "creature", { cost: 0, label: "点検" }); await T.run(1); if (A.btn(/^(支払う|決定|出す)/)) A.click(/^(支払う|決定|出す)/); await T.run(1);
  ok(A.z().hand.includes(id) && !A.btn(NB) && free() === m0, "召喚：進化元がなければ出せず、手札に残る（マナも減らない）", labs(A, 0).slice(-200)); await clear();
  await put([D1]); ok(A.names("hand").includes(D1) && !A.btn(NB), "効果：進化元がなければ手札に残る", labs(A, 0).slice(-200)); await clear();
  A.set({ battle: [F], hand: [D1, D2, F], grave: [D2] }); await T.run(1);
  await put([D1]); ok(!!A.S().evoNow && /進化して出す/.test(A.bs()) && !/進化元なしで出す/.test(A.bs()), "効果：進化元がある時も「進化元なしで出す」は出ない"); await clear();
  await put([D1, D2, F]);
  for (let i = 0; i < 4 && A.S().evoNow; i++) { A.S().evoPick([A.z().grave[0]]); await T.run(1.5); }
  ok(A.names("hand").join() === D2 && A.names("battle").includes(D1) && A.names("battle").filter((n) => n === F).length === 2, "まとめて出す：進化元が足りない1枚だけ手札に残り、ほかは出る", `手札 ${A.names("hand")}／場 ${A.names("battle")} ${labs(A, 0).slice(-300)}`);
} else if (["vortex", "all", "yobi"].includes(PART)) { // 効果で出す時も、墓地に重ねるか選べる
  const V = "炎氷渦と鎮魂禍の決断", D1 = "死神術士デスマーチ", U = "邪形 ウミ＝アリミ", nm = (i) => A.st().cards[i].n, evo = async (n) => { const g = [...A.z().battle, ...A.z().grave].find((i) => nm(i) === n); A.S().evoPick(g != null ? [g] : []); await T.run(1.5); };
  const run = async (steps) => { const S = A.S(), x = A.z().battle[0]; S.queue([S.mkEff(x, "点検", steps.map((y) => ({ ...y, src: x })), "creature")]); await T.run(2); };
  B.set({ battle: [F], hand: 3 });
  if (PART === "vortex") { // ユーザーの報告：自分の番に《炎氷渦と鎮魂禍の決断》（パーフェクト・ヴォルテックス）で墓地から出した時
    A.set({ hand: [V, F], grave: [J, J, G, U], mana: 7, deck: 10, battle: ["邪幽 ジャガイスト"] }); await T.run(2);
    A.S().useCard(A.z().hand[0], "grave", "spell", { cost: 0, label: "点検" }); await T.run(1.5);
    const plus = () => [...A.w.document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "＋")[2];
    plus().click(); await T.run(0.4); plus().click(); await T.run(0.4); A.click(/^決定/); await T.run(1);
    for (const src of [G, U]) { const j = A.z().grave.find((i) => nm(i) === J); A.S().fxDo([j]); await T.run(1.5); ok(A.S().evoNow, "決断から出す：進化元を選ぶ画面が出る"); { const t = A.txt(), g = t.indexOf("墓地（"), b = t.indexOf("バトルゾーン（"); ok(g >= 0 && b > g, "場にも候補がある時は、墓地の候補を先に見出しつきで出す", `${g}/${b} ${t.slice(-300)}`); } if (A.S().evoNow) await evo(src); ok(under(A, j).join() === src, `決断から出す：墓地の《${src}》に重なる`, labs(A, 0).slice(-300)); }
  } else if (PART === "all") {
    A.set({ battle: [F], hand: 1, grave: [F, F, U], deck: 10 }); await T.run(1);
    await run([{ k: "all", from: "grave", to: "battle", f: { type: "クリーチャー" }, tap: false, may: false }]);
    ok(!A.S().evoNow && A.names("battle").length === 4 && !A.names("grave").length, "すべて出す：進化がなければ前と同じ", `場 ${A.names("battle")}`);
    A.S().setF(null); A.set({ battle: [F, G], hand: 1, grave: [J, F, D1], deck: 10 }); await T.run(2);
    await run([{ k: "all", from: "grave", to: "battle", f: { type: "クリーチャー" }, tap: false, may: false }]);
    ok(A.S().evoNow, "すべて出す：ジャシン帝の進化元を聞く", JSON.stringify(A.fx() || 0).slice(0, 300)); await evo(G); await T.run(2);
    const j = A.z().battle.find((i) => nm(i) === J);
    ok(j && under(A, j).join() === G && A.names("battle").filter((n) => n === F).length === 2 && A.names("grave").join() === D1, "すべて出す：重ねて出し、ほかも出て、進化元のない進化クリーチャーは墓地に残る", `場 ${A.names("battle")}／墓地 ${A.names("grave")} ${labs(A, 0).slice(-300)}`);
  } else {
    A.set({ battle: ["魔誕の獅子デスライガー"], hand: 1, grave: [G], deck: [F, J, F, U, F] }); await T.run(2);
    await run([{ k: "until", n: 2, may: true, f: { type: "クリーチャー", ltSrc: true }, to: "battle", cond: "このクリーチャーよりコストが小さいクリーチャー" }, { k: "rest", to: "deck", bottom: true, shuffle: true, ifPrev: true }]);
    if (!A.S().evoNow) { A.click(/^(実行|する$|決定$)/); await T.run(2); }
    ok(A.S().evoNow, "2体のヨビニオン：進化元を聞く", labs(A, 0).slice(-300) + JSON.stringify(A.fx() || 0).slice(0, 300) + `場 ${A.names("battle")}`); if (A.S().evoNow) await evo(G); await T.run(3);
    const j = A.z().battle.find((i) => nm(i) === J);
    ok(j && under(A, j).join() === G && A.names("battle").includes(F) && !A.z().look.length, "2体のヨビニオン：重ねて出し、もう1体も出て、残りは山札の下", `場 ${A.names("battle")}／見ている ${A.names("look")} ${labs(A, 0).slice(-400)}`);
  }
} else {
  A.set({ battle: [SF, F], hand: 3, deck: 14, shield: 3 }); B.set({ battle: [F, "予言者クルト"], hand: 3 }); await T.run(2);
  const x = A.z().battle[0], S = A.S();
  const stack = (s, i, n) => { const u = s.z.deck.splice(0, n); s.cards[i] = { ...s.cards[i], under: u }; };
  S.change("下に3枚", (s) => stack(s, x, 3)); await T.run(1);
  const h0 = S.hist.entries.length, leave = (s) => { const u = s.cards[x].under || []; s.z.battle = s.z.battle.filter((q) => q !== x); s.z.hand.push(x); s.z.grave.push(...u); s.cards[x] = { ...s.cards[x], under: [], tap: false }; };
  if (PART === "wait") { // 待機の一覧にある間に離れる
    const e = (nm, st) => S.mkEff(x, nm, st, "attack"), d = [{ k: "draw", n: 1, may: true, upTo: false, src: x }];
    S.queue([e("ほかの効果", d), S.mkEff(x, SF, S.abilParts(x, "attack").flat(), "attack")]); await T.run(1);
    ok((A.fx() && (A.fx().wait || []).some((w) => w.name === SF)), "待機の一覧に入っている（場面の確かめ）", JSON.stringify(A.fx() || 0).slice(0, 200));
    S.change("離れる", leave); await T.run(1.5);
    ok(!(A.fx() && [A.fx(), ...(A.fx().wait || [])].some((w) => w.name === SF)) && NG0.test(labs(A, h0)), "待機中に離れたら、一覧から消える", labs(A, h0));
  } else {
    S.attack(x, "player"); await T.run(1.2);
    ok(A.step() && A.step().from === "under", "メテオバーンが誘発している（場面の確かめ）");
    if (PART === "leave") {
      S.change("離れる", leave); await T.run(1.5);
      ok(!A.fx() && NG0.test(labs(A, h0)) && !/引く/.test(labs(A, h0)), "離れたら、メテオバーンは使えない", labs(A, h0));
    } else if (PART === "back") { // 離れて、出し直した（別のクリーチャー）
      S.change("離れて出し直す", (s) => { leave(s); s.z.hand = s.z.hand.filter((q) => q !== x); s.z.battle.push(x); stack(s, x, 3); s.cards[x] = { ...s.cards[x], entK: (s.entN = (s.entN || 0) + 1) }; }); await T.run(1.5);
      ok(NG0.test(labs(A, h0)) && under(A, x).length === 3, "出し直したクリーチャーの下のカードは使えない", labs(A, h0));
    } else if (PART === "over") { // 上に別のクリーチャーが進化した（侵略など。公式Q&A 43745）
      const y = A.z().hand[0];
      S.change("上に進化", (s) => { const u = s.cards[x].under; s.z.hand = s.z.hand.filter((q) => q !== y); s.z.battle[s.z.battle.indexOf(x)] = y; s.cards[x] = { ...s.cards[x], under: [] }; s.cards[y] = { ...s.cards[y], under: [x, ...u], tap: true, entK: (s.entN = (s.entN || 0) + 1) }; if (s.atk) s.atk = { ...s.atk, id: y }; }); await T.run(1.5);
      const f = A.fx(); ok(f && f.src === y && A.step() && A.step().from === "under", "上に進化したら、そのクリーチャーの下から選べる", JSON.stringify(f || 0).slice(0, 200));
      const h1 = A.z().hand.length; A.S().fxDo([x]); await T.run(1); A.click(/^(引く|する$|2枚引く|決定)/); await T.run(1);
      ok(A.z().grave.includes(x) && under(A, y).length === 3, "メテオバーンを持つクリーチャー自身も墓地に置ける", `手札 ${h1}→${A.z().hand.length} ${labs(A, h0)}`);
    }
  }
}
ok(!T.P.errs.length, `${PART}：エラーなし`, JSON.stringify(T.P.errs.slice(0, 2)).slice(0, 300));
process.exit(ng ? 1 : 0);
