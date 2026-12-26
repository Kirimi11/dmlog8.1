// お互いのプレイヤーにかかっている効果（12-26）：どちらに・何が・いつまでか、を短い札にする。見た目は src/EffTags.jsx
// 元になる物は、対戦の処理が止める時に使っている一覧（SoloPlay の restrictionsOf）と、下の plMore（止めるのとは別の効果）。ここは見せるだけで、何も止めない
import { costStatics } from "./fx/s3.js";

const nk = (t) => String(t || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
const NOTE = /手で処理|自動では処理しません/;

// 一覧（restrictionsOf）にない、プレイヤーにかかる効果。{ w: 持ち主から見て opp／me／both, t, s, u, c, g: 良い効果なら1 }。相手の盤面にも送る（どれも公開されている情報）
const mcost = new Map();
const costUps = (c) => {
  const k = `${c.n}|${c.e || ""}`;
  if (!mcost.has(k)) { let l = []; try { l = costStatics(c).filter((x) => x.sign > 0 && x.kind && !x.nocross).map((x) => ({ w: x.who === "opp" ? "opp" : x.who === "me" ? "me" : "both", t: x.text, c: x.cond || "" })); } catch { /* 読めない時は出さない */ } mcost.set(k, l); }
  return mcost.get(k);
};
export const plMore = (st, ign = () => false) => {
  const out = [], T = st.turn, add = (w, t, s, u, o) => out.push({ w, t, s: s || "", u: u || null, c: "", ...o });
  (st.z.battle || []).forEach((id) => { const c = st.cards[id]; if (c && c.up !== false && c.c && c.c.e && /多く/.test(c.c.e) && !ign(c)) costUps(c.c).forEach((x) => add(x.w, x.t, c.n, null, { c: x.c })); });
  const ns = (st.tmp || []).find((t) => (t.kws || []).includes("このターン、相手は「S・トリガー」を使えない"));
  if (ns) add("opp", "相手は「S・トリガー」を使えない", ns.srcName, "turn");
  (st.tmp || []).filter((t) => t.strigAll).forEach((t) => add("me", t.text, t.srcName, t.until, { g: 1 }));
  if (st.mcapT && st.mcapT.t === T) add("opp", `相手は次のターンのはじめに、マナを${st.mcapT.n}枚までしかアンタップできない`, "", "oppstart");
  if (st.mcT && st.mcT.t === T) add("opp", "相手のクリーチャーは可能ならクリーチャーを攻撃する", "", st.mcT.until || "turn");
  if (st.maT && st.maT.t === T) add("opp", "相手のクリーチャーは可能なら攻撃する", "", "turn");
  if (st.wstop != null && st.wstop === T) add("opp", "相手はDスイッチを使えず、D2フィールドを出せない", "", "mystart");
  if (st.mz0 != null && st.mz0 === T) add("opp", "相手のマナの数字は0になる", "", "mystart");
  (st.nextRed || []).filter((r) => r.t === T).forEach((r) => {
    const f = r.f || {}, what = `${f.civ ? f.civ.join("・") + "の" : ""}${r.kind === "spell" ? "呪文" : r.kind === "any" ? "カード" : "クリーチャー"}`;
    const e = [r.n ? `コスト-${r.n}` : "", r.pw ? `パワー+${r.pw}` : "", r.sa ? "スピードアタッカー" : "", r.kw || ""].filter(Boolean).join("・");
    if (e) add("me", `次に使う自分の${what}：${e}`, r.by, "turn", { g: 1 });
  });
  (st.dly || []).forEach((d) => add("me", `次の自分のターンの${d.when === "mystart" ? "はじめ" : "終わり"}に、《${d.n}》の効果が起きる`, d.n, d.when === "mystart" ? "mystart" : "myend", { g: 1 }));
  return out;
};

// いつまでか。u は持ち主から見た書き方なので、見ている人から見た言葉に直す。[短い, くわしい]
export const untilOf = (u, mine) => {
  const me = mine ? "自分" : "相手", op = mine ? "相手" : "自分";
  return u === "turn" ? ["このターン", "このターンの終わりまで"]
    : u === "oppstart" ? [`次の${op}の番まで`, `次の${op}のターンのはじめまで`]
    : u === "mystart" ? [`次の${me}の番まで`, `次の${me}のターンのはじめまで`]
    : u === "oppend" ? [`次の${op}の番の終わりまで`, `次の${op}のターンの終わりまで`]
    : u === "myend" ? [`次の${me}の番の終わりまで`, `次の${me}のターンの終わりまで`]
    : u === "atk" ? ["この攻撃中", "この攻撃が終わるまで"]
    : ["", "出しているカードがある間、ずっと"];
};

// 札の短い言葉。tgt：文の中の「自分」（効果の持ち主）を、見ている人から見た言葉にした物
export const shortOf = (text, mine = true) => {
  const own = mine ? "あなた" : "相手", foe = mine ? "相手" : "あなた";
  let t = nk(text).replace(/^(?:この|その)ターン(?:中)?、|^次の[^、]*(?:まで|中)、|^次のターン、/, "");
  if (t === "自分は攻撃されない") return `${own}を攻撃できない`;
  const g = t.match(/^自分は(.+?)に攻撃されない$/);
  if (g) return `${g[1].replace(/^(?:この|その)クリーチャーより|^それより/, "").replace(/^パワーが/, "パワーの")}は${own}を攻撃できない`;
  t = t.replace(/ことが(?=でき)/g, "ことは").replace(/すること(?:は)?でき/g, "でき").replace(/唱えることはできない/g, "唱えられない").replace(/唱えることはできず/g, "唱えられず").replace(/出すことはできない/g, "出せない").replace(/バトルゾーンに(?=出)|^バトルゾーンにある、?/g, "").replace(/「([^」]+)」(?:能力)?(?=を|は)/g, "$1");
  t = t.replace(/^(?:相手|自分|各プレイヤー|すべてのプレイヤー|プレイヤー|誰も)(?:は|が|も)?、?(?=[^のを])/, "").replace(/^(?:相手|自分)の、?/, "").replace(/^自身の(?:手札を|山札)/, (x) => x.slice(3)).replace(/すべて、?(?=攻|ブ|プ)/, "").replace(/^すべてのクリーチャー/, "クリーチャー").replace(/自分?自身の/g, "").replace(/は、召喚または唱えるコスト/, "のコスト").replace(/(は)、(?=攻|ブ|プ|出|クリ|自)/g, "$1").replace(/^、/, "");
  t = t.replace(/^(.*の)コストが(\d+)多くなる$/, "$1コストは$2多くなる");
  const c = t.match(/^(.*?)(?:を(?:唱える|召喚する|使う|実行する)|の召喚|の実行|の)?(?:コスト|時、支払うコスト)(?:は|を|が)、?(?:すべて)?[^\d]*(\d+)多く/);
  if (c && c[1]) return `${c[1].replace(/、$/, "").replace(/クリーチャーではない/, "クリーチャー以外の")}のコスト+${c[2]}`;
  let m;
  if ((m = t.match(/^コスト(\d+以[上下])のクリーチャーを(?:召喚でき|出せ)ず、コスト\1の呪文を唱えられない$/))) return `コスト${m[1]}を使えない`;
  if ((m = t.match(/^(.{1,12})のクリーチャーを(?:召喚でき|出せ)ず、\1の呪文を唱えられない$/))) return `${m[1]}を使えない`;
  if ((m = t.match(/^(コスト\d+)(?:を持つ|の)*呪文を唱えられず、(?:同じコスト|\1).*クリーチャーは攻撃もブロックもできない$/))) return `${m[1]}は呪文・攻撃・ブロックできない`;
  if ((m = t.match(/^各ターン(\d+)度しか、?クリーチャーで攻撃もブロックもできない$/))) return `攻撃とブロックは1ターン${m[1]}回まで`;
  if ((m = t.match(/^(?:各ターン)?合計(\d+)回までしかクリーチャーを召喚できず、合計\1回/))) return `使えるカードは1ターン${m[1]}回まで`;
  if ((m = t.match(/^(?:各ターン(?:に)?、?|自身のターン(?:に|中)?、?)?(?:クリーチャーを)?(\d+)体(?:まで)?しか(?:クリーチャーを)?(出せない|召喚できない)$/))) return `クリーチャーは${/各ターン/.test(t) ? "1ターン" : ""}${m[1]}体まで`;
  if ((m = t.match(/^(\d+)体以上クリーチャーを出せない$/))) return `クリーチャーは${m[1] - 1}体まで`;
  if ((m = t.match(/^(?:各ターン(?:に)?、?|自身のターン(?:に|中)?、?|ターン中)?(?:呪文を)?(\d+|一)(?:回|度|枚)(?:まで)?しか(?:呪文を)?唱えられない$/))) return `呪文は1ターン${m[1] === "一" ? 1 : m[1]}回まで`;
  if ((m = t.match(/^(?:各ターン(?:に)?、?|ターン中)?(\d+|一)度しかクリーチャーで攻撃できない$/))) return `攻撃は1ターン${m[1] === "一" ? 1 : m[1]}回まで`;
  if (/^コストを支払わずにクリーチャーを(?:召喚でき|出せ)ず、コストを支払わずに呪文を/.test(t)) return "コストを払わずに使えない";
  t = t.replace(/^クリーチャー(?:は|で)(?=攻撃|ブロック|プレイヤーを)/, "").replace(/という名前のクリーチャー/, "").replace(/(?:クリーチャーは)?出たターン(?:に|は)?、?(?=[攻プ自])/, "出たターンは");
  t = t.replace(/攻撃もブロックも(?=でき)/, "攻撃・ブロック").replace(/^((?:コスト|パワー)[^、]{1,8})のクリーチャーは(?=攻撃)/, "$1は");
  return t.replace(/自分(や|または)自分のクリーチャーを/, `${own}と${own}のクリーチャーを`).replace(/自分を攻撃/, `${own}を攻撃`).replace(/相手の(?=クリ|シ)/g, `${foe}の`);
};

// 札の一覧。own：自分の盤面が出している物、theirs：相手の盤面が出している物。返り値 [{ key, side: me（自分にかかる）| opp, kind: ban | plus | note | cond, short, until, items: [{ text, until, cond, n, srcs: [[名前, 自分のカードか]] }] }]
export const plEffects = (own, theirs) => {
  const rows = [];
  const add = (r, mine) => {
    if (!r || !r.t) return;
    const note = NOTE.test(r.c || ""), kind = note ? "note" : r.g || /無視(?:する|して)/.test(r.t) ? "plus" : r.c ? "cond" : "ban", U = untilOf(r.u, mine), sh = note ? nk(r.t).replace(/^《[^》]*》[:：]/, "") : r.g ? nk(r.t).replace(/自分の/g, mine ? "" : "相手の") : shortOf(r.c && r.t.startsWith(r.c) && r.t.indexOf("、", r.c.length) > 0 ? r.t.slice(r.t.indexOf("、", r.c.length) + 1) : r.t, mine);
    (r.w === "both" ? ["me", "opp"] : [(r.w === "me") === mine ? "me" : "opp"]).forEach((side) => {
      const key = [side, kind, sh, U[0]].join("|");
      let g = rows.find((x) => x.key === key);
      if (!g) rows.push((g = { key, side, kind, short: sh, until: U[0], items: [] }));
      let it = g.items.find((x) => x.text === r.t && x.until === U[1] && x.cond === (r.c || ""));
      if (!it) g.items.push((it = { text: r.t, until: U[1], cond: r.c || "", mine, n: 0, srcs: [] }));
      it.n++;
      if (r.s && !it.srcs.some((q) => q[0] === r.s)) it.srcs.push([r.s, mine]);
    });
  };
  (own || []).forEach((r) => add(r, true));
  (theirs || []).forEach((r) => add(r, false));
  const O = { ban: 0, plus: 1, cond: 2, note: 3 };
  return rows.map((r, i) => [r, i]).sort((a, b) => O[a[0].kind] - O[b[0].kind] || (a[0].until ? 0 : 1) - (b[0].until ? 0 : 1) || a[1] - b[1]).map((x) => x[0]);
};
