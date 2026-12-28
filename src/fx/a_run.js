import { zoneLocks } from "./handprot.js"; // 48749
// 担当 a の手順を一人回し・対戦で実行する部分（src/fx/a.js が作る手順用）
// SoloPlay.jsx からは api（盤面・change・place など）を渡して呼ぶ。ここは React に依存しない。
//   fxaRun(x, api)        … { k: "fxa", op } の手順（ターンの終わりの予約・選んだカードのタップ／アンタップ・フリーズなど）
//   fxaDyn(x, api)        … 盤面で決まる値（f.dyn：コスト・パワーの上限、dynPow：1枚につき+N）を手順に書き込む。null なら飛ばす
//   fxaPick(x, ids, api)  … pick の to: "sel"（選ぶだけ）／"fight"（自分のクリーチャー2体をバトル）。処理したら true
//   fxaOact(x, fx, ids, api) … 相手のクリーチャーとのバトル（fighter: "moved" 選んだ自分のクリーチャー／"none" 相手のクリーチャー同士）。処理したら true

import { faAnsTake } from "./fa.js"; // 46942
import { topOffHQ } from "./hq.js";
import { oselStepsFC } from "./fc.js"; // 全カード点検 fc
import { krisOnP1, krisCostP1 } from "./p1.js"; // 並列 E
import { fxa4Run } from "./a4.js";
import { qa5BattleMinus, qa5CardMinus } from "./qa5.js"; // 担当 qa5：バトルする時の相手のパワー-N
import { qa6OppTeamMinus, qa6TurnMinusTmp } from "./qa6.js"; // 担当 qa6
import { fxa11Run } from "./a11.js";
import { fxa12Run } from "./a12.js";
import { fxa13Run } from "./a13.js";
// 裏向きのシールド・山札・手札のカードは、ログ（対戦では相手にも見える）に名前を出さない
const hiddenAt = (s0, id) => !!s0.z && ((s0.z.shield || []).includes(id) ? !(s0.cards[id] && s0.cards[id].up) : (s0.z.deck || []).includes(id) || (s0.z.hand || []).includes(id));
const nm = (s0, id) => (hiddenAt(s0, id) ? ((s0.z.shield || []).includes(id) ? "裏向きのシールド" : "カード") : `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`);
const powOf = (api, s0, id) => {
  if (api.atkPw && s0.atk && s0.atk.id === id) { const v = api.atkPw(s0, id); if (v != null) return v; } // Q&A 40955：攻撃しているクリーチャーは「攻撃中、パワーを+N」も数える
  const bs = api.boardStats(s0)[id];
  if (bs) return bs.power;
  return parseInt(String((s0.cards[id] && s0.cards[id].c && s0.cards[id].c.p) || "0").replace(/[^\d]/g, ""), 10) || 0;
};
const oppPow = (api, o) => {
  if (!o) return 0;
  if (o.p != null) return o.p;
  const oc = o.n ? api.oppCard(o.n) : null;
  return oc ? parseInt(String(oc.p || "0").replace(/[^\d]/g, ""), 10) || 0 : 0;
};

// 数える（perCount で数えられないもの：相手のゾーンの枚数）
function countDyn(cnt, api) {
  const s0 = api.s0;
  if (Array.isArray(cnt) && cnt.length === 1 && cnt[0] && typeof cnt[0].opp === "string" && Object.keys(cnt[0]).length === 1) return countDyn(cnt[0], api); // 全カード点検 fa：相手のゾーンの枚数（ヒーハー・ブースト）
  if (Array.isArray(cnt)) return cnt.reduce((a, p) => a + api.perCount(p, s0, api.src), 0);
  if (cnt && cnt.opp) {
    const o = api.oppSnap;
    if (!o) return null;
    const z = o[cnt.opp];
    return Array.isArray(z) ? z.length : typeof z === "number" ? z : null;
  }
  if (cnt && typeof cnt === "object") return api.perCount(cnt, s0, api.src);
  return null;
}

export function fxaDyn(x, api) {
  const y = { ...x };
  if (x.f && x.f.dyn) {
    const d = x.f.dyn;
    const { dyn, ...rest } = x.f;
    let v = null;
    if (d.srcPower) v = api.s0.z.battle.includes(api.src) ? powOf(api, api.s0, api.src) : api.lki && api.lki[api.src] ? api.lki[api.src].pw : null; // lki：Q&A 45925（離れる直前のパワー）
    else if (d.hostPower) { const h = api.s0.cards[api.src] && api.s0.cards[api.src].cross; v = h != null && api.s0.z.battle.includes(h) ? powOf(api, api.s0, h) : null; } // 386：これをクロスしたクリーチャーのパワー
    else if (Array.isArray(d.cnt) && d.cnt.length === 1 && d.cnt[0] === "movedCost" && !((api.cur && api.cur.moved) || []).length && x.that != null && api.s0.cards[x.that]) v = parseInt(String((api.s0.cards[x.that].lcp || api.s0.cards[x.that].c || {}).k || "0").replace(/[^\d]/g, ""), 10) || 0; // 302：「それより」＝きっかけになったカード（動かしたカードがないとき）
    else if (Array.isArray(d.cnt) && d.cnt.length === 1 && d.cnt[0] === "movedCost" && !((api.cur && api.cur.moved) || []).length) { api.flash(`${x.text || x.cond || "効果"}：前の効果で動いたカードがないので飛ばします`, 3000); return null; } // Q&A 39068：何も破壊していなければ「それより」のコストは決まらない
    else v = countDyn(d.cnt, api);
    if (v == null) {
      api.flash(`${x.text || x.cond || "効果"}：${d.srcPower ? "このクリーチャーがバトルゾーンにない" : "相手のカードの枚数がわからない（一人回し）"}ので飛ばします`, 3500);
      return null;
    }
    v += d.add || 0;
    y.f = d.key === "peq" ? { ...rest, pmin: v, pmax: v } : d.key === "eq" ? { ...rest, min: v, max: v } : { ...rest, [d.key]: d.key === "max" && rest.max != null ? Math.min(rest.max, v) : v, ...(d.srcPower ? { other: true } : {}) }; // 「このクリーチャーより」：自分自身は含まない／担当 常在2：eq＝同じコスト
    y.cond = `${x.cond || ""}（${d.key === "peq" ? `パワー${v}` : d.key === "pmax" ? `パワー${v}以下` : d.key === "min" ? `コスト${v}以上` : d.key === "eq" ? `コスト${v}` : `コスト${v}以下`}）`;
  }
  if (x.dynPow) {
    // selfPow：「パワーを2倍にする」（いまのパワーをもう一度足す。担当 a 2回目）
    const sp = x.dynPow.selfPow;
    const pw = x.dynPow.tgt === "that" ? x.that /* 全カード点検 gc */ : x.dynPow.tgt === "last" ? ((api.cur && api.cur.moved) || []).find((id) => api.s0.z.battle.includes(id)) : x.src; // 担当 常在2：選んだクリーチャーのパワーを2倍
    const k = x.dynPow.tgtCiv ? (pw != null && api.s0.cards[pw] && api.s0.cards[pw].c ? new Set(api.s0.cards[pw].c.c || []).size : 0) /* 262：そのクリーチャーが持つ文明ひとつにつき（虹色の霊光） */ : sp ? (pw != null && api.s0.z.battle.includes(pw) ? powOf(api, api.s0, pw) : 0) : x.dynPow.per && x.dynPow.per.moved && x.dynPow.per.w === "カード" && /こうして墓地に置いた/.test(x.text || "") ? ((api.cur && api.cur.moved) || []).filter((id) => api.s0.cards[id] && !["mana", "hand", "shield", "deck", "battle"].some((z) => api.s0.z[z].includes(id))).length /* 42666：置き換えてマナなどへ行ったカードは数えない */ : countDyn(Array.isArray(x.dynPow.per) ? x.dynPow.per : [x.dynPow.per], api) || 0;
    delete y.dynPow;
    y.power = (x.power || 0) + k * (x.dynPow.n || 0);
    if (x.dynPow.b) y.bplus = (x.bplus || 0) + k * x.dynPow.b;
    y.text = sp && x.dynPow.tgt === "that" ? `${x.text}（+${k}）` : sp ? `${x.text}（いまのパワー${k}を足して${k * 2}）` : `${x.text}（${k}つ：パワー${y.power > 0 ? "+" : ""}${y.power}${x.dynPow.b ? `・シールドをさらに${y.bplus || 0}つブレイク` : ""}）`;
    if (sp && !y.power && (y.kws || []).length) return y;
    if (!y.power && !y.bplus) {
      api.flash(`${x.text}：数えた数が0なので変わりません`, 3000);
      return null;
    }
  }
  return y;
}

