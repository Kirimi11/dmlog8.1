// 担当 s3：常在のコストの増減・パワーの増減・ブレイク数の増加・キーワードの読み取り
// - costStatics：バトルゾーンのカードが与える「（相手の）呪文を唱えるコストを2多くする」「自分の、闇または自然のカードを実行するコストを1少なくする」など
//   （SoloPlay.jsx の redsFor から s3CostRows で、支払いの画面の「軽減」の行にする。増えるものは強制。相手のカードの効果は対戦の相手の盤面から）
// - selfCostS3：カード自身の「手札から召喚するなら、このクリーチャーの召喚コストを3多くする」「自分の他の手札1枚につき〜1多くする」
//   と、selfReductions が読めない「〜なければ、このクリーチャーの召喚コストをN少なくする」「〜あれば、召喚コストはN少なくなる」（selfReductions の最後で足す）
// - s3Buffs：staticBuffs が読めない常在のパワー・能力・ブレイク数の文（staticBuffs の最後で足す。相手のクリーチャーに効くものは s3OppBuffs）
// - s3BattleBuffs：「バトル中」「ブロック中」「攻撃中」「攻撃されている間」「〜とのバトル中」だけ効くパワー（SoloPlay.jsx の battleMods で足す）
// - s3Keywords：「∞ ブレイカー」「T ・ブレイカー」（空白入り）・H・ブレイカー・バラエティ・ブレイカー・ドラゴン・ワールド・ブレイカー・SV−〜（サバイバー）
// ルールのメモは docs/rules-notes.md の「コストの増減」「ブレイカー」
import { cleanText, expandKw, parseFilter, matchFilter, parseIf, reducersOf, ifVariant } from "../effects.js";
import { battleRewrite19 } from "./c19.js"; // 続き19
import { addOnPJ } from "./pJ.js"; // 12-24 環境J

const N = (s) => String(s || "").normalize("NFKC");
const linesOf = (card, kw) =>
  card && card.e
    ? cleanText(kw ? expandKw(card.e) : card.e)
        .split("\n")
        .map((l) => l.replace(/^\s*[■●▶►]\s*/, "").trim())
        .filter(Boolean)
    : [];
const sentsOf = (l) => l.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
const CIVS = ["光", "水", "闇", "火", "自然"];

// ---- 対象の言葉 → 条件（「AとB」「A、B」はどれか。《名前》は守る）。読めなければ null ----
export function s3Filter(w0) {
  let w = N(w0).replace(/^、/, "").replace(/無色(?=クリーチャー$|カード$)/, "無色の") /* 全カード点検 fb：前は「無色」が落ちて、どのクリーチャーも数えた（神託のサトリ 最澄） */.replace(/クリーチャーでない/g, "クリーチャーではない").replace(/すべて$/, "").trim();
  if (!w) return { all: true, parts: [], test: () => true };
  { const cm = w.match(/^(光|水|闇|火|自然)の、(.+(?:または|と).+)$/); const q = cm && !/^(?:光|水|闇|火|自然)の/.test(cm[2]) ? s3Filter(cm[2]) : null; if (q) return { parts: q.parts.map((p) => ({ ...p, civ: [cm[1]] })), test: (c) => q.test(c) && matchFilter({ civ: [cm[1]] }, c) }; } // 全カード点検 gb：初恋妖精サエポヨ「自然の、ドラグナーまたはコマンド・ドラゴン」（前は自然のカードなら何でも数えた）
  { const bm = w.match(/^([^、。とを]+)と([^、。とを]+)両方を(?:種族に)?持つクリーチャー$/); if (bm) { const a = parseFilter(bm[1]), b = parseFilter(bm[2]); if (!a.loose && !b.loose) return { parts: [{ ...a, type: "クリーチャー" }], test: (c) => !!c && matchFilter(a, c) && matchFilter(b, c) }; } } // 全カード点検 fc：ゴーオン・ピッピー2枚
  const names = [];
  w = w.replace(/《[^》]*》/g, (m) => (names.push(m), `§${names.length - 1}§`));
  const back = (s) => s.replace(/§(\d+)§/g, (m, i) => names[+i]);
  const parts = w.split(/と(?!ある)|、/).map((x) => back(x.trim())).filter(Boolean);
  const fs = [];
  for (const p of parts) {
    let m;
    if (p === "呪文またはクリーチャーではないタマシード") {
      fs.push({ fn: (c) => /呪文/.test(c.t || "") || (/タマシード/.test(c.t || "") && !/クリーチャー/.test(c.t || "")) });
      continue;
    }
    if ((m = p.match(/^(光|水|闇|火|自然)(?:以外|ではない)の(.+)$/))) {
      const f = parseFilter(m[2]);
      if (f.loose) return null;
      fs.push({ ...f, notCiv: [...[].concat(f.notCiv || []), m[1]] });
      continue;
    }
    if ((m = p.match(/^多色ではない(呪文|クリーチャー|カード)$/))) {
      fs.push({ ...(m[1] === "カード" ? {} : { type: m[1] }), mono: true });
      continue;
    }
    if ((m = p.match(/^多色(呪文|クリーチャー|カード)$/))) {
      fs.push({ ...(m[1] === "カード" ? {} : { type: m[1] }), multi: true });
      continue;
    }
    if ((m = p.match(/^無色(呪文|クリーチャー)$/))) {
      fs.push({ fn: (c) => !(c.c || []).length && new RegExp(m[1]).test(c.t || "") });
      continue;
    }
    const f = parseFilter(p.replace(/・カード$/, ""));
    if (f.loose) return null;
    fs.push(f);
  }
  if (!fs.length) return null;
  return { parts: fs, test: (c) => !!c && fs.some((f) => (f.fn ? f.fn(c) : matchFilter(f, c))) };
}

