// 対戦中は、手で直接ほかのゾーンへ動かせない（12-27、src/moveRule.js）：node tools/move-limit-test.mjs
import { two } from "./pvp/two.mjs";
import { handFree, handStep, moveStop } from "../src/moveRule.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const V = { vs: true, game: true, auto: true };
ok(!handFree(V) && handFree({ ...V, vs: false }) && handFree({ ...V, game: false }) && handFree({ ...V, over: true }) && handFree({ ...V, tmp: true }) && handFree({ ...V, cpu: true }) && handFree({ ...V, auto: false }) && handFree({ ...V, reqs: 1 }) && handFree({ ...V, step: { k: "manual" } }), "動かせる時の決まり");
ok(handStep({ k: "note", text: "残りは手で処理してください" }) && !handStep({ k: "note", text: "（S・トリガーは使えない）" }) && !handStep({ k: "pick" }) && !handStep(null), "手で処理する手順の見分け");
const Z = ["hand", "battle", "mana", "grave", "shield", "deck", "hyper", "gr", "look"];
ok(Z.flatMap((f) => Z.filter((t) => t !== f).map((t) => [f, t])).filter(([f, t]) => !moveStop([f], t)).join("|") === "hand,mana|look,deck", "動かせるのは、手札→マナと、見たカードを山札へ戻す時だけ");
ok(moveStop(["grave"], "mana") && !moveStop(["grave"], "mana", { grave: true }) && moveStop(["hand", "battle"], "mana"), "墓地からのマナチャージは《マタン＝スイセン》がある時だけ");
const F = "予言者クルト", X = (n) => Array(n).fill(F), sh = process.argv[2];
const run = async (tag, name, o, body) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two(tag, o); if (o.solo) { await T.solo1(); T.A.S().change("点検", (s) => void (s.turn = 5)); } else ok(await T.start(), `${name}：始まる`);
  const { A } = T, q = (s) => A.w.document.querySelectorAll(s);
  const base = async (x = {}) => { A.set({ battle: X(2), hand: X(4), mana: 3, grave: X(2), deck: 15, shield: 5, ...x }); await T.run(1.5); };
  const cnt = () => Object.fromEntries(["hand", "battle", "mana", "grave", "shield", "deck"].map((z) => [z, A.z()[z].length]));
  const mv = async (f, t, n = 1, op = {}) => { const a = JSON.stringify(cnt()); A.S().handMove(A.z()[f].slice(0, n), t, op); await T.run(0.6); return JSON.stringify(cnt()) !== a; };
  await base(); await body({ T, A, q, base, cnt, mv, W: name + "：" });
  ok(!T.P.errs || !T.P.errs.length, `${name}：例外なし`, T.P.errs); return T;
};
const PAIRS = ["hand", "battle", "mana", "grave", "shield", "deck"].flatMap((f, _, l) => l.filter((t) => t !== f).map((t) => [f, t]));
const J = {
  vs: () => run("mla", "対戦", {}, async ({ T, A, q, base, cnt, mv, W }) => {
    const moved = []; for (const [f, t] of PAIRS) if (!(f === "hand" && t === "mana") && (await mv(f, t))) moved.push(`${f}→${t}`);
    ok(!moved.length, W + "決まりにない29通りは、どれも動かない", moved); ok(/対戦中は、.+へ直接動かせません。.*臨時で動かす/.test(A.txt()), W + "理由と「臨時で動かす」を知らせる");
    ok(!(await mv("hand", "shield", 3)) && !(await mv("hand", "deck", 1, { bottom: true })) && !(await mv("hand", "shield", 1, { faceUp: true })), W + "まとめて・山札の下・表向きのシールドも止める");
    ok(await mv("hand", "mana"), W + "マナチャージはできる"); ok(!(await mv("hand", "mana")), W + "2枚目のマナチャージは止める");
    const c0 = JSON.stringify(cnt()); A.S().draw(1); A.S().shuffleZone && A.S().shuffleZone("deck"); A.S().look && A.S().look("deck", "top", 3, true); await T.run(1); ok(JSON.stringify(cnt()) === c0 && !A.z().look.length, W + "手で引く・めくるは止める", cnt());
    // カードの画面
    A.S().setSel(A.z().hand[0]); await T.run(0.5); ok(q("[data-handno]").length === 1 && !/移動する/.test(A.txt()) && /マナチャージ/.test(A.txt()) && /使う（バトルへ）/.test(A.txt()), W + "カードの画面：移動のボタンのかわりに説明が出て、マナチャージと「使う」は残る");
    q("[data-handno] [data-tmpgo]")[0].click(); await T.run(0.5); ok(q("[data-tmpon]").length === 1, W + "説明の横のボタンで、臨時に入れる");
    ok((await mv("hand", "shield")) && (await mv("hand", "grave")) && (await mv("shield", "hand")) && (await mv("battle", "deck")), W + "臨時の間は、どこへでも動かせる"); ok(A.S().hist.entries.some((e) => /^臨時：/.test(e.label)), W + "記録に「臨時：」と残る");
    A.S().setSel(A.z().hand[0]); await T.run(0.5); ok(/移動する/.test(A.txt()), W + "臨時の間は、移動のボタンも出る"); A.S().setSel(null); A.S().setTmpMv(false); await T.run(0.5); ok(!(await mv("hand", "grave")), W + "臨時を終えると、また止まる");
    // 効果で動く時・普通に使う時
    await base({ hand: ["フェアリー・ライフ", F], mana: Array(5).fill("青銅の鎧"), battle: 0 }); A.S().useCard(A.z().hand[0], "grave", "spell"); await T.run(4); for (let i = 0; i < 6 && A.z().mana.length < 6; i++) { A.click(/^(支払う|決定|唱える|使う|次へ|する).*/); await T.run(2); } ok(A.z().mana.length === 6 && A.names("grave").includes("フェアリー・ライフ"), W + "呪文と、効果でマナに置く動きは止めない", [cnt(), A.bs().slice(0, 200)]);
    // 手で処理する効果の間
    await base(); A.S().setFx({ key: "tst", name: "点検", kind: "creature", steps: [{ k: "manual", text: "点検の文" }, { k: "finish" }], i: 0, wait: [], src: A.z().battle[0] }); await T.run(0.5); ok((await mv("hand", "shield")) && (await mv("mana", "grave")), W + "読めない文を手で処理している間は動かせる");
    A.S().setFx(null); await T.run(0.5); ok(!(await mv("hand", "shield")), W + "その処理が終われば止まる");
    A.S().setFx({ key: "ts2", name: "点検", kind: "creature", steps: [{ k: "note", text: "（S・トリガーは使えない）" }, { k: "finish" }], i: 0, wait: [], src: A.z().battle[0] }); await T.run(0.5); ok(!(await mv("hand", "shield")), W + "お知らせだけの手順の間は止める"); A.S().setFx(null); await T.run(0.5);
    // 相手から「手で処理してください」が来た時・相手のターン
    const { B } = T; B.set({ hand: X(4), battle: 0, mana: 3, shield: 5, deck: 15 }); await T.run(1); const bh = () => B.z().hand.length, h0 = bh();
    B.S().handMove([B.z().hand[0]], "shield"); await T.run(0.6); ok(bh() === h0, W + "相手のターンも止める"); B.S().handMove([B.z().hand[0]], "mana"); await T.run(0.6); ok(bh() === h0, W + "まだ自分のターンが来ていなくても、マナチャージは止める");
    A.S().vsSend({ t: "req", by: "点検", text: "自分のカードを1枚墓地に置く" }); await T.run(4); ok(/手で処理してください/.test(B.txt()), W + "手で処理の依頼が届く"); B.S().handMove([B.z().hand[0]], "grave"); await T.run(0.6); ok(bh() === h0 - 1, W + "依頼を処理する間は動かせる"); B.click(/^処理した$/); await T.run(1); B.S().handMove([B.z().hand[0]], "grave"); await T.run(0.6); ok(bh() === h0 - 1, W + "「処理した」の後は止まる");
  }),
  cpu: () => run("mlb", "CPU対戦", { cpu: true }, async ({ A, q, cnt, mv, W, T }) => {
    const moved = []; for (const [f, t] of PAIRS) if (!(f === "hand" && t === "mana") && (await mv(f, t))) moved.push(`${f}→${t}`); ok(!moved.length, W + "決まりにない29通りは、どれも動かない", moved);
    ok(await mv("hand", "mana"), W + "マナチャージはできる"); A.S().setTmpMv(true); await T.run(0.4); ok(await mv("hand", "shield"), W + "臨時の間は動かせる"); A.S().setTmpMv(false); await T.run(0.4);
    const n0 = A.st().turn; A.click(/^ターン終了/); await T.run(120, () => A.st().turn > n0 && A.S().vsTurn === "me"); ok(A.st().turn > n0 && A.S().vsTurn === "me", W + "CPUは自分の番を最後まで進める", [n0, A.st().turn, A.S().vsTurn, A.bs().slice(0, 200)]);
  }),
  solo: () => run("mlc", "一人回し", { solo: true }, async ({ A, q, base, mv, W, T }) => {
    const stop = []; for (const [f, t] of PAIRS) { if (!A.z()[f].length) await base(); if (!(await mv(f, t))) stop.push(`${f}→${t}`); A.S().fxRef.current && A.S().fxStop && A.S().fxStop(); await T.run(0.3); }
    ok(!stop.length, W + "今までどおり、30通り全部動かせる", stop); const n = A.z().hand.length; A.S().draw(1); await T.run(0.5); ok(A.z().hand.length === n + 1, W + "手で引ける");
    A.S().setSel(A.z().hand[0]); await T.run(0.5); ok(/移動する/.test(A.txt()) && !q("[data-handno]").length, W + "カードの画面に移動のボタンが出る");
  }),
  // 12-27（案54・55）：人との対戦は「効果を自動で処理」がいつも入る。「手で軽減」は臨時の間だけ
  lock: () => run("mld", "自動を切った人の対戦", { opt: { auto: false, payMana: true } }, async ({ T, A, q, base, cnt, mv, W }) => {
    const sw = async (P) => { P.click(/メニュー/); await T.run(0.5); return P.w.document.querySelectorAll('[data-setsw="auto"]')[0]; }, saved = () => JSON.parse(A.w.localStorage.getItem("dmlog_solo_opt")).auto;
    ok(!(await mv("hand", "shield")), W + "手で直接は動かせない");
    const b = await sw(A); ok(b && b.getAttribute("aria-checked") === "true" || (b && b.props && b.props["aria-checked"] === true), W + "設定は「入」に見える"); b.click(); await T.run(0.5);
    ok(/人との対戦では切れません/.test(A.txt()) && /元の「切」に戻ります/.test(A.txt()), W + "押すと、切れないわけを出す"); ok(saved() === false, W + "端末の設定は「切」のまま変えない", saved()); A.click(/^閉じる$/); await T.run(0.5); if (/人との対戦では切れません/.test(A.txt())) { A.S().setSel(null); }
    await base({ hand: ["フェアリー・ライフ", F], mana: Array(5).fill("青銅の鎧"), battle: 0 }); A.S().useCard(A.z().hand[0], "grave", "spell"); await T.run(1);
    ok(!!A.S().pay && !/手で軽減/.test(A.txt()), W + "支払いの画面に「手で軽減」がない"); const p0 = A.S().pay, c0 = A.S().payInfo(p0).cost; ok(A.S().payInfo({ ...p0, manual: 1 }).cost === c0, W + "前に入れた「手で軽減」も数えない", c0);
    A.S().setTmpMv(true); await T.run(0.5); ok(/手で軽減/.test(A.txt()) && A.S().payInfo({ ...p0, manual: 1 }).cost === c0 - 1, W + "臨時の間は使える"); A.S().setTmpMv(false); await T.run(0.5); A.S().setPay({ ...p0, chosen: A.z().mana.slice(0, 2) }); await T.run(0.5);
    A.click(/^(支払う|実行)/); await T.run(5); ok(A.z().mana.length === 6, W + "切っていた人でも、呪文の効果は自動で進む", [cnt(), A.bs().slice(0, 160)]);
    await base({ battle: ["松本大大大先生"], hand: ["ボルシャック・ドラゴン"], mana: 7 }); A.S().useCard(A.z().hand[0], "battle"); await T.run(1); ok(/手で軽減/.test(A.txt()), W + "自動で数えられない《松本大大大先生》がいる間は使える"); A.S().setPay(null); await T.run(0.5);
    // 強制の軽減が自動で入る（前は「手で軽減」が要った物）
    const pay = async (o, m) => { await base({ battle: 0, mana: 6, deck: 6, shield: 3, ...o }); A.S().useCard(A.z().hand[0], m ? "grave" : "battle", m); await T.run(1); const p = A.S().pay, v = p ? [A.S().payInfo(p).cost, p.reds.map((r) => r.label).join()] : null; A.S().setPay(null); await T.run(0.3); return v; };
    const v1 = await pay({ battle: ["ボルシャック・ドラゴン", "ボルシャック・ドラゴン"], grave: 0, mana: Array(8).fill("ボルシャック・ドラゴン"), hand: ["幻獣竜機ボルパンサー／ブレイズ・インパクト"] }, "spell"); ok(v1 && v1[0] === 7, W + "《ブレイズ・インパクト》のシンパシーが入る（11→7）", v1);
    const v2 = await pay({ battle: ["零", "夢幻なる零龍"], grave: 0, hand: ["解体人形ジェニー"] }); ok(v2 && /《零》：コストを1少なく/.test(v2[1]), W + "《零》の軽減が選べる", v2);
    await base({ battle: ["ボルシャック・ドラゴン"], hand: ["ブランド ＜ガイアール・ゼロ.Star＞"], mana: 6, deck: 6, shield: 3 }); const al = A.S().altOptions(A.z().hand[0]).map((o) => o.title).join(); ok(/3少なくして召喚（コスト7）/.test(al), W + "《ガイアール・ゼロ.Star》を3少なく召喚できる", al);
    await base({ battle: 0, hand: ["大獄の封殺ディアス Z"], grave: 6, mana: 6, deck: 6, shield: 3 }); const a2 = A.S().altOptions(A.z().hand[0]).map((o) => o.title).join(); ok(/ディアボロス Z》として召喚（コスト10）/.test(a2), W + "《ディアボロス Z》のシンパシーが入る（16→10）", a2);
  }),
  // CPU対戦と一人回しは今のまま
  keep: async () => {
    await run("mle", "自動を切ったCPU対戦", { cpu: true, opt: { auto: false, payMana: true } }, async ({ A, T, q, base, mv, W }) => { ok(await mv("hand", "shield"), W + "切った時は、今までどおり手で動かせる"); A.click(/メニュー/); await T.run(0.5); ok(!/人との対戦では切れません/.test(A.txt()) && String(q('[data-setsw="auto"]')[0].getAttribute("aria-checked")) === "false", W + "設定は「切」のまま"); });
    await run("mlf", "一人回しの支払い", { solo: true, opt: { payMana: true } }, async ({ A, T, base, W }) => { await base({ hand: ["フェアリー・ライフ", F], mana: Array(5).fill("青銅の鎧"), battle: 0 }); A.S().useCard(A.z().hand[0], "grave", "spell"); await T.run(1); ok(/手で軽減/.test(A.txt()), W + "「手で軽減」は今までどおり出る"); });
  },
};
for (const k of sh ? [sh] : ["vs", "cpu", "solo", "lock", "keep"]) await J[k]();
console.log(ng ? `${ng} NG` : "すべて OK"); process.exit(ng ? 1 : 0);