export function fxaRun(x, api) {
  if (/^a4/.test(x.op || "")) return fxa4Run(x, api); // 担当 a（3回目）の手順（src/fx/a4.js）
  if (/^a11/.test(x.op || "")) return fxa11Run(x, api); // 担当 a（11回目）の手順（src/fx/a11.js）
  if (/^a12/.test(x.op || "")) return fxa12Run(x, api); // 担当 a（12回目）の手順（src/fx/a12.js）
  if (/^a13/.test(x.op || "")) return fxa13Run(x, api); // 担当 a（13回目）の手順（src/fx/a13.js）
  const s0 = api.s0;
  const moved = (x.ids || (api.cur && api.cur.moved) || []).filter((id) => s0.cards[id]);
  switch (x.op) {
    case "dblAsk": // 「1度のかわりに2度トリガーしてもよい」：先に出た方で使っていたら、もう聞かない（Q&A 31654）
      return x.fst || api.dblMay(x.d) ? x.g.map((y) => ({ ...y, src: x.src })) : [];
    case "dblMark":
      api.dblMark(x.d);
      return [];
    case "mcapT": {
      // 担当 常在2：「次の相手のターンのはじめに、相手はマナゾーンのカードをN枚までしかアンタップできない」：対戦の盤面の mcap（この自分のターンの数のあいだ）
      api.change(`効果：${x.text}`, (s) => {
        s.mcapT = { t: s.turn, n: x.n };
      });
      return [];
    }
    case "bsToDeck": {
      // 続き9：Dの隠家 ザトー：バトルゾーンとシールドゾーンにある自分のカードをすべて（下のカードごと）山札に加えてシャッフルする
      const ids = [...s0.z.battle, ...s0.z.shield];
      api.change(`効果：${x.text}`, (s) => {
        ids.forEach((id) => (s.z.battle.includes(id) || s.z.shield.includes(id)) && api.place(s, id, "deck", { noExl: true }));
        for (let i = s.z.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.z.deck[i], s.z.deck[j]] = [s.z.deck[j], s.z.deck[i]]; }
      });
      return [];
    }
    case "underShMv": {
      // 続き9：アルカイザム：（直前に墓地に置いたカードのコストの数）枚を、選んだシールドの下に山札の上から裏向きで置く
      const sh = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      const g = s0.z.grave[s0.z.grave.length - 1];
      const n = g != null && s0.cards[g] && s0.cards[g].c ? parseInt(String(s0.cards[g].c.k || "0"), 10) || 0 : 0;
      if (sh == null || !n || !api.stackOnShield) return [];
      api.change(`効果：山札の上から${n}枚を裏向きのままシールドの下に置く`, (s) => s.z.deck.slice(0, n).forEach((d) => api.stackOnShield(s, d, sh, "under", false)));
      return [];
    }
    case "mek8no": { // 振舞の超人：メクレイドをしないで、バトルに負けた相手のクリーチャーを破壊する
      const bz = (api.oppSnap && api.oppSnap.battle) || [], i = bz[x.i] && bz[x.i].n === x.name ? x.i : bz.findIndex((b) => b && b.n === x.name);
      if (i < 0 || !api.vsOact) return [];
      api.vsOact({ k: "oact", who: "me", zone: "battle", n: 1, to: x.to || "grave", bl: true, may: false, f: {}, tapf: null, cond: "", text: x.text }, (api.s0 && api.s0.cards[x.src] && api.s0.cards[x.src].n) || "振舞の超人", [i]);
      return [];
    }
    case "exlOppSel": {
      // 続き9：キング・モモキング：選んだ相手のクリーチャーの「EXライフ」シールドを、相手の画面で墓地に置く
      const ns = ((api.cur && api.cur.oppSel) || []).filter(Boolean);
      if (!ns.length || !api.vsOact) return [];
      ns.forEach((n) => api.vsOact({ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "fxa", op: "exlGraveOf", name: n, text: `《${n}》の「EXライフ」シールドをすべて墓地に置く` }], text: `相手の画面で相手が：《${n}》の「EXライフ」シールドをすべて墓地に置く` }));
      return [];
    }
    case "exlGraveOf": {
      // 続き9：（相手の画面で）名前で選んだ自分のクリーチャーの「EXライフ」シールドをすべて墓地に置く
      const w = s0.z.battle.find((id) => s0.cards[id] && s0.cards[id].n === x.name && ((s0.cards[id].exl || []).some((e) => s0.z.shield.includes(e))));
      if (w == null) return [];
      const ex = (s0.cards[w].exl || []).filter((e) => s0.z.shield.includes(e));
      api.change(`効果：${x.text}`, (s) => ex.forEach((id) => api.place(s, id, "grave", { noExl: true })));
      return [];
    }
    case "declHandBattle": {
      // 続き9：麒麟のコード シューゲイザー：宣言した数字と同じ（ne：ではない）コストの、相手の手札（相手の画面で捨てる）とクリーチャー（破壊）
      const k = api.cur && api.cur.declNum;
      if (k == null) return api.flash(`${x.text}：数字が宣言されていないので、手で処理してください`, 3500), [];
      const cf = String(k) === "∞" ? (x.ne ? { nums: "0〜99999" } : { nums: "∞" }) : x.ne ? { costNot: k } : { min: k, max: k };
      if (!api.vsOact) return api.flash(`${x.text}（一人回しでは相手の手札とクリーチャーは手で）`, 3500), [];
      api.vsOact({ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "all", from: "hand", to: "grave", bottom: false, may: false, f: cf, cond: x.ne ? `コスト${k}ではない手札` : `コスト${k}の手札` }], text: `相手の画面で相手が：コスト${k}${x.ne ? "ではない" : "の"}手札をすべて捨てる` });
      api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", ...cf }, tapf: null, cond: x.ne ? `コスト${k}以外のクリーチャー` : `コスト${k}のクリーチャー`, text: `コスト${k}${x.ne ? "以外" : ""}の相手のクリーチャーをすべて破壊する` });
      return [];
    }
    case "oppShCount": {
      // 続き9：アポロヌス・アガペリオス：墓地に置く前の相手のシールドの数を覚える（盤面の送りから）
      const os = api.oppSnap;
      const n = os && Array.isArray(os.shield) ? os.shield.length : null;
      api.change("効果：相手のシールドの数を数える", (s) => { s.oppShN0 = n; });
      return [];
    }
    case "chainDM": {
      // 続き9：チェーン・デスマッチ：バトルゾーンで一番パワーの大きいクリーチャーと、残りで一番大きいクリーチャーをバトルさせる（同じパワーは先に見つかった方（仮））
      const snap = api.oppSnap;
      const own = s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c && /クリーチャー/.test(s0.cards[id].c.t || "") && !(s0.cards[id].seal || []).length).map((id) => ({ own: true, id, p: powOf(api, s0, id) }));
      const opp = snap && Array.isArray(snap.battle) ? snap.battle.map((o, i) => { const oc = o && o.n && api.oppCard ? api.oppCard(o.n) : null; return { own: false, id: i, p: oc && /クリーチャー/.test(oc.t || "") && !o.sl ? oppPow(api, o) : null }; }).filter((v) => v.p != null) : [];
      const all = [...own, ...opp].sort((a, b) => b.p - a.p);
      if (all.length < 2) return api.flash("バトルさせるクリーチャーが2体そろわないので、バトルしません", 3000), [];
      const [a, b] = all;
      if (a.own && b.own) fightOwn(a.id, b.id, api, false);
      else if (!a.own && !b.own) fxaOact({ k: "oact", to: "battle", fighter: "none" }, { name: x.srcName || "" }, [a.id, b.id], api);
      else { const me = a.own ? a : b; const op = a.own ? b : a; fxaOact({ k: "oact", to: "battle", fighter: "moved" }, { name: x.srcName || "", moved: [me.id] }, [op.id], api); }
      return [];
    }
    case "fumiTuck": {
      // 続き9：超楽識 フミビロム：選んだ相手のクリーチャーの下に、相手の手札を2枚見ないで選んで表向きで置く（相手の画面で：rndHandUnder）
      const ns = ((api.cur && api.cur.oppSel) || []).filter(Boolean);
      if (!ns.length || !api.vsOact) return [];
      api.vsOact({ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "fxa", op: "rndHandUnder", name: ns[0], n: x.n || 2, text: `手札を${x.n || 2}枚ランダムに選び、《${ns[0]}》の下に表向きで置く` }], text: `相手の画面で：相手の手札を${x.n || 2}枚見ないで選び、《${ns[0]}》の下に表向きで置く` });
      return [];
    }
    case "rndHandUnder": {
      const host = s0.z.battle.find((id) => s0.cards[id] && s0.cards[id].n === x.name);
      if (host == null || !s0.z.hand.length) return [];
      const pool = s0.z.hand.slice();
      const pick = [];
      for (let k = 0; k < (x.n || 2) && pool.length; k++) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      api.change(`効果：${x.text}`, (s) => {
        s.z.hand = s.z.hand.filter((id) => !pick.includes(id));
        pick.forEach((id) => (s.cards[id] = { ...s.cards[id], up: true, tap: false }));
        s.cards[host] = { ...s.cards[host], under: [...(s.cards[host].under || []), ...pick] };
      });
      return [];
    }
    case "heartKeep": {
      // 続き9：ジョーカーズの心絵：残すクリーチャーを覚えておく（次に残すタマシードを選ぶ）
      const mv = ((api.cur && api.cur.moved) || []).slice();
      api.change("効果：残すクリーチャーを選んだ", (s) => { s.heartKeep = mv; });
      return [];
    }
    case "heartRest": {
      // 続き9：ジョーカーズの心絵：残すもの以外の自分のクリーチャーとタマシードをすべて山札に加えてシャッフルし、その枚数だけ山札の上からシールド化する
      // Q&A 43448：「離れる時、かわりに」も使え、この効果で実際に山札に加わった枚数をシールド化する（置き換えを選び終えてから数える）
      const keep = [...(s0.heartKeep || []), ...((api.cur && api.cur.moved) || [])];
      const ids = s0.z.battle.filter((id) => !keep.includes(id) && s0.cards[id] && s0.cards[id].c && /クリーチャー|タマシード/.test(s0.cards[id].c.t || ""));
      const d0 = s0.z.deck.length;
      api.change(`効果：${x.text}`, (s) => {
        delete s.heartKeep;
        ids.forEach((id) => s.z.battle.includes(id) && api.place(s, id, "deck"));
      });
      return [api.mkEff(api.src, "ジョーカーズの心絵", [{ k: "fxa", op: "heartSh", d0, ids, text: "山札に加えた枚数だけシールド化する" }], "oppfx")];
    }
    case "heartSh": {
      const n = s0.z.deck.length - x.d0 + (x.ids || []).filter((id) => s0.z.gr.includes(id) || s0.z.hyper.includes(id)).length; // Q&A 48120：オーラの付いたGRクリーチャーは、オーラと合わせて2枚（GRクリーチャーはそのあと超GRへ）
      if (n > 0) api.change(`効果：山札をシャッフルし、上から${n}枚をシールド化`, (s) => {
        for (let i = s.z.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.z.deck[i], s.z.deck[j]] = [s.z.deck[j], s.z.deck[i]]; }
        for (let k = 0; k < n && s.z.deck.length; k++) api.place(s, s.z.deck[0], "shield", { noExl: true });
      });
      return [];
    }
    case "tapExceptMoved": {
      // 続き9：テライグニス・アクアエル：選んだクリーチャー以外の自分のクリーチャーをすべてタップする
      const mv = (api.cur && api.cur.moved) || [];
      const ids = s0.z.battle.filter((id) => !mv.includes(id) && s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c && /クリーチャー/.test(s0.cards[id].c.t || "") && !s0.cards[id].tap);
      if (ids.length) api.change(`効果：${x.text}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: true })));
      return [];
    }
    case "keepOppSel": {
      // 続き9：王家の秘宝：この効果で選んだ相手のカードの名前を、このカードに覚える（離れた時に使う）
      const ns = ((api.cur && api.cur.oppSel) || []).filter(Boolean);
      if (!ns.length || api.src == null) return [];
      api.change("効果：超次元ゾーンに置いたカードを覚えておく", (s) => { if (s.cards[api.src]) s.cards[api.src] = { ...s.cards[api.src], kOpp: ns.slice() }; });
      return [];
    }
    case "oppHyOut": {
      // 続き9：王家の秘宝：覚えたカードを、相手の画面で相手が超次元ゾーンから出す
      const ns = (api.src != null && s0.cards[api.src] && s0.cards[api.src].kOpp) || [];
      if (!ns.length) return api.flash(`${x.text}：覚えているカードがないので、手で処理してください`, 3500), [];
      if (!api.vsOact) return [];
      ns.forEach((n) => api.vsOact({ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "pick", from: "hyper", n: 1, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { nameEq: n }, hyOf: n, cond: `超次元ゾーンから出す《${n}》` }], text: `相手の画面で相手が：《${n}》を超次元ゾーンから出す` }));
      return [];
    }
    case "tapCrStack": {
      // 続き9：Dの天牢 ジェイルハウスロック（相手の画面で）：自分のタップしているクリーチャーすべてを、表向きのまま新しい1つのシールド（束）にする
      const ids = s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].tap && s0.cards[id].c && /クリーチャー/.test(s0.cards[id].c.t || "") && !(s0.cards[id].seal || []).length);
      if (!ids.length) return [];
      api.change(`効果：${x.text}`, (s) => {
        api.place(s, ids[0], "shield", { faceUp: true });
        s.cards[ids[0]] = { ...s.cards[ids[0]], up: true };
        ids.slice(1).forEach((id) => s.z.battle.includes(id) && api.stackOnShield(s, id, ids[0], "bottom", true));
      });
      return [];
    }
    case "wasUShield": {
      // 担当 常在2：このクリーチャーの下にあったカード（墓地にあるもの）を、表向きの1つのシールド（束）にする
      const ids = ((api.src != null && s0.cards[api.src] && s0.cards[api.src].wasU) || []).filter((id) => s0.z.grave.includes(id));
      if (!ids.length) return [];
      api.change(`効果：${x.text}`, (s) => {
        api.place(s, ids[0], "shield", { noExl: true });
        s.cards[ids[0]] = { ...s.cards[ids[0]], up: true };
        ids.slice(1).forEach((id) => api.stackOnShield(s, id, ids[0], "bottom", true));
      });
      return [];
    }
    case "shSwapTop": {
      // 常在2：見た自分のシールドと、山札の上から1枚目を入れ替える（シャンデレラ・ボーイ・夜に吹くシト・巡霊者カルチア）
      const sid = moved.find((id) => s0.z.shield.includes(id));
      const top = s0.z.deck[0];
      if (sid == null || top == null) return api.flash("入れ替えるシールドか山札のカードがありません", 3000), [];
      api.change(`効果：見たシールドと山札の上から1枚目を入れ替える`, (s) => {
        s.shSw = [top, sid]; // 置けなければ入れ替えない（change の shieldBanUndo の後で見る）
        api.place(s, top, "shield");
        api.place(s, sid, "deck");
      });
      return [];
    }
    case "swapGM": {
      // 常在2：「自分の墓地にあるカードすべてと、自分のマナゾーンにあるカードすべてを入れ替える」（マテン龍樹）
      const g = s0.z.grave.slice();
      const mn = s0.z.mana.slice();
      if (!g.length && !mn.length) return [];
      api.change(`効果：墓地（${g.length}枚）とマナゾーン（${mn.length}枚）のカードを入れ替える`, (s) => {
        mn.forEach((id) => api.place(s, id, "grave"));
        g.forEach((id) => api.place(s, id, "mana"));
      });
      return [];
    }
    case "fillGrave": {
      // 常在2：「自分の墓地のカードがN-1枚以下なら、N枚になるよう、自分の山札の上から墓地にカードを置く」（グ：ルナグーシ）
      const n = Math.min(Math.max(0, (x.to || 0) - s0.z.grave.length), s0.z.deck.length);
      if (!n) return api.flash(`墓地がすでに${x.to}枚以上なので、置きません`, 3000), [];
      api.change(`効果：墓地が${x.to}枚になるよう、山札の上から${n}枚を墓地に置く`, (s) => {
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], "grave");
      });
      return [];
    }
    case "plIgn": {
      // 常在2：「このターン、（自分の（他の）X）クリーチャーが相手プレイヤーを攻撃できない効果を無視する」（ダイヤモンド・カッター／ソードなど）。SoloPlay の igOfS・plHaste が plIg を見る
      const sc = api.live().cards[x.src], ab = !!(sc && sc.c && [sc.c, ...(sc.c.b || [])].some((f) => /自分のクリーチャーの、?攻撃できない能力はすべて無効/.test(String((f && f.e) || "")))); // Q&A 36944：「攻撃できない能力」だけを無効にする（相手の効果で攻撃できないのは、そのまま）
      api.change(`効果：${x.text}`, (s) => {
        s.plIg = [...(s.plIg || []).filter((r) => r.t === s.turn), { t: s.turn, f: x.f || {}, other: x.other ? x.src : null, sick: !!x.sick, ...(x.movedOnly ? { ids: ((api.cur && api.cur.moved) || []).slice() } : { ids: s.z.battle.slice() } /* Q&A 37292：後から出たクリーチャーには効かない */) /* 続き8：選んだクリーチャーだけ（ミラクル・ポータル） */, ...(ab ? { ab: 1 } : {}) }];
      });
      return [];
    }
    case "stayT": {
      // 担当 常在2：次の自分のターンのはじめまで、自分の X は離れない（SoloPlay の s7Stay が stayT を見る）
      // 12-27：離れなくなるのは、解決した時にバトルゾーンにいる物だけ（公式Q&A 49027 と同じ決まり）。1体ずつ印（tmp）で持つので、進化しても続き、盤面にも「離れない」と出る。エレメントならクリーチャーでない物も
      //   名前で決まる物（オンセン・無敵タイム「自分の《X》が離れる時、かわりにとどまる」）は、置き換えなので stayT のまま
      if (!(x.f && x.f.name)) {
        const s0 = api.live(), sc = s0.cards[x.src], ids = s0.z.battle.filter((id) => { const c = s0.cards[id]; return c && c.up !== false && c.c && ((x.f || {}).type !== "クリーチャー" || api.isCreature(c.c)) && api.matchFilter(x.f || {}, c.c, "battle"); });
        api.change(`効果：${x.text}（${ids.map((id) => `《${s0.cards[id].n}》`).join("・") || "対象なし"}）`, (s) => { s.tmp = [...(s.tmp || []), ...ids.map((id) => ({ id, text: "次の自分のターンのはじめまで、離れない", until: "mystart", power: 0, kws: [], bplus: 0, ref: x.src, srcName: sc ? sc.n : "", n: 1 }))]; });
        return [];
      }
      api.change(`効果：${x.text}`, (s) => {
        s.stayT = [...(s.stayT || []).filter((r) => r.t === s.turn), { t: s.turn, f: x.f || {} }];
      });
      return [];
    }
    case "eyeKill": {
      // 464：目玉坊ちゃんズ：次の自分のターンのはじめまで、自分を攻撃するクリーチャーを攻撃の後に破壊する（SoloPlay の eyePendRef）
      api.change(`効果：${x.text}`, (s) => void (s.eyeKill = { t: s.turn }));
      return [];
    }
    case "memoCnt": {
      // 461：数えた枚数を覚える（perCount の memoCnt で使う）：myGrave＝自分の墓地、oppGrave＝相手の墓地
      const o = api.oppSnap;
      const n = x.of === "myGrave" ? s0.z.grave.length : x.of === "myHand" ? s0.z.hand.length : x.of === "oppHand" ? (o ? (Array.isArray(o.hand) ? o.hand.length : +o.hand || 0) : 0) /* Q&A 40653：セブ・シュテロン */ : o ? (Array.isArray(o.grave) ? o.grave.length : typeof o.grave === "number" ? o.grave : 0) : 0;
      // Q&A 48749：相手の墓地が離れないなら（自分の《若き大長老 アプル》など）、「こうして山札の下に置かれた」のは0枚
      const lockO = x.of === "oppGrave" && o && (s0.z.battle.some((b) => s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c && zoneLocks(s0.cards[b].c).some((r) => r.who !== "me" && r.zones.includes("grave"))) || (o.battle || []).some((b) => b && b.n && !b.sl && api.oppCard && zoneLocks(api.oppCard(b.n)).some((r) => r.who !== "opp" && r.zones.includes("grave"))));
      if (api.setMemo) api.setMemo("cnt", lockO ? 0 : n);
      api.change(`効果：${x.text}（${n}枚）`, () => {});
      return [];
    }
    case "brkdLater": {
      // 452：「次の自分のターンのはじめまで、相手のクリーチャーが自分のシールドをブレイクした時、〜」の予約（SoloPlay の相手の act 受け取りが s.brkdL を見る）
      api.change(`効果：${x.text}`, (s) => void (s.brkdL = [...(s.brkdL || []).filter((a) => a.t === s.turn), { t: s.turn, src: api.src, steps: x.steps || [] }]));
      return [];
    }
    case "kenju": {
      // 448：堅珠ノ正裁Z：自分のターンの番号が変わるまで、相手が出したクリーチャーを見張る（SoloPlay の oppEnterFx が s.kenjuL を見る）
      api.change(`効果：${x.text}`, (s) => void (s.kenjuL = [...(s.kenjuL || []).filter((a) => a.t === s.turn), { t: s.turn, src: api.src }]));
      return [];
    }
    case "atkdLater": {
      // 447：「次の自分のターンのはじめまで、自分が攻撃される時、〜」：予約（SoloPlay の oppAtkTrig が s.atkdL を見る。自分のターンの番号が変わるまで）
      api.change(`効果：${x.text}`, (s) => void (s.atkdL = [...(s.atkdL || []).filter((a) => a.t === s.turn), { t: s.turn, src: api.src, steps: x.steps || [], ...(x.any ? { any: true } : {}), ...(x.first ? { first: true } : {}), ...(x.f ? { f: x.f } : {}) }]));
      return [];
    }
    case "declRace": {
      // 443：「種族を1つ選ぶ」：選んだ種族を覚えておく（続く手順の f.memoRace で使う）
      if (api.setMemo) api.setMemo("declRace", x.race || "");
      api.change(`効果：種族「${x.race}」を選ぶ`, () => {});
      return [];
    }
    case "keepRace": {
      // 561：光器ペトローバ：選んだ種族をこのクリーチャーに覚えさせる（離れたら消える：SoloPlay の place）
      const r = ((api.cur && api.cur.memo) || {}).declRace;
      const id = x.src != null ? x.src : api.src;
      if (!r || id == null || !s0.cards[id]) return [];
      api.change(`効果：${nm(s0, id)}が種族「${r}」を覚える`, (s) => (s.cards[id] = { ...s.cards[id], pRace: r }));
      return [];
    }
    case "declName": {
      // 担当 常在2：「カード名を1つ選んで言う」：選んだ名前を覚えておく（続く手順の f.memoName で使う）
      if (api.setMemo) api.setMemo("declName", x.name || "");
      api.change(`効果：カード名《${x.name}》を選んで言う`, (s) => { if (x.keep && x.src != null && s.cards[x.src]) s.cards[x.src] = { ...s.cards[x.src], declN: x.name || "" }; }); // 続き12：keep（エモーショナル・ハードコア：このクリーチャーが覚える）
      return [];
    }
    case "underRnd": {
      // 担当 常在2：このクリーチャーの下のカードを、相手が見ないで1枚選ぶ（ランダム）→ 墓地へ。続く手順の対象（moved）にする
      const src = api.src;
      const und = (src != null && s0.cards[src] && s0.cards[src].under) || [];
      if (!und.length) return [];
      // 46942：表向きと裏向きが混ざっていれば（1枚ずつ見分けられるので）、相手がどれにするか選ぶ
      const isUp = (y) => s0.cards[y] && s0.cards[y].up !== false;
      if (api.onVs && x.at == null && und.some(isUp) && und.some((y) => !isUp(y))) {
        const T = "このクリーチャーの下にあるカードを1枚選ぶ（墓地に置く）";
        return [{ k: "fxc7", op: "faAskUnd", ids: und, text: T, src }, { ...x, may: false, at: "ans" }];
      }
      const an = x.at === "ans" ? faAnsTake() : null;
      const u = an != null && und.includes(an) ? an : und[Math.floor(Math.random() * und.length)];
      api.change(`効果：${x.text}（${nm(s0, u)}）`, (s) => {
        s.cards[src] = { ...s.cards[src], under: (s.cards[src].under || []).filter((y) => y !== u) };
        api.place(s, u, "grave", { noExl: true });
      });
      api.setMoved([u]);
      return [];
    }
    case "tapDraw": {
      // 常在2：「次の自分のターンのはじめまで、自分のクリーチャーがタップした時、カードを1枚引いてもよい」（浄化ノ正裁Z）：turn が変わるまで（＝次の自分のターンのはじめまで）
      api.change(`効果：${x.text}`, (s) => void (s.tapDraw = s.turn));
      return [];
    }
    case "zsT": {
      // 常在2：「このターン、クリーチャーを（N体）自分のマナゾーンから召喚してもよい」：このターンの印（SoloPlay の使う方法に出す）
      api.change(`効果：${x.text}`, (s) => void (s.zsT = { k: `${s.turn}:${api.oppNow ? "o" : "m"}`, n: x.n || 0, used: 0, ids: s.z.mana.slice(), ...(x.mf ? { mf: 1 } : {}) /* 全カード点検 fc：蔑如と覚悟 */ }));
      return [];
    }
    case "luT": {
      // 担当 常在2：「次の自分のターンのはじめまで、相手のクリーチャーは可能ならこのクリーチャーを攻撃する」：対戦の盤面の lu（この自分のターンの数のあいだ）
      if (x.who === "all") {
        // 常在2：自分の X すべて（モモからうまれたモモキング）
        const ids = api.s0.z.battle.filter((id) => api.s0.cards[id] && api.s0.cards[id].up !== false && api.s0.cards[id].c && api.matchFilter && api.matchFilter(x.f || {}, api.s0.cards[id].c, "battle"));
        if (!ids.length) return [];
        api.change(`効果：${x.text}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], luT: s.turn })));
        return [];
      }
      if (x.who === "moved") {
        // 常在2：「そのクリーチャー」（直前に出した・選んだ自分のクリーチャー：情熱の逆転撃）
        const ids = ((api.cur && api.cur.moved) || []).filter((id) => api.s0.z.battle.includes(id));
        if (!ids.length) return [];
        api.change(`効果：${x.text}`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], luT: s.turn })));
        return [];
      }
      if (api.src == null || !api.s0.z.battle.includes(api.src)) return [];
      api.change(`効果：${x.text}`, (s) => {
        s.cards[api.src] = { ...s.cards[api.src], luT: s.turn };
      });
      return [];
    }
    case "kentT": {
      // 464：魔誕導師ブラックルシファー「次の自分のターンのはじめまで、相手のクリーチャーが出た時、そのクリーチャーを破壊する」：対戦の盤面の印（kent）
      api.change(`効果：${x.text}`, (s) => void (s.kentT = { t: s.turn, w: x.src != null ? x.src : null }));
      return [];
    }
    case "maT": {
      // 464：「このターン、相手のクリーチャーは可能なら攻撃する」（邪竜 フレイム＝グレイス）：対戦の盤面の印（oma）
      api.change(`効果：${x.text}`, (s) => void (s.maT = { t: s.turn }));
      return [];
    }
    case "uaT": {
      // 続き15：《下町のナポレたん》「次の自分のターンのはじめまで、すべてのクリーチャーはアンタップしているクリーチャーを攻撃でき、攻撃クリーチャーは、可能ならクリーチャーを攻撃する」：盤面の印（ua）。自分の分は SoloPlay の untapHit と攻撃先で見る
      api.change(`効果：${x.text}`, (s) => void (s.uaT = { t: s.turn, k: ((s.uaT && s.uaT.k) || 0) + 1, ids: [...s.z.battle] }));
      return [];
    }
    // 全カード点検 fc
    case "dblNextFC": // 次に出る自分のクリーチャーの出た時の能力を2度（SoloPlay の dblEffs）
      api.change(`効果：${x.text}`, (s) => void ((s.dblFC = `${s.turn}:${api.oppNow ? "o" : "m"}`), (s.dblFCq = (s.dblFCq || 0) + 1)));
      return [];
    case "zsIdsFC": // 選んだクリーチャーを、このターン、そのゾーンから召喚できる（SoloPlay の altOptions）
      if (moved.length) api.change(`効果：${x.text}（${moved.map((id) => nm(s0, id)).join("")}）`, (s) => void (s.zsFC = { k: `${s.turn}:${api.oppNow ? "o" : "m"}`, ids: moved.slice() }));
      return [];
    case "sinkFC": { // 山札の上に置いたカードを、上から N+1 枚目に横向きに刺す（終葬 5.S.D.）
      const id = moved.find((m) => s0.z.deck.includes(m));
      if (id == null) return [];
      api.change(`効果：${nm(s0, id)}を山札の上から${x.pos + 1}枚目に横向きに刺す`, (s) => {
        s.z.deck = s.z.deck.filter((d) => d !== id);
        s.z.deck.splice(Math.min(x.pos, s.z.deck.length), 0, id);
        s.cards[id] = { ...s.cards[id], sw: true };
      });
      return [];
    }
    case "mcT": {
      // 担当 常在2：「次の自分のターンのはじめまで（このターン）、相手のクリーチャーは可能ならクリーチャーを攻撃する」：対戦の盤面の印（mc）を期間つきで出す
      api.change(`効果：${x.text}`, (s) => {
        s.mcT = { t: s.turn, until: x.until, k: ((s.mcT && s.mcT.k) || 0) + 1 };
      });
      return [];
    }
    case "later": {
      if (x.oselFC) { const st = oselStepsFC(x.steps, api.cur && api.cur.oppSel); if (!st) return []; x = { ...x, steps: st }; } // 全カード点検 fc：周到な踏襲
      // このターンの終わりに処理する手順を予約する（選んだ・出したカードは覚えておく）
      api.change(`効果：ターンの終わりに処理する（${x.text.replace(/^ターンの終わりに：/, "")}）`, (s) => {
        // dt：何ターン後の自分のターンの終わりか（1＝次の自分のターン。追加ターンもターンの数が1つ進む。担当 a 10回目）
        s.later = [...(s.later || []), { t: s.turn + (x.dt && !api.oppNow ? x.dt : 0), ...((x.when === "mystart" ? true : x.when === "oppstart" ? false : api.oppNow) ? { opp: 1 } : {}), /* 担当 常在2：when＝次の自分のターンのはじめ（相手のターンの終わりに処理） */ src: x.src, name: (s0.cards[x.src] && s0.cards[x.src].n) || "", steps: x.steps, moved, ment: moved.map((id) => (s0.cards[id] && s0.cards[id].entK) || 0) }];
      });
      return [];
    }
    case "moved": {
      const ids = moved.filter((id) => s0.z.battle.includes(id));
      if (!ids.length) return api.flash(`${x.text}：対象のクリーチャーがバトルゾーンにありません`, 3000), [];
      const lbl = { tap: "タップ", untap: "アンタップ", grave: "破壊", hand: "手札に戻す", mana: "マナゾーンに置く", deck: x.bottom ? "山札の下に置く" : "山札の上に置く" }[x.to] || x.to;
      api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}を${lbl}`, (s) =>
        ids.forEach((id) => {
          if (x.to === "tap" || x.to === "untap") s.cards[id] = { ...s.cards[id], tap: x.to === "tap" };
          else api.place(s, id, x.to, x.to === "deck" ? { bottom: !!x.bottom } : undefined);
        })
      );
      return [];
    }
    case "frzmana": { // 363：自分のマナゾーンのカードをすべてタップし、次の自分のターンのはじめにアンタップしない（邪王極限怒号掌の相手の選択）
      const ids = s0.z.mana.filter((id) => !x.notCiv || !(s0.cards[id] && s0.cards[id].c && String(s0.cards[id].c.c || "").includes(x.notCiv))); // 406：notCiv（その文明ではないカードだけ）・noTap（タップはしない）
      if (ids.length) api.change(x.noTap ? `効果：マナゾーンの${x.notCiv ? `${x.notCiv}ではない` : ""}カードは次のターンのはじめにアンタップしない` : "効果：マナゾーンのカードをすべてタップ（次のターンのはじめにアンタップしない）", (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], ...(x.noTap ? {} : { tap: true }), frz: true })));
      return [];
    }
    case "frz": {
      // 選んでタップした自分のクリーチャーは、次の自分のターンのはじめにアンタップしない（相手のクリーチャーは、送った効果に印を付けてある）
      const ids = moved.filter((id) => s0.z.battle.includes(id) && s0.cards[id].tap);
      if (ids.length) api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}は次のターンのはじめにアンタップしない`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], frz: true })));
      return [];
    }
    case "equntap": {
      // これをクロスした（装備した）クリーチャーをアンタップする（担当 a 2回目。「してもよい」もアンタップする）
      const t = s0.cards[x.src] && s0.cards[x.src].cross;
      if (t == null || !s0.z.battle.includes(t) || !s0.cards[t].tap) return api.flash(`${x.text}：アンタップするクリーチャーがありません`, 2500), [];
      api.change(`効果：${nm(s0, t)}をアンタップする（${nm(s0, x.src)}）`, (s) => (s.cards[t] = { ...s.cards[t], tap: false }));
      return [];
    }
    case "frzself": {
      if (s0.z.battle.includes(x.src)) api.change(`効果：${nm(s0, x.src)}は次の自分のターンのはじめにアンタップしない`, (s) => (s.cards[x.src] = { ...s.cards[x.src], frz: true }));
      return [];
    }
    case "drawToOpp": {
      // 担当 常在2：「相手の手札が自分の手札より多ければ、相手の手札と同じ枚数になるまでカードを引く」（ゲット・レディ）
      const o = api.oppSnap;
      const oh = o ? (Array.isArray(o.hand) ? o.hand.length : typeof o.hand === "number" ? o.hand : null) : null;
      if (oh == null) return api.flash("相手の手札の枚数がわからないので、引く枚数は手で決めてください", 3500), [];
      const n = Math.min(Math.max(0, oh - s0.z.hand.length), s0.z.deck.length);
      if (!n) return api.flash("相手の手札が自分の手札より多くないので、引きません", 3000), [];
      api.change(`効果：相手の手札（${oh}枚）と同じ枚数になるまで引く（${n}枚）`, (s) => {
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
      });
      return [];
    }
    case "drawTapped": {
      const mine = s0.z.battle.filter((id) => s0.cards[id].tap && s0.cards[id].up !== false).length;
      const opp = api.oppSnap && Array.isArray(api.oppSnap.battle) ? api.oppSnap.battle.filter((o) => o && o.tap).length : 0;
      const n = Math.min(mine + opp, s0.z.deck.length);
      if (!n) return api.flash("タップされているクリーチャーがないので、引きません", 3000), [];
      api.change(`効果：タップされているクリーチャー${mine + opp}体につき1枚引く（${n}枚）`, (s) => {
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
      });
      return [];
    }
    case "rand": {
      // ランダムな自分の（他の）クリーチャー1体
      const c = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c) && !(x.other && id === x.src));
      if (!c.length) return api.flash(`${x.text}：対象がありません`, 3000), [];
      const id = c[Math.floor(Math.random() * c.length)];
      api.change(`効果：ランダムに選んだ${nm(s0, id)}を${{ grave: "破壊", hand: "手札に戻す", mana: "マナゾーンに置く" }[x.to] || x.to}`, (s) => api.place(s, id, x.to));
      return [];
    }
    case "alone": {
      const mine = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c));
      if (mine.length === 1 && mine[0] === x.src) api.change(`効果：自分のクリーチャーが${nm(s0, x.src)}だけなので破壊`, (s) => api.place(s, x.src, x.to));
      return [];
    }
    case "recast": {
      // この呪文を唱え終わったあと（墓地に置かれたあと）に、もう一度唱える効果を待たせる
      const z = api.zoneOf ? api.zoneOf(s0, x.src) : null;
      if (z !== "use" && z !== "grave") return api.flash(`${x.text || "もう一度唱える"}：${nm(s0, x.src)}を唱えている途中ではないので、もう一度は唱えません`, 3000), [];
      const e = api.recastEff ? api.recastEff(x.src, !!x.may) : null;
      if (e) api.change(`効果：${nm(s0, x.src)}を唱えた後、墓地からもう一度唱える${x.may ? "（唱えるか選ぶ）" : ""}`, () => {});
      return e ? [e] : [];
    }
    case "desT": {
      // このターンに破壊された（バトルゾーンから墓地へ行った）自分のクリーチャーで、いまも墓地にあるもの → 続く「選ぶ」の対象（moved）
      const d = s0.desT && s0.desT.t === s0.turn ? s0.desT.ids || [] : [];
      const f = x.f || {};
      const ids = [...new Set(d)].filter((id) => s0.z.grave.includes(id) && s0.cards[id] && (!api.matchFilter || f.loose || api.matchFilter(f, s0.cards[id].c)));
      api.setMoved(ids);
      if (!ids.length) api.flash(`${x.text || "このターンに破壊されたクリーチャー"}：墓地にありません`, 3000);
      return [];
    }
    case "pwlt": {
      // 「そのクリーチャー（表向きにした・選んだカード）よりパワーの小さいクリーチャーをすべて破壊する」：両方のプレイヤーのクリーチャー
      const ref = moved[0];
      if (ref == null) return api.flash(`${x.text}：基準のクリーチャーがないので、何もしません`, 3000), [];
      const v = parseInt(String((s0.cards[ref].c && s0.cards[ref].c.p) || "0").replace(/[^\d]/g, ""), 10) || 0;
      const mine = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c) && powOf(api, s0, id) < v);
      api.change(`効果：パワー${v}より小さいクリーチャーをすべて破壊${mine.length ? `（${mine.map((id) => nm(s0, id)).join("")}）` : "（自分のクリーチャーはなし）"}`, (s) => mine.forEach((id) => api.place(s, id, "grave")));
      if (api.oppSnap && v > 0) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", pmax: v - 1 }, tapf: null, cond: `パワー${v}より小さいクリーチャー`, text: `パワー${v}より小さいクリーチャーをすべて破壊する` }, (s0.cards[x.src] && s0.cards[x.src].n) || "");
      return [];
    }
    case "reshuf": {
      // 手札（シールド）の枚数を数え、すべて山札に加えてシャッフルし、同じ枚数を引く（シールドにする）
      const ids = (s0.z[x.from] || []).slice();
      const n = ids.length;
      api.change(`効果：${x.from === "hand" ? "手札" : "シールド"}${n}枚を山札に加えてシャッフルし、${n}枚を${x.from === "hand" ? "引く" : "シールドにする"}`, (s) => {
        ids.forEach((id) => api.place(s, id, "deck", { force: true }));
        const d = s.z.deck.slice();
        for (let i = d.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [d[i], d[j]] = [d[j], d[i]];
        }
        s.z.deck = d;
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], x.from === "hand" ? "hand" : "shield");
      });
      return [];
    }
    case "selfz": {
      // このカード自身を、from にあるときだけ to へ（ターンの終わりの予約など。ほかのゾーンへ移っていたら何もしない）
      const z = api.zoneOf ? api.zoneOf(s0, x.src) : null;
      if (!s0.cards[x.src] || z !== x.from) return api.flash(`${x.text || "効果"}：${nm(s0, x.src)}が${{ battle: "バトルゾーン", grave: "墓地", hand: "手札", mana: "マナゾーン" }[x.from] || x.from}にないので、何もしません`, 3000), [];
      api.change(`効果：${nm(s0, x.src)}を${{ battle: "バトルゾーン", grave: "墓地", hand: "手札", mana: "マナゾーン", deck: x.bottom ? "山札の下" : "山札の上" }[x.to] || x.to}へ`, (s) => (x.from === "battle" && /^このカードを/.test(x.text || "") ? void topOffHQ(s, x.src, { to: x.to, place: api.place }) /* Q&A 33709：「このカードを」は一番上のカードだけが離れ、下は残る */ : api.place(s, x.src, x.to, { bottom: !!x.bottom })));
      if (x.to === "battle" && x.etb && api.effFor) return [api.effFor(x.src, "creature")].filter(Boolean);
      return [];
    }
    default:
      return [];
  }
}