// 「自分の墓地の呪文1枚につき」「自分の手札1枚につき」「バトルゾーンにある自分の他のオラクル1体につき」「相手の超次元ゾーンにあるカード1枚につき」
// → { side: "me"|"opp", zone, other, f（s3Filter）, n（1つにつきの数） } か null
const ZONE = { 墓地: "grave", 手札: "hand", マナゾーン: "mana", シールドゾーン: "shield", 超次元ゾーン: "hyper", バトルゾーン: "battle" };
export function s3Per(text) {
  const t = N(text).replace(/、$/, "").trim();
  if (/^バトルゾーンにある自分の文明1つ$/.test(t)) return { side: "me", zone: "battle", other: false, civN: true, f: { test: () => true }, n: 1, text: t }; // 全カード点検 fb：そのウサギ、クセ者につき（文明の数は SoloPlay の s3Count）
  const m = t.match(/^(?:バトルゾーンにある、?)?(自分|相手)の(他の)?、?(?:(墓地|手札|マナゾーン|シールドゾーン|超次元ゾーン|バトルゾーン)(?:にある|の)、?)?(.*?)(\d+)(枚|体|つ|匹)$/);
  if (!m || /このターン|こうして|選んだ|持つ文明|カードタイプ|リンク|下に|進化元/.test(t)) return null;
  let zone = m[3] ? ZONE[m[3]] : null;
  let w = m[4];
  if (!zone && /^シールド$/.test(w)) (zone = "shield"), (w = "");
  if (!zone && /^手札(?:のカード)?$/.test(w)) (zone = "hand"), (w = "");
  if (/^裏向きのカード$/.test(w) && zone === "mana") return { side: m[1] === "自分" ? "me" : "opp", zone, other: false, f: { test: () => true }, down: true, n: +m[5] };
  zone = zone || "battle";
  if (w === "カード") w = "";
  const f = s3Filter(w.replace(/アウトレイジ犬/, "アウトレイジ"));
  if (!f) return null;
  return { side: m[1] === "自分" ? "me" : "opp", zone, other: !!m[2], f, n: +m[5], text: t };
}

