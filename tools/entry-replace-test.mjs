// 12-25：「出る時、かわりに〜に置く」（単騎連射 マグナム・キャディ・ビートル・龍世界 ドラゴ大王など）で出なかったカードは、一度も出ていない扱い。
// どの出し方でも「出た時」が働かず、数・印にも入らないことを、人どうしの2画面（tools/pvp/two.mjs）で動かして確かめる。
// 使い方：node tools/entry-replace-test.mjs（ONLY=ことば で場面をしぼる・V=1 でくわしく・REPO=前のソース で前の版の結果）
import { spawn } from "node:child_process";
// 場面を4つに分けて同時に流す（約25秒）
if (!process.env.PART && !process.env.ONLY) {
  const rs = await Promise.all([0, 1, 2, 3].map((i) => new Promise((r) => { const c = spawn(process.execPath, [process.argv[1]], { env: { ...process.env, PART: String(i) } }); let o = ""; c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (o += d)); c.on("close", (code) => r({ code, o })); })));
  const bad = rs.filter((x) => x.code); console.log(rs.map((x) => x.o.replace(/^ALL OK\n/m, "")).join("") + (bad.length ? "NG あり" : "ALL OK")); process.exit(bad.length ? 1 : 0);
}
const { two } = await import("./pvp/two.mjs");
let ng = 0; const V = process.env.V, ONLY = process.env.ONLY;
const ok = (c, m, x = "") => { if (!c) ng++; if (!c || V) console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + x}`); };
let T, A, B, uid = 0, sn = 0;
const boot = async () => { if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear(); T = await two("er" + ++uid); if (!(await T.start())) { console.log("NG 対戦が始まらない"); process.exit(1); } ({ A, B } = T); for (const s of [A, B]) { s.w.__dmlogSweepLog = []; s.w.__dmlogSweepSeen = new Set(); } };
const F = "予言者クルト";
// 盤面を決める。カードは "名前" か { n, …印 }（bt は前のターンに出た扱い）。hyper・gr にも置ける
const put = (P, o) => {
  P.S().clearUI();
  P.S().change("点検：盤面を決める", (s) => {
    s.cards = {}; for (const z of Object.keys(s.z)) s.z[z] = [];
    const d = { deck: 20, hand: 3, shield: 5, mana: 0, ...o };
    for (const [z, v] of Object.entries(d)) for (const x of Array.isArray(v) ? v : Array.from({ length: v }, () => F)) {
      const n = typeof x === "string" ? x : x.n, id = "t" + ++uid, e = T.P.S[P.k].e, c = e.findCard(e.cardsNow(), n); if (!c) throw new Error("カードがない：" + n);
      s.cards[id] = { id, n, c, up: !["deck", "shield"].includes(z), tap: false, under: [], ...(z === "battle" ? { bt: 0 } : {}), ...(typeof x === "string" ? {} : x) }; s.z[z].push(id);
    }
    for (const k of ["lookFrom", "lookHold", "s7Ids", "atk", "oppAtk", "entCnt", "sumN", "mayE", "fumiK", "emOnce", "yobi", "later"]) delete s[k];
    s.reveal = false; s.atk = null; s.oppAtk = false;
  });
};
const id = (P, n) => ((l) => (l.find((c) => P.z().battle.includes(c.id)) || l[0] || {}).id)(Object.values(P.st().cards).filter((c) => c.n === n && Object.values(P.z()).some((q) => q.includes(c.id))));
const zone = (P, i) => Object.keys(P.z()).find((z) => P.z()[z].includes(i)) || "なし";
const YES = /^(攻撃を受ける|攻撃を通す|確認した|わかった|宣言する|召喚する|使う$|使う（[1-9]|する$|この順|今の並び|重ねる|進化する|決定(?!（0))/;
// want：選んでほしいカードの名前・ボタンのことば
const bot = async (sec, want = [], X) => {
  let q = 0;
  for (let i = 0; i < sec * 2; i++) {
    let did = false;
    for (const P of [A, B]) {
      const cs = P.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand"));
      const st = P.step(), hit = cs.filter((c) => c === X || want.includes((P.st().cards[c] || {}).n));
      const wb = want.map((w) => P.w.document.querySelectorAll("button").find((b) => !b.disabled && b.textContent.includes(w) && !/一覧|ログ|山札\d|墓地\d/.test(b.textContent)) || P.w.document.querySelectorAll("[data-opt]").find((b) => (b.props || {})["aria-pressed"] !== true && b.textContent.includes(w))).find(Boolean);
      if (V > 1) console.log("  ", P.k, JSON.stringify(st || null).slice(0, 120), "|", P.bs().slice(0, 160), "|", cs.length);
      const f = P.fx(); if (f && f.src === X && st && (st.face || st.k === "self" || st.k === "evo")) SKIP.add(f.key); // 面・進化元を選ぶだけの手順は「出た時」ではない
      if (X != null && P.logOf(X)) continue; // 出た時が働いた：それ以上は進めない
      if (st && st.k === "pick" && hit.length) { P.S().fxDo(hit.slice(0, st.n || 1)); did = true; }
      else if (P.w.document.querySelectorAll("button").some((y) => /^進化して出す/.test(y.textContent))) { const e = P.w.document.querySelectorAll('[data-tcard="1"]').find((y) => !(y.props || {})["aria-pressed"]) || P.w.document.querySelector('[data-evocand="1"]'), b = P.w.document.querySelectorAll("button").find((y) => /^進化して出す/.test(y.textContent) && !y.disabled && !(y.props || {}).off); if (e) e.click(); else if (b) b.click(); did = true; }
      else if (P.click(YES)) did = true;
      else if (wb) { wb.click(); did = true; }
      else if (P.click(/^(使わない|選ばない|重ねずに出す|しない|閉じる)/)) did = true;
    }
    await T.run(0.5);
    q = did || A.fx() || B.fx() ? 0 : q + 1; if (q > 6) break;
  }
};
const SKIP = new Set();
const CIPK = /creature|frev|cip/;
const scene = async (name, o) => {
  if (ONLY ? !name.includes(ONLY) : sn++ % 4 !== +process.env.PART) return;
  await boot(); // 場面ごとに新しい対戦（前の場面の残りを持ちこまない）
  const me = o.side === "B" ? B : A;
  for (const P of [A, B]) P.logOf = (x) => [...new Set([A.w, B.w, globalThis].flatMap((g) => g.__dmlogSweepLog || []))].filter((e) => e.src === x && CIPK.test(e.kind) && !SKIP.has(e.key) && e.name === (P.st().cards[x] || {}).n).length;
  for (const [on, exp] of [[true, o.to], [false, "battle"]]) { // 置き換えあり → なし（なしで働くことが、場面が正しいことの確かめ）
    if (!on && o.ctl === false) continue;
    const meta = [].concat(o.meta), mz = (o.side === "B" ? "A" : "B"), b = { A: { ...(o.A || {}) }, B: { ...(o.B || {}) } };
    b[mz].battle = [...(b[mz].battle || []), ...(on ? meta : o.off || [])];
    for (const P of [A, B]) { for (let i = 0; i < 6 && P.fx(); i++) { P.S().fxStop(); await T.run(0.3); } }
    put(A, b.A); put(B, b.B); await (o.raw ? T.run(3) : bot(8)); // 盤面を置きかえたことで誘発した分（シールドが離れた時など）を先に片づける
    for (const g of [A.w, B.w, globalThis]) { g.__dmlogSweepLog = []; g.__dmlogSweepSeen = new Set(); }
    SKIP.clear();
    const x = id(me, o.x), h0 = me.S().hist.entries.length;
    try { await o.go({ x, me, A, B, id: (n, P = me) => id(P, n) }); } catch (e) { ok(false, `${name}：${on ? "置き換え" : "ふつう"}`, e.stack.slice(0, 300)); continue; }
    await bot(o.sec || 12, o.want || [], x);
    const z = zone(me, x), n = me.logOf(x), c = me.st().cards[x] || {}, lab = me.S().hist.entries.slice(h0).map((e) => e.label).join(" / ").slice(0, 500);
    if (on) {
      ok(z === o.to, `${name}：出ないで${o.to}へ`, `${z}　${lab}`);
      ok(!n, `${name}：出た時は働かない`, `${n}回　${lab}`);
      if (!o.ign) ok((o.aura || !c.sumd) && (me.st().sumN && me.st().sumN.t === me.st().turn ? me.st().sumN.n : 0) === (o.n3 ? 2 : 0) && !c.ninja && c.aura == null && !(c.under || []).length, `${name}：召喚の印・数がつかない`, JSON.stringify([c.sumd, me.st().sumN, c.ninja, c.aura, c.under]));
      if (!o.rest) ok(!A.fx() && !B.fx(), `${name}：止まらない`, JSON.stringify([A.step(), B.step()]).slice(0, 300));
      if (o.chk) await o.chk({ x, me, A, B, id: (n2, P = me) => id(P, n2), lab });
    } else { ok(z === "battle" || o.leaves, `${name}：置き換えがなければ出る`, `${z}　${lab}`); if (!o.noCip) ok(n > 0, `${name}：置き換えがなければ出た時が働く`, lab); }
    if (me.st().atk || me.st().oppAtk || A.st().atk) { for (const P of [A, B]) P.S().change("点検：攻撃を終わらせる", (s) => { s.atk = null; s.oppAtk = false; }); await T.run(1); }
  }
  ok(!T.P.errs.length, `${name}：エラーなし`, JSON.stringify(T.P.errs.splice(0).slice(0, 2)).slice(0, 400));
};
const MG = "単騎連射 マグナム", DR = "龍世界 ドラゴ大王", CIP = "The 淡口ラー漢 極";
const brk = ({ A }) => A.S().attack(id(A, F), "player"), eff = (P, steps, src = P.z().battle[0]) => P.S().queue([P.S().mkEff(src, "点検", steps, "point")]);
const pk = (from, to = "battle") => [{ k: "pick", from, n: 1, upTo: false, may: false, to, f: {}, cond: "点検" }];
const S1 = { side: "B", meta: MG, to: "grave", A: { battle: [F], mana: 7 } }; // 相手（B）が、A のターンに出す
// ── 人の攻撃中・相手のターンに出す
await scene("S・トリガー（にやにYAH）", { ...S1, x: "にやにYAH", B: { battle: [F], shield: ["にやにYAH"] }, want: ["にやに"], go: brk, chk: ({ A }) => ok(!A.st().cards[id(A, MG)].tap, "にやにYAH：相手のクリーチャーはタップしない") });
await scene("相手の「出た時」「召喚した時」（S・トリガー）", { ...S1, meta: [MG, "ファニー・クロウラー", "ガンリキ・インディゴ・カイザー"], off: ["ファニー・クロウラー", "ガンリキ・インディゴ・カイザー"], x: "にやにYAH", B: { battle: [F], shield: ["にやにYAH"] }, want: ["にやに"], go: brk, chk: ({ A }) => { const l = [A.w, B.w].flatMap((g) => g.__dmlogSweepLog || []).filter((e) => /ファニー|ガンリキ/.test(e.name)); ok(!l.length, "相手の「出た時」「召喚した時」も働かない", JSON.stringify(l)); } });
await scene("スーパー・S・トリガー（べんちゃん）", { ...S1, x: "べんちゃん", B: { shield: ["べんちゃん"] }, want: ["べんちゃん"], go: brk });
await scene("ツインパクトのS・トリガー", { ...S1, x: "アクア・サーファー／ボイル・チャージャー", B: { shield: ["アクア・サーファー／ボイル・チャージャー"] }, want: ["アクア・サーファー"], go: brk });
await scene("NEOのS・トリガー（進化して）", { ...S1, x: "リッチーモア＝アンゴルモア", B: { battle: ["うごめく者ボーン・グール"], shield: ["リッチーモア＝アンゴルモア"] }, want: ["リッチーモア", "うごめく者ボーン・グール", "進化する"], go: brk, chk: ({ B, id }) => ok(zone(B, id("うごめく者ボーン・グール")) === "battle", "NEO：進化元はバトルゾーンに残る") });
await scene("ニンジャ・ストライク", { ...S1, x: "光牙忍ハヤブサマル", B: { battle: [F], hand: ["光牙忍ハヤブサマル"], mana: 5 }, go: ({ B, x }) => B.S().ninja(x) });
for (const z of ["hand", "deck", "grave", "mana", "shield"]) await scene(`効果で${z}から出す`, { ...S1, x: CIP, B: { battle: [F], [z]: [CIP] }, go: ({ B }) => eff(B, pk(z)) });
for (const z of ["hand", "grave", "mana"]) await scene(`効果で${z}から使う`, { ...S1, x: "にやにYAH", B: { battle: [F], [z]: ["にやにYAH"] }, go: ({ B }) => eff(B, pk(z, "cast")) });
await scene("このカードを使う（self・cast）", { ...S1, x: CIP, B: { battle: [F], hand: [CIP] }, go: ({ B, x }) => eff(B, [{ k: "self", to: "cast", byFx: true, src: x }], x) });
await scene("このカードを出す（self）", { ...S1, x: CIP, B: { battle: [F], hand: [CIP] }, go: ({ B, x }) => eff(B, [{ k: "self", to: "battle", src: x }], x) });
await scene("超次元ゾーンから", { ...S1, to: "hyper", x: "GQ 怖鼠-0", B: { battle: [F], hyper: ["GQ 怖鼠-0"] }, go: ({ B }) => eff(B, pk("hyper")) });
await scene("GR召喚", { ...S1, to: "gr", x: "せんすいカンちゃん", noCip: true, B: { battle: [F], gr: ["せんすいカンちゃん", "ウォルナIV"] }, go: ({ B }) => eff(B, [{ k: "gr", n: 1 }]) });
await scene("革命0トリガー", { ...S1, x: "鬼切丸", leaves: true, B: { battle: [], hand: ["ボルシャック・ドギラゴン"], deck: ["鬼切丸", F, F] }, noCip: true, go: ({ B }) => B.S().queue([B.S().mkEff(id(B, "ボルシャック・ドギラゴン"), "ボルシャック・ドギラゴン", [{ k: "rev0", src: id(B, "ボルシャック・ドギラゴン"), civs: ["火"] }], "point")]), chk: ({ B, id }) => ok(zone(B, id("ボルシャック・ドギラゴン")) === "hand", "革命0トリガー：進化クリーチャーは手札に残る") });
// ── 自分のターンに、相手の置き換えで止まる
const S2 = { meta: DR, to: "grave", B: {} };
const useIt = (alt = {}) => ({ me, x }) => me.S().useCard(x, "battle", "creature", { label: "点検", cost: 0, ...alt });
await scene("ふつうに召喚", { ...S2, x: CIP, A: { hand: [CIP] }, go: useIt() });
await scene("Jチェンジ", { ...S2, to: "mana", x: CIP, A: { battle: ["おいも三兄弟"], mana: [CIP, F, F] }, go: async ({ A, x }) => { A.S().attack(id(A, "おいも三兄弟"), "player"); await T.run(0.5); A.S().jSwap(x, "mana"); }, sec: 6, chk: ({ A, id }) => ok(zone(A, id("おいも三兄弟")) === "battle", "Jチェンジ：入れ替えは失敗し、攻撃したクリーチャーは残る") });
await scene("革命チェンジ", { ...S2, to: "hand", x: "V闘将軍 カツキング", A: { battle: ["おいも三兄弟"], hand: ["V闘将軍 カツキング"] }, go: async ({ A, x }) => { A.S().attack(id(A, "おいも三兄弟"), "player"); await T.run(0.5); A.S().useAtk(x, "change"); }, sec: 6 });
await scene("侵略", { ...S2, x: "超音速 レッドゾーンNeo", noCip: true, A: { battle: ["鬼切丸"], hand: ["超音速 レッドゾーンNeo"] }, go: async ({ A, x }) => { A.S().attack(id(A, "鬼切丸"), "player"); await T.run(0.5); A.S().useAtk(x, "invade"); }, sec: 6, chk: ({ A, id }) => ok(zone(A, id("鬼切丸")) === "battle", "侵略：進化元は残る") });
await scene("手札進化", { ...S2, x: "偉形のX エクストリーム・キリコ", A: { hand: ["偉形のX エクストリーム・キリコ", "A・ザラシー"] }, go: ({ A, x }) => useIt({ evoDone: true, evo: [id(A, "A・ザラシー")] })({ me: A, x }), chk: ({ A, id }) => ok(zone(A, id("A・ザラシー")) === "grave", "手札進化：重ねるはずだったカードも墓地へ", zone(A, id("A・ザラシー"))) });
await scene("マナ進化", { ...S2, x: "マナゴリラ", A: { hand: ["マナゴリラ"], mana: ["お宝猫ニャンジロー", F] }, go: ({ A, x }) => useIt({ evoDone: true, evo: [id(A, "お宝猫ニャンジロー")] })({ me: A, x }), chk: ({ A, id }) => ok(zone(A, id("お宝猫ニャンジロー")) === "grave", "マナ進化：重ねるはずだったカードも墓地へ", zone(A, id("お宝猫ニャンジロー"))) });
await scene("マナ進化（とこしえの超人は元のゾーンに残る）", { ...S2, meta: "とこしえの超人", to: "mana", x: "マナゴリラ", A: { battle: [F], grave: ["マナゴリラ"], mana: ["お宝猫ニャンジロー", F] }, go: ({ A, x }) => eff(A, [{ k: "self", to: "battle", src: x }], x), want: ["お宝猫ニャンジロー"], chk: ({ A, id }) => ok(zone(A, id("お宝猫ニャンジロー")) === "mana", "マナ進化：とこしえの超人なら元のゾーンに残る") });
await scene("無月の門", { ...S2, x: "無明夜叉羅ムカデ", A: { battle: ["堕魔 ドゥポイズ", "堕魔 ドゥグラス"], hand: ["無明夜叉羅ムカデ"], grave: ["堕魔 ドゥグラス", "堕魔 ドゥポイズ"] }, go: async ({ A, x }) => { const st = { k: "mugetsu", src: x, info: { name: "無月の門", bat: 2, gr: 2, word: "魔導具" } }, a = [...A.z().battle, ...A.z().grave]; await T.run(1); { const d = (A.S().trigAskRef.current || {}).dc; if (d) (d.on = d.items.map((y) => y.k)), A.S().trigDecide(), await T.run(1); } A.S().mugetsuGo(A.step() && A.step().k === "mugetsu" ? A.step() : st, a); }, rest: true, raw: true, chk: ({ A }) => ok(!A.z().battle.length && A.z().grave.length === 5, "無月の門：4枚もいっしょに墓地へ", JSON.stringify([A.names("battle"), A.names("grave")])) });
await scene("ヨビニオン", { ...S2, x: "The 淡口ラー漢 極", A: { battle: [F], hand: 3, deck: ["*／弐幻サンドロニア／*", CIP, F, F] }, go: ({ A }) => eff(A, [{ k: "until", f: { type: "クリーチャー" }, to: "battle", src: A.z().battle[0] }, { k: "rest", to: "deck", bottom: true, shuffle: true }]), chk: ({ A }) => ok(!A.st().yobi || A.st().yobi.id == null, "ヨビニオン：「出したのが〜なら」に当たらない") });
await scene("オーラ：GR召喚が置き換えられる", { ...S2, to: "hand", x: "*／弐幻サンドロニア／*", noCip: true, aura: true, A: { hand: ["*／弐幻サンドロニア／*"], gr: ["せんすいカンちゃん", "ウォルナIV"] }, want: ["GR召喚"], go: ({ A, x }) => A.S().useCard(x, "battle", "creature", { label: "点検", cost: 0 }) });
await scene("EXライフ", { ...S2, x: "不死鳥縫合 ブラック・ビッグバン", noCip: true, meta: "キャディ・ビートル", to: "mana", A: { hand: ["不死鳥縫合 ブラック・ビッグバン"], shield: 5, mana: 3 }, go: useIt(), chk: ({ A }) => ok(A.z().shield.length === 5, "EXライフ：シールド化しない") });
await scene("マナゾーンから（マナに残る）", { ...S2, meta: "キャディ・ビートル", to: "mana", x: "アクア・サーファー／ボイル・チャージャー", noCip: true, ctl: false, A: { battle: [F], mana: [F, { n: "アクア・サーファー／ボイル・チャージャー", tap: true }] }, go: ({ A }) => eff(A, pk("mana")), chk: ({ A, x }) => ok(A.st().cards[x].tap === true, "マナゾーンから：タップしたまま残る") });
await scene("「こうして出さなければ」（野望の決闘）", { ...S2, meta: "とこしえの超人", to: "mana", x: CIP, noCip: false, A: { battle: [F], hand: 0, grave: [CIP] }, go: ({ A }) => eff(A, [...pk("grave"), { k: "draw", n: 2, may: false, upTo: false, elsePrev: true, noOut: true }]), chk: ({ A }) => ok(A.z().hand.length === 2, "出さなければ：2枚引く", String(A.z().hand.length)) });
// ── 前に盤面で動かさなかった10枚
await scene("熱き邪道 レッドゾーンZ", { ...S1, meta: ["熱き邪道 レッドゾーンZ", "バーガー・アメッチ"], off: ["熱き邪道 レッドゾーンZ"], x: "にやにYAH", B: { shield: ["にやにYAH"] }, want: ["にやに"], go: brk });
await scene("楽蛇の虚 フミガルド", { ...S1, meta: "楽蛇の虚 フミガルド", x: "にやにYAH", A: { battle: [F], hand: 1 }, B: { shield: ["にやにYAH"] }, want: ["にやに"], go: brk });
await scene("ダブル・リボルバードラゴン", { ...S1, meta: { n: "ダブル・リボルバードラゴン", tap: true }, off: ["ダブル・リボルバードラゴン"], x: "にやにYAH", B: { shield: ["にやにYAH"] }, want: ["にやに"], go: brk });
await scene("スパダチ ケントナークR", { ...S1, to: "mana", meta: { n: "スパダチ ケントナークR", kf: 1 }, off: ["スパダチ ケントナークR"], x: "にやにYAH", B: { shield: ["にやにYAH"] }, want: ["にやに"], go: async (g) => { const k = id(A, "スパダチ ケントナークR"); if (A.st().cards[k].kf) { A.S().change("点検：キリフダッシュで出た", (s) => (s.cards[k] = { ...s.cards[k], kfT: s.turn })); await T.run(3); } brk(g); } });
await scene("ア：ニーオ：マクア", { ...S1, to: "mana", meta: "ア：ニーオ：マクア", x: "にやにYAH", B: { shield: ["にやにYAH"] }, want: ["にやに", "マナゾーンに置かせる"], go: brk });
const three = async ({ A, x }) => { for (const h of A.z().hand.filter((y) => y !== x)) { A.S().useCard(h, "battle", "creature", { label: "点検", cost: 0 }); await T.run(1.5); } A.S().useCard(x, "battle", "creature", { label: "点検", cost: 0 }); };
for (const [n, to] of [["ベイビー「刃鬼」／「俺たちも必ず勝つ!!」", "grave"], ["マンハッタンの心絵", "mana"], ["リツイーギョ ＃桜 ＃満開", "mana"], ["忠犬な騎士スゴイワン", "mana"]])
  await scene(n + "（3体目）", { ...S2, meta: n, to, x: CIP, A: { hand: [F, "A・ザラシー", CIP] }, go: three, chk: null, n3: true });
// CPU の画面でも同じ入口（useTrigger）を通る。「出た時の能力はトリガーしない」「能力を無視する」も S・トリガーで守る
await scene("能力を無視（ゲンムエンペラー）のS・トリガー", { ...S1, meta: "∞龍 ゲンムエンペラー", to: "battle", x: "アオジシ・スパイダー", B: { shield: ["アオジシ・スパイダー"] }, want: ["アオジシ"], go: brk, ign: true });
await scene("出た時がトリガーしない（ワルド・ブラッキオ）のS・トリガー", { ...S1, meta: "界王類絶対目 ワルド・ブラッキオ", to: "battle", x: "アオジシ・スパイダー", B: { shield: ["アオジシ・スパイダー"] }, want: ["アオジシ"], go: brk, ign: true });
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