// 自分のクリーチャー2体のバトル：パワーの大きいほうが勝ち、負けたほうを破壊（同じなら両方）
function fightOwn(a, b, api, tapAlso) {
  // 担当 abyssbattle：「バトルする時、かわりに〜」（ランブル・レクターなど）ならバトルしない
  if (api.bswapOwnFight && api.bswapOwnFight(a, b, true)) {
    if (tapAlso) api.change("バトルさせるクリーチャーをタップ", (s) => [a, b].forEach((id) => (s.cards[id] = { ...s.cards[id], tap: true })));
    api.bswapOwnFight(a, b);
    return;
  }
  api.ownBattle(a, b, tapAlso); // 12-25：勝った時・負けた時・スレイヤーも働く（SoloPlay の ownBattle）
}

export function fxaPick(x, ids, api) {
  const s0 = api.s0;
  if (x.to === "sel") {
    if (x.tapAlso && ids.length) api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}をタップ`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: true })));
    else if (ids.length) api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}を選んだ`, () => {});
    api.setMoved(ids);
    return true;
  }
  if (x.to === "fight") {
    if (x.withId) { if (ids.length && s0.z.battle.includes(x.withId)) fightOwn(x.withId, ids[0], api); }
    else if (ids.length >= 2) fightOwn(ids[0], ids[1], api, x.tapAlso);
    else api.flash("バトルさせるクリーチャーが2体そろわないので、バトルしません", 3000);
    api.setMoved(ids);
    return true;
  }
  return false;
}

