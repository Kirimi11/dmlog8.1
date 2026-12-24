// 追加の文の読み取り（担当 c・4回目）
// normC5：cleanText の最後（normC4 の中）で、読める書き方に言いかえる
// extra_c5：本体で「手で処理」になった文を手順にする（extra_c4 から呼ぶ）
// fxc5Run：{ k: "fxc5", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
// fortLeftC5：城が要塞化していたシールドがシールドゾーンを離れたら、その城を墓地へ（SoloPlay.jsx の eCheck から呼ぶ）
import { parseFace, parseFilter } from "../effects.js";
import { normC6, extra_c6 } from "./c6.js";

const body = (t) => parseFace(t.endsWith("。") ? t : t + "。", "spell").steps || [];
const hasMan = (st) => JSON.stringify(st || []).includes('"k":"manual"');
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;

// ---------- 言いかえ ----------
export function normC5(t) {
  let s = normC6(String(t || "")); // 担当 c（5回目）の言いかえ
  // 城：「城：自分のシールドを1つ選び、このカードを付けて要塞化する。その要塞化されたシールドがシールドゾーンから離れた時、このカードを自分の墓地に置く。」
  // → 使ったら（バトルゾーンに置いたら）シールドを1つ選んで要塞化する（【C5:FORT】）。要塞化したシールドが離れたら城は墓地へ（fortLeftC5）
  //   ※城はシールドゾーンではなくバトルゾーンに置いて、能力を働かせる（暫定。docs/rules-notes.md）
  s = s.replace(/(^|\n)\s*城\s*[:：―−\-ー]\s*自分のシールドを(?:1|ひと)つ選び、このカードを付けて要塞化する。\s*その要塞化されたシールドがシールドゾーンから離れた時、このカードを自分の墓地に置く。/g, "$1この城が出た時、自分のシールドを1つ選び、この城で要塞化する。");
  // 「この城を自分のシールドゾーンに置いて、シールドを1枚要塞化した時、〜」（死神城 XENOM）→ 出た時
  s = s.replace(/(^|\n)(\s*)この城を自分のシールドゾーンに置いて、シールドを(?:1|ひと)[枚つ]要塞化した時、/g, "$1$2この城が出た時、");
  // 「呪文を自分の手札から唱えた時」（龍装艦 ゴクガ・ロイザー）・「自分のターンに呪文を唱えた時」（黒騎士ザールフェルドII世）
  s = s.replace(/(^|\n)(\s*)呪文を自分の手札から唱えた時、/g, "$1$2自分が呪文を唱えた時、");
  s = s.replace(/(^|\n)(\s*)自分のターンに呪文を唱えた時、/g, "$1$2自分が呪文を唱えた時、【MYT】");
  // 唱えた呪文のコストとくらべる：「その呪文よりコストが小さい〜」「それよりコストの小さい〜」「それ以下のコストを持つ〜」「その呪文のコスト以下の〜」（呪文を唱えた時の能力）
  // → その文の前に【C5:CC:lt|le】の文を置き、比べる言葉を消す（実行するとき、次の「選ぶ」をそのコストまでにする）
  s = s.replace(/(^|\n)([^\n]*?呪文を唱えた時、[^\n]*)/g, (m0, a, l) => {
    const m = l.match(/(その呪文よりコストが小さい|それよりコスト(?:が|の)小さい|それ以下のコストを持つ|その呪文のコスト以下の)、?/);
    if (!m) return m0;
    const at = m.index;
    const pre = l.slice(0, at);
    const rest = l.slice(at + m[0].length);
    if (/^相手/.test(rest) || !/^[^。]*(?:自分の(?:手札|墓地)から)/.test(rest)) return m0;
    const cut = Math.max(pre.lastIndexOf("。") + 1, pre.lastIndexOf("時、") >= 0 ? pre.lastIndexOf("時、") + 2 : 0, pre.lastIndexOf("】") + 1);
    return a + pre.slice(0, cut) + `【C5:CC:${/小さい/.test(m[1]) ? "lt" : "le"}】。` + pre.slice(cut) + rest;
  });
  // 「自分のタマシードを使った時または呪文を唱えた時、X」（コバヤシ・ジアマリン）・「自分の呪文を唱えた時、またはオーラを使った時、X」（機動基盤 コア・キャリバー）
  // → 自分のタマシード（オーラ）が出た時（enterWatchers）と、自分が呪文を唱えた時の2行に
  s = s.replace(/(^|\n)(\s*)自分のタマシードを使った時または呪文を唱えた時、([^\n]+)/g, "$1$2自分のタマシードが出た時、$3\n$2自分が呪文を唱えた時、$3");
  s = s.replace(/(^|\n)(\s*)自分のタマシードまたは呪文を使った時、([^\n]+)/g, "$1$2自分のタマシードが出た時、$3\n$2自分が呪文を唱えた時、$3"); // 担当 hunt3：竪琴魚
  s = s.replace(/(^|\n)(\s*)自分の呪文を唱えた時、またはオーラを使った時、([^\n]+)/g, "$1$2自分が呪文を唱えた時、$3\n$2自分のオーラが出た時、$3");
  // 「呪文を自分の手札から1枚選び、コストを支払わずに唱えてもよい」→「呪文を1枚、自分の手札からコストを支払わずに唱えてもよい」
  s = s.replace(/(^|[。、】\n])([^。、\n]{1,20}?)を自分の(手札|墓地)から1枚選び、コストを支払わずに唱え(る|てもよい)。/g, "$1$2を1枚、自分の$3からコストを支払わずに唱え$4。");
  // 山札の上を表向きにして振り分ける書き方のゆれ（死神の邪蹄ベル・ヘル・デ・ガウル・邪蹄の悪魔龍 ベル・ヘル・デ・リンネ）
  s = s
    .replace(/自分の山札をシャッフルした後、上から1枚目を表向きにする。/g, "自分の山札をシャッフルする。その後、自分の山札の上から1枚目を表向きにする。")
    .replace(/自分の山札をシャッフルする。その後、上から1枚目をすべてのプレイヤーに見せる。/g, "自分の山札をシャッフルする。その後、自分の山札の上から1枚目を表向きにする。")
    .replace(/(上から1枚目を表向きにする。)そのカードが([^、。\n]{1,30}?)であれば、(バトルゾーンに出す。)それ以外(?:の場合|であれば)、/g, "$1それが$2なら、$3それ以外なら、");
  // 「相手のクリーチャーが出た時または相手が呪文を唱えた時、X」（終末の監視者 ジ・ウォッチ）→ 相手のクリーチャーが出た時と、相手が呪文を唱えた時の2行に
  // 中途半端の点検 26：「相手がクリーチャーを召喚するか呪文を唱えた場合、そのターンが終わるまで、〜」（キング・トラファルガー）
  s = s.replace(/(^|\n)(\s*)相手がクリーチャーを召喚するか呪文を唱えた場合、そのターンが終わるまで、/g, "$1$2相手がクリーチャーを召喚した時または呪文を唱えた時、このターン、");
  s = s.replace(/(^|\n)(\s*)相手のクリーチャーが出た時または相手が呪文を唱えた時、([^\n]+)/g, "$1$2相手のクリーチャーが出た時、$3\n$2相手が呪文を唱えた時、$3");
  // 中途半端の点検 17：「出た時また離れた時」（ダンマの深像）・「このクリーチャーがバトルゾーンにあり、自分の他の闇のクリーチャーがバトルゾーンから墓地に置かれたとき、その闇のクリーチャーを自分の手札に戻してよい」（絶望の魔黒ジャックバイパー）
  s = s.replace(/出た時また離れた時、/g, "出た時または離れた時、");
  s = s.replace(/(^|\n)(\s*)このクリーチャーの、各ターン最初の攻撃の終わりに、このクリーチャーをアンタップする。/g, "$1$2このクリーチャーが各ターンはじめて攻撃する時、その攻撃の後、このクリーチャーをアンタップする。"); // 中途半端の点検 20：超音速 レッドゾーンNeo
  s = s.replace(/(^|\n)(\s*)カードに能力が書かれていない自分のクリーチャーが攻撃する時、/g, "$1$2自分の能力が書かれていないクリーチャーが攻撃する時、"); // 中途半端の点検 19：解放の女傑 ドラクロワ
  // 「ターンの残りを飛ばしてもよい」→「とばしてもよい」
  s = s.replace(/ターンの残りを飛ばし/g, "ターンの残りをとばし");
  // 「自分のターン中に、自分の他のクリーチャーがバトルゾーンを離れた時、〜」（満点ゼミナール）→ 自分の他のクリーチャーが離れた時（【MYT】：自分のターン中だけ）
  s = s.replace(/(^|\n)(\s*)自分のターン中に?、自分の(他の)?クリーチャーが(バトルゾーンを)?離れた時、/g, "$1$2自分の$3クリーチャーが$4離れた時、【MYT】");
  // 「自分の他のクリーチャーがどこからでも墓地に置かれた時」（誇り高き破壊者 ムスタング・紅き血の テスタ・ロッサ）→ 破壊された時（手札・マナなどから墓地に置かれた時は手で。仮）
  s = s.replace(/(^|\n)(\s*)自分の他のクリーチャーがどこからでも墓地に置かれた時、(?![^\n]*クリーチャーまたは)/g, "$1$2自分の他のクリーチャーが破壊された時、"); // 「〜を持つクリーチャーまたは〜」は条件を読みちがえるので残す
  // 「好きな数のクリーチャーを自分の手札からバトルゾーンに出す」（正体不明）→「クリーチャーを好きな数、自分の手札からバトルゾーンに出す」
  s = s.replace(/(^|[。\n]|時、)好きな数の((?:進化ではない)?クリーチャー)を自分の手札からバトルゾーンに出(す|してもよい)。/g, "$1$2を好きな数、自分の手札からバトルゾーンに出$3。");
  // 「自分のマナゾーンから、「S・トリガー」付きの呪文を1枚選ぶ。その呪文を、コストを支払わずに唱えてもよい」（呪術と脈動の刃）
  s = s.replace(/(^|[、。\n])自分の(マナゾーン|墓地|手札)から、?([^、。\n]{1,25}?呪文)を1枚選ぶ。その呪文を、?コストを支払わずに唱えてもよい。/g, "$1$3を1枚、自分の$2からコストを支払わずに唱えてもよい。");
  // 「（このクリーチャーが墓地に置かれた時、）墓地をシャッフルし、自分の山札の一番下に置く」（緑知銀 グィムショウ）
  s = s.replace(/(時、)墓地をシャッフルし、自分の山札の一番下に置く。/g, "$1自分の墓地のカードをすべて山札の一番下に置く。");
  return s;
}

