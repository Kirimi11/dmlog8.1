// 担当 a20：手札などから「条件つきで使える」能力の、使える条件の判定（src/SoloPlay.jsx がつなぐ）
// 方針（docs/rules-notes.md「使える条件の判定（担当 a20）」）：
// ・アプリが条件を確かめられて、満たしていないとき：ボタンは暗くし、理由を出す。押すと「条件を満たしていません：〜。それでも使いますか？」と聞き、
//   「OK」のときだけ使う（一人回しの手動の操作のため。ログに「（条件外）」と残す）。CPU は押さない（ボタンの文字が変わる）。
// ・条件を読み取れないとき：今までどおり「手で確認」として使える。

const nf = (s) => String(s || "").normalize("NFKC");

// ニンジャ能力（ニンジャ・ストライク／ニンジャ・チェンジ／ニンジャ・K）を使えない理由（使えるなら ""）
// a：attackAbilities の1つ（k: "ninja"|"nchange"|"ninjaK"）
// o：{ mana: マナゾーンの枚数, manaCivs: マナゾーンにある文明（Set）, swapN: 手札に戻せるメカ・シノビの数, used: この攻撃中に使ったニンジャ能力（"ninja"|"swap"|なし） }
// 公式Q&A：一度の攻撃中に使えるニンジャ・ストライクは1回（同じ攻撃中に「ニンジャ・ストライク」を使ったら、ほかのニンジャ能力は使えない）。
// ニンジャ・チェンジ／ニンジャ・K は、先に他のニンジャ能力を使っていたら使えない。マナの枚数は解決する時に数える（総合ルール 112.3c の Q&A）
export function ninjaWhy(a, o) {
  if (!a) return "";
  if (o.used === "ninja") return "この攻撃中にもうニンジャ・ストライクを使った（1回の攻撃に1回まで）";
  if (a.k === "ninja") {
    const n = a.n || 0;
    if ((o.mana || 0) < n) return `マナが${o.mana || 0}枚（${n}枚以上必要）`;
    if (a.civs && a.civs.length) {
      const have = o.manaCivs || new Set();
      const miss = a.civs.filter((v) => !have.has(v));
      if (a.anyCiv ? miss.length === a.civs.length : miss.length) return `マナゾーンに${(a.anyCiv ? a.civs : miss).join(a.anyCiv ? "か" : "と")}のカードがない`;
    }
    return "";
  }
  if (a.k === "nchange" || a.k === "ninjaK") {
    if (o.used) return "この攻撃中にもうニンジャ・チェンジかニンジャ・Kを使った";
    if (!o.swapN) return `手札に戻せる自分のコスト${a.n || 0}以上のメカかシノビがいない`;
  }
  return "";
}

// 侵略・革命チェンジ・アタック・チャンス：攻撃中のクリーチャーが条件に合わない理由（条件を読めないときは ""＝手で確認）
export function atkWhy(a, ok, atName) {
  if (!a || ok || !a.f || a.f.loose) return "";
  return `攻撃中の${atName ? `《${atName}》` : "クリーチャー"}が「${a.cond || "条件"}」ではない`;
}

// 条件を満たしていないときに、それでも使うかを聞く（OK なら true）。理由がなければそのまま true
export function askOverride(why) {
  if (!why) return true;
  try {
    return typeof window !== "undefined" && typeof window.confirm === "function" && window.confirm(`条件を満たしていません：${why}\n\nそれでも使いますか？（ルールどおりではない手動の操作として、ログに「条件外」と残ります）`);
  } catch {
    return false;
  }
}