// ================= コスト =================
// バトルゾーンのカードの常在のコストの増減：[{ sign: 1（増える）| -1（減る）, n, who: "me"|"opp"|"all"（持ち主から見て、誰のカードか）,
//   kind: "creature"|"spell"|"any", f（s3Filter）, opt, upTo, per（s3Per）, turn: "own"|"opp"|null（持ち主のターン中）, cond（条件の文）, nocross, text }]
const csCache = new Map();
export function costStatics(card) {
  if (!card || !card.e) return [];
  if (csCache.has(card.e)) return csCache.get(card.e);
  const out = [];
  let known = [];
  try {
    known = reducersOf(card).map((r) => r.text);
  } catch (e) {
    known = [];
  }
  for (const l0 of linesOf(card)) {
    if (/^ササゲール|ガチンコ・ジャッジ中/.test(l0)) continue;
    const lab = l0.match(/^([^:：、。「」]{1,14})(?:[:：]|\s*[−―])\s*/);
    const l = lab && !/[をがはにの]$/.test(lab[1]) ? l0.slice(lab[0].length) : l0;
    if (known.includes(l0) || known.includes(l)) continue;
    const ss = [];
    for (let s of sentsOf(l)) {
      s = s
        .replace(/^自分が(?=[^、。]*?を(?:召喚する|唱える)時、支払うコスト)/, "自分の")
        .replace(/コストを(\d+)まで少なく/, "コストを最大$1少なく")
        .replace(/^このクリーチャーがバトルゾーンにある間、(.+?)を召喚するコストと(.+?)を唱えるコストは、それぞれ\+(\d+)される。?$/, "$1を召喚するコストは$3多くなる。$2を唱えるコストは$3多くなる。") // 中途半端の点検 11：牢黒の伝道師ミリエス
        .replace(/^((?:自分|相手)の)([^、。]+?コスト)は、([^。]+?\d+(?:枚|体|つ))につき(\d+)(多く|少なく)なる/, "$3につき、$1$2は$4$5なる");
      // 「各ターン、相手が唱える1枚目の呪文のコストを1多くする」「各ターンに自分が唱える最初の呪文のコストを2少なくしてもよい」：このターンに唱えた呪文の数で見る
      const nth = s.match(/^(?:(.*?(?:あれば|なら))、)?各ターン(?:に)?、?(自分|相手)が唱える(?:(\d+)枚目|最初)の呪文のコストを(最大)?(\d+)(多く|少なく)(する|してもよい)/);
      if (nth) {
        if (!known.includes(l0) && !known.includes(l))
          out.push({ sign: nth[6] === "多く" ? 1 : -1, n: +nth[5], who: nth[2] === "相手" ? "opp" : "me", kind: "spell", f: s3Filter("呪文"), other: false, opt: nth[7] === "してもよい", upTo: !!nth[4], per: null, turn: null, cond: nth[1] || "", nocross: false, nth: nth[3] ? +nth[3] : 1, label: lab ? lab[1] : "", text: s.replace(/。$/, "") });
        continue;
      }
      // 「AのコストをN、BのコストをM少なくする」「Aのコストと、Bのコストをそれぞれ1少なくする」「〜1多くし、〜1多くする」：文を分ける
      s = s.replace(/^(.*?)コストと、(.*?)コストをそれぞれ(\d+)(少なく|多く)(する|してもよい)。?$/, "$1コストを$3$4$5。$2コストを$3$4$5。");
      s = s.replace(/コストを(\d+)(多く|少なく)し、/g, "コストを$1$2する。");
      const mm = s.match(/コストを(\d+)、(?=.*?(多く|少なく)(する|してもよい))/);
      if (mm) {
        const own = (s.match(/^(?:[^、]*?、)?((?:自分|相手)の、?)/) || [])[1] || "";
        s = s.replace(/コストを(\d+)、/g, (x, n) => `コストを${n}${mm[2]}${mm[3]}。${own}`);
      }
      // 「相手の光以外のクリーチャーと呪文は、召喚または唱えるコストが4多くなる」
      const two = s.match(/^((?:自分|相手)の)?(.*?)クリーチャーと呪文は、召喚または唱えるコストが(\d+)(多く|少なく)なる/);
      if (two) {
        ss.push(`${two[1] || ""}${two[2]}クリーチャーを召喚するコストは${two[3]}${two[4]}なる。`, `${two[1] || ""}${two[2]}呪文を唱えるコストは${two[3]}${two[4]}なる。`);
        continue;
      }
      ss.push(...s.split(/(?<=。)/).filter(Boolean));
    }
    for (const s of addOnPJ(ss)) { // 12-24 環境J：カイザー・ルピア「〜あれば、追加で1少なくする」
      if (!/コスト/.test(s) || !/(多く|少なく)(なる|する|してもよい)/.test(s)) continue;
      if (/この(?:クリーチャー|呪文|カード|オーラ|タマシード|クロスギア)(?:の|を)|次に|その(?:コスト|呪文|カード)|枚目|最初|初めて|はじめて|進化する|NEO|キリフダッシュ|ビビッドロー|D・D・D|クロスする|ジェネレート|能力のコスト|下に重ねた|ただし/.test(s)) continue;
      const RX = (obj) => new RegExp(`^(.*?)((?:自分|相手)の、?)${obj}(?:の(召喚|実行)コスト|を(召喚する|唱える|実行する|使う)コスト|を(召喚する|唱える)時、支払うコスト)(?:は|を)、?(?:すべて)?(最大)?(\\d+)、?(多く|少なく)(なる|する|してもよい)。?$`);
      const m = s.match(RX("([^、。]*?)")) || s.match(RX("([^。]*?)")) || s.match(/^(.*?)()([^、。]*?)(?:の(召喚|実行)コスト|を(召喚する|唱える|実行する|使う)コスト|を(召喚する|唱える)時、支払うコスト)(?:は|を)、?(?:すべて)?(最大)?(\d+)、?(多く|少なく)(なる|する|してもよい)。?$/);
      if (!m) continue;
      let pre = m[1].replace(/、$/, "");
      const who = m[2] ? (/相手/.test(m[2]) ? "opp" : "me") : /^自分の/.test(m[3]) ? "me" : "all";
      let obj = m[3].replace(/すべて$/, "").replace(/^(?:バトルゾーンにある)?/, "").replace(/^自分の/, "");
      // 担当 jsabyss：「自分の墓地にあるカードの実行コストを2少なくする」（アビス記号jS）：墓地から使うカードだけ（zone: "grave"）
      let zone = "";
      const zm = obj.match(/^(墓地|マナゾーン|シールドゾーン|手札)(?:にある|の)、?/);
      if (zm) (zone = { 墓地: "grave", マナゾーン: "mana", シールドゾーン: "shield", 手札: "hand" }[zm[1]]), (obj = obj.slice(zm[0].length));
      let other = false;
      if (/^他の/.test(obj)) (other = true), (obj = obj.slice(2));
      const verb = m[4] || m[5] || m[6] || "";
      const kind = /召喚/.test(verb) ? "creature" : /唱え/.test(verb) ? "spell" : "any";
      if (/^(?:この|その|次|相手|自分)/.test(obj)) continue;
      const f = s3Filter(obj || (kind === "creature" ? "クリーチャー" : kind === "spell" ? "呪文" : "カード"));
      if (!f) continue;
      // 前の部分：「自分の他のクリーチャー1体につき」「相手のターン中」「〜あれば」「〜クロスされていない時」
      let per = null;
      let turn = null;
      let cond = "";
      let nocross = false;
      const tm = pre.match(/^(自分|相手)のターン中(?:、|$)(.*)$/);
      if (tm) (turn = tm[1] === "自分" ? "own" : "opp"), (pre = tm[2]);
      if (pre) {
        const pm = pre.match(/^(.*?(\d+)(?:枚|体|つ|匹))につき$/);
        if (pm) {
          per = s3Per(pm[1]);
          if (!per) continue;
        } else if (/(?:どの|)クリーチャーにもクロスされてい(?:ない|なければ)(?:時|間)?$/.test(pre)) nocross = true;
        else if (/(?:あれば|なければ|なら|いれば)$/.test(pre)) cond = pre;
        else continue;
      }
      out.push({ sign: m[9] === "多く" ? 1 : -1, n: +m[8], who, kind, f, other, opt: m[10] === "してもよい", upTo: !!m[7], per, turn, cond, nocross, label: lab ? lab[1] : "", ...(zone ? { zone } : {}), text: s.replace(/。$/, "") });
    }
  }
  csCache.set(card.e, out);
  return out;
}
// 「相手のカードを使うコストを少なくする能力は無効になる」（煌ノ裁徒 ダイヤモン星）：持ち主の相手の軽減を止める
export function stopsOppReduce(card) {
  return linesOf(card).some((l) => /^相手のカードを使うコストを少なくする能力は無効になる/.test(l));
}

