// 12-28：「各ターンに1度」の能力（《龍素記号wD サイクルペディア》「手札から呪文を唱えた時、もう一度」など）を、いつ・何回使えるか。
// 公式Q&A 41157（出し直したら別のカード）・42364（1体につき1度）・41155／44212（使わなかった時は使っていない）・42927。人どうしの2画面と、CPUが動かす画面。ONLY=ことば・V=1
import { spawn } from "node:child_process";
if (!process.env.PART && !process.env.ONLY) {
  const rs = await Promise.all([0, 1, 2, 3].map((i) => new Promise((r) => { const c = spawn(process.execPath, [process.argv[1]], { env: { ...process.env, PART: String(i) } }); let o = ""; c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (o += d)); c.on("exit", (code) => r({ code, o })); })));
  const bad = rs.filter((x) => x.code); console.log(rs.map((x) => x.o.replace(/^ALL OK\n/m, "")).join("") + (bad.length ? "NG あり" : "ALL OK")); process.exit(bad.length ? 1 : 0);
}
const { two } = await import("./pvp/two.mjs");
let ng = 0, uid = 0, sn = 0, T, A, B; const V = process.env.V, ONLY = process.env.ONLY;
const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c && !V ? "" : "　" + x}`); };
const F = "予言者クルト", W = "龍素記号wD サイクルペディア", TE = "蒼狼の大王 イザナギテラス", DR = "サイバー・ブレイン", EN = "エナジー・ライト", SH = "蝕王の晩餐", FA = "フォース・アゲイン", TW = "氷牙レオポル・ディーネ公／エマージェンシー・タイフーン";
const put = (P, o) => { P.S().clearUI(); P.S().change("点検：盤面を決める", (s) => {
  s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = [];
  for (const [z, v] of Object.entries({ deck: 25, hand: 0, shield: 5, mana: 0, ...o })) for (const x of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) {
    const e = T.P.S[P.k].e, i = "t" + ++uid, c = e.findCard(e.cardsNow(), x); if (!c) throw new Error("カードがない：" + x);
    s.cards[i] = { id: i, n: x, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}) }; s.z[z].push(i);
  }
  for (const k of ["lookFrom", "lookHold", "atk", "oppAtk"]) delete s[k]; s.reveal = false; s.atk = null; s.oppAtk = false;
}); };
const all = (P, n) => Object.values(P.st().cards).filter((c) => c.n === n && Object.values(P.z()).some((q) => q.includes(c.id))).map((c) => c.id), id = (P, n, k = 0) => all(P, n)[k];
const at = (P, i) => Object.keys(P.z()).find((k) => P.z()[k].includes(i));
let P0; // 動かす人（A か B）
const labs = (h = 0) => P0.S().hist.entries.slice(h).map((e) => e.label), casts = (n, h) => labs(h).filter((l) => l.includes(`《${n}》を`) && /唱える/.test(l) && !/唱えた/.test(l)).length;
// 進める：re はもう一度唱えるか（true・false・毎回の答えの並び）。want：選ぶカードの名前（先の物から）
const run = async (want = [], re = true, sec = 30) => { const P = P0; let still = 0, ans = Array.isArray(re) ? [...re] : null;
  for (let i = 0; i < sec * 2 && still < 5; i++) {
    const f = P.fx(), st = P.step(); if (!f) { still++; await T.run(0.5); continue; } still = 0;
    const cs = [...new Set(P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")))], hit = want.flatMap((n) => cs.filter((c) => (P.st().cards[c] || {}).n === n));
    if (V > 1) console.log("  ", f.name, JSON.stringify(st || null).slice(0, 170), "|待", (f.wait || []).map((w) => w.name + w.i).join(), "|", cs.length, P.bs().slice(0, 120));
    if (!st) P.S().fxResolve((f.wait.find((w) => want.includes("順:" + w.name)) || f.wait[0]).key);
    else if (st.k === "pick" && st.thatPick !== undefined ? 1 : st.k === "pick" && st.to === "cast" && f.name === W && f.kind === "castme") { const y = ans ? (ans.length ? ans.shift() : false) : re; if (y && cs.length) P.S().fxDo(cs.slice(0, 1)); else no(P); }
    else if (st.k === "draw") P.S().fxDo([], st.n);
    else if (st.k === "pick" && hit.length) P.S().fxDo(hit.slice(0, st.n || 1));
    else if (st.k === "pick" && !st.may && !st.upTo && cs.length) P.S().fxDo(cs.slice(0, st.n || 1));
    else if (st.k === "pick") no(P);
    else P.click(/^(使う|する|唱える|出す|次へ|決定|今の並びで|確認した)/) || P.S().fxDo([]);
    await T.run(0.5);
  } };
const no = (P) => P.click(/^(唱えない|使わない|選ばない|しない|出さない|引かない|次へ)/);
const scene = async (name, a, fn, o = {}) => {
  if (ONLY ? !name.includes(ONLY) : sn++ % 4 !== +process.env.PART) return;
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  T = await two("rc" + ++uid, o.cpu ? { cpu: true } : {}); if (!(await T.start())) return ok(false, name + "：対戦が始まらない"); ({ A, B } = T); P0 = o.me === "B" ? B : A;
  put(P0, a); put(P0 === A ? B : A, {}); await T.run(3); for (let i = 0; i < 6 && P0.fx(); i++) { P0.S().fxStop(); await T.run(0.5); }
  const t = (c, m, x) => ok(c, `${name}：${m}`, `${x ?? ""}　${labs().slice(-9).join(" / ").slice(0, 900)}`);
  try { await fn(t); } catch (e) { t(false, "例外", e.stack.slice(0, 400)); }
  t(!T.P.errs.length, "エラーなし", JSON.stringify(T.P.errs.slice(0, 2)).slice(0, 400)); if (!o.cpu) t(!P0.fx() && !P0.z().use.length, "止まらない・唱えかけが残らない", JSON.stringify(P0.step()));
};
const cast = (i) => P0.S().useCard(i, "grave", "spell", { label: "点検", cost: 0 }), summon = (i) => P0.S().useCard(i, "battle", "creature", { label: "点検", cost: 0 });
const mv = (i, z, m = "点検：動かす") => P0.S().change(m, (s) => { for (const k of Object.keys(s.z)) s.z[k] = s.z[k].filter((y) => y !== i); P0.S().place ? 0 : 0; s.z[z].push(i); });
const eff = (steps, src) => P0.S().queue([P0.S().mkEff(src ?? P0.z().battle[0], "点検", steps, "point")]);
const flick = async (i) => { eff([{ k: "pick", from: "battle", n: 1, to: "grave", only: [i], f: {}, cond: "破壊" }, { k: "pick", from: "grave", n: 1, to: "battle", only: [i], f: {}, cond: "出す" }]); await run([W], false); }; // 破壊して出し直す（ジャストダイバー・出た時は使わない）

if (process.env.PART === "0") { // 使った印の鍵：カードの id と、鍵の中のターンの数字を取り違えない
  const { onceOf, onceDrop } = await import("../src/fx/once.js");
  ok(!onceOf("12:5:m:u:x", 5) && onceOf("12:5:m:u:x", 12) && onceOf("dl:12", 12) && !onceOf("dl:12:5", 5) && onceOf("b12_3", 12) && !onceOf("b12_3", 1), "離れたカードの印だけを消す");
  ok(JSON.stringify(onceDrop({ "dl:3": 1, "4:3": 1 }, 3)) === '{"4:3":1}', "ほかのカードの印は残る");
}
await scene("手札から唱えた", { battle: [W], hand: [DR] }, async (t) => { cast(id(P0, DR)); await run(); t(casts(DR) === 2, "2回", casts(DR)); });
await scene("テラスの効果で手札から唱えた", { battle: [W], hand: [TE, EN] }, async (t) => { summon(id(P0, TE)); await run([EN]); t(casts(EN) === 2, "2回", casts(EN)); });
await scene("届いた報告と同じ：前に使ったサイクルペディアが同じターンに出直した", { battle: [W, F], hand: [EN, TE, SH] }, async (t) => {
  const w = id(P0, W); cast(id(P0, EN)); await run(); t(casts(EN) === 2, "1枚目も2回", casts(EN)); await flick(w); t(at(P0, w) === "battle", "出直した");
  const h = P0.S().hist.entries.length; summon(id(P0, TE)); await run([SH, F]); t(casts(SH, h) === 2, "出直したので、また2回唱えられる（公式Q&A 41157）", casts(SH, h)); });
await scene("使ったまま、出直していない", { battle: [W], hand: [EN, DR] }, async (t) => { cast(id(P0, EN)); await run(); cast(id(P0, DR)); await run(); t(casts(EN) === 2 && casts(DR) === 1, "2枚目は1回だけ", casts(EN) + "・" + casts(DR)); });
await scene("使わなかった時", { battle: [W], hand: [EN, DR] }, async (t) => { cast(id(P0, EN)); await run([], false); cast(id(P0, DR)); await run(); t(casts(EN) === 1 && casts(DR) === 2, "次の呪文で使える（公式Q&A 41155・44212）", casts(EN) + "・" + casts(DR)); });
await scene("2体いる時", { battle: [W, W], hand: [EN, DR, "ブレイン・チャージャー"] }, async (t) => { cast(id(P0, EN)); await run(); t(casts(EN) === 2, "1枚の呪文は2回まで（公式Q&A 42364）", casts(EN)); cast(id(P0, DR)); await run(); t(casts(DR) === 2, "もう1体の分で、次の呪文も2回", casts(DR)); });
await scene("唱えている間に破壊された", { battle: [W, F], hand: [SH] }, async (t) => { cast(id(P0, SH)); await run([W, F]); t(casts(SH) === 2, "もう誘発しているので唱えられる", casts(SH)); });
await scene("一手戻す", { battle: [W], hand: [DR] }, async (t) => { const i = id(P0, DR); cast(i); await run([], [true], 3); for (let k = 0; k < 40 && at(P0, i) !== "hand"; k++) { P0.S().undo(); await T.run(0.3); } t(at(P0, i) === "hand", "手札に戻った", at(P0, i)); if (at(P0, i) !== "hand") return; const h = P0.S().hist.idx + 1; cast(i); await run(); t(casts(DR, h) === 2, "唱え直しても2回", casts(DR, h)); });
await scene("ツインパクトの呪文", { battle: [W], hand: [TW] }, async (t) => { cast(id(P0, TW)); await run(); const n = labs().filter((l) => /唱える|呪文/.test(l) && /エマージェンシー/.test(l)).length; t(n >= 2, "2回", n); });
await scene("墓地から唱えた", { battle: [W, F], grave: [DR] }, async (t) => { eff([{ k: "pick", from: "grave", n: 1, to: "cast", f: { type: "呪文" }, cond: "呪文" }]); await run([DR]); t(casts(DR) === 1, "手札からではないので1回", casts(DR)); });
await scene("相手のターン", { battle: [W, F], hand: [DR] }, async (t) => { t(P0.S().vsTurn === "opp", "相手のターン"); eff([{ k: "pick", from: "hand", n: 1, to: "cast", f: { type: "呪文" }, cond: "呪文" }]); await run([DR]); t(casts(DR) === 2, "2回", casts(DR)); }, { me: "B" });
await scene("CPUが使う", { battle: [W, F], hand: [EN, DR] }, async (t) => { const S = P0.S(), i = id(P0, EN); S.useCard(i, "grave", "spell", { label: "点検", cost: 0 }); await T.run(20); const n = casts(EN); t(n === 2, "CPUも2回唱える", n); }, { me: "B", cpu: true });
const SR = "セラフ・テンペストℵ", runD = async (yes) => { for (let i = 0; i < 24; i++) { const f = P0.fx(), st = P0.step(); if (f && !st) P0.S().fxResolve(f.wait[0].key); else if (st && st.k === "draw") yes ? P0.S().fxDo([], st.n) : no(P0); else if (st) no(P0); await T.run(0.5); } };
await scene("離れた時に引く能力", { battle: [SR, F, F] }, async (t) => { const [a, b] = all(P0, F).filter((i) => at(P0, i) === "battle"), n0 = P0.z().deck.length; mv(a, "hand"); await runD(true); t(n0 - P0.z().deck.length === 1, "1体目で引く", P0.z().deck.length - n0); mv(b, "hand"); await runD(true); t(n0 - P0.z().deck.length === 1, "使ったので、2体目では引かない", P0.z().deck.length - n0); });
await scene("離れた時に引く能力を1体目で使わない", { battle: [SR, F, F] }, async (t) => { const [a, b] = all(P0, F).filter((i) => at(P0, i) === "battle"), n0 = P0.z().deck.length; mv(a, "hand"); await runD(false); t(n0 === P0.z().deck.length, "引いていない"); mv(b, "hand"); await runD(true); t(n0 - P0.z().deck.length === 1, "2体目で引ける", P0.z().deck.length - n0); });
await scene("処理を待つ間にもう1体離れた", { battle: [SR, F, F] }, async (t) => { const [a, b] = all(P0, F).filter((i) => at(P0, i) === "battle"), n0 = P0.z().deck.length; mv(a, "hand"); await T.run(0.3); mv(b, "hand"); await runD(true); t(n0 - P0.z().deck.length === 1, "引くのは1枚だけ", P0.z().deck.length - n0); });
await scene("相手の画面", { battle: [W], hand: [EN] }, async (t) => { cast(id(P0, EN)); await run(); await T.run(3); const o = JSON.stringify(B.S().oppLog || []); t((o.match(/エナジー・ライト》を[^"]*唱える/g) || []).length === 2, "相手のログでも2回", o.slice(-500)); });
if (process.env.ONLY || process.env.PART) { console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0); }