// ---------- 文の読み取り ----------
let busy = false;
let gidC5 = 7e8; // 「する／しない」の組の番号（本体の番号と重ならないように大きい数から）
export function extra_c5(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraC5(String(s0 || "").trim().replace(/。$/, ""), ctx || {});
  } finally {
    busy = false;
  }
}
// eslint-disable-next-line no-unused-vars
function extraC5(s, ctx) {
  // 城で要塞化する：自分のシールドを1つ選び、この城と結びつける
  if (s === "自分のシールドを1つ選び、この城で要塞化する") return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "sel", f: {}, cond: "要塞化する自分のシールド" }, { k: "fxc5", op: "fort", text: "選んだシールドをこの城で要塞化する" }];
  // 唱えた呪文をもう一度：「その呪文をもう一度、コストを支払わずに墓地から唱えてもよい」「その後、その呪文を墓地からコストを支払わずに唱えてもよい」
  if (/^(?:その後、)?その呪文を、?(?:もう一度、?)?(?:コストを支払わずに墓地から|墓地からコストを支払わずに|自分の墓地からもう一度、?コストを支払わずに)唱え(?:る|てもよい)$/.test(s)) return [{ k: "fxc5", op: "recast", may: /てもよい$/.test(s), text: "唱えた呪文を墓地からもう一度、コストを支払わずに唱える" + (/てもよい$/.test(s) ? "（任意）" : "") }];
  // 「ターンの残りをとばしてもよい」：する／しないを選んで、担当 b の「ターンの残りをとばす」
  if (/^ターンの残りをとばしてもよい$/.test(s)) {
    const g = ++gidC5;
    return [{ k: "ask", neg: false, text: "ターンの残りをとばす", g }, { k: "fxb4", op: "skipturn", text: "ターンの残りをとばす（そのターンの終わりの効果も起きない）", ig: g }];
  }
  // 【MYT】（行の頭以外：parseBody で読む誘発）：自分のターン中だけ
  {
    const m = s.match(/^【MYT】(.+)$/);
    if (m) {
      const st = body(m[1]);
      if (st.length && !hasMan(st)) {
        const g = ++gidC5;
        return [{ k: "if", c: { cx: { myt: 1 } }, text: "自分のターン中", g }, ...st.map((y) => (y.og || y.ig ? y : { ...y, og: g }))];
      }
    }
  }
  // 「手札が10枚になるまでカードを引く」「自分の手札が2枚以下であれば、3枚になるまでカードを引いてもよい」「自分の手札が5枚より少なければ、5枚になるまでカードを引いてもよい」
  {
    const m = s.match(/^(?:自分の)?手札が(?:\d+枚(?:以下であれば|より少なければ)、)?(\d+)枚になるまでカードを引(く|いてもよい)$/);
    if (m) {
      const st = { k: "fxc5", op: "drawTo", n: +m[1], text: `手札が${m[1]}枚になるまでカードを引く` };
      if (m[2] === "く") return [st];
      const g = ++gidC5;
      return [{ k: "ask", neg: false, text: `手札が${m[1]}枚になるまでカードを引く`, g }, { ...st, ig: g }];
    }
  }
  // アストラル・ラッシュ：「自分のシールドが1枚もなければカードを3枚引き、1枚だけあれば2枚引き、2枚ちょうどあれば1枚引く」
  if (/^自分のシールドが1枚もなければカードを3枚引き、1枚だけあれば2枚引き、2枚ちょうどあれば1枚引く$/.test(s)) return [{ k: "fxc5", op: "drawBySh", map: [3, 2, 1], text: "自分のシールドが0つなら3枚、1つなら2枚、2つなら1枚引く" }];
  // 世界の果て ターミネーター：「自分の山札を下から5枚を残してすべて墓地に置く」
  {
    const m = s.match(/^自分の山札を下から(\d+)枚を残してすべて墓地に置く$/);
    if (m) return [{ k: "fxc5", op: "millKeep", n: +m[1], text: `山札を下から${m[1]}枚残して、すべて墓地に置く` }];
  }
  // 【C5:CC:lt|le】（normC5）：次の「選ぶ」を、唱えた呪文のコストより小さい（以下の）ものだけにする
  {
    const m = s.match(/^【C5:CC:(lt|le)】$/);
    if (m) return [{ k: "fxc5", op: "cc", rel: m[1], text: `唱えた呪文のコスト${m[1] === "lt" ? "より小さい" : "以下の"}カードだけ選べる` }];
  }
  return extra_c6(s, ctx); // 担当 c（5回目）
}