// カード自身のコストの増加：[{ k: "inc", n, fromHand, per（s3Per）, text }]
// selfReductions に足す軽減：「〜なければ、このクリーチャーの召喚コストを2少なくする」「〜あれば、このクリーチャーの召喚コストは2少なくなる」→ { k: "cond", red, opt, cond, text }
const scCache = new Map();
export function selfCostS3(card) {
  if (!card || !card.e) return [];
  if (scCache.has(card.e)) return scCache.get(card.e);
  const out = [];
  for (const l of linesOf(card)) {
    for (const s0 of sentsOf(l)) {
      const s = s0.replace(/。$/, "");
      let m = s.match(/^手札から召喚するなら、このクリーチャーの召喚コストを(\d+)多くする$/);
      if (m) {
        out.push({ k: "inc", n: +m[1], fromHand: true, text: s });
        continue;
      }
      m = s.match(/^(.+?\d+(?:枚|体|つ))につき、このクリーチャーの召喚コストを(\d+)多くする$/);
      if (m) {
        const per = s3Per(m[1]);
        if (per) out.push({ k: "inc", n: +m[2], per, text: s });
        continue;
      }
      m = s.match(/^このクリーチャー(?:の召喚コスト|を召喚するコスト)を(\d+)少なくしてもよい$/);
      const nx = m && l.match(/このクリーチャー(?:の召喚コスト|を召喚するコスト)を\d+少なくしてもよい。そうしたら、(?:この)?ターンの終わりに、?このクリーチャーを(破壊する|手札に戻す|破壊し、(?:その後、)?カードを1枚引く)。?$/);
      if (m && nx) {
        out.push({ k: "opteot", red: +m[1], to: /手札/.test(nx[1]) ? "hand" : "grave", draw: /引く/.test(nx[1]) ? 1 : 0, text: l });
        continue;
      }
      m = s.match(/^自分のクリーチャーが相手のより多ければ、このクリーチャーの召喚コストを(\d+)少なくする$/); // 中途半端の点検 11：翼速 ザ・ウイング
      if (m) {
        out.push({ k: "cond", red: +m[1], opt: false, cond: "自分のクリーチャーの数が相手より多い", text: s });
        continue;
      }
      m = s.match(/^([^。]*?(?:なければ|いれば|あれば|なら))、このクリーチャーの召喚コスト(?:を|は)(\d+)少なく(なる|する|してもよい)$/);
      if (m && !/^[^。]*?(?:あれば|なら|するなら)、このクリーチャーの召喚コストを\d+少なく(?:してもよい|する)$/.test(s)) out.push({ k: "cond", red: +m[2], opt: m[3] === "してもよい", cond: m[1].replace(/^[^:：]{1,12}[:：]\s*/, ""), text: s });
    }
  }
  scCache.set(card.e, out);
  return out;
}