// ---- エグザイル：「自分の他の、名前に《X》とある（エグザイル・）クリーチャーは（バトルゾーンに）出せない」 ----
const EX_BAN = /自分の他の、?名前に[《「]([^》」]+)[》」]とある(エグザイル・)?クリーチャー(?:は、?(?:バトルゾーンに)?出せない|を(?:バトルゾーンに)?出(?:すことはできない|せない))/; // 327：「〜を出せない」（魔豚槍 ブリティッシュR） // 担当 常在2：「しずく」「〜出すことはできない」の言い方も
const EX_IGN = /自分のエグザイル・クリーチャーの持つ、エグザイル・クリーチャーを出せないようにする能力を無視する/;
const facesOf = (c) => (c ? [c, ...(c.b || [])] : []);
export function exileBanOf(card) {
  for (const f of facesOf(card)) {
    const m = nf(f.e).match(EX_BAN);
    if (m) return { name: m[1].replace(/\s+/g, ""), exile: !!m[2] };
  }
  return null;
}
const nameHas = (card, name, n0) => [n0, ...facesOf(card).map((f) => f.n)].some((n) => nf(n).replace(/\s+/g, "").includes(name));
const isExile = (c) => facesOf(c).some((f) => /エグザイル/.test(f.t || ""));
// s：盤面（s.z・s.cards）、id：出そうとしているカード。出せないなら理由、出せるなら ""
export function exileBlocked(s, id) {
  const me = s && s.cards && s.cards[id];
  if (!me || !me.c || !facesOf(me.c).some((f) => /クリーチャー/.test(f.t || ""))) return "";
  const live = (x) => s.cards[x] && s.cards[x].c && s.cards[x].up !== false && !(s.cards[x].seal || []).length;
  // チーム・エグザイル：手札かバトルゾーンにある間、自分のエグザイル・クリーチャーの「出せない」能力を無視する
  const ign = [...(s.z.hand || []), ...(s.z.battle || [])].some((x) => s.cards[x] && s.cards[x].c && (s.z.hand.includes(x) || live(x)) && facesOf(s.cards[x].c).some((f) => EX_IGN.test(nf(f.e))));
  for (const b of s.z.battle || []) {
    if (b === id || !live(b)) continue;
    const ban = exileBanOf(s.cards[b].c);
    if (!ban) continue;
    if (ign && isExile(s.cards[b].c)) continue;
    if (ban.exile && !isExile(me.c)) continue;
    if (!nameHas(me.c, ban.name, me.n)) continue;
    return `《${s.cards[b].n}》の能力で、ほかの名前に《${ban.name}》とある${ban.exile ? "エグザイル・" : ""}クリーチャーは出せない`;
  }
  return "";
}

// ---- G・ゼロなど「〜あれば、コストを支払わずに使ってもよい」の条件：本体の condEval が読めない書き方を、読める形に直して確かめる ----
// → [{ t: 直した文, both: 「バトルゾーンに〜」など相手のカードも数える条件（自分のぶんだけで満たせば true、足りなければ手で確認） }]
export function gzVariants(text) {
  let t = nf(text).trim().replace(/[、。]$/, "");
  const out = [];
  const push = (x, both) => x && x !== t && !out.some((y) => y.t === x) && out.push({ t: x, both: !!both });
  // 言い回しをそろえる
  let u = t
    .replace(/が?1体でもあれば$/, "が1体以上あれば")
    .replace(/^このターン中に自分の呪文を/, "このターン、自分が呪文を")
    .replace(/^このターンに自分が呪文を/, "このターン、自分が呪文を");
  u = u.replace(/([^が、])(\d+(?:体|枚|つ)(?:ずつ)?以上)$/, "$1が$2あれば");
  // 「このターン、自分が呪文をN枚以上唱えていれば」→「〜唱えている」（本体は「いれば」を外して読むため）
  if (/唱えていれば$/.test(u)) u = u.replace(/唱えていれば$/, "唱えている");
  push(u, false);
  // 「9枚以上手札を持つプレイヤーがいれば」「手札が9枚以上あるプレイヤーがいれば」：自分の手札だけで確かめる
  let m = u.match(/^(?:(\d+)枚以上手札を持つプレイヤー(?:がいれば)?|手札が(\d+)枚以上あるプレイヤーがいれば)$/);
  if (m) push(`自分の手札が${m[1] || m[2]}枚以上あれば`, true);
  // 「バトルゾーンに（持ち主の書かれていない）〜があれば」「クリーチャーが7体以上あれば」：自分のぶんだけで確かめる
  m = u.match(/^(?:バトルゾーンに、?)?(?!自分|相手|このターン|手札|\d)([^、]+?が(?:\d+(?:体|枚|つ)以上)?あれば)$/);
  if (m && !/の(?:墓地|マナゾーン|手札|シールド)/.test(m[1])) push(`自分の${m[1]}`, true);
  return out;
}
// evalFn(text) → true / false / null（読めない）
export function gzEval(evalFn, text) {
  const r0 = evalFn(text);
  if (r0 != null) return r0;
  for (const v of gzVariants(text)) {
    const r = evalFn(v.t);
    if (r == null) continue;
    if (v.both && !r) return null;
    return r;
  }
  return null;
}