// ---------- 手順の実行 ----------
// api：{ s0, cur, src, change, place, flash, ... }（SoloPlay.jsx の fxaApi と同じもの）
export function fxc5Run(x, api) {
  const s0 = api.s0;
  const src = x.src != null ? x.src : api.src;
  switch (x.op) {
    case "fort": {
      const sh = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      if (src == null || !s0.z.battle.includes(src) || sh == null) return api.flash("要塞化するシールドがないので、要塞化しません", 3000), [];
      const k = s0.z.shield.indexOf(sh) + 1;
      api.change(`効果：${nm(s0, src)}で自分のシールド（左から${k}つ目）を要塞化した`, (s) => (s.cards[src] = { ...s.cards[src], fort: sh }));
      return [];
    }
    case "recast": {
      // 直前に唱えた呪文（墓地にあるもの）を、もう一度唱える
      const id = api.lastCast;
      if (id == null || !s0.z.grave.includes(id)) return api.flash("唱えた呪文が墓地にないので、もう一度は唱えられません", 3000), [];
      const e = api.recastEff(id, !!x.may);
      if (!e) return api.flash(`${nm(s0, id)}の効果を自動で処理できないので、手で処理してください`, 3500), [];
      api.change(`効果：${nm(s0, id)}を墓地からもう一度唱える${x.may ? "（任意）" : ""}`, () => {});
      return [e];
    }
    case "cc": {
      // 次の手順（選ぶ）を、唱えた呪文のコストより小さい（以下の）ものだけにする
      const id = api.lastCast;
      const c = id != null && s0.cards[id] && s0.cards[id].c;
      const k = c ? parseInt(String(c.k || "0").replace(/[^\d]/g, ""), 10) || 0 : null;
      const cur = api.cur;
      if (k == null || !cur || !cur.steps) return [];
      const j = cur.i + 1;
      const y = cur.steps[j];
      if (!y || !y.f) return [];
      const max = x.rel === "lt" ? k - 1 : k;
      api.setCur({ ...cur, steps: cur.steps.map((z, i) => (i === j ? { ...z, f: { ...z.f, max }, cond: `${(z.cond || "").replace(/（唱えた呪文のコスト[^）]*）$/, "")}（コスト${max}以下）` } : z)) });
      return [];
    }
    case "drawTo":
    case "drawBySh": {
      const n = x.op === "drawTo" ? Math.max(0, x.n - s0.z.hand.length) : (x.map || [])[s0.z.shield.length] || 0;
      const k = Math.min(n, s0.z.deck.length);
      if (!k) return api.flash(x.op === "drawTo" ? `手札がすでに${x.n}枚以上あるので引きません` : "シールドが3つ以上あるので引きません", 3000), [];
      api.change(`効果：カードを${k}枚引く（${x.text}）`, (s) => {
        for (let i = 0; i < k && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
      });
      return [];
    }
    case "millKeep": {
      const k = Math.max(0, s0.z.deck.length - x.n);
      if (!k) return api.flash(`山札が${x.n}枚以下なので、墓地に置きません`, 3000), [];
      api.change(`効果：山札の上から${k}枚を墓地に置く（下から${x.n}枚を残す）`, (s) => s.z.deck.slice(0, k).forEach((id) => api.place(s, id, "grave")));
      return [];
    }
    case "gput": {
      // ガチンコ・ジャッジで見せて山札の一番下に置いたこのクリーチャーを、かわりにバトルゾーンに出す
      const id = x.id;
      if (id == null || !s0.z.deck.includes(id)) return [];
      api.change(`効果：ガチンコ・ジャッジに勝ったので、見せた${nm(s0, id)}を山札の一番下に置くかわりにバトルゾーンに出す`, (s) => api.place(s, id, "battle"));
      const e = api.effFor(id, "creature");
      return e ? [e] : [];
    }
    default:
      return [];
  }
}

// ---------- 自分がガチンコ・ジャッジに勝った時（バトルゾーンのカードの能力） ----------
// 「自分がガチンコ・ジャッジに勝った時、カードを1枚引き、そのターン、自分のクリーチャーすべてのパワーを+3000する。（各ターン中1回）」（夢見ごこちなホワイト教授）
// 「自分のクリーチャーが攻撃していて、ターン中はじめてガチンコ・ジャッジに勝った時、そのクリーチャーをアンタップしてもよい」（獣鬼トラマル）
// 「自分がこのクリーチャーを見せてガチンコ・ジャッジに勝った時、このクリーチャーを山札の一番下に置くかわりにバトルゾーンに出す」（おやすみヒッポポさん）
// s0：勝った直後の盤面、myId：見せたカード（山札の一番下へ置いたもの）、once：{ key: turn }（各ターン1回の記録。書きかえる）
// → [{ src, name, steps }]
export function gachiWinC5(s0, myId, once) {
  const out = [];
  if (!s0 || !s0.z || !s0.cards) return out;
  const lines = (c) => String((c && c.e) || "").normalize("NFKC").split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim());
  // 見せたカード自身
  if (myId != null && s0.cards[myId] && s0.z.deck.includes(myId) && lines(s0.cards[myId].c).some((l) => /^自分がこのクリーチャーを見せてガチンコ・ジャッジに勝った時、このクリーチャーを山札の一番下に置くかわりにバトルゾーンに出す/.test(l)))
    out.push({ src: myId, name: s0.cards[myId].n, steps: [{ k: "fxc5", op: "gput", id: myId, src: myId, text: "見せたこのクリーチャーを、山札の一番下に置くかわりにバトルゾーンに出す" }] });
  s0.z.battle.forEach((b) => {
    const c = s0.cards[b];
    if (!c || !c.up || !c.c || (c.seal || []).length) return;
    lines(c.c).forEach((l, i) => {
      let m;
      if ((m = l.match(/^自分がガチンコ・ジャッジに勝った時、([^（(]+?)(?:[（(](?:この効果は、)?各ターン中?1回のみ発動する[）)])?$/))) {
        const st = body(m[1]);
        if (!st.length || hasMan(st)) return;
        if (/各ターン中?1回/.test(l)) {
          const key = `gw:${b}:${i}`;
          if (once[key] === s0.turn) return;
          once[key] = s0.turn;
        }
        out.push({ src: b, name: c.n, steps: st.map((y) => ({ ...y, src: b })) });
      } else if (/^自分のクリーチャーが攻撃していて、ターン中はじめてガチンコ・ジャッジに勝った時、そのクリーチャーをアンタップしてもよい。?$/.test(l)) {
        const at = s0.atk && s0.atk.id;
        if (at == null || !s0.z.battle.includes(at)) return;
        const key = `gwa:${b}:${i}`;
        if (once[key] === s0.turn) return;
        once[key] = s0.turn;
        out.push({ src: b, name: c.n, steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "untap", only: [at], f: {}, cond: `攻撃している《${s0.cards[at].n}》`, src: b }] });
      }
    });
  });
  return out;
}

