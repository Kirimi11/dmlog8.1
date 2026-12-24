// 全カード点検 fa（12-24）：1行ごとの読み取りと文を照らして見つけた処理漏れ・読み違いの直し
//   normFa   … cleanText のはじめ（かっこ書きを消したすぐ後）で、読める言い回しに直す
//   extraFa  … parseSentence の先頭で、決まった文を手順にする
//   postFa   … parseSentence の結果に、文にあるのに落ちていた印（裏向き・タップして）を足す
//   filterFa … parseFilter の先頭で、「X、または名前に《Y》とあるカード」を分けて読む

const CIV = "(?:光|水|闇|火|自然)";

// 「このクリーチャーが出た時またはアンタップした時、〜」など、2つのきっかけの片方しか読めない書き方を2行に分ける（▶ の行もつけて）
function splitDual(t) {
  const ls = t.split("\n");
  const out = [];
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    const m = l.match(/^(\s*(?:[^:：、。]{1,14}[:：]\s*)?)このクリーチャーが((?:召喚によって)?(?:バトルゾーンに)?出た時|攻撃する時)、?または(自分のターンのはじめに)?(アンタップした|各ターンはじめてカードが自分の墓地から離れた|相手プレイヤーを攻撃する)時、(.+)$/);
    if (!m) { out.push(l); continue; }
    const opts = [];
    while (i + 1 < ls.length && /^\s*[▶►]/.test(ls[i + 1])) opts.push(ls[++i]);
    const second = m[4] === "アンタップした" ? `このクリーチャーが${m[3] || ""}アンタップした時、` : m[4] === "相手プレイヤーを攻撃する" ? "このクリーチャーが相手プレイヤーを攻撃する時、" : "各ターンに1度、カードが自分の墓地から離れた時、";
    out.push(`${m[1]}このクリーチャーが${m[2]}、${m[5]}`, ...opts, `${m[1]}${second}${m[5]}`, ...opts);
  }
  return out.join("\n");
}

