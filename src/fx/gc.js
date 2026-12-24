// 全カード点検（12-24・担当 gc）：きっかけの「だれの・どのゾーンの・何回目の・どちらのターンの」が文と合っていなかったもの（純粋な関数だけ）
import { linkGrp } from "./glink.js";

// 「このクリーチャーを自分の手札（墓地・マナゾーン・超次元ゾーン）から出してもよい（手札に戻してもよい）」：
//   このカードがそのゾーンにある時に働く能力。バトルゾーンにある時は働かない（公式Q&A 34315：誘発するイベントの前からそのゾーンにあるものだけ）
const OZ = { 手札: "hand", 墓地: "grave", マナゾーン: "mana", 超次元ゾーン: "hyper" };
const OZ_RX = /この(?:クリーチャー|カード|タマシード)を、?(?:コストを支払わずに)?(?:自分の)?(手札|墓地|マナゾーン|超次元ゾーン)から|(手札|墓地)にあるこの(?:クリーチャー|カード)を/;
export function outZoneGC(text) {
  const s = String(text || "");
  const m = s.match(OZ_RX);
  if (m) return OZ[m[1] || m[2]];
  if (/このクリーチャーが(?:自分の)?墓地にあれば/.test(s)) return "grave"; // 蛇修羅コブラ
  // 「自分が水の呪文を唱えた時、〜あれば、このクリーチャーをコストを支払わずに召喚してもよい」（終斗の親衛隊ペッパー：手札で働く）
  if (/^(?:[^。]{0,40}?あれば、)?このクリーチャーをコストを支払わずに召喚してもよい。?$/.test(s)) return "hand";
  return null;
}
const isGz = (d) => !!(d.steps && d.steps[0] && d.steps[0].k === "if" && d.steps[0].c && d.steps[0].c.selfZone === "grave");
// バトルゾーン以外で働く能力を持つカード（get：enterWatchers など）。prev：動かす前の盤面（その前からそのゾーンにあったものだけ）
export function outWsGC(prev, n, get, skip) {
  const out = [];
  for (const z of ["hand", "grave", "mana", "hyper"])
    for (const w of (n.z && n.z[z]) || []) {
      const c = n.cards[w] && n.cards[w].c;
      if (!c || !OZ_RX.test(String(c.e || "").normalize("NFKC"))) continue;
      if (prev && !((prev.z && prev.z[z]) || []).includes(w)) continue;
      if (skip && skip(c, z)) continue;
      if (get(c).some((d) => !isGz(d) && outZoneGC(d.text) === z)) out.push(w);
    }
  return out;
}
// この見はり d は、いまのゾーンにあるカード w では働かないか（働かないなら true）
export function outNgGC(d, prev, n, w) {
  if (isGz(d)) return false; // 「このクリーチャーが自分の墓地にあれば」は前からの見方（墓地で誘発）
  const oz = outZoneGC(d.text);
  if (oz) return !((n.z[oz] || []).includes(w) && (!prev || (prev.z[oz] || []).includes(w)));
  return !(n.z.battle || []).includes(w) && !(prev && (prev.z.battle || []).includes(w)) && !(n.z.shield || []).includes(w);
}
// leaveWatchers の「自分の（ターン中にこのクリーチャー）が破壊された時」：ほかのクリーチャーでは働かない
export const leaveSkipGC = (what) => /この(?:クリーチャー|カード)$/.test(String(what || ""));
// 「ハイパーモード状態のクリーチャー」（シザー＝ゾー）：SoloPlay が _hy をつけて渡す
export const hyperFGC = (w, parse) => (/^ハイパーモード状態の?/.test(w) ? { ...parse(w.replace(/^ハイパーモード状態の?/, "")), hyperMode: true } : parse(w));
// ---------- 「それが〜N体目（N度目・最初）の〜なら」：前は「それ」のカードを探して、見つからないので条件を満たすものとしていた（毎回働いていた） ----------
export function ordIfGC(c0) {
  const c = String(c0 || "").replace(/(?:で|なら|であれば)$/, "");
  let m;
  if ((m = c.match(/^それが、?(?:この|その)ターン(?:中|に)?、?(?:自分が)?(?:バトルゾーンに)?(?:出た|出した)(?:自分の)?(\d+)体目のクリーチャー$/))) return { gc: { k: "entN", n: +m[1] } }; // U・S・A・HOOD、ひゃくよウグイス、鮮鮮-グラフィ、POYOYON・ヘイヨー、クラウンルーペ
  if ((m = c.match(/^それが(?:この|その)ターン中?、自分のクリーチャーがバトルに勝った(\d+)度目$/))) return { gc: { k: "bwinN", n: +m[1] } }; // 覇闘将龍剣 ガイオウバーン
  if ((m = c.match(/^それがこのゲーム中に出した最初の《([^》]+)》$/))) return { gc: { k: "gameFirst", name: m[1] } }; // 次元の嵐 スコーラー
  if (/^それがこのクリーチャーがこのターンはじめて勝ったバトル$/.test(c)) return { cx: { once: "bwin" } }; // メッサー・シュミット
  if (/^それがこのターン破壊された自分の1体目のクリーチャー$/.test(c)) return { gc: { k: "desFirst" } }; // 命の灯を枯らすカタナ
  if ((m = c.match(/^そのクリーチャーが他のカード(\d+)枚とリンクした$/))) return { gc: { k: "linkN", n: +m[1] } }; // 時空の脅威スヴァ
  if (/^バトルに負けて破壊された$/.test(c)) return { gc: { k: "blD" } }; // ライラ・理・アイニー
  if ((m = c.match(/^それがこのターンの?(\d+)回目の攻撃$/))) return { atkNth: "クリーチャー", n: +m[1], ge: false }; // リトル・翔・バルピア
  return null;
}
// 誘発する時に決める条件（entN・bwinN）：d の最初の手順が「N体目なら」で、いまのが何番目 nth と違えば true（誘発しない）
export function ordNgGC(d, k, nth) {
  const s = d.steps && d.steps[0];
  return !!(s && s.k === "if" && s.c && s.c.gc && s.c.gc.k === k && s.c.gc.n !== nth);
}
// いま出た自分のクリーチャー entered の x が、このターン何体目か（entCnt：place が数える）
export function entNthGC(n, entered, x, isCreature) {
  const cr = entered.filter((id) => n.cards[id] && n.cards[id].c && isCreature(n.cards[id].c));
  const i = cr.indexOf(x);
  return i < 0 ? 0 : ((n.entCnt && n.entCnt.n) || 0) - (cr.length - 1 - i);
}
// ifOk から：{ gc } の条件（entN・bwinN は誘発の時に決めてあるので true）
export function condGC(g, s0, src, ctx, vs) {
  if (g.k === "gOnceNo") return !(s0.gOnce && s0.gOnce[g.name]);
  if (g.k === "blD") return (s0.blD || []).some((x) => x.t === s0.turn && x.id === src) || (!vs && !!(s0.atk || s0.oppAtk)); // 一人回しは手で破壊するので、攻撃の間ならバトルとみなす
  if (g.k === "gameFirst") { const l = (s0.entGame || {})[g.name] || []; return l.length <= 1 || (l[0] === src && l.filter((x) => x === src).length === 1); }
  if (g.k === "manaUp") return (s0.z.mana || []).filter((x) => s0.cards[x] && !s0.cards[x].tap).length >= g.n;
  if (g.k === "linkN") { const id = ctx && ctx.by && ctx.by.id; return id != null && linkGrp(s0, id).size > g.n; }
  if (g.k === "desFirst") { const id = ctx && ctx.by && ctx.by.id; return id == null || !!(s0.desT && s0.desT.t === s0.turn && (s0.desT.ids || [])[0] === id); }
  return true;
}
// place から：「このゲーム中に出した最初の《X》」を持つカードが出たら、ゲームを通して覚える
export function entGameGC(s, id) {
  const c = s.cards[id] && s.cards[id].c;
  if (c && /このゲーム中に出した最初の《/.test(String(c.e || ""))) s.entGame = { ...(s.entGame || {}), [c.n]: [...((s.entGame || {})[c.n] || []), id] }; // 担当 tsweep（12-24）：entG は fb の「このターン、出た時に得る」（配列）と同じ名前で、スコーラーが出ると例外になっていた
}
// ---------- 文の言いかえ（cleanText0・expandKw の先頭、fcText のすぐ後） ----------
const RULES_GC = [
  // ライラ・理・アイニー：バトル中でなくても働いていた
  [/(^|\n)バトル中、?このクリーチャーが破壊された時、/g, "$1このクリーチャーが破壊された時、バトルに負けて破壊されたなら、"],
  // ARC REALITY COMPLEX：きっかけの前半（どちらかのプレイヤーが手札を捨てた時）が抜けていた
  // WS−（ウェーブストライカー）の「出た時」：ほかに2体いなくても働いていた（スカイフレーム・リザードなど）
  [/(^|\n)\s*WS\s*[−\-―ー]\s*このクリーチャー(?:を(?:バトルゾーンに)?出した|が(?:バトルゾーンに)?出た)時、([^\n]+)/g, (m, a, b) => `${a}このクリーチャーが出た時、「ウェーブストライカー」を持つクリーチャーが他に2体以上あれば、${b.replace(/マナゾーンに置く。その後、/, "マナゾーンに置き、その後、")}`],
  [/(^|\n)\s*WS\s*[−\-―ー]\s*このクリーチャーが破壊される時、墓地に置くかわりに自分の手札に戻す/g, "$1このクリーチャーが破壊される時、ウェーブストライカーが他に2体以上あれば、墓地に置くかわりに手札に戻す"], // リバイバル・ソルジャー
  // 「攻撃する時、それが〜なら」のそれ＝このクリーチャー（ババンク・極限究極神アク）
  [/(^|\n)(このクリーチャーが攻撃する時、)それがNEO進化クリーチャーでなければ/g, "$1$2これがNEO進化クリーチャーでなければ"],
  [/(^|\n)(このクリーチャーが攻撃する時、)それがリンクしていたら/g, "$1$2このクリーチャーがリンクしていれば"],
  // 「そうしたら」の後の「、」がない（バクアイラ-1・ボルカ-1）
  [/。そうしたら(?=カードを|自分の)/g, "。そうしたら、"],
  // 「タマシードを使った時または呪文を唱えた時」：効果で出たタマシードでは働かない（ハーミィ・ジアマリン・竪琴魚）
  [/(^|\n)自分の(?:タマシードを使った時または呪文を唱えた時|タマシードまたは呪文を使った時)、/g, "$1自分の呪文またはタマシードを使った時、"],
  // 恐帝接続 ネロ・グウルピオ・堕天ノ黒帝 絶十：相手のクリーチャーがブロックした時の分
  [/(^|\n)相手のクリーチャーが攻撃またはブロックした時、([^\n]+)/g, "$1相手のクリーチャーが攻撃する時、$2\n相手のクリーチャーがブロックした時、$2"],
  // 「（他の）クリーチャーが出た時」：相手のクリーチャーが出た時も働く（ミスト・リエスの公式Q&A 38749）。「そのクリーチャーの持ち主は」（ベルセバ）は別に読む
  [/(^|\n)(自分のターン中、)?((?:他の)?クリーチャーが)(バトルゾーンに出た|出た)時、([^\n]+)/g, (m, a, t, c, d, b, o, all) => { const add = `\n${t || ""}相手のクリーチャーがバトルゾーンに出た時、${b.replace(/^そのターン/, "このターン")}`; return /そのクリーチャー/.test(b) || String(all).includes(add) ? m : m + add; }],
  [/(^|\n)バトルゾーンに他のクリーチャーが出た時、([^\n]+)/g, (m, a, b, o, all) => { const add = `\n相手のクリーチャーがバトルゾーンに出た時、${b.replace(/^そのターン(?:の終わりまで)?/, "このターン")}`; return String(all).includes(add) ? m : m + add; }], // フレンディオス
  [/(^|\n)多色呪文が唱えられた時、または、他の多色のクリーチャーがバトルゾーンに出た時、([^\n]+)/g, (m, a, b, o, all) => (String(all).includes("\n相手の多色クリーチャーが") ? m : `${m}\n相手の多色クリーチャーがバトルゾーンに出た時、${b}`)], // ミストジアス
  // ラスト・アヴァタール：相手のシールドゾーンに加えられた時も（そのプレイヤー＝相手）
  [/(^|\n)シールドゾーンにカードが加えられた時、そのプレイヤーは自分自身のシールドの中から1枚選び、墓地に置く。/g, (m, a, o, all) => (String(all).includes("\nカードが相手のシールドゾーンに置かれた時、") ? m : `${m}\nカードが相手のシールドゾーンに置かれた時、相手は自身のシールドを1つ選び、墓地に置く。`)],
  // エル・アンドレ：「自身のクリーチャー」が条件として読まれていた
  [/各プレイヤーは、自分のターンのはじめに、自身のクリーチャーを1体破壊する。/g, "各プレイヤーは、自分のターンのはじめに、自分のクリーチャーを1体破壊する。"],
  // ペリュトン：破壊された時は、下のカードはもう墓地にある
  [/このクリーチャーが破壊された時、このクリーチャーの下に重ねたカードを1枚、墓地からバトルゾーンに出してもよい。/g, "このクリーチャーが破壊された時、その下に重ねてあったカードを1枚、自分の墓地からバトルゾーンに出してもよい。"],
  // クッジャ（3マナ）・パオパオ（4マナ）：1マナで払えていた
  [/このクリーチャーがタップしているなら、\[(光|水|闇|火|自然)[(（]([2-9])[)）]\]を支払ってもよい。そうした場合、このクリーチャーをアンタップする。/g, "【GCPU:$1:$2】。"],
  // キング・アクエリアス：与えた「ブロックされない」が効いていなかった
  [/次の能力を得る。「このクリーチャーはブロックされない」/g, "「ブロックされない」を得る。"],
  // ガウルザガンタ：相手の進化クリーチャーが出た時も
  [/(^|\n)進化クリーチャーがバトルゾーンに出た時、([^\n]+)/g, (m, a, b, o, all) => (String(all).includes("\n相手の進化クリーチャーがバトルゾーンに出た時、") ? m : `${m}\n相手の進化クリーチャーがバトルゾーンに出た時、${b}`)],
  // ガラティア・ドラグーン：自分のパワーを下げていた
  [/(?:この|その)ターン、このクリーチャーにブロックされたクリーチャーのパワーは[-−](\d+)される。/g, "このターン、その相手のクリーチャーのパワーを-$1する。"],
  // エビデゴラス：何枚目を引いた時でも裏返っていた（「引いたカード」の条件として読んでいた）
  [/自分がカードを引いた時、それがそのターン引く(\d+)枚目のカードであれば、/g, "自分が各ターンの$1枚目のカードを引いた時、"],
  // マッケンナ：勝ったクリーチャーではなく、このクリーチャーがバトルしていた
  [/バトルゾーンにある相手のクリーチャーを1体選んでもよい。そのクリーチャーと選んだクリーチャーをバトルさせる。/g, "【GCTHF】。"],
  // トテントンタン：マナゾーンに置く方しか選べなかった
  [/それを自分の手札またはマナゾーンに加えてもよい。/g, "【GCHM】。"],
  // トゥリナーツァッチ：相手が2枚捨てても引けた（1枚以下なら1枚も捨てない：公式Q&A 41168）
  [/相手は自身の手札を2枚選んで捨てる。相手がそうしなければ、自分はカードを2枚引いてもよい。/g, "相手の手札が1枚以下なら、カードを2枚引いてもよい。相手の手札が2枚以上あれば、相手は自身の手札を2枚選んで捨てる。"],
  // マルヴァーツ：相手が捨てても引けた
  [/相手は自身の手札を1枚選び、捨ててもよい。相手がそうしなければ、自分はカードを2枚引いてもよい。/g, "【GCODR】。"],
  [/(^|\n)プレイヤーが手札を1枚捨てた時、または自分のターンのはじめに、([^\n]+)/g, "$1自分が手札を1枚捨てた時、$2\n相手が自身の手札を1枚捨てた時、$2\n自分のターンのはじめに、$2"],
];
export function normGC(t0) {
  let t = String(t0 || "");
  for (const [a, b] of RULES_GC) t = t.replace(a, b);
  return t;
}
// バトルに負けて破壊されたカードを覚える（place の bl）
export function blMarkGC(s, id) {
  s.blD = [...(s.blD || []).filter((x) => x.t === s.turn), { t: s.turn, id }];
}
// ---------- 終極宣言：このゲーム中に自分がまだ「終極宣言」を使っていなければ使える（使わなければ次のターンも聞く。公式Q&A） ----------
// 前は毎ターン使えた。「使う／使わない」を選び、使う方で覚える（gameOnce の自動の記録）
const SHUU = new WeakMap();
export function shuuGC(card, mode, res) {
  // ガラティア・ドラグーン：▶の中の「ブロックされたクリーチャー」
  if (mode === "block" && res && (res.steps || []).some((x) => x.k === "modes")) {
    const fix = (y) => {
      const m = y.k === "opp" && String(y.text || "").match(/^このターン、その相手のクリーチャーのパワーを-(\d+)する/);
      return m ? { ...y, k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: -+m[1], until: "turn", f: { type: "クリーチャー", oppAtkr: true }, tapf: null, cond: "ブロックされたクリーチャー", text: `このターン、ブロックされたクリーチャーのパワーを-${m[1]}する` } : y;
    };
    res.steps.forEach((x) => x.k === "modes" && (x.options || []).forEach((o) => (o.steps = (o.steps || []).map(fix))));
  }
  if (mode !== "start" || !res || !(res.steps || []).length || !/(?:^|\n)\s*終極宣言/.test(String((card && card.e) || ""))) return res;
  if (SHUU.has(res)) return SHUU.get(res);
  const wrap = (steps) => {
    const g = 98800;
    return [
      { k: "if", c: { gc: { k: "gOnceNo", name: "終極宣言" } }, text: "このゲーム中に自分がまだ「終極宣言」を使っていなければ", g },
      { k: "modes", n: 1, ig: g, text: "終極宣言（ゲーム中に一度だけ）を使うか選ぶ", options: [
        { text: "終極宣言を使う（ゲーム中に一度だけ）", steps: [{ k: "if", c: { gameOnce: "終極宣言", neg: true }, text: "「終極宣言」を使った" }, ...steps] },
        { text: "いまは使わない", steps: [] },
      ] },
    ];
  };
  const out = { ...res, steps: wrap(res.steps), abil: (res.abil || []).map((a) => ({ ...a, steps: wrap(a.steps) })) };
  SHUU.set(res, out);
  return out;
}
// ---------- enterWatchers の読み取りの後始末 ----------
export function fixEnterGC(card, out) {
  const e = String((card && card.e) || "").normalize("NFKC");
  if (/を自分の手札から召喚した時、このクリーチャーをコスト/.test(e)) out.forEach((d) => d.sum && (d.fromHand = true)); // 千両力士 多禍の泥粋（手札から召喚した時だけ）
  for (const d of out) {
    const st = d.steps || [];
    // 「〜を墓地から山札の下に置いてもよい。そうしたら、そのクリーチャーに『スピードアタッカー』」：そのクリーチャー＝出たクリーチャー（XENOGEAR-速4号・フウジン天）
    st.forEach((y, i) => {
      const pre = st.slice(0, i).filter((z) => z.k === "pick");
      if (y.k === "grant" && y.target === "last" && pre.length && pre.every((z) => z.from !== "battle" && !["battle", "sel", "under"].includes(z.to))) y.tgtThat = true;
      // 「そのクリーチャーのパワーをこのクリーチャーのパワーに加える」（ブルーアイズ・ドラゴンフライ）
      if (y.k === "grant" && /そのクリーチャーのパワーをこのクリーチャーのパワーに加える/.test(y.text || "")) Object.assign(y, { target: "self", dynPow: { selfPow: true, n: 1, tgt: "that" } });
      // 「自分の他のシールドを1つブレイクしてもよい」（ブラック・エクスプロード）：このG城自身は選べない（公式Q&A 48499）
      if (y.k === "pick" && y.from === "shield" && y.to === "hand" && /自分の他のシールドを\d+つブレイクしてもよい/.test(e)) Object.assign(y, { brk: true, other: true, cond: "ブレイクする自分の他のシールド" });
    });
  }
  return out;
}
// 《死を超えた森 ベランド》「次の中から、このターンにこのフィールドの効果で選んでいないものを1回選ぶ」：used＝{ k: ターンの印, l: 選んだ番号 }
export function mdTurnGC(x, sid, used, tk) {
  if (!x || x.k !== "modes" || !/このターン(?:中)?に?、?この(?:フィールド|カード|クリーチャー|タマシード)の効果で(?:まだ)?選んでいない/.test(x.text || "") || !Array.isArray(x.options)) return null;
  const u = new Set(used && used.k === tk ? used.l : []);
  return x.options.map((o, oi) => (u.has(oi) ? null : { ...o, steps: [{ k: "mdmark", sid, oi, tk }, ...(o.steps || [])] })).filter(Boolean);
}
// 相手のクリーチャーが攻撃する時の「そのクリーチャー以下のコスト」（魔誕の覇者ガジラビュート）：攻撃しているカード by のコストで決める
export function oppAtkCostGC(steps, by) {
  const k = by ? parseInt(String(by.k || ""), 10) : NaN;
  return steps.map((y) => (y.onThat && y.f && y.f.dyn && y.f.dyn.key === "max" && (y.f.dyn.cnt || [])[0] === "srcCost" ? { ...y, onThat: false, f: { ...y.f, dyn: undefined, max: Number.isNaN(k) ? 0 : k + (y.f.dyn.add || 0) } } : y));
}
// 「（攻撃する時、）それよりパワーが小さい相手のクリーチャー」の「それ」＝攻撃しているクリーチャー（超銀河槍 THE END：前は何も選べなかった）
export const atkItGC = (steps) => steps.map((y, i) => (i === 0 && y.f && y.f.dyn && (y.f.dyn.cnt || [])[0] === "movedPow" ? { ...y, atk: true, f: { ...y.f, dyn: { key: y.f.dyn.key, srcPower: true, add: y.f.dyn.add || 0 } } } : y));
// 「自分の手札から呪文を唱えた時、」だけを持つカード（フェニクジャーラ・アカデミー・マスター・Drache der'Zen・ラカン）：手札以外から唱えた時は働かない（true＝働かない）
export function castHandGC(c, uFrom) {
  if (!uFrom || uFrom === "hand" || !c) return false;
  const e = String(c.e || "").normalize("NFKC");
  return /(?:^|\n)\s*(?:自分の手札から呪文を|呪文を自分の手札から)唱えた時、/.test(e) && !/(?:^|\n)[^。\n]{0,30}?自分が[^。、\n]{0,30}?呪文を唱えた時/.test(e);
}
// 言いかえた文（【GC…】）の手順
export function stepGC(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  if (s === "【GCHM】") return [{ k: "pick", from: "look", n: 1, upTo: false, may: true, to: "hand", alt: "mana", f: {}, cond: "手札またはマナゾーンに加えるカード" }];
  const pu = s.match(/^【GCPU:(光|水|闇|火|自然):(\d)】$/);
  if (pu)
    return [
      { k: "if", c: { am: { all: [{ selfTap: true }, { gc: { k: "manaUp", n: +pu[2] } }] } }, text: `このクリーチャーがタップしていて、アンタップしているマナが${pu[2]}枚以上あれば`, g: 98812 },
      { k: "pick", from: "mana", n: 1, upTo: false, may: true, to: "tap", tapf: "untapped", f: { civ: [pu[1]] }, cond: `支払う[${pu[1]}(${pu[2]})]の1枚目（${pu[1]}のマナ）`, ig: 98812 },
      { k: "pick", from: "mana", n: +pu[2] - 1, upTo: false, may: false, to: "tap", tapf: "untapped", f: {}, cond: `支払う[${pu[1]}(${pu[2]})]の残り${+pu[2] - 1}枚`, ifPrev: true, ig: 98812 },
      { k: "tapself", tap: false, may: false, ifPrev: true, ig: 98812 },
    ];
  if (s === "【GCTHF】") return [{ k: "selThat" }, { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "battle", fighter: "moved", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体まで選び、バトルに勝ったクリーチャーとバトルさせる" }];
  if (s === "【GCODR】")
    return [{ k: "modes", n: 1, text: "相手がどちらかを選ぶ【OCH:0】", options: [
      { text: "手札を1枚捨てる", steps: [{ k: "oact", who: "opp", zone: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "手札", text: "相手は自身の手札を1枚選び、捨てる" }] },
      { text: "捨てない（相手はカードを2枚引いてもよい）", steps: [{ k: "draw", n: 2, may: true, upTo: false }] },
    ] }];
  return null;
}
// 「このクリーチャーまたは他のクリーチャーが破壊された時」の、相手のクリーチャーが破壊された分（永遠の悪魔龍 デッド・リュウセイ、聖煌ノ天帝 絶兆、メガ・デューバー・ドラゴン）。自分の分は leaveWatchers
// ds：leaveWatchers(card)。pow：破壊された相手のクリーチャーのパワー（わからなければ null）→ [手順]
export function anyDesGC(card, ds, pow) {
  if (!/このクリーチャーまたは他のクリーチャーが破壊された時、/.test(String((card && card.e) || "").normalize("NFKC"))) return [];
  return ds.filter((d) => d.self && d.other && d.destroy && d.what === "クリーチャー").map((d) =>
    d.steps.map((y) => (y.f && y.f.dynPmaxThat ? { ...y, f: { ...y.f, dynPmaxThat: undefined, pmax: pow == null ? 0 : pow + (y.f.dynPmaxThat.add || 0) } } : y)));
}
// bwinWatchers の手順の「その（バトルに勝った）クリーチャー」を選んだことにする（このあと fighter: moved）
export const selThatGC = (steps, that) => steps.map((y) => (y.k === "selThat" ? { ...y, k: "selid", id: that } : y));
// 「このクリーチャーがブロックする時、バトルの後」（パナオン）・「攻撃された時、バトルの後」（バイバイ・アメーバ）：役割がちがうバトルでは働かない。role：atk（攻撃した）・blk（ブロックした）・atkd（攻撃された）
export function batRoleNgGC(c, role) {
  const e = String((c && c.e) || "").normalize("NFKC");
  return (/このクリーチャーがブロックする時、バトルの後、ブロックされたクリーチャーを/.test(e) && role !== "blk") || (/このクリーチャーが攻撃された時、バトルの後、攻撃クリーチャーを/.test(e) && role !== "atkd");
}
// parseFilter の先頭で呼ぶ
export function filterGC(p, parse) {
  if (/ゴッド・ノヴァ ?OMG/.test(p || "")) return { ...parse(p.replace(/ゴッド・ノヴァ ?OMG/g, "ゴッド・ノヴァ")), omg: true }; // 「ゴッド・ノヴァ」とは別の種族
  // 魔光大帝ネロ・グリフィス
  if (/^光または闇のコスト6以下のナイト呪文または、光または闇のコスト6以下の「S・トリガー」を持つ呪文$/.test(p || "")) return { anyF: [{ type: "呪文", word: "ナイト", civ: ["光", "闇"], max: 6 }, { type: "呪文", kw: "S・トリガー", civ: ["光", "闇"], max: 6 }] };
  return null;
}