// ---------- 相手のシールドが離れた時（バトルゾーンのカードの能力） ----------
// 「相手のシールドが離れた時、自分はカードを1枚引いてもよい」（熱き邪道 レッドゾーンZ）：離れたシールド1つにつき1回（仮）
// s0：盤面、n：離れたシールドの数 → [{ src, name, steps }]
export function oppShieldLeftC5(s0, n) {
  const out = [];
  if (!s0 || !s0.z || !n) return out;
  s0.z.battle.forEach((b) => {
    const c = s0.cards[b];
    if (!c || !c.up || !c.c || (c.seal || []).length) return;
    for (const f of [c.c, ...(c.c.b || [])]) {
      for (const l0 of String((f && f.e) || "").normalize("NFKC").split("\n")) {
        const m = l0.replace(/^\s*[■●]\s*/, "").trim().match(/^相手のシールドが離れた時、(.+)$/);
        if (!m || /その|それ|この(?:フィールド|D2)/.test(m[1])) continue;
        const st = body(m[1].replace(/^自分は、?/, ""));
        if (!st.length || hasMan(st) || st.some((y) => y.k === "ask" || y.k === "opp")) continue;
        for (let k = 0; k < Math.min(n, 10); k++) out.push({ src: b, name: c.n, steps: st.map((y) => ({ ...y, src: b })) });
      }
    }
  });
  return out;
}