// ---- SoloPlay の支払いの画面に出す行 ----
// ctx: { card（使うカード）, mode: "creature"|"spell", id, s0, mine: [{ id, c, cross }], opp: [{ c, tap }] | null（一人回しは null）,
//        oppTurn（いま相手のターンか）, countPer(per, ownerSide, srcId), condEval(text, id, s0), zone（使うカードのいま）, base }
// 返り値：[{ key, type: "toggle", red（増えるときは負）, label, note, on, src, inc }]。stop：相手の効果で軽減が無効（ダイヤモン星）の名前
export function s3CostRows(ctx) {
  const { card, mode, mine, opp } = ctx;
  const rows = [];
  const kindOk = (k) => k === "any" || k === mode;
  const use = (r, ownerMe) => {
    // r.who は持ち主から見た相手・自分。使うのは自分なので、持ち主が自分なら me/all、相手なら opp/all
    if (!(r.who === "all" || r.who === (ownerMe ? "me" : "opp"))) return false;
    if (r.zone && ctx.zone !== r.zone) return false; // 担当 jsabyss：「墓地にある〜」は墓地から使うときだけ
    return kindOk(r.kind) && r.f.test(card);
  };
  const turnOk = (r, ownerMe) => !r.turn || (r.turn === "own") === (ownerMe ? !ctx.oppTurn : !!ctx.oppTurn);
  (mine || []).forEach((b) => {
    costStatics(b.c).forEach((r, i) => {
      if (b.id === ctx.id || !use(r, true) || (r.other && b.id === ctx.id)) return;
      if (r.sign < 0 && r.who === "opp") return;
      if (r.nth && ctx.castN !== r.nth - 1) return;
      const k = r.per ? ctx.countPer(r.per, "me", b.id) : 1;
      const n = r.n * k;
      if (!n) return;
      const cok = r.cond ? ctx.condEval(r.cond, b.id, ctx.s0) : true;
      const on = turnOk(r, true) && (!r.nocross || b.cross == null) && cok !== false;
      const name = b.c.n || "";
      if (r.sign > 0)
        rows.push({ key: `s3m${b.id}_${i}`, type: "toggle", red: -n, inc: true, label: `《${name}》：コスト+${n}`, note: `強制${r.cond ? `・条件：${r.cond}${cok === true ? "（満たしています）" : cok === false ? "（満たしていません）" : "（手で確認）"}` : ""}${r.turn ? `・${r.turn === "own" ? "自分" : "相手"}のターン中` : ""}`, on, src: b.id, ...(r.zone ? { zone: r.zone } : {}) });
      else
        rows.push({ key: `s3m${b.id}_${i}`, type: "toggle", red: n, label: `《${name}》：コストを${r.upTo ? "最大" : ""}${n}少なく`, note: `${r.opt ? "使うか選べる" : "強制"}${r.cond ? `・条件：${r.cond}${cok === true ? "（満たしています）" : cok === false ? "（満たしていません）" : "（手で確認）"}` : ""}${r.turn ? `・${r.turn === "own" ? "自分" : "相手"}のターン中` : ""}${r.nocross ? "・クロスされていない時" : ""}${r.zone === "grave" ? "・墓地から使うカードだけ" : ""}`, on: on && !r.opt && cok === true, src: b.id, ...(r.zone ? { zone: r.zone } : {}) });
    });
  });
  let stop = "";
  (opp || []).forEach((b, j) => {
    if (!b.c) return;
    if (stopsOppReduce(b.c)) stop = b.c.n || "相手のカード";
    // 中途半端の点検 28：《Kl'avia Tune》「相手のコスト7以下の、クリーチャーではないカードを使うコストは、かわりに8になる」
    { const kv = N(b.c.e).match(/(?:^|\n)相手のコスト(\d+)以下の、クリーチャーではないカードを使うコストは、かわりに(\d+)になる/); const k0 = parseInt(card && card.k, 10) || 0;
      if (kv && mode !== "creature" && !/クリーチャー/.test((card && card.t) || "") && k0 <= +kv[1] && +kv[2] > k0) rows.push({ key: `s3kv${j}`, type: "toggle", red: -(+kv[2] - k0), inc: true, label: `相手の《${b.c.n || ""}》：コストは${kv[2]}になる`, note: "強制（相手のカードの効果）", on: true, src: null }); }
    costStatics(b.c).forEach((r, i) => {
      // 相手のカードの効果：増えるもの（相手から見て相手＝自分・全員）だけ。条件は相手の盤面なので、読めないものは手で確認
      if (r.sign < 0 || !use(r, false)) return;
      if (r.nth && ctx.castN !== r.nth - 1) return;
      const k = r.per ? ctx.countPer(r.per, "opp", null) : 1;
      const n = r.n * k;
      if (!n) return;
      const on = turnOk(r, false) && (!r.cond || ctx.condEval === null);
      rows.push({ key: `s3o${j}_${i}`, type: "toggle", red: -n, inc: true, label: `相手の《${b.c.n || ""}》：コスト+${n}`, note: `強制（相手のカードの効果）${r.cond ? `・条件：${r.cond}（相手の盤面。手で確認）` : ""}${r.nocross ? "・クロスされていない時（手で確認）" : ""}`, on: on || (!!r.cond ? true : on), src: null });
    });
  });
  // カード自身のコストの増加
  selfCostS3(card).forEach((r, i) => {
    if (r.k === "opteot" && mode === "creature" && ctx.zone === "hand") {
      rows.push({ key: `s3e${i}`, type: "toggle", red: r.red, label: `コストを${r.red}少なく`, note: `使うか選べる・使うとこのターンの終わりにこのクリーチャーを${r.to === "hand" ? "手札に戻す" : "破壊する"}${r.draw ? "（その後カードを1枚引く）" : ""}`, on: false, src: null, eot: { to: r.to, draw: r.draw } });
      return;
    }
    if (r.k !== "inc" || mode !== "creature") return;
    if (r.fromHand && ctx.zone !== "hand") return;
    const k = r.per ? ctx.countPer(r.per, "me", ctx.id) : 1;
    const n = r.n * k;
    if (!n) return;
    rows.push({ key: `s3s${i}`, type: "toggle", red: -n, inc: true, label: `このカード：コスト+${n}`, note: `強制・${r.text}`, on: true, src: null });
  });
  return { rows, stop };
}
// 支払うコスト：もとのコスト＋増える分から、軽減を引く（軽減の下限 floor。増えるだけならそのまま）
export function s3PayCost(base, red, inc, floor) {
  const total = (base || 0) + (inc || 0);
  if (total <= 0) return 0;
  return red > 0 ? Math.max(Math.min(floor, total), total - red) : total;
}

