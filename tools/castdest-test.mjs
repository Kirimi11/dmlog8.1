// 12-25：唱えた後の呪文の行き先（《龍素記号wD サイクルペディア》など、場のカードによる「墓地のかわりに〜」）は、唱え終わって置く時に、そのカードがバトルゾーンにいるかで決める。
// 公式Q&A 42927（唱えている間に離れたら墓地に残る）・43343（1枚ごとに）・42365（チャージャーが先）・46249（2つあれば選ぶ）。人どうしの2画面で動かす。ONLY=ことば・V=1
import { spawn } from "node:child_process";
if (!process.env.PART && !process.env.ONLY) {
  const rs = await Promise.all([0, 1, 2, 3].map((i) => new Promise((r) => { const c = spawn(process.execPath, [process.argv[1]], { env: { ...process.env, PART: String(i) } }); let o = ""; c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (o += d)); c.on("exit", (code) => r({ code, o })); })));
  const bad = rs.filter((x) => x.code); console.log(rs.map((x) => x.o.replace(/^ALL OK\n/m, "")).join("") + (bad.length ? "NG あり" : "ALL OK")); process.exit(bad.length ? 1 : 0);
}
const { two } = await import("./pvp/two.mjs");
let ng = 0, uid = 0, sn = 0, T, A, B; const V = process.env.V, ONLY = process.env.ONLY;
const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c && !V ? "" : "　" + x}`); };
const F = "予言者クルト", W = "龍素記号wD サイクルペディア", FA = "フォース・アゲイン", DR = "サイバー・ブレイン", SH = "蝕王の晩餐";
const put = (P, o) => { P.S().clearUI(); P.S().change("点検：盤面を決める", (s) => {
  s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = [];
  for (const [z, v] of Object.entries({ deck: 20, hand: 0, shield: 5, mana: 0, ...o })) for (const x of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) {
    const e = T.P.S[P.k].e, i = "t" + ++uid, c = e.findCard(e.cardsNow(), x); if (!c) throw new Error("カードがない：" + x);
    s.cards[i] = { id: i, n: x, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}) }; s.z[z].push(i);
  }
  for (const k of ["lookFrom", "lookHold", "atk", "oppAtk"]) delete s[k]; s.reveal = false; s.atk = null; s.oppAtk = false;
}); };
const id = (P, n) => (Object.values(P.st().cards).find((c) => c.n === n && Object.values(P.z()).some((q) => q.includes(c.id))) || {}).id;
const at = (P, i) => { const z = Object.keys(P.z()).find((k) => P.z()[k].includes(i)); return z === "deck" ? (P.z().deck.at(-1) === i ? "山札の下" : "山札") : z || (Object.values(P.st().cards).some((c) => (c.under || []).includes(i)) ? "下" : "なし"); };
const NO = /^(使わない|選ばない|唱えない|しない|閉じる|引かない|次へ|決定|確認した|今の並びで)/;
// 強制の効果には「選ばない」がない（fx/mand.js）：選べる物を先頭から決まった数だけ選ぶ
const must = (P, st) => { if (!st) return; if (st.k === "modes") { const b = P.w.document.querySelectorAll("button").find((y) => !y.disabled && y.textContent.includes(st.options[0].text)) || P.w.document.querySelector('[data-opt="0"]'); if (b) b.click(); return; } const c = [...new Set(P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")))]; if (st.k === "pick" && c.length) P.S().fxDo(c.slice(0, st.n || 1)); };
const go = async (sec, want = []) => { for (let i = 0; i < sec * 2; i++) { const P = A, st = P.step(), h = P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")).filter((c) => want.includes((P.st().cards[c] || {}).n));
  if (V > 1) console.log("  ", JSON.stringify(st || null).slice(0, 160), "|", P.bs().slice(0, 200));
  if (st && st.k === "modes" && st.must) { ok(!P.btn(/^選ばない/), "必ず選ぶ時は「選ばない」を出さない"); const i = st.options.findIndex((o) => want.some((w) => o.text.includes(w))); (P.w.document.querySelector(`[data-opt="${Math.max(0, i)}"]`) || P.w.document.querySelectorAll("button").find((b) => b.textContent.includes(st.options[Math.max(0, i)].text))).click(); await T.run(0.5); P.click(/^決定/); }
  else if (st && st.k === "pick" && h.length) P.S().fxDo(h.slice(0, st.n || 1)); else want.some((w) => { const b = P.w.document.querySelectorAll("button").find((y) => !y.disabled && y.textContent.includes(w) && !/一覧|ログ|山札\d|墓地\d/.test(y.textContent)); if (b) b.click(); return !!b; }) || P.click(/^(使う|する|唱える|出す|引く)$/) || P.click(NO) || must(P, st); await T.run(0.5); if (!A.fx() && i > 6) break; } };
const scene = async (name, a, fn, o = {}) => {
  if (ONLY ? !name.includes(ONLY) : sn++ % 4 !== +process.env.PART) return;
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  T = await two("cd" + ++uid); if (!(await T.start())) return ok(false, name + "：対戦が始まらない"); ({ A, B } = T);
  put(A, a); put(B, o.B || {}); await T.run(3); for (let i = 0; i < 6 && A.fx(); i++) { A.S().fxStop(); await T.run(0.5); }
  const t = (c, m, x) => ok(c, `${name}：${m}`, `${x || ""}　${A.S().hist.entries.slice(-7).map((e) => e.label).join(" / ").slice(0, 700)}`);
  try { await fn(t); } catch (e) { t(false, "例外", e.stack.slice(0, 400)); }
  t(!T.P.errs.length, "エラーなし", JSON.stringify(T.P.errs.slice(0, 2)).slice(0, 400)); t(!A.fx() && !A.z().use.length, "止まらない・唱えかけが残らない", JSON.stringify(A.step()));
};
const cast = (i, alt = {}) => A.S().useCard(i, "grave", "spell", { label: "点検", cost: 0, ...alt });
const eff = (steps, src = A.z().battle[0]) => A.S().queue([A.S().mkEff(src, "点検", steps, "point")]);
const leave = (P, n) => P.S().change("点検：離れる", (s) => { const i = Object.values(s.cards).find((c) => c.n === n && s.z.battle.includes(c.id)).id; s.z.battle = s.z.battle.filter((y) => y !== i); s.z.hand.push(i); });
const pickG = [{ k: "pick", from: "grave", n: 1, to: "cast", f: { type: "呪文" }, cond: "呪文" }];
// ── 自分で墓地から唱える（コストを払う・払わない）
await scene("いる", { battle: [W, F], grave: [DR] }, async (t) => { const x = id(A, DR); cast(x); await go(8); t(at(A, x) === "山札の下", "山札の下", at(A, x)); });
await scene("いない", { battle: [F], grave: [DR] }, async (t) => { const x = id(A, DR); cast(x); await go(8); t(at(A, x) === "grave", "墓地", at(A, x)); });
await scene("唱えている間に離れた", { battle: [W, F], grave: [SH] }, async (t) => { const x = id(A, SH); cast(x); await go(10, [W]); t(at(A, id(A, W)) !== "battle", "サイクルペディアは破壊された"); t(at(A, x) === "grave", "墓地に残る（公式Q&A 42927）", at(A, x)); });
await scene("フォース・アゲインで出し直した", { battle: [W], grave: [FA] }, async (t) => { const x = id(A, FA); cast(x); await go(12, [W]); t(at(A, id(A, W)) === "battle" && at(A, x) === "山札の下", "出し直したサイクルペディアで山札の下", at(A, x)); });
await scene("唱えている間に出てきた", { battle: [F], grave: [FA, W] }, async (t) => { const x = id(A, FA); A.S().queue([]); cast(x); await T.run(0.3); A.S().change("点検：出る", (s) => { const i = id(A, W); s.z.grave = s.z.grave.filter((y) => y !== i); s.z.battle.push(i); s.cards[i] = { ...s.cards[i], bt: 0 }; }); await go(12, [F]); t(at(A, x) === "山札の下", "山札の下", at(A, x)); });
await scene("手札から唱えた", { battle: [W], hand: [DR] }, async (t) => { const x = id(A, DR); cast(x); await T.run(0.5); await (async () => { for (let i = 0; i < 24; i++) { { const st = A.step(); if (st && st.k === "draw") A.S().fxDo([], st.n); else if (V > 1) console.log("  ", JSON.stringify(st).slice(0, 200), A.bs().slice(0, 200)); if (!(st && st.k === "draw")) A.click(/^(唱えない|使わない|しない|選ばない|やめる)/); } await T.run(0.5); if (!A.fx() && i > 6) break; } })(); t(at(A, x) === "grave", "墓地", at(A, x)); });
await scene("手札から唱えて、もう一度墓地から", { battle: [W], hand: [DR] }, async (t) => { const x = id(A, DR); cast(x); await go(14, ["唱える", DR]); t(at(A, x) === "山札の下" && A.S().hist.entries.filter((e) => /サイバー・ブレイン.*唱える/.test(e.label)).length === 2, "2回唱えて山札の下", at(A, x)); });
// ── 効果で墓地から唱える
await scene("効果で唱える", { battle: [W, F], grave: [DR] }, async (t) => { const x = id(A, DR); eff(pickG); await go(10, [DR]); t(at(A, x) === "山札の下", "山札の下", at(A, x)); });
await scene("効果で唱える・いない", { battle: [F], grave: [DR] }, async (t) => { const x = id(A, DR); eff(pickG); await go(10, [DR]); t(at(A, x) === "grave", "墓地", at(A, x)); });
await scene("効果で唱えている間に離れた", { battle: [W, F], grave: [SH] }, async (t) => { const x = id(A, SH); eff(pickG); await go(12, [SH, W]); t(at(A, x) === "grave" && at(A, id(A, W)) !== "battle", "墓地に残る（公式Q&A 42927）", at(A, x)); });
await scene("出た時の効果を待つ間に離れた", { battle: [F], hand: [W], grave: [DR] }, async (t) => { const x = id(A, DR); A.S().useCard(id(A, W), "battle", "creature", { label: "点検", cost: 0 }); await T.run(0.6); leave(A, W); await go(14, ["唱える", DR]); t(A.S().hist.entries.some((e) => /サイバー・ブレイン.*唱える/.test(e.label)), "唱えられる"); t(at(A, x) === "grave", "墓地", at(A, x)); });
await scene("出た時の効果で唱える", { battle: [F], hand: [W], grave: [DR] }, async (t) => { const x = id(A, DR); A.S().useCard(id(A, W), "battle", "creature", { label: "点検", cost: 0 }); await go(14, ["唱える", DR]); t(at(A, x) === "山札の下", "山札の下", at(A, x)); });
await scene("効果で2枚唱える", { battle: [W, F], grave: [DR, "エナジー・ライト"] }, async (t) => { const x = id(A, DR), y = id(A, "エナジー・ライト"); eff([{ ...pickG[0], n: 2 }]); for (let i = 0; i < 24; i++) { const st = A.step(); if (st && st.k === "pick" && st.to === "cast") A.S().fxDo([x, y]); else if (st && st.k === "draw") A.S().fxDo([], st.n); await T.run(0.5); } t(at(A, y) === "山札の下" && A.z().deck.at(-2) === x, "2枚とも山札の下", at(A, x) + at(A, y)); });
// ── 呪文自身の文・ほかの場のカード
await scene("チャージャー", { battle: [W, F], grave: ["ブレイン・Re：チャージャー"] }, async (t) => { const x = id(A, "ブレイン・Re：チャージャー"); eff(pickG); await go(10, ["ブレイン・Re：チャージャー"]); t(at(A, x) === "mana", "呪文自身の文が先（公式Q&A 42365）", at(A, x)); });
const BV = "ブロッケン・ヴォーン", DS = "龍素記号Cg ダイシャリン", KW = "不夜城艦 クランヴィア";
for (const n of [BV, DS]) { await scene(`${n}`, { battle: [n], hand: [DR] }, async (t) => { const x = id(A, DR); cast(x); await go(8); t(at(A, x) === "mana", "マナゾーン", at(A, x)); });
  await scene(`${n}・離れた`, { battle: [n, F], hand: [SH] }, async (t) => { const x = id(A, SH); cast(x); await go(10, [n]); t(at(A, id(A, n)) !== "battle" && at(A, x) === "grave", "墓地", at(A, x)); });
  await scene(`${n}・効果で唱える`, { battle: [n], grave: [DR] }, async (t) => { const x = id(A, DR); eff(pickG); await go(8, [DR]); t(at(A, x) === "mana", "マナゾーン", at(A, x)); }); }
await scene("クランヴィア", { battle: [KW], hand: [DR] }, async (t) => { const x = id(A, DR); cast(x); await go(8); t(at(A, x) === "下", "下に置く", at(A, x)); });
await scene("クランヴィア・離れた", { battle: [KW, F], hand: [SH] }, async (t) => { const x = id(A, SH); cast(x); await go(10, [KW]); t(at(A, x) === "grave", "墓地", at(A, x)); });
// 効果で墓地から唱えた呪文では「自分の手札から呪文を唱えた時」は働かない（働くと2回唱えてしまう）
await scene("効果で墓地から・手札からではない", { battle: [W, F], grave: [DR] }, async (t) => { eff(pickG); await go(14, [DR, "唱える"]); const n = A.S().hist.entries.filter((e) => /サイバー・ブレイン.*唱える/.test(e.label)).length; t(n === 1, "唱えるのは1回だけ", n + "回"); });
const VG = "超神龍バイラス・ゲイル", SK = "卍 新世壊 卍", MD = "堕呪 ゴンパドゥ";
await scene("バイラス・ゲイル", { battle: [VG], hand: [DR] }, async (t) => { const x = id(A, DR); eff([{ k: "strig", src: x }]); await go(8, ["使う"]); t(at(A, x) === "hand", "S・トリガーで唱えたら手札に戻る", at(A, x)); });
await scene("バイラス・ゲイル・離れた", { battle: [VG, F], hand: [SH] }, async (t) => { const x = id(A, SH); cast(x, { label: "S・トリガー" }); await go(10, [VG]); t(at(A, id(A, VG)) !== "battle" && at(A, x) === "grave", "墓地", at(A, x)); });
await scene("バイラス・ゲイル・効果で唱える", { battle: [VG], grave: [DR] }, async (t) => { const x = id(A, DR); eff(pickG); await go(8, [DR]); t(at(A, x) === "grave", "S・トリガーではないので墓地", at(A, x)); });
await scene("新世壊", { battle: [SK], hand: [MD] }, async (t) => { const x = id(A, MD); cast(x); await go(10); t(at(A, x) === "下", "下に置く", at(A, x)); });
await scene("新世壊・効果で唱える", { battle: [SK], grave: [MD] }, async (t) => { const x = id(A, MD); eff(pickG); await go(10, [MD]); t(at(A, x) === "下", "下に置く", at(A, x)); });
await scene("新世壊・離れた", { battle: [SK, F], hand: [MD] }, async (t) => { const x = id(A, MD); cast(x); await T.run(0.3); if (at(A, x) !== "use") return t(false, "唱えている途中", at(A, x)); leave(A, SK); await go(10); t(at(A, x) === "grave", "墓地", at(A, x)); });
await scene("サイクルペディアとブロッケン", { battle: [W, BV], grave: [DR] }, async (t) => { const x = id(A, DR); cast(x); await go(10, ["マナゾーン"]); t(at(A, x) === "mana", "行き先を選べる（総合ルール609.8・公式Q&A 46249）", at(A, x)); });
await scene("サイクルペディアとブロッケン・山札", { battle: [W, BV], grave: [DR] }, async (t) => { const x = id(A, DR); eff(pickG); await go(12, [DR, "山札の下"]); t(at(A, x) === "山札の下", "山札の下も選べる", at(A, x)); });
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