// ---------- 自分のクリーチャーがシールドをブレイクした時（バトルゾーンのカードの能力） ----------
// 「自分のクリーチャーがシールドをブレイクした時、カードを1枚引いてもよい」（疾駆竜 ボルシャック・アッシュ・レイダー）：ブレイクした攻撃1回につき1回
// s0：盤面 → [{ src, name, steps }]
export function allyBrkC5(s0) {
  const out = [];
  if (!s0 || !s0.z) return out;
  s0.z.battle.forEach((b) => {
    const c = s0.cards[b];
    if (!c || !c.up || !c.c || (c.seal || []).length) return;
    for (const f of [c.c, ...(c.c.b || [])]) {
      for (const l0 of String((f && f.e) || "").normalize("NFKC").split("\n")) {
        const m = l0.replace(/^\s*[■●]\s*/, "").trim().replace(/^覚醒[:：]\s*/, "") /* 並列 D：オンセン・ガロウズ */.match(/^自分のクリーチャーが(?:相手の)?シールドをブレイクした時、(.+)$/);
        if (!m || /その|それ/.test(m[1])) continue;
        const st = body(m[1].replace(/^自分は、?/, ""));
        if (!st.length || hasMan(st) || st.some((y) => y.k === "ask" || y.k === "opp")) continue;
        out.push({ src: b, name: c.n, steps: st.map((y) => ({ ...y, src: b })) });
      }
    }
  });
  return out;
}

// ---------- 城：要塞化していたシールドが離れた ----------
// n：変更後の盤面、left：シールドゾーンを離れたカード → 墓地に置く城（バトルゾーンにあるもの）
export function fortLeftC5(n, left) {
  if (!n || !n.z || !left || !left.length) return [];
  const still = (id) => n.z.shield.some((t) => t === id || ((n.cards[t] && n.cards[t].under) || []).includes(id));
  return n.z.battle.filter((b) => n.cards[b] && n.cards[b].fort != null && left.includes(n.cards[b].fort) && !still(n.cards[b].fort));
}
