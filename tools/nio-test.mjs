// 12-25：①《ア：ニーオ：マクア》「各ターンに一度、〜かわりに〜置かせてもよい」：出す前に、持ち主が使うか選ぶ ②《地封龍 ギャイア》：「出た時」で始まる能力を持つか
// ③《「業流」の頂 ゾロ・ア・スタート》：重ねるはずだったカードの行き先（公式Q&A：public/qa.json の 298・300・301）。人どうしの2画面で動かす。ONLY=ことば・V=1
import { spawn } from "node:child_process";
if (!process.env.PART && !process.env.ONLY) {
  const rs = await Promise.all([0, 1, 2, 3].map((i) => new Promise((r) => { const c = spawn(process.execPath, [process.argv[1]], { env: { ...process.env, PART: String(i) } }); let o = ""; c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (o += d)); c.on("exit", (code) => r({ code, o })); })));
  const bad = rs.filter((x) => x.code); console.log(rs.map((x) => x.o.replace(/^ALL OK\n/m, "")).join("") + (bad.length ? "NG あり" : "ALL OK")); process.exit(bad.length ? 1 : 0);
}
const { two } = await import("./pvp/two.mjs");
let ng = 0, uid = 0, sn = 0, T, A, B; const V = process.env.V, ONLY = process.env.ONLY;
const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + x}`); };
const F = "予言者クルト", N = "ア：ニーオ：マクア", G = "地封龍 ギャイア", Z = "「業流」の頂 ゾロ・ア・スタート", CIP = "The 淡口ラー漢 極", C2 = "アクア・ハルク", OI = "おいも三兄弟";
const put = (P, o) => { P.S().clearUI(); P.S().change("点検：盤面を決める", (s) => {
  s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = [];
  for (const [z, v] of Object.entries({ deck: 20, hand: 3, shield: 5, mana: 0, ...o })) for (const x of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) {
    const n = typeof x === "string" ? x : x.n, i = "t" + ++uid, e = T.P.S[P.k].e, c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n);
    s.cards[i] = { id: i, n, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}) }; s.z[z].push(i);
  }
  for (const k of ["lookFrom", "lookHold", "atk", "oppAtk", "entCnt", "sumN", "mayE", "emOnce", "yobi"]) delete s[k]; s.reveal = false; s.atk = null; s.oppAtk = false;
}); };
const id = (P, n) => ((l) => (l.find((c) => P.z().battle.includes(c.id)) || l[0] || {}).id)(Object.values(P.st().cards).filter((c) => c.n === n && Object.values(P.z()).some((q) => q.includes(c.id))));
const zone = (P, i) => Object.keys(P.z()).find((z) => P.z()[z].includes(i)) || (Object.values(P.st().cards).some((c) => (c.under || []).includes(i)) ? "下" : "なし");
const asked = (P) => P.w.document.querySelectorAll("[data-nioq]").length, waiting = (P) => P.w.document.querySelectorAll("[data-niow]").length;
const YES = /^(攻撃を受ける|攻撃を通す|確認した|わかった|宣言する|召喚する|使う$|使う（[1-9]|する$|この順|今の並び|重ねる|決定(?!（0))/, NO = /^(使わない|選ばない|重ねずに出す|しない|閉じる)/;
// 相手に聞く画面が出たら止まる
// 強制の効果には「選ばない」がない（fx/mand.js）：選べる物を先頭から決まった数だけ選ぶ
const must = (P, st) => { if (!st) return; if (st.k === "modes") { const b = P.w.document.querySelectorAll("button").find((y) => !y.disabled && y.textContent.includes(st.options[0].text)) || P.w.document.querySelector('[data-opt="0"]'); if (b) b.click(); return; } const c = [...new Set(P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")))]; if (st.k === "pick" && c.length) P.S().fxDo(c.slice(0, st.n || 1)); };
const go = async (sec, want = [], stop = true) => { for (let i = 0; i < sec * 2; i++) { if (stop && (asked(A) || asked(B))) return; for (const P of [A, B]) { if (waiting(P) || asked(P)) continue; const st = P.step(), h = P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")).filter((c) => want.includes((P.st().cards[c] || {}).n));
  if (st && st.k === "pick" && h.length) P.S().fxDo(h.slice(0, st.n || 1)); else P.click(YES) || want.some((w) => { const b = P.w.document.querySelectorAll("button").find((y) => !y.disabled && y.textContent.includes(w) && !/一覧|ログ/.test(y.textContent)); if (b) b.click(); return !!b; }) || P.click(NO) || must(P, st); } await T.run(0.5); } };
const ans = async (P, re) => { const r = P.click(re); await T.run(1); return r; };
const log = (P, re) => P.S().hist.entries.filter((e) => re.test(e.label)).length;
const scene = async (name, a, b, fn, o = {}) => {
  if (ONLY ? !name.includes(ONLY) : sn++ % 4 !== +process.env.PART) return;
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  T = await two("nio" + ++uid); if (!(await T.start())) return ok(false, name + "：対戦が始まらない"); ({ A, B } = T);
  put(A, a); put(B, b); await T.run(3); for (let i = 0; i < 6 && (A.fx() || B.fx()); i++) { for (const P of [A, B]) if (P.fx()) P.S().fxStop(); await T.run(0.5); }
  const t = (c, m, x) => ok(c, `${name}：${m}`, x || [A, B].map((P) => P.S().hist.entries.slice(-6).map((e) => e.label).join(" / ")).join(" ‖ ").slice(0, 700));
  try { await fn(t); } catch (e) { t(false, "例外", e.stack.slice(0, 400)); }
  t(!T.P.errs.length, "エラーなし", JSON.stringify(T.P.errs.slice(0, 2)).slice(0, 400));
  if (!o.busy) t(!A.fx() && !B.fx() && !waiting(A) && !waiting(B), "止まらない", JSON.stringify([A.step(), B.step()]).slice(0, 300));
};
const use = (P, i, alt = {}) => P.S().useCard(i, "battle", "creature", { label: "点検", cost: 0, ...alt });
const eff = (P, steps) => P.S().queue([P.S().mkEff(P.z().battle[0], "点検", steps, "point")]);
// ── ① ア：ニーオ：マクア
await scene("召喚・使う", { hand: [CIP, C2] }, { battle: [N] }, async (t) => {
  const x = id(A, CIP), y = id(A, C2); use(A, x); await go(4);
  t(asked(B) && waiting(A) && zone(A, x) === "hand", "出す前に相手に聞く"); t((await ans(B, /^マナゾーンに置かせる$/)), "ボタンがある"); await go(6);
  t(zone(A, x) === "mana", "マナゾーンへ", zone(A, x)); use(A, y); await go(6); t(!asked(B) && zone(A, y) === "battle", "同じターンの2体目は聞かない（各ターンに一度）");
});
await scene("召喚・使わない", { hand: [CIP, C2] }, { battle: [N] }, async (t) => {
  const x = id(A, CIP), y = id(A, C2); use(A, x); await go(4); t(asked(B), "聞く"); (await ans(B, /^使わない$/)); await go(8);
  t(zone(A, x) === "battle", "そのまま出る", zone(A, x)); use(A, y); await go(4); t(asked(B), "次のクリーチャーでまた選べる（公式Q&A 44212）"); (await ans(B, /^マナゾーンに置かせる$/)); await go(6); t(zone(A, y) === "mana", "2体目に使える");
});
await scene("2体いれば2回", { hand: [CIP, C2] }, { battle: [N, N] }, async (t) => {
  for (const n of [CIP, C2]) { const x = id(A, n); use(A, x); await go(4); t(asked(B), "聞く"); (await ans(B, /^マナゾーンに置かせる$/)); await go(6); t(zone(A, x) === "mana", `${n}：マナゾーンへ`); }
});
await scene("出た時を持たないクリーチャー", { hand: ["アクア・ガード", "MAX-Gジョラゴン"] }, { battle: [N] }, async (t) => { for (const n of ["アクア・ガード", "MAX-Gジョラゴン"]) { const x = id(A, n); if (!x) { t(false, n); continue; } use(A, x); await go(5); t(!asked(B) && zone(A, x) === "battle", `${n}：聞かずに出る`); } }, { busy: true });
await scene("S・トリガー", { battle: [N, F] }, { shield: ["にやにYAH"] }, async (t) => {
  const x = id(B, "にやにYAH"); A.S().attack(id(A, F), "player"); await go(12, ["にやに"]); t(asked(A), "攻撃側（持ち主）に聞く"); (await ans(A, /^マナゾーンに置かせる$/)); await go(10, ["にやに"]); t(zone(B, x) === "mana", "マナゾーンへ", zone(B, x)); });
await scene("S・トリガー・使わない", { battle: [N, F] }, { shield: ["にやにYAH"] }, async (t) => {
  const x = id(B, "にやにYAH"); A.S().attack(id(A, F), "player"); await go(12, ["にやに"]); t(asked(A), "聞く"); (await ans(A, /^使わない$/)); await go(12, ["にやに", N]); t(zone(B, x) === "battle", "出る", zone(B, x)); });
await scene("効果で2体出す", { battle: [F], grave: [CIP, C2] }, { battle: [N] }, async (t) => {
  const x = id(A, CIP), y = id(A, C2); eff(A, [{ k: "all", from: "grave", to: "battle", f: {}, cond: "点検", etb: true }]); await go(5); t(asked(B), "聞く");
  t((await ans(B, /アクア・ハルク.*置かせる/)), "どちらに使うか選べる"); await go(10); t(zone(A, y) === "mana" && zone(A, x) === "battle", "選んだほうだけマナゾーンへ", zone(A, x) + zone(A, y)); });
for (const z of ["hand", "deck"]) for (const to of ["battle", "cast"]) await scene(`効果で${z}から（${to}）`, { battle: [F], [z]: [CIP] }, { battle: [N] }, async (t) => {
  const x = id(A, CIP); eff(A, [{ k: "pick", from: z, n: 1, to, f: {}, cond: "点検" }, { k: "draw", n: 1 }]); await go(5, [CIP]); t(asked(B), "聞く"); (await ans(B, /^使わない$/)); await go(8, [CIP]); t(zone(A, x) === "battle", "出る", zone(A, x)); });
await scene("革命チェンジ", { battle: [OI], hand: ["V闘将軍 カツキング"] }, { battle: [N] }, async (t) => {
  const x = id(A, "V闘将軍 カツキング"); A.S().attack(id(A, OI), "player"); await T.run(0.5); A.S().useAtk(x, "change"); await go(4); t(asked(B), "聞く"); (await ans(B, /^マナゾーンに置かせる$/)); await T.run(1);
  t(zone(A, x) === "hand" && zone(A, id(A, OI)) === "battle", "失敗して手札に残る", zone(A, x)); t(!(A.st().mayE && A.st().mayE.l.length), "失敗した時は、使ったことにならない（公式Q&A 45220）"); await go(10); }, { busy: true });
await scene("ニンジャ・ストライク", { battle: [N, F] }, { battle: [F], hand: ["光牙忍ハヤブサマル"], mana: 5 }, async (t) => { const x = id(B, "光牙忍ハヤブサマル"); B.S().ninja(x); await go(4); t(asked(A), "聞く"); (await ans(A, /^マナゾーンに置かせる$/)); await go(5); t(zone(B, x) === "mana", "マナゾーンへ"); });
await scene("返事がない", { hand: [CIP] }, { battle: [N] }, async (t) => { const x = id(A, CIP); use(A, x); await go(4); t(asked(B), "聞く"); T.cut.b = true; await T.run(500, () => zone(A, x) === "battle"); t(zone(A, x) === "battle", "使わないことにして進む", zone(A, x)); }, { busy: true });
await scene("NEO進化で出す", { battle: [F], hand: ["深淵の侵鈴 リリン＝リリンカーン"] }, { battle: [N] }, async (t) => { const x = id(A, "深淵の侵鈴 リリン＝リリンカーン"); use(A, x); await go(5); t(asked(B), "聞く"); (await ans(B, /^使わない$/)); await go(8); t(zone(A, x) === "battle", "出る", zone(A, x)); }, { busy: true });
// ── ② 出た時で始まる能力を持つか
const PLUS = "水雲の聖沌 5u170n";
await scene("S・トリガー・プラスをふつうに召喚", { hand: [PLUS] }, { battle: [G] }, async (t) => { const x = id(A, PLUS); use(A, x); await go(6); t(zone(A, x) === "battle", "ギャイアがいても出る", zone(A, x)); }, { busy: true });
await scene("S・トリガー・プラス（1つ目のブレイク）", { battle: [G, F] }, { shield: [PLUS] }, async (t) => { const x = id(B, PLUS); A.S().attack(id(A, F), "player"); await go(14, [PLUS]); t(zone(B, x) === "battle", "出る", zone(B, x)); }, { busy: true });
await scene("S・トリガー・プラス（2つブレイクされた）", { battle: [G, F] }, { shield: [PLUS] }, async (t) => { const x = id(B, PLUS); B.S().change("点検", (s) => (s.brokenMe = 1)); A.S().attack(id(A, F), "player"); await go(14, [PLUS]); t(zone(B, x) === "mana", "マナゾーンへ（公式Q&A 44197）", zone(B, x)); }, { busy: true });
await scene("スーパー・S・トリガーをふつうに召喚", { hand: ["べんちゃん"] }, { battle: [G] }, async (t) => { const x = id(A, "べんちゃん"); use(A, x); await go(6); t(zone(A, x) === "battle", "出る", zone(A, x)); }, { busy: true });
await scene("O・ドライブ", { hand: ["吹貴ゼツ"] }, { battle: [G] }, async (t) => { const x = id(A, "吹貴ゼツ"); use(A, x, { od: ["光"] }); await go(6); t(zone(A, x) === "mana", "払った時はマナゾーンへ（公式Q&A 49404）", zone(A, x)); });
await scene("O・ドライブを払わない", { hand: ["吹貴ゼツ"] }, { battle: [G] }, async (t) => { const x = id(A, "吹貴ゼツ"); use(A, x); await go(6); t(zone(A, x) === "battle", "出る", zone(A, x)); }, { busy: true });
await scene("ジャストダイバー", { hand: ["隠れ潜む者 シードラン"] }, { battle: [G] }, async (t) => { const x = id(A, "隠れ潜む者 シードラン"); use(A, x); await go(6); t(zone(A, x) === "mana", "マナゾーンへ（公式Q&A 40523）", zone(A, x)); });
// ── ③ ゾロ・ア・スタート
const KI = "偉形のX エクストリーム・キリコ", ZA = "A・ザラシー", nextMine = async () => { A.S().endTurn(); await go(12, [], false); await T.run(3); B.S().endTurn(); await go(14, [ZA], false); await T.run(3); };
await scene("手札進化", { hand: [KI, ZA] }, { battle: [Z] }, async (t) => { const x = id(A, KI), y = id(A, ZA); use(A, x, { evoDone: true, evo: [y] }); await go(6); t(zone(A, x) === "hyper" && zone(A, y) === "hyper", "進化元もいっしょに超次元ゾーンへ（公式Q&A 301）", zone(A, x) + zone(A, y));
  await nextMine(); t(zone(A, x) === "hyper" && zone(A, y) === "hyper", "手札に進化元がなければ、次のターンも超次元ゾーンに残る", zone(A, x) + zone(A, y)); }, { busy: true });
await scene("ふつうの進化", { battle: ["アクア・ガード"], hand: ["クリスタル・ランサー"] }, { battle: [Z] }, async (t) => { const x = id(A, "クリスタル・ランサー"), y = id(A, "アクア・ガード"); use(A, x, { evoDone: true, evo: [y] }); await go(6); t(zone(A, x) === "hyper" && zone(A, y) === "battle", "進化クリーチャーだけ超次元ゾーンへ（公式Q&A 300）", zone(A, x) + zone(A, y)); });
await scene("無月の門", { battle: ["堕魔 ドゥポイズ", "堕魔 ドゥグラス"], hand: ["無明夜叉羅ムカデ"], grave: ["堕魔 ドゥグラス", "堕魔 ドゥポイズ"] }, { battle: [Z] }, async (t) => { const x = id(A, "無明夜叉羅ムカデ"), ev = [...A.z().battle, ...A.z().grave];
  A.S().queue([A.S().mkEff(x, "無月の門", [{ k: "mugetsu", src: x, info: { name: "無月の門", bat: 2, gr: 2, word: "魔導具" } }], "point")]); await T.run(0.5); A.S().mugetsuGo(A.step() && A.step().k === "mugetsu" ? A.step() : { k: "mugetsu", src: x, info: { name: "無月の門", bat: 2, gr: 2, word: "魔導具" } }, ev); await T.run(5);
  t(zone(A, x) === "hyper" && ev.every((y) => zone(A, y) === "hyper"), "重ねる魔導具もいっしょに超次元ゾーンへ（公式Q&A 298）", zone(A, x) + ev.map((y) => zone(A, y))); }, { busy: true });
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