export function fxaOact(x, fx, ids, api) {
  if (!(x.k === "oact" && x.to === "battle" && x.fighter)) return false;
  const s0 = api.s0;
  const snap = api.oppSnap;
  const by = fx.name || "";
  if (!ids || !ids.length || !snap) return true;
  if (x.fighter === "none") {
    // 相手のクリーチャー同士
    if (ids.length < 2) return api.flash("バトルさせる相手のクリーチャーが2体そろわないので、バトルしません", 3000), true;
    if (api.bswapOppPair && api.bswapOppPair(ids[0], ids[1], by, true)) {
      if (x.tapAlso) api.vsOact({ ...x, to: "tap", text: "バトルさせるクリーチャーをタップ" }, by, ids.slice(0, 2));
      api.bswapOppPair(ids[0], ids[1], by);
      return true;
    } // 担当 abyssbattle
    api.oppPairBattle(ids[0], ids[1], by, x); // 12-25
    return true;
  }
  // 選んだ（出した）自分のクリーチャーと
  const me = ((fx.moved || (api.cur && api.cur.moved)) || (x.that != null ? [x.that] : []) /* 12-25：「出た時、その2体をバトルさせる」の出たクリーチャー（レッド・プロミネンス） */).find((id) => s0.z.battle.includes(id) && [s0.cards[id].c, ...((s0.cards[id].c || {}).b || [])].some((y) => y && /クリーチャー/.test(y.t || "")) /* Q&A 41993：クリーチャーではないタマシードはバトルできない */);
  if (me == null) return api.flash("バトルさせる自分のクリーチャーがバトルゾーンにないので、バトルしません", 3000), true;
  if (api.bswapFight && api.bswapFight(me, ids[0], by, true)) {
    if (x.tapAlso) api.change(`効果：${nm(s0, me)}をタップ`, (s) => (s.cards[me] = { ...s.cards[me], tap: true }));
    if (x.tapAlso) api.vsOact({ ...x, to: "tap", text: "バトルさせるクリーチャーをタップ" }, by, ids.slice(0, 1));
    api.bswapFight(me, ids[0], by);
    return true;
  } // 担当 abyssbattle：「バトルする時、かわりに〜」（アビスガルド＝ジャシン帝の深淵送りなど）
  const o = snap.battle[ids[0]], r = api.effBattle(me, ids[0], by, x); // 12-25：効果によるバトル（SoloPlay の effBattle）
  if (r && api.setFight) api.setFight({ me: r.me, oppLose: r.oppLose, meLose: r.meLose, oppCost: o && o.n && api.oppCard && api.oppCard(o.n) ? api.oppCard(o.n).k : null }); // 続き7：「相手のクリーチャーがそのバトルに負けたら」（ジョラゴン・ビッグ100）
  return true;
}