// ================= パワー・ブレイク =================
// staticBuffs と同じ形：{ label, cond, condText, neg, unknown, target: "self"|"others"|"all"|"equip", f, power, kws, per, bplus, side, text, s3: true }
// side："own"（持ち主のクリーチャー）・"opp"（持ち主の相手のクリーチャー）・"both"
const KW_GRANT = /「([^」]+)」/g;
const GRANTS = ["スピードアタッカー", "ブロッカー", "マッハファイター", "ワールド・ブレイカー", "Q・ブレイカー", "T・ブレイカー", "W・ブレイカー", "パワード・ブレイカー", "スレイヤー", "ジャストダイバー", "アンタップキラー"];
const STATE_TIME = /^(.{2,60}?(?:以下の|以上の|もない|ない|ている|てる|いる|ある|の))(?:時|間)、(.*)$/;
const BATTLE_HEAD = /^(?:(自分|相手)のターン(?:中)?、)?(?:(自分のターンの)?バトル中|ブロック中|攻撃中|攻撃されている間|(.{1,30}?)と(?:の)?バトル(?:中|する間|している間))(?:の)?、/;
// 文を「条件・ターン・数え方・対象・中身」に分ける。読めなければ null
function splitBuff(l0) {
  const l19 = battleRewrite19(l0); // 続き19：「このクリーチャーがブロックしている時」などを「ブロック中、」に
  if (l19 == null) return null;
  let l = N(l19).trim().replace(/。$/, "");
  if (/(?:た|する|される|した)時、|たび、|ターンの(?:はじめ|終わり)|そのターン|このターン|この(?:クリーチャー|呪文)を(?:召喚|唱え)|コスト/.test(l.replace(/^自分の他のコスト\d+以下の(?=[^、。]+は「スピードアタッカー」を得る)/, "自分の他の" /* 全カード点検 fc：熱湯グレンガル */))) return null;
  const r = { label: "", condText: "", cond: null, neg: false, unknown: false, turn: null, battle: null, per: null };
  const lm = l.match(/^((?:マスター)?[^:：、。「」]{1,16})(?:[:：]|\s*[−―])\s*/);
  if (lm && !/[をがはにの]$/.test(lm[1])) {
    r.label = lm[1];
    l = l.slice(lm[0].length);
    // 「WS−」「MM−」などの条件つきの能力（SV−はサバイバー、SF・AC・TR・G・リンクは本体で条件の文に直している）：条件が読めないので効かせない（表示だけ）
    if (/[−―]\s*$/.test(lm[0]) && lm[1] !== "SV" && !/^革命\d+$/.test(lm[1])) (r.unknown = true), (r.condText = lm[1]); // 続き19：革命N は本文に同じ条件がある
  }
  for (let k = 0; k < 3; k++) {
    let m;
    if ((m = l.match(/^(自分|相手)のターン(?:中)?(?:、|に、?)(.*)$/)) && !r.turn) {
      r.turn = m[1] === "自分" ? "own" : "opp";
      l = m[2];
      continue;
    }
    if ((m = l.match(BATTLE_HEAD)) && !r.battle) {
      const head = m[0];
      if (m[1]) r.turn = m[1] === "自分" ? "own" : "opp";
      if (m[2]) r.turn = "own";
      r.battle = /ブロック中/.test(head) ? "block" : /攻撃中/.test(head) ? "attack" : /攻撃されている間/.test(head) ? "attacked" : "battle";
      if (m[3]) {
        const f = s3Filter(m[3].replace(/^「([^」]+)」を持つクリーチャー$/, "$1を持つクリーチャー")) || s3Filter(m[3]); // 後半：全カード点検 fb（拳装のピョンガル：「ブロッカー」を持つクリーチャーとのバトル中）
        if (!f) return null;
        r.foe = f;
      }
      l = l.slice(head.length);
      { const fm = r.battle === "block" && !r.foe && l.match(/^(.{1,30}?クリーチャー)とバトル中なら、(.*)$/); const ff = fm && s3Filter(fm[1]); if (ff) (r.foe = ff), (l = fm[2]); } // 続き19：ワダツミ・フィッシュ（進化ではないクリーチャーをブロックしている時）
      continue;
    }
    if ((m = l.match(/^(.{2,60}?)(であれば|あれば|なければ|なら|いれば)、(.*)$/)) && !r.condText && !/につき/.test(m[1])) {
      r.condText = m[1] + (m[2] === "なければ" ? "" : "");
      r.neg = m[2] === "なければ";
      r.cond = /、|ブロックし|攻撃し|バトルし/.test(m[1]) ? null : parseIf(m[1] + (m[2] === "いれば" ? "いる" : ""));
      if (!r.cond && !/ブロックし|攻撃し|バトルし/.test(m[1])) { const v = ifVariant(m[1]); if (v) (r.cond = v.cond), v.flip && (r.neg = !r.neg); } // 続き18
      r.unknown = r.unknown || !r.cond;
      l = m[3];
      continue;
    }
    if ((m = l.match(STATE_TIME)) && !r.condText) {
      const c = m[1].replace(/の$/, "");
      r.condText = c;
      r.cond = /、|ブロックし|攻撃し|バトルし/.test(c) ? null : parseIf(c.replace(/(?:てい|てる|いる)$/, "")) || parseIf(c);
      if (!r.cond && !/ブロックし|攻撃し|バトルし/.test(c)) { const v = ifVariant(c) || ifVariant(c.replace(/である$/, "")); if (v) (r.cond = v.cond), v.flip && (r.neg = !r.neg); } // 続き18
      r.unknown = r.unknown || !r.cond;
      l = m[2];
      continue;
    }
    if ((m = l.match(/^(.+?\d+(?:枚|体|つ|匹))につき、?(.*)$/)) && !r.per) {
      const p = s3Per(m[1]);
      if (!p) return null;
      r.per = p;
      l = m[2];
      continue;
    }
    break;
  }
  r.rest = l;
  return r;
}
// 対象と中身
function bodyOf(l) {
  let m;
  let target = null;
  let side = "own";
  let f = null;
  let tap = false;
  let rest = l;
  if ((m = l.match(/^(?:このクリーチャー(?:のパワー|は、?|に)|パワー(?=(?:を|は)?[+\-−]))/))) target = "self";
  else if ((m = l.match(/^(?:これ|このドラグハート|このクロスギア|この(?:ドラグハート・)?ウエポン)を(?:装備|クロス)(?:した|している)クリーチャー(?:のパワー|は、?|に)/))) target = "equip";
  else if ((m = l.match(/^(?:バトルゾーンにある、?)?(自分|相手)の(他の)?、?(タップしている)?([^。]*?)(?:はすべて、?|すべては、?|すべて(?:の|、)?|は、?|の(?=パワー))/))) {
    side = m[1] === "相手" ? "opp" : "own";
    target = m[2] ? "others" : "all";
    tap = !!m[3];
    f = s3Filter(m[4] || "クリーチャー");
    if (!f) return null;
  } else if ((m = l.match(/^(?:バトルゾーンにある、?)?すべての(他の)?([^。自相「」]+?)は、?/))) { // 続き18：「バトルゾーンにあるすべてのデーモン・コマンドは」（前は「すべての」で切れて、クリーチャー全部になっていた）
    side = "both";
    target = m[1] ? "others" : "all";
    f = s3Filter(m[2]);
    if (!f) return null;
  } else if ((m = l.match(/^(?:バトルゾーンにある、?)?(他の)?([^。自相]*?)(?:はすべて、?|すべては、?|すべて(?:の|、)?)/)) && !/^この/.test(l)) {
    side = "both";
    target = m[1] ? "others" : "all";
    f = s3Filter(m[2] || "クリーチャー");
    if (!f) return null;
  }
  if (!target) return null;
  rest = l.slice(m[0].length).replace(/^、/, "");
  // 「」の中（与える能力の文）は数えない。中身が2つの対象にまたがる文（「〜を得、相手のクリーチャーすべては〜」）やバトル中だけのものは読まない
  const body = rest.replace(/「[^」]*」/g, "「」");
  if (/相手の|バトルゾーンにある|バトル中|ブロック中|攻撃中/.test(body)) return null;
  const pm = body.match(/(?:^|パワー)(?:を|は|が)?、?([+\-−])(\d+)(?:する|される|され|し|、|と|$)/);
  const power = pm ? (pm[1] === "+" ? 1 : -1) * +pm[2] : 0;
  const kws = [];
  // 「〜」を与える・得る・持つ（「「ブロッカー」を持つクリーチャーだけを攻撃できる」のような、条件の「持つ」は除く）
  for (const q of rest.matchAll(/「([^」]+)」(?=(?:(?:と|、)「[^」]+」)*(?:を|も)?(?:得|与え|持つ(?:。|$|、)))/g)) kws.push(q[1].replace(/\s+/g, ""));
  if (!kws.length && /(?:を|も)(?:得|与え)/.test(body)) GRANTS.forEach((k) => body.includes(k) && kws.push(k));
  // 担当 jazzy：「〜を与え、それらはすべてブロックされない」（邪龍 ジャジーブラッド）：同じ対象に「ブロックされない」も（攻撃の送り ak で相手のブロックを止める）
  if (kws.length && /、(?:それら|そのクリーチャー)(?:は)?(?:すべて)?ブロックされない$/.test(body)) kws.push("ブロックされない");
  const bm = body.match(/シールドをさらに(\d+|ひと|もう1)(?:つ|枚)(?:追加で)?ブレイクする/);
  const bplus = bm ? (/^\d+$/.test(bm[1]) ? +bm[1] : 1) : 0;
  if (!power && !kws.length && !bplus) return null;
  return { target, side, f, tap, power, kws, bplus };
}
const sbS3Cache = new Map();
// staticBuffs が読めなかった行（done：読めた行の文）から、常在の強化を足す。相手のクリーチャーに効くもの（side "opp"）も入る（SoloPlay は持ち主の側のものだけ使う）
export function s3AllBuffs(card) {
  if (!card || !card.e) return [];
  if (sbS3Cache.has(card.e)) return sbS3Cache.get(card.e);
  const out = [];
  for (const l0 of linesOf(card, true)) {
    if (/^超魂X/.test(l0)) break;
    for (const s0 of sentsOf(l0)) {
      const s = N(s0)
        .replace(/^(このクリーチャーがリンクしていれば、)(シールドをさらに)/, "$1このクリーチャーは$2"); // 担当 常在2：双魔左神ディーヴォ・龍機左神オアシス（アルティメット・影虎・ドラゴンは cleanText で）
      const h = splitBuff(s);
      if (!h || h.battle) continue;
      const b = bodyOf(h.rest);
      if (!b) continue;
      // 条件つきの「自分のターン中」は、staticBuffs と同じ条件の形にする
      let cond = h.cond;
      let condText = h.condText;
      let unknown = h.unknown;
      let negAll = h.neg;
      if (h.turn) {
        const tc = h.turn === "opp" ? { oppTurn: true, turnOnly: true } : { myTurn: true };
        condText = `${h.turn === "opp" ? "相手" : "自分"}のターン中${condText ? "、" + condText : ""}`;
        if (cond) (cond = { am: { all: [tc, { ...cond, neg: h.neg ? !cond.neg : !!cond.neg }] } }), (negAll = false); // 続き19：ターンの条件と「かつ」
        else if (!h.condText) cond = tc;
      }
      // SV−（サバイバー）：「このクリーチャー」は自分のサバイバーすべて
      if (h.label === "SV" && b.target === "self") (b.target = "all"), (b.f = s3Filter("サバイバー"));
      if (unknown && (b.kws || []).some((k) => /スーパー・?S・バック/.test(k))) continue; // 続き20：altAbilities の sback（superMana）で読む
      out.push({ label: h.label, cond, condText, neg: negAll, unknown, target: b.target, f: b.f ? { s3f: b.f } : {}, power: b.power, kws: b.kws, per: h.per ? { s3: h.per } : null, bplus: b.bplus, side: b.side, tapOnly: b.tap, s3: true, text: l0, sent: N(s0).replace(/。$/, "") }); // 担当 常在2：書きかえる前の文（ほかの読み取りが「読めた文」と照らす）
    }
  }
  sbS3Cache.set(card.e, out);
  return out;
}
// staticBuffs の最後で足す：持ち主のクリーチャーに効くもの（side own・both）のうち、staticBuffs が同じ行を読めていないもの
export function s3Buffs(card, done) {
  const have = (done || []).map((b) => N(b.text));
  return s3AllBuffs(card).filter((b) => b.side !== "opp" && !have.some((t) => t === b.text || t.includes(b.sent)));
}
// 相手のカードが、こちらのクリーチャーに与えるもの（side opp・both）：対戦で相手の盤面から
export function s3OppBuffs(card) {
  return s3AllBuffs(card).filter((b) => b.side !== "own");
}