export function normFa(t0) {
  let t = String(t0 || "");
  t = t.replace(/その中から、?好きな(?:数|枚数)の(《[^》\n]+》)を(相手に見せ)、(手札に加え)た後、/g, "その中から$1を好きな枚数、$2てから$3る。その後、"); // 「復活」の鬼 ヨミノ晴明R
  if (/時、?または/.test(t)) t = splitDual(t);
  // 「このカードが表向きでシールドゾーンに置かれた時、またはバトルゾーンに出た時、〜」（輝晶 エヴァ-3・「流水の大楯」など）：前はシールドに置かれた時の分が落ちていた → 2行に（置かれた時は s1 の selfsh）
  t = t.replace(/(^|\n)この(クリーチャー|カード)が表向きで(?:自分の)?シールドゾーンに置かれた時、?(?:または|あるいは)、?(?:このクリーチャーが)?(?:バトルゾーンに)?出た時(、?または攻撃する時)?、([^\n]+)/g, (_, a, k, atk, b) => `${a}このカードが表向きで自分のシールドゾーンに置かれた時、${b}\nこのクリーチャーが出た時${atk || ""}、${b}`);
  // どちらのクリーチャーでもよい「パワー+N・相手プレイヤーを攻撃できない」の言い方をそろえる（c6 の【C6:SELG】が読む形）：ガルド・ライフ・メッサー・シュミット・デカアース・Rev.タイマンなど
  t = t.replace(/(^|[。\n▶►]|時、)(?:バトルゾーンにある)?(他の)?クリーチャーを1体選(ぶ|んでもよい)。(このターン|そのターン|次の自分のターン(?:のはじめ|開始時)まで)、そのクリーチャー(?:は|の)パワー(?:は|を)\+(\d+)(?:され|し)、(?:次の自分のターンのはじめまで、)?(?:そのクリーチャーは)?(?:相手)?プレイヤーを攻撃できない。/g,
    (_, a, o, may, u, n) => `${a}【C6:SELG:1:${may === "ぶ" ? 0 : 1}:${o ? 1 : 0}:${/^次/.test(u) ? "mystart" : "turn"}:${n}】。`);
  // 「その中から好きな数の〜」：前は条件が消えて、どのカードでも選べた → 「好きな枚数の〜」（読める形）
  t = t.replace(/(その中から、?)好きな数の(?!《|[^。\n]*出し、残りをタップして|[^。\n]*選び)/g, "$1好きな枚数の");
  // 「その中からX1枚とY1枚を（表向きにして・相手に見せて）手札に加える」：前はXだけだった → 2文に分ける
  t = t.replace(/その中から、?([^。、\n]{1,24}?)(?:を)?1(枚|体|つ)(?:を)?と([^。、\n]{1,24}?)(?:を)?1(枚|体|つ)(?:を)?、?((?:相手に見せ(?:て(?:から)?)?|公開して(?:から)?|表向きにして(?:から)?)?、?(?:自分の)?手札に加え)(る|てもよい|)(。|、(?=残り))/g,
    (_, a, u, b, v, how, end) => { const h = `${how.replace(/^、/, "")}${end || "る"}。`; return `その中から${a}を1${u}、${h}その中から${b}を1${v}、${h}`; });
  // 「このターン、そのクリーチャーに「X」を与え、このターンの終わりに破壊する（マナゾーンに置く）」：前は終わりの分が落ちていた → 2文に
  t = t.replace(/(?:このターン、)?(?:そのクリーチャー|それ)に((?:「[^」\n]+」と?)+)を与え、このターンの終わりに(?:それを|そのクリーチャーを)?(破壊する|マナゾーンに置く)。/g, "このターン、そのクリーチャーに$1を与える。このターンの終わりに、そのクリーチャーを$2。");
  // 「そのクリーチャーのパワーを+Nし、相手のクリーチャーが攻撃するなら、可能ならそのクリーチャーを攻撃する」（完全熱血革命）：前は攻撃誘導が落ちていた → 2文に
  t = t.replace(/(次の自分のターンのはじめまで)、そのクリーチャーのパワーを\+(\d+)し、相手のクリーチャーが攻撃する(?:なら|時)、可能ならそのクリーチャーを攻撃する。/g, "$1、そのクリーチャーのパワーを+$2する。$1、相手のクリーチャーが攻撃する時、可能ならそのクリーチャーを攻撃する。");
  // 「A。（条件）あれば、かわりにB。」：前はAもして、Bは「相手に頼む」になっていた → 条件を満たせばB、満たさなければA
  t = t.replace(/(^|[\n▶►]|時、)(相手の[^。\n]{1,60}?(?:破壊する|戻す|置く))。((?:自分の|バトルゾーンに自分の)[^。、\n]{1,40}?)があれば、かわりに(相手の[^。\n]{1,60}。)/g, "$1$3がなければ、$2。$3があれば、$4");
  return t;
}