// ターンの終わり：このターンに予約した手順を効果にする（endTurn から）
// opp：相手のターン中に予約したもの（相手のターンの終わりに処理する：熱血龍 バトクロス・バトルなど）
// 担当 mera：予約した「それら」は、いったん離れて出直したカード（出た番号 ent が違う）を含めない（新しいカード）
// Q&A 49914：進化元になっていれば、その上の（同じ）クリーチャーが対象
const hostOf = (s0, id) => { const B = (s0.z && s0.z.battle) || []; return B.includes(id) ? id : B.find((b) => ((s0.cards[b] || {}).under || []).includes(id)) ?? id; };
const sameObj = (s0, r) => (r.ment ? r.moved.filter((id, i) => !r.ment[i] || (s0.cards[id] && s0.cards[id].entK === r.ment[i])).map((id) => hostOf(s0, id)) : r.moved); // 担当 tsweep：出た番号は entK
export function fxaLater(s0, opp = false) {
  return (s0.later || []).filter((r) => (opp ? r.opp : r.t === s0.turn && !r.opp)).map((r0) => ({ ...r0, moved: sameObj(s0, r0) })).map((r) => ({ src: r.src, name: r.name || "効果", steps: r.steps.map((y) => ({ ...y, src: r.src, ...(y.k === "fxa" && y.op === "moved" ? { ids: r.moved } : {}) })), moved: r.moved }));
}