// バトル中だけ効くパワー：[{ role: "battle"|"block"|"attack"|"attacked", turn, foe（s3Filter）, target, f, power, mult, inf, per, cond, condText, text }]
const btCache = new Map();
// 「自分の(他の)Xがバトルする時、そのバトル(の終わりまで|中)、その〜のパワーは+Nされる／を2倍にする」をバトル中のパワーの文に直す
export function battleTimeBuff(s) {
  const m = N(s).trim().replace(/。$/, "").match(/^自分の([^、。]{1,16}?)がバトルする時、(?:そのバトル(?:の終わりまで|中)|その(?:ターン|バトル)|このターン)、その(?:クリーチャー|[^、。]{1,10}?)のパワー(?:は\+(\d+)される|を\+(\d+)する|を(\d+)倍にする)$/);
  if (!m) return s;
  return m[4] ? `バトル中、自分の${m[1]}のパワーを${m[4]}倍にする` : `バトル中、自分の${m[1]}のパワーを+${m[2] || m[3]}する`;
}
export function s3BattleBuffs(card) {
  if (!card || !card.e) return [];
  if (btCache.has(card.e)) return btCache.get(card.e);
  const out = [];
  for (const l0 of linesOf(card)) {
    for (const s1 of sentsOf(l0)) {
      const s = battleTimeBuff(s1); // 続き14：「自分のXがバトルする時、そのバトル中、そのクリーチャーのパワーは+N」→「バトル中、自分のXのパワーを+N」
      // SoloPlay の battleMods がもとから読む文は除く
      if (/^(?:「)?バトル中、このクリーチャーのパワーを\+\d+/.test(s)) continue;
      const h = splitBuff(s.replace(/バトル中のパワー/, "パワー").replace(/^自分のクリーチャーすべての、バトル中の/, "バトル中、自分のクリーチャーすべての").replace(/^自分の([^、。]+?)すべては、バトル中パワー/, "バトル中、自分の$1すべてのパワー"));
      if (!h || !h.battle) continue;
      let rest = h.rest;
      let mult = 0;
      let inf = false;
      const xm = rest.match(/^(?:このクリーチャーの)?パワーを(\d+)倍にする$/);
      if (xm) mult = +xm[1];
      const xm2 = !xm && rest.match(/^(自分の.{1,20}?の)パワーを(\d+)倍にする$/); // 続き14：自分のクリーチャーのパワーを2倍（ゴリオ・ブゴリ）
      if (xm2) mult = +xm2[2];
      if (/パワーを∞にする/.test(rest)) inf = true;
      const b = xm2 ? { ...(bodyOf(`${xm2[1]}パワーを+1000する`) || {}), power: 0 } : mult || inf ? { target: "self", side: "own", f: null, power: 0 } : bodyOf(rest);
      if (!b || b.side === "opp") continue;
      if (!b.power && !mult && !inf) continue;
      out.push({ role: h.battle, turn: h.turn, foe: h.foe || null, target: b.target, f: b.f, power: b.power, mult, inf, per: h.per, cond: h.cond, neg: h.neg, condText: h.condText, unknown: h.unknown, text: s });
    }
  }
  btCache.set(card.e, out);
  return out;
}