export function extraFa(s0, ctx, parse) {
  const s = String(s0 || "").trim().replace(/^その後、/, "");
  let m;
  // 「そのクリーチャーよりパワーが小さい（以下のパワーの）相手のクリーチャーをすべて破壊する」：直前に出した・選んだ自分のクリーチャーのパワーと比べる（インビンシブル・サンバースト）
  const last = ((ctx && ctx.steps) || []).filter((y) => y.k !== "if" && y.k !== "note" && y.k !== "grant").slice(-1)[0];
  if ((m = s.match(/^そのクリーチャー(よりパワーが小さい|以下のパワーの|のパワー以下の)相手のクリーチャーをすべて破壊する。?$/)) && last && last.k === "pick" && ["battle", "sel"].includes(last.to))
    return [{ k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", dyn: { key: "pmax", cnt: { a11: "movedPow" }, add: /より/.test(m[1]) ? -1 : 0 } }, tapf: null, cond: "クリーチャー", text: s }];
  // 「相手のクリーチャーを1体選び、このターン、そのクリーチャーのパワーを、相手の超次元ゾーンにあるカード1枚につき-1000する」（ヒーハー・ブースト）：前は「相手に頼む」だった
  if ((m = s.match(/^相手のクリーチャーを1体選(?:ぶ。|び、)このターン、そのクリーチャーのパワーを、?相手の(超次元ゾーン|マナゾーン|墓地|手札|シールドゾーン)にあるカード1枚(?:につき|ごとに)-(\d+)する。?$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: "turn", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", dynPow: { per: { opp: { 超次元ゾーン: "hz", マナゾーン: "mana", 墓地: "grave", 手札: "hand", シールドゾーン: "shield" }[m[1]] }, n: -m[2] }, text: `相手のクリーチャーを1体選び、このターン、そのパワーを相手の${m[1]}にあるカード1枚につき-${m[2]}する` }];
  // 「その中から、コスト7以下の各文明のクリーチャーを1体ずつ選び、出してもよい」（天罪堕将 アルカクラウン）：前は「各文明」という種族で探していて1体も選べなかった
  if ((m = s.match(/^その中から、?(.*?)各文明の(クリーチャー|カード|エレメント)を1(?:体|枚|つ)ずつ選び、出(す|してもよい)。?$/))) {
    const one = parse(`その中から${m[1]}${m[2]}を5体まで出してもよい。`, { ...ctx });
    if (one.length === 1 && one[0].k === "pick" && one[0].from === "look") return [{ ...one[0], n: 5, upTo: true, may: m[3] !== "す", difCiv: true, cond: `${m[1]}各文明の${m[2]}（文明ごとに1体ずつ）` }];
  }
  // 「その中のツインパクトカード1枚につき、それを手札に加えるかマナゾーンに置く」（T.2.D.）：前は1枚だけだった → 見た枚数ぶんくり返す
  if ((m = s.match(/^その中の([^、。]+?)1枚につき、それを手札に加えるかマナゾーンに置く。?$/))) {
    const lk = ((ctx && ctx.steps) || []).filter((y) => y.k === "look").pop();
    const one = parse(`その中の${m[1]}1枚につき、それを手札に加えるかマナゾーンに置く。`, { ...ctx });
    if (lk && lk.n > 1 && one.length === 1 && one[0].k === "pick") return Array.from({ length: lk.n }, () => ({ ...one[0] }));
  }
  if (/^この呪文を、?\[[^\]]*\](?:を)?支払い、自分のシールドを\d+つ墓地に置いて唱えてもよい。?$/.test(s)) return [{ k: "note", text: "（代わりのコストは、手札から使う時に選べます）" }]; // 鬼火と魍魎の決断（e.js の altCostE）
  return null;
}

export function postFa(s0, steps) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  const s = String(s0 || "");
  if (/残りを(?:すべて)?(?:裏向きにして、?)?タップして(?:自分の)?マナゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "rest" && x.to === "mana" && !x.tap ? { ...x, tap: true } : x));
  if (/残りを(?:すべて)?裏向き(?:のまま|にして)、?(?:タップして)?(?:自分の)?マナゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "rest" && x.to === "mana" ? { ...x, down: true } : x)); // 「戦鬼」の頂天 ベートーベン
  if (/山札の上から\d+枚(?:目)?を、?裏向き(?:のまま|にして|で)[^。]{0,12}マナゾーンに置/.test(s)) steps = steps.map((x) => (x.k === "top" && x.to === "mana" && !x.down ? { ...x, up: false, down: true } : x));
  return steps;
}
// 「次の自分のターンのはじめに、自分のシールドを1つ手札に加える。ただし、その「S・トリガー」は使えない」（光器アメリア）：覚えた手順の中に「使えない」の印がなく、後で加えたシールドのS・トリガーを使えた → 中に入れる
export function dlyNoTrigFa(steps) {
  if (!Array.isArray(steps)) return steps;
  return steps.map((x, i) => { const nx = steps[i + 1]; return x && x.k === "dly" && nx && nx.k === "note" && /S・トリガー.{0,3}使えない/.test(nx.text || "") && Array.isArray(x.steps) && x.steps.some((y) => y.from === "shield" && y.to === "hand") ? { ...x, steps: [...x.steps, { ...nx }] } : x; });
}

// 「このクリーチャーが相手プレイヤーを攻撃する時、A。その後、B」（ボウダン＝ロウ・エルボロム）：前はAだけに条件がかかり、クリーチャーを攻撃してもBが働いた → 全部にかける
export function gateFa(text, steps0) {
  const steps = dlyNoTrigFa(steps0);
  if (!Array.isArray(steps) || steps.length < 3 || !steps[0] || steps[0].k !== "if" || !steps[0].c || !steps[0].c.atkTgt || !/^このクリーチャーが(?:相手プレイヤー|クリーチャー)を攻撃しているなら、/.test(String(text || "").trim())) return steps;
  const g = steps[0].g;
  return steps.map((x, i) => (!i || x.ig === g || x.og != null ? x : x.ig == null ? { ...x, ig: g } : { ...x, og: g }));
}

// 「クリーチャー、デュエリスト、または名前に《ホール》とあるカード」：前は名前の条件が全部にかかっていた → どれかに合えばよい（anyF）
export function filterFa(phrase, parseFilter) {
  const m = String(phrase || "").trim().match(/^([^《》「」の]+?)(?:、?または)、?(名前に《[^》]+》とある)(カード|クリーチャー|呪文|エレメント)?$/);
  if (!m) return null;
  const a = parseFilter(m[1].replace(/、$/, "").replace(/、/g, "または"));
  const b = parseFilter(m[2] + (m[3] || "カード"));
  if (!a || !b || a.loose || b.loose || !Object.keys(a).length || !Object.keys(b).length) return null;
  return { anyF: [...(a.any && Object.keys(a).length === 1 ? a.any : [a]), b] };
}

// 条件（parseIf の先頭で使う）→ { fa, … }。確かめるのは condOkFa（SoloPlay の ifOk から）
export function condFa(c0, parseIf) {
  const c = String(c0 || "").normalize("NFKC").trim();
  let m;
  if (/^自分のエレメントにすべての文明が(?:揃って|そろって)(?:い(?:れば|る)?)?$/.test(c)) return { fa: "allCiv" }; // 魔誕と光喜と楽識と炎怒と哀樹の決断
  if (/^相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが(?:あ(?:れば|る)?)?$/.test(c)) return { fa: "oppOverMana" }; // 百威と族絆の決断
  if ((m = c.match(/^(名前に《[^》]+》とある)自分の(クリーチャー|エレメント|カード)が(あ(?:れば|る)?)?$/))) return parseIf(`自分の${m[1]}${m[2]}が${m[3] || ""}`); // ボルメテウス・ホワイト・フレア
  return null;
}
// env：{ s0, os（相手の盤面の写し）, oppCard, costOf, civsOf } → true / false
export function condOkFa(c, env) {
  const { s0, os, oppCard, costOf, civsOf } = env;
  if (c.fa === "allCiv") {
    const have = new Set(s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c).flatMap((id) => civsOf(s0.cards[id].c)));
    return ["光", "水", "闇", "火", "自然"].every((v) => have.has(v));
  }
  if (c.fa === "oppOverMana") {
    if (!os) return false;
    const n = Array.isArray(os.mana) ? os.mana.length : os.mana || 0;
    return (os.battle || []).some((o) => { const oc = o && o.n && !o.nc ? oppCard(o.n) : null; return !!oc && (costOf(oc) || 0) > n; });
  }
  return false;
}

// 「各文明1枚ずつ」（メガ・マナロック・ドラゴン）：選んだカードに、重ならない文明を1つずつ割り当てられる最大の枚数（多色のカードはどれか1つの文明として選ぶ）。前は文明が重なる5枚でも選べた
export function civMatchFa(lists) {
  const own = {}; // 文明 → カードの番号
  const go = (i, seen) => (lists[i] || []).some((v) => {
    if (!v || v === "無色" || seen.has(v)) return false;
    seen.add(v);
    if (own[v] == null || go(own[v], seen)) { own[v] = i; return true; }
    return false;
  });
  let n = 0;
  lists.forEach((_, i) => { if (go(i, new Set())) n++; });
  return n;
}
