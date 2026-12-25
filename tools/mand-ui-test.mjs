// 担当 mand（12-25）：強制の効果に「選ばない」「しない」が出ないこと、任意の効果には出ること、強制でも先へ進めることを、本物の画面（SoloPlay.jsx）で見る
// 使い方：node tools/mand-ui-test.mjs（npm install は要らない。一人回しと、人との対戦の両方）
import { ROOT } from "./headless/hooks.mjs";
import { readPub, load } from "./headless/match.mjs";
const { makeWindow } = await import(new URL("../src/headless/dom.js", import.meta.url));
const { makeClock, rng } = await import(new URL("../src/headless/sim.js", import.meta.url));
const { effectsOf, matchFilter } = await import("../src/effects.js");
const texts = JSON.parse(readPub("cards-text.json")), list = JSON.parse(readPub("cards.json")), by = new Map((Array.isArray(list) ? list : Object.values(list)).map((x) => [x.n, x]));
const card = (n) => { const x = by.get(n); if (!x) throw new Error("カードがない：" + n); return { ...x, n, e: (texts[n] || [""])[0] }; };
let ng = 0;
const ok = (c, m) => { if (!c) ng++; if (!c || process.argv.includes("-v")) console.log(c ? "OK" : "NG", m); };
globalThis.__scr = globalThis.__scr || {};
const errs = [];
const deck = [["ボルシャック・ドラゴン", 4], ["天災 デドダム", 4], ["カンゴク入道", 4], ["邪鬼 コオニ-4", 4], ["アクア・ハルカス", 4], ["ヘブンズ・ゲート", 4], ["青銅の鎧", 4], ["予言者コロン", 4], ["フェアリー・ライフ", 4], ["地獄スクラッパー", 4]].filter(([n]) => by.has(n)).map(([n, q]) => ({ n, q }));
const C = makeClock(), rooms = new Map(), results = {};
C.onError = (x) => errs.push(String((x && x.stack) || x).slice(0, 400));
const fetchOf = async (u) => { const t = readPub(String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "").replace(/^\//, "")); return t != null ? { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t } : { ok: false, status: 404, json: async () => ({}), text: async () => "" }; };
async function screen(name, vsAuto) {
  const rnd = rng(name.length * 77 + name.charCodeAt(0));
  const w = makeWindow({ now: () => 1798000000000 + C.now, perf: () => C.now, random: rnd, setTimeout: (f, ms, ...a) => C.add(f, ms, false, a), clearTimeout: C.clear, setInterval: (f, ms, ...a) => C.add(f, ms, true, a), clearInterval: C.clear, fetch: fetchOf, search: "", shared: { __dmlogCpuRooms: rooms, __dmlogCpuResults: results } });
  w.__dmlogSweepOn = 1; w.localStorage.setItem("dmlog_vs_pid", "pid" + name);
  const e = await load(name, w);
  e.setEnv({ setTimeout: (f, ms) => C.add(f, ms, false, []), onError: (x) => errs.push(name + " " + String((x && x.stack) || x).slice(0, 400)) });
  await e.loadCards(); await e.loadCardText();
  const S = await import(`file://${ROOT.replace(/\/$/, "")}/src/SoloPlay.jsx?s=${name}`);
  const db = e.cardsNow ? e.cardsNow() : null;
  const rows = deck.map((x) => ({ ...x, c: (db && e.findCard(db, x.n)) || card(x.n) }));
  const el = w.document.body; el.kids = [];
  const root = e.createRoot(el);
  root.render(e.createElement(S.default, { rows, onZoom() {}, deckName: name, ...(vsAuto ? { vsAuto } : {}) }));
  return { w, el, name, api: () => (w.__dmlogSweepBy || {})[name] || w.__dmlogSweep };
}
const run = async (ms) => { const t = C.now + ms; let n = 0; while (C.now < t && n++ < 60000) if (!(await C.step())) break; };
const btns = (s) => [...s.w.document.querySelectorAll("button")].map((b) => ({ b, t: String(b.innerText || "").trim(), off: !!b.disabled }));
const skipOf = (s) => btns(s).filter((x) => /^(選ばない|しない|使わない|置かない|飛ばす|使わない（手で処理）)$/.test(x.t));
const find = (s, rx) => btns(s).find((x) => rx.test(x.t) && !x.off);
// 盤面を作って、カード n の能力（mode）を待機に入れる。put：{ zone: [カード名] }
async function start(s, n, mode, put = {}, steps = null, kind = "end") {
  const A = s.api(), c = card(n);
  if (A.fxRef.current) { A.fxStop(); await run(300); }
  A.setF && A.setF(null);
  let id;
  A.change("確かめる盤面", (g) => {
    const take = () => g.z.deck.shift();
    for (const z of ["battle", "hand", "mana", "grave", "shield"]) { g.z.deck.push(...g.z[z]); g.z[z] = []; }
    const set = (z, nm) => { const i = take(), k = card(nm); g.cards[i] = { ...g.cards[i], c: k, n: nm, up: z !== "shield", tap: false }; g.z[z].push(i); return i; };
    id = set("battle", n);
    for (const [z, l] of Object.entries({ shield: ["天災 デドダム", "天災 デドダム", "天災 デドダム"], ...put })) for (const nm of l) set(z, nm);
  });
  await run(200);
  const st = steps || effectsOf(c, mode).steps;
  A.queue([A.mkEff(id, n, st.map((y) => ({ ...y, src: id })), kind)]);
  await run(900);
  return id;
}
const cnt = (s) => Object.fromEntries(Object.entries(s.api().live.current.z).map(([k, v]) => [k, v.length]));
const pickN = async (s, k) => { for (let i = 0; i < k; i++) { const d = [...s.w.document.querySelectorAll("[data-pcand]")].filter((x) => x.style && x.style.cursor === "pointer")[i]; if (d) { d.click(); await run(60); } } };
const dbg = (s) => { const f = s.api().fxRef.current; return ` ${btns(s).map((x) => x.t).filter((t) => t && !/ログ|一覧|ドロー/.test(t)).slice(0, 14).join("/")} ${f ? String(JSON.stringify(f.steps[f.i])).slice(0, 160) : "なし"} ${JSON.stringify(cnt(s))}`; };
async function all(s, tag) {
  const D = "天災 デドダム", B = "ボルシャック・ドラゴン";
  for (const n of ["カンゴク入道", "邪鬼 コオニ-4"]) {
    await start(s, n, "end");
    ok(!skipOf(s).length, `${tag} ${n}：シールド回収に断るボタンがない（${skipOf(s).map((x) => x.t)}）`);
    const a = cnt(s); await pickN(s, 1); const g = find(s, /^決定/); ok(!!g, `${tag} ${n}：1つ選ぶと決定できる`); if (g) { g.b.click(); await run(900); }
    const b = cnt(s); ok(b.hand === a.hand + 1 && b.shield === a.shield - 1, `${tag} ${n}：シールドが手札に入る（${JSON.stringify([a, b])}）`);
    ok(!s.api().fxRef.current, `${tag} ${n}：処理が終わる`);
  }
  await start(s, "カンゴク入道", "end", { shield: [] });
  ok(!!find(s, /^次へ$/) || !s.api().fxRef.current, `${tag} カンゴク入道：シールドが0なら先へ進める`);
  { const g = find(s, /^次へ$/); if (g) { g.b.click(); await run(600); } ok(!s.api().fxRef.current, `${tag} カンゴク入道：シールドが0でも終わる`); }
  await start(s, "月夜に巣食うマジョ", "end");
  ok(skipOf(s).length > 0, `${tag} 月夜に巣食うマジョ：「加えてもよい」は断れる${skipOf(s).length > 0 ? "" : dbg(s)}`);
  const P = (o) => ({ k: "pick", n: 1, upTo: false, may: false, f: {}, cond: "", ...o });
  await start(s, "カンゴク入道", "end", { hand: [D, D, D] }, [P({ from: "hand", to: "grave", n: 2 })]);
  ok(!skipOf(s).length, `${tag} 手札を2枚捨てる：断れない`);
  await pickN(s, 1); ok(!find(s, /^決定/), `${tag} 手札を2枚捨てる：1枚では決定できない`);
  await start(s, "カンゴク入道", "end", { hand: [D] }, [P({ from: "hand", to: "grave", n: 2 })]);
  await pickN(s, 1); ok(!!find(s, /^決定/), `${tag} 手札を2枚捨てる：1枚しかなければ1枚で決定できる`);
  await start(s, "カンゴク入道", "end", { hand: [D, B] }, [P({ from: "hand", to: "battle", f: { type: "クリーチャー" }, cond: "クリーチャー" })]);
  ok(skipOf(s).length > 0, `${tag} 手札から条件つき：見えないゾーンなので選ばなくてもよい（公式Q&A）${skipOf(s).length > 0 ? "" : dbg(s)}`);
  await start(s, "カンゴク入道", "end", { grave: [D, B] }, [P({ from: "grave", to: "hand", f: { type: "クリーチャー" }, cond: "クリーチャー" })]);
  ok(!skipOf(s).length, `${tag} 墓地から条件つき：断れない`);
  await start(s, "カンゴク入道", "end", {}, [{ k: "self", to: "hand", may: false }]);
  ok(!skipOf(s).length && !find(s, /^する$/) && !s.api().live.current.z.battle.length, `${tag} このクリーチャーを手札に戻す：「する」だけの確認を挟まず戻る${dbg(s)}`);
  // 12-25：メクレイドで選んだカードは、「バトルゾーンへ：する」の確認を挟まずに出る
  {
    const A = s.api(), M = "愛銀河マーキュリー・スターフォージ";
    const id = await start(s, "マクスハト", "creature", {}, [{ k: "note", text: "" }]);
    if (A.fxRef.current) { A.fxStop(); await run(300); }
    let top;
    A.change("確かめる盤面", (g) => { top = g.z.deck[0]; const k = card(M); g.cards[top] = { ...g.cards[top], c: k, n: M }; const e = g.z.deck.pop(), d = card(D); g.cards[e] = { ...g.cards[e], c: d, n: D, up: true }; g.z.battle.push(e); for (let i = 0; i < 3; i++) { const h = g.z.deck.pop(); g.cards[h] = { ...g.cards[h], c: d, n: D, up: true }; g.z.hand.push(h); } });
    await run(200);
    A.queue([A.mkEff(id, "マクスハト", effectsOf(card("マクスハト"), "creature").steps.map((y) => ({ ...y, src: id })), "creature")]); await run(900);
    for (let i = 0; i < 6 && !A.live.current.z.battle.includes(top); i++) { const f = A.fxRef.current; if (s.api().evoNow) { s.api().evoPick(A.live.current.z.hand.slice(0, 3)); await run(900); continue; } if (!f || find(s, /^する$/)) break; await pickN(s, 1); const b = find(s, /^決定/) || find(s, /^確認した/); if (b) b.b.click(); await run(900); }
    ok(!find(s, /^する$/) && A.live.current.z.battle.includes(top), `${tag} メクレイドで選んだ後に「する」を聞かない${dbg(s)}`);
    if (A.fxRef.current) { A.fxStop(); await run(300); } A.clearUI();
  }
  { const g = find(s, /^する$/); if (g) { g.b.click(); await run(600); } ok(!s.api().fxRef.current, `${tag} このクリーチャーを手札に戻す：終わる`); }
  await start(s, "カンゴク入道", "end", {}, [{ k: "self", to: "hand", may: true }]);
  ok(skipOf(s).length > 0, `${tag} 手札に戻してもよい：断れる`);
  const opts = [{ text: "カードを1枚引く", steps: [{ k: "draw", n: 1 }] }, { text: "山札の上から1枚目をマナゾーンに置く", steps: [{ k: "top", n: 1, to: "mana" }] }];
  await start(s, "カンゴク入道", "end", {}, [{ k: "modes", n: 1, text: "次のうちいずれか1つを選ぶ。", options: opts }]);
  ok(!skipOf(s).length, `${tag} いずれか1つを選ぶ：断れない`);
  await start(s, "カンゴク入道", "end", {}, [{ k: "modes", n: 1, text: "次のうちいずれか1つを選んでもよい", options: opts }]);
  ok(skipOf(s).length > 0, `${tag} いずれか1つを選んでもよい：断れる`);
}
// 実際のカード：公開した山札から選ぶ・すべて加える・2体まで（タップかアンタップ）
async function cards(s, tag) {
  const top = async (n, mode, names, more = {}) => { // 山札の上を names にしてから始める
    const A = s.api(); A.change("山札の上", (g) => names.forEach((nm, i) => { const d = g.z.deck[g.z.deck.length - 1 - i]; void d; }));
    const c = card(n); await start(s, n, mode, more, [{ k: "note", text: "" }]);
    A.change("山札の上", (g) => names.forEach((nm, i) => { const d = g.z.deck[i]; g.cards[d] = { ...g.cards[d], c: card(nm), n: nm }; }));
    const id = A.live.current.z.battle[0]; A.queue([A.mkEff(id, n, effectsOf(c, mode).steps.map((y) => ({ ...y, src: id })), mode)]); await run(1200);
  };
  await top("カーネンの心絵", "creature", ["カンゴク入道の巻", "天災 デドダム", "天災 デドダム"]);
  { const f = s.api().fxRef.current; const st = f && f.steps[f.i]; ok(!!st && st.k === "pick" && !skipOf(s).length, `${tag} カーネンの心絵：表向きのタマシードは必ず手札に加える${skipOf(s).length ? dbg(s) : ""}`); }
  await top("アカシック・ファイナル", "creature", ["天災 デドダム", "天災 デドダム", "ボルシャック・ドラゴン"]);
  { ok(!skipOf(s).length && !!s.api().fxRef.current, `${tag} アカシック・ファイナル：多色はすべて加える（断れない）`); await pickN(s, 1); ok(!find(s, /^決定/), `${tag} アカシック・ファイナル：1枚だけでは決定できない`); }
  await start(s, "兵繰凄の鎖 サイノ・ブサイ", "creature", { battle: ["天災 デドダム"] });
  ok(skipOf(s).length > 0, `${tag} サイノ・ブサイ：「2体まで」は断れる${dbg(s)}`);
}

// 「〜してもよい。そうしたら、このカードを出す（唱える・戻す）」：前の部分を決めたら、「する」を押さずに終わりまで進む。断ったら何も起きない
const ALL = [...by.keys()].filter((n) => !n.includes("／"));
const FOLLOW = [["Dr.富士山ッピング", "end", "hand", "battle"], ["ジョリー・ザ・ジョルネード", "oppend", "hand", "battle"], ["ステニャンコ", "start", "grave", "battle"], ["暗黒鎧 ザロスト", "start", "grave", "battle"], ["歓楽龍 ガルザ・ガルザ・ガルザ", "oppend", "grave", "battle"], ["蛇修羅コブラ", "start", "grave", "battle"], ["偽りの名 ドレッド・ブラッド", "start", "grave", "battle"], ["死神覇王 ブラックXENARCH", "end", "grave", "battle"], ["言祝ぎし神王のコンヤク", "end", "grave", "hand"], ["ジョルネード・グランドライン", "oppend", "hand", "grave"], ["マーチングベル シアン／ミーミル・ミュージカル", "creature", "battle", "battle"], ["絶望神サガ", "creature", "battle", "grave"]];
const SCR = [];
async function follow(s, tag, list = FOLLOW) {
  for (const [n, mode, z0, z1] of list) for (const no of [false, true]) {
    for (const q of SCR) { const b = find(q, /^確認した$/); if (b) { b.b.click(); await run(600); } } // 前のカードで表向きにした札の確認
    const A = s.api(), c = card(n), e = effectsOf(c, mode), tg = `${tag} ${n}${no ? "（断る）" : ""}`;
    const at = (e.steps || []).findIndex((x) => x.k === "self" && x.ifPrev);
    if (at < 0) { ok(false, `${tg}：手順がない ${JSON.stringify(e.steps || []).slice(0, 200)}`); continue; }
    if (A.fxRef.current) { A.fxStop(); await run(300); }
    A.setF(null); A.clearUI(); let id;
    A.change("確かめる盤面", (g) => {
      for (const z of ["battle", "hand", "mana", "grave", "shield", "look"]) { g.z.deck.push(...g.z[z]); g.z[z] = []; }
      const set = (z, k, tap = false) => { const i = g.z.deck.shift(); g.cards[i] = { ...g.cards[i], c: k, n: k.n, up: z !== "shield", tap, bt: 0 }; g.z[z].push(i); return i; };
      id = set(z0, c);
      for (let i = 0; i < 3; i++) set("shield", card("天災 デドダム"));
      for (const x of e.steps) if (x.k === "pick" && x.from !== "shield") { const l = ALL.filter((m) => m !== n && /クリーチャー/.test(by.get(m).t) && !/進化|GR|サイキック|ドラグ/.test(by.get(m).t) && +by.get(m).k === (x.sumMin || (x.f || {}).min ? 5 : 3) && matchFilter({ ...x.f, other: undefined }, card(m), x.from)); if (!l.length) throw new Error(n + "：候補がない");  for (let i = 0; i < Math.max(2, Math.min(4, x.n || 1)); i++) set(x.from, { ...card(l[i % l.length]), e: "" }, /タップしている/.test(x.cond || "") || x.tapf === "tapped" || !!(x.f || {}).tapped); /* ほかの誘発が混ざらないよう、能力のないカードとして置く */ }
      for (let i = 0; i < 5; i++) set("mana", card("デーモン・ハンド"));
    });
    await run(200);
    A.queue([A.mkEff(id, n, e.steps.map((y) => ({ ...y, src: id })), mode)]); await run(900);
    let did = 0;
    for (let g = 0; g < 8; g++) {
      const f = A.fxRef.current, x = f && f.steps[f.i];
      if (!f || !f.steps.length || (f.src !== id && f.name !== n) || (x && f.i > at) || !x) break;
      if (x.k === "self") { did++; break; }
      if (no) { const b = skipOf(s)[0]; if (!b) break; b.b.click(); await run(900); break; }
      if (x.k !== "pick") { const b = find(s, /^(はい|満たす|する)/); if (!b) break; b.b.click(); await run(600); continue; }
      await pickN(s, x.sumMin ? Math.ceil(x.sumMin / 5) : x.n || 1);
      const b = find(s, /^決定/); if (b) b.b.click(); await run(900);
    }
    const Z = A.live.current.z, now = Object.keys(Z).find((z) => Z[z].includes(id));
    ok(!did && !find(s, /^する$/), `${tg}：「する」をもう一度聞かない${did ? dbg(s) : ""}`);
    ok(now === (no ? z0 : z1), `${tg}：${no ? "何も起きない" : "そのまま続きまで進む"}（${z0}→${now}）${now === (no ? z0 : z1) ? "" : dbg(s)}`);
  }
  // 「そうした場合、〜が出るまで山札を表向きにする」も聞かずに始まる
  await start(s, "スーパーハッカー サイバー・クーン", "creature", {}, effectsOf(card("スーパーハッカー サイバー・クーン"), "creature").steps.filter((x) => x.k === "until"));
  ok(!find(s, /^する$/), `${tag} スーパーハッカー サイバー・クーン：山札を表向きにするかは聞かない`);
  // 前の部分をしたかどうかがこちらで分からない時は、聞く
  await start(s, "頼むぜ！カツドン", "destroy");
  ok(!!find(s, /^する$/) && skipOf(s).length > 0, `${tag} 頼むぜ！カツドン：「もう1杯!!」と言ったかは聞く${dbg(s)}`);
}
const solo = await screen("solo");
await run(3000);
for (const rx of [/^(はじめる|始める|スタート|このまま始める|キープ)/]) { const g = find(solo, rx); if (g) { g.b.click(); await run(800); } }
await all(solo, "一人回し");
await cards(solo, "一人回し");
await follow(solo, "一人回し");
// 人との対戦（端末の中だけの部屋）：手番の人・待っている人のどちらの画面でも同じ
const A1 = await screen("hA", "cpu:mand"); await run(3000);
const B1 = await screen("hB", "cpu:mand"); await run(9000);
for (let i = 0; i < 8; i++) for (const s of [A1, B1]) { const g = find(s, /^(対戦開始|先攻|キープ|はじめる)/); if (g) { g.b.click(); await run(1500); } }
await run(25000);
const me = [A1, B1].find((s) => s.api() && s.api().vsTurnRef.current === "me"), op = me === A1 ? B1 : A1;
SCR.push(A1, B1);
ok(!!me && !!me.api().vs, "対戦：始まる" + (me ? "" : dbg(A1)));
if (me && me.api().vs) {
  await all(me, "対戦（自分の番）");
  await all(op, "対戦（相手の番）");
  await follow(me, "対戦（自分の番）", FOLLOW.slice(0, 5)); await follow(op, "対戦（相手の番）", FOLLOW.slice(0, 5));
  // 相手のクリーチャーを選ぶ強制の効果
  op.api().change("置く", (g) => { while (g.z.battle.length < 2) { const i = g.z.deck.shift(); g.cards[i] = { ...g.cards[i], c: card("天災 デドダム"), n: "天災 デドダム", up: true }; g.z.battle.push(i); } }); await run(1500);
  const O = (o) => ({ k: "oact", who: "me", zone: "battle", n: 1, to: "grave", f: { type: "クリーチャー" }, cond: "クリーチャー", text: "相手のクリーチャーを1体選び、破壊する", ...o });
  await start(me, "カンゴク入道", "end", {}, [O({})]);
  ok(!skipOf(me).length && !!me.api().fxRef.current, `対戦 相手のクリーチャーを1体破壊する：断れない${dbg(me)}`);
  await start(me, "カンゴク入道", "end", {}, [O({ may: true })]);
  ok(skipOf(me).length > 0, "対戦 相手のクリーチャーを1体破壊してもよい：断れる");
  await start(me, "カンゴク入道", "end", {}, [O({ f: { type: "クリーチャー", max: 1 }, cond: "コスト1以下のクリーチャー" })]);
  { const g = find(me, /^次へ$/); ok(!!g || !me.api().fxRef.current, `対戦 選べる相手がいない：先へ進める${dbg(me)}`); }
}
ok(!errs.length, "例外がない " + errs.slice(0, 3).join(" ## "));
console.log(ng ? `${ng} NG` : "mand-ui ALL OK");
process.exit(ng ? 1 : 0);