// ================= キーワード =================
// keywordsOf の行をそろえる：「∞ ブレイカー」「T ・ブレイカー」→「∞ブレイカー」「T・ブレイカー」
export function s3KwLine(l) {
  return String(l || "")
    .replace(/^([∞WTQGH])\s+・?\s*ブレイカー/, (m, a) => (a === "∞" ? "∞ブレイカー" : `${a}・ブレイカー`))
    .replace(/^([WTQGH])・\s+ブレイカー/, "$1・ブレイカー");
}
// keywordsOf に足すキーワード（行の頭）
export const S3_KW = /^(H・ブレイカー|バラエティ・ブレイカー|ドラゴン・ワールド・ブレイカー)/;
// breakOpts に足す：H・ブレイカー 6・バラエティ・ブレイカー（コストが異なる自分のクリーチャーの数：ctx.costs）・ドラゴン・ワールド・ブレイカー（すべて）
export function s3BreakOpts(kws, ctx = {}) {
  const o = [];
  if (kws.has("H・ブレイカー")) o.push({ k: "H・ブレイカー", n: 6 });
  if (kws.has("ドラゴン・ワールド・ブレイカー")) o.push({ k: "ドラゴン・ワールド・ブレイカー", n: 99 });
  if (kws.has("バラエティ・ブレイカー")) o.push({ k: "バラエティ・ブレイカー", n: ctx.costs != null ? Math.max(0, ctx.costs) : 1 });
  return o;
}
// サバイバーの「SV−ブロッカー」など：自分のサバイバーすべてが持つキーワード
export function svKeywords(card) {
  if (!card || !card.e) return [];
  const t = cleanText(card.e);
  if (!/(?:^|\n)\s*サバイバー/.test(t)) return [];
  return t
    .split("\n")
    .map((x) => x.trim())
    .map((x) => (x.match(/^SV\s*[−\-]\s*(.+)$/) || [])[1])
    .filter((x) => x && /^(?:ブロッカー|スピードアタッカー|スレイヤー|ジャストダイバー|マッハファイター|S・トリガー|パワーアタッカー\s*\+\d+|[WTQ]・ブレイカー)$/.test(x.trim()))
    .map((x) => x.replace(/\s+/g, ""));
}
// 「相手のクリーチャーの「ブレイカー」能力を無視する」（邪打 スクナ＝クラブ）：opp（相手のクリーチャーだけ）・all（全員）
export function ignoreBreaker(card) {
  for (const l of linesOf(card)) {
    if (/^相手のクリーチャーの「ブレイカー」能力を無視する/.test(l)) return "opp";
    if (/^「ブレイカー」能力を無視する/.test(l)) return "all";
  }
  return "";
}
// 担当 s6：src/fx/s6.js が書き方をそろえた文を読むのに使う
export { splitBuff as s3SplitBuff, bodyOf as s3BodyOf };
