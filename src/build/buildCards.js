// CPUと構築する（試作）：カードの理解。効果文から「役わり」「書かれたシナジー（種族・文明の指定）」
// 「手札から以外の出し方（侵略・革命チェンジ・メクレイド・G・ゼロ・墓地から・軽減など）」を読む。
// CPU のコード（cpu*.js）は読むだけ（担当の別スレッドが同時に作業中のため）。Node でも端末でも動く（画面なし）。
import { cardTags } from "../cpuPolicy.js";
import { cardZone, civsOf } from "../deckrules.js";

export const CIVS = ["光", "水", "闇", "火", "自然"];
export const ROLE_LABEL = {
  early: "初動",
  boost: "マナ加速",
  draw: "ドロー・サーチ",
  removal: "除去",
  handes: "ハンデス",
  trigger: "S・トリガー",
  blocker: "ブロッカー",
  reduce: "コスト軽減",
  mill: "墓地肥やし",
  reanim: "墓地から出す",
  cheat: "踏み倒し",
  lock: "相手の動きを止める",
  fin: "切り札",
  speed: "出たターンに攻撃",
  low: "3コスト以下の動き",
};
export const ENTRY_LABEL = {
  invade: "侵略",
  revchange: "革命チェンジ",
  ddd: "D・D・D",
  kirifu: "キリフダッシュ",
  joe: "J・O・E",
  sympathy: "シンパシー",
  gzero: "G・ゼロ",
  fromGrave: "墓地から召喚",
  evo: "進化",
  ninja: "ニンジャ・ストライク",
  altpay: "別のコストで使う",
  freeSelf: "条件で無料",
};

const num = (v) => {
  const m = String(v == null ? "" : v).match(/\d+/);
  return m ? +m[0] : null;
};
const faces = (c) => (c ? [c, ...(c.b || [])] : []);
// 能力の名前と効果文（かっこの説明は外す）
export const textOf = (c) =>
  faces(c)
    .map((f) => [(f.a || []).join("\n"), f.e || ""].join("\n"))
    .join("\n");
const plain = (c) => textOf(c).replace(/（[^（）]*）|\([^()]*\)/g, "");
export const typeOf = (c) => faces(c).map((f) => f.t || "").join(" ");
export const racesOf = (c) => [...new Set(faces(c).flatMap((f) => f.r || []))];
export const costOf = (c) => {
  const k = num(c && c.k);
  return k == null ? 99 : k;
};
export const short = (n) => `《${String(n || "").split("／")[0]}》`;

// 「火のコマンド」「闇または火のドラゴン」「コスト5以上のジョーカーズ」→ { civ:[], race:[], min, max, any }
export function parseCond(s) {
  const t = String(s || "")
    .replace(/（[^）]*）|\([^)]*\)/g, "")
    .replace(/(?:クリーチャー)?\d体(?:以上)?の上に置.*$/, "")
    .trim();
  const civ = CIVS.filter((v) => t.includes(v));
  const min = (t.match(/コスト(\d+)以上/) || [])[1];
  const max = (t.match(/コスト(\d+)以下/) || [])[1];
  let rest = t
    .replace(/コスト\d+以[上下]の?/g, "")
    .replace(/自分の|相手の|バトルゾーンに|手札に|1体|進化でない|多色の?|単色の?/g, "")
    .replace(new RegExp(`(?:${CIVS.join("|")})(?:文明)?(?:または|か|、|・)?`, "g"), "")
    .replace(/^の|のクリーチャー$|クリーチャー$/g, "")
    .replace(/^の/, "");
  const race = rest
    .split(/または|、|か(?=[ァ-ヶ一-龠])/)
    .map((x) => x.replace(/^の|・クリーチャー$|クリーチャー/g, "").replace(/^[・\s]+|[・\s]+$/g, "").trim())
    .filter((x) => x && x.length >= 2 && !/^(?:カード|呪文|もの|それ|これ)$/.test(x));
  return { civ, race, min: min ? +min : null, max: max ? +max : null, any: !civ.length && !race.length };
}
// カードが条件に合うか（info は cardInfo の結果）
export function condFits(cond, info) {
  if (!cond || !info) return false;
  if (!info.creature) return false;
  if (cond.min != null && info.cost < cond.min) return false;
  if (cond.max != null && info.cost > cond.max) return false;
  if (cond.civ.length && !cond.civ.some((v) => info.civ.includes(v))) return false;
  if (cond.race.length && !cond.race.some((r) => info.races.some((x) => x.includes(r)) || (r === "ドラゴン" && info.races.some((x) => /ドラゴン/.test(x))))) return false;
  return true;
}

// 手札から以外の出し方（このカード自身）
export function entriesOf(c) {
  const out = [];
  const t = textOf(c);
  const cost = costOf(c);
  const line = (re) => (t.match(re) || [])[1];
  let m;
  if ((m = line(/侵略[：:―－]\s*([^\n（(]+)/))) out.push({ k: "invade", cond: parseCond(m), text: m });
  if ((m = line(/革命チェンジ[：:―－]\s*([^\n（(]+)/))) out.push({ k: "revchange", cond: parseCond(m), text: m });
  if ((m = t.match(/D・D・D\s*\[[^\]]*?\((\d+)\)\]/))) out.push({ k: "ddd", pay: +m[1] });
  if ((m = t.match(/キリフダッシュ＞?\s*\[[^\]]*?\((\d+)\)\]/))) out.push({ k: "kirifu", pay: +m[1] });
  if ((m = t.match(/J・O・E\s*(\d+)/))) out.push({ k: "joe", pay: Math.max(0, cost - +m[1]) });
  if (/^シンパシー[：:]/m.test(t)) out.push({ k: "sympathy" });
  if ((m = line(/G・ゼロ[：:―－]\s*([^\n]+)/))) out.push({ k: "gzero", text: m, need: +((m.match(/(\d+)(?:体|枚|つ)以上/) || [])[1] || 0) || 1 });
  if (/アビスラッシュ|ムゲンクライム|このクリーチャーを自分の墓地から召喚してもよい|墓地進化/.test(t)) out.push({ k: "fromGrave", pay: (m = t.match(/ムゲンクライム＞?\s*(\d+)/)) ? +m[1] : cost });
  if ((m = line(/(?:^|\n)(?:G-NEO進化|NEO進化|スター進化|進化)[：:]\s*([^\n（(]+)/))) out.push({ k: "evo", cond: parseCond(m), text: m });
  if ((m = t.match(/ニンジャ・ストライク\s*(\d+)/))) out.push({ k: "ninja", n: +m[1] });
  if ((m = t.match(/(?:ギャラクシールド|ビビッドロー)＞?\s*\[[^\]]*?\((\d+)\)\]/))) out.push({ k: "altpay", pay: +m[1] });
  if (/この(?:呪文|クリーチャー)を(?:自分の手札から、?)?コストを支払わずに(?:唱え|召喚し|バトルゾーンに出し)てもよい/.test(t) && !out.some((x) => x.k === "gzero")) out.push({ k: "freeSelf" });
  return out;
}
// このカードがほかのカードにしてあげられること（メクレイド・手札から踏み倒し・墓地から出す・山札から出す・墓地肥やし・軽減）
export function enablersOf(c) {
  const out = [];
  const t = plain(c);
  let m;
  for (m of t.matchAll(/(?:([^\s、。「」《》]{2,12}?)・)?メクレイド(\d+)/g)) out.push({ k: "meclaid", n: +m[2], race: m[1] && !/^[＞>]/.test(m[1]) ? m[1].replace(/^.*[、。]/, "") : "" });
  for (m of t.matchAll(/コスト(\d+)以下の([^。]{0,24}?)(クリーチャー|呪文|カード)を[^。]{0,30}?手札から[^。]{0,16}コストを支払わずに/g)) out.push({ k: "cheatHand", n: +m[1], cond: parseCond(m[2] + (m[3] === "クリーチャー" ? "" : "")), kind: m[3] });
  for (m of t.matchAll(/(?:^|[、。\n])([^、。\n]{0,30}?)クリーチャーを[^。]{0,16}?(?:自分の)?墓地から(?:バトルゾーンに)?出/g)) {
    const cd = parseCond(m[1]);
    out.push({ k: "reanim", n: cd.max != null ? cd.max : 99, cond: cd });
  }
  if (/山札(?:の上から|から)[^。]{0,50}?(?:コストを支払わずに|バトルゾーンに出)/.test(t) && !out.some((x) => x.k === "meclaid")) out.push({ k: "cheatDeck", n: +((t.match(/山札[^。]{0,40}?コスト(\d+)以下/) || [])[1] || 99) });
  if ((m = t.match(/山札の上から(\d+)枚を(?:[^。]{0,10})?墓地に置/))) out.push({ k: "mill", n: +m[1] });
  else if (/墓地に置いてもよい|自分の手札を[^。]{0,8}捨て/.test(t) && /山札|手札/.test(t)) out.push({ k: "mill", n: 1 });
  for (m of t.matchAll(/(?:自分の)?([^。]{0,20}?)(?:クリーチャー|呪文)?(?:を召喚する|を唱える)?[^。]{0,10}?(?:支払う)?コストを(\d+)少なく/g)) out.push({ k: "reduce", n: +m[2], cond: parseCond(m[1]) });
  return out;
}

const WIN = /ゲームに勝つ|勝利する|相手はゲームに負ける/;
const LOCK = /相手は[^。]{0,30}(?:できない|唱えられない|出せない)|相手の[^。]{0,30}コストを[^。]{0,6}多く|相手のクリーチャーは[^。]{0,20}攻撃できない/;
// カード1枚の情報（よく使うので覚えておく）
const infoCache = new WeakMap();
export function cardInfo(c) {
  if (!c) return null;
  if (infoCache.has(c)) return infoCache.get(c);
  const t = typeOf(c);
  const e = plain(c);
  const tg = cardTags(c);
  const cost = costOf(c);
  const creature = /クリーチャー/.test(t);
  const power = num(String(c.p || "").replace(/∞/, "999999")) || 0;
  const ab = (c.a || []).join("\n") + "\n" + e;
  const brk = /ワールド・ブレイカー/.test(ab) ? 99 : /Q・ブレイカー/.test(ab) ? 4 : /T・ブレイカー/.test(ab) ? 3 : /W・ブレイカー|パワード・ブレイカー/.test(ab) ? 2 : creature ? 1 : 0;
  const entries = entriesOf(c);
  const enablers = enablersOf(c);
  const roles = new Set();
  if (creature && cost <= 2 && !tg.trigger) roles.add("early");
  if (tg.boost) roles.add("boost");
  if (tg.draw || /山札(?:の中)?から[^。]{0,40}手札に加え/.test(e)) roles.add("draw");
  if (tg.removal) roles.add("removal");
  if (tg.handes) roles.add("handes");
  if (tg.trigger) roles.add("trigger");
  if (tg.blocker) roles.add("blocker");
  enablers.forEach((x) => roles.add(x.k === "reduce" ? "reduce" : x.k === "mill" ? "mill" : x.k === "reanim" ? "reanim" : "cheat"));
  if (LOCK.test(e)) roles.add("lock");
  if (WIN.test(e) || (creature && cost >= 6 && (brk >= 2 || power >= 9000)) || (brk >= 3 && cost >= 5)) roles.add("fin");
  if (cost <= 3 && (creature || tg.draw || tg.boost || tg.removal || tg.handes)) roles.add("low");
  if (/スピードアタッカー|マッハファイター/.test(ab) || entries.some((x) => ["invade", "revchange", "evo"].includes(x.k))) roles.add("speed");
  if (creature && cost <= 3 && (roles.has("boost") || roles.has("draw") || roles.has("reduce"))) roles.add("early");
  const info = {
    n: c.n,
    cost,
    civ: civsOf(c),
    races: racesOf(c),
    creature,
    spell: !creature && /呪文/.test(t),
    evo: /進化/.test(t),
    power,
    brk,
    roles,
    entries,
    enablers,
    main: cardZone(c) === "main",
    win: WIN.test(e),
    text: e,
  };
  infoCache.set(c, info);
  return info;
}
// 文の中で指定されている種族（全種族の一覧 races から、文に出てくるもの。長い名前を先に）
export function racesNamedIn(info, races) {
  const out = [];
  if (!info || !info.text) return out;
  let s = info.text;
  (races || [])
    .filter((r) => r && r.length >= 2)
    .sort((a, b) => b.length - a.length)
    .forEach((r) => {
      if (s.includes(r)) {
        out.push(r);
        s = s.split(r).join("■");
      }
    });
  return out;
}
// 文の中の《カード名》・「名前に《X》とある」
export function namesIn(info) {
  if (!info) return [];
  return [...new Set([...info.text.matchAll(/《([^》]+)》/g)].map((m) => m[1]))];
}

// a と b のつながり（0〜）と理由。a を軸として b を入れる理由を作る
// ctx：{ races（全種族）, named(a)（キャッシュ） }
export function linkOf(a, b, ctx = {}) {
  if (!a || !b || a.n === b.n) return { s: 0, why: [] };
  const why = [];
  let s = 0;
  // b が a の出し方の条件に合う（侵略・革命チェンジ・進化の元）
  a.entries.forEach((en) => {
    if (en.cond && condFits(en.cond, b) && b.cost < a.cost + 3) {
      const w = en.k === "evo" ? 1.2 : 2;
      s += w + (b.cost <= 3 ? 0.6 : 0);
      why.push(`${short(a.n)}の${ENTRY_LABEL[en.k]}（${en.text}）の元になる`);
    }
  });
  // b が a を出してあげられる（メクレイド・踏み倒し・墓地から）
  b.enablers.forEach((en) => {
    if (en.k === "meclaid" && a.creature && a.cost <= en.n && (!en.race || a.races.some((r) => r.includes(en.race)))) {
      s += 1.6;
      why.push(`${en.race ? en.race + "・" : ""}メクレイド${en.n}で${short(a.n)}を出せる`);
    }
    if ((en.k === "cheatHand" || en.k === "cheatDeck") && a.cost <= en.n && (!en.cond || en.cond.any || condFits(en.cond, a) || (en.kind === "呪文" && a.spell))) {
      s += 1.8;
      why.push(`${short(a.n)}をコストを払わずに出せる`);
    }
    if (en.k === "reanim" && a.creature && a.cost <= en.n && (!en.cond || en.cond.any || condFits(en.cond, a))) {
      s += 1.5;
      why.push(`墓地から${short(a.n)}を出せる`);
    }
    if (en.k === "reduce" && (en.cond.any || condFits(en.cond, a) || (en.cond.race.length && a.races.some((r) => en.cond.race.some((x) => r.includes(x)))))) {
      s += 0.9;
      why.push(`${short(a.n)}のコストを${en.n}減らす`);
    }
  });
  // a が b を出してあげられる（逆向き。弱め）
  a.enablers.forEach((en) => {
    if (en.k === "meclaid" && b.creature && b.cost <= en.n && (!en.race || b.races.some((r) => r.includes(en.race)))) {
      s += 1;
      why.push(`${short(a.n)}のメクレイドで出せる`);
    }
    if (en.k === "reduce" && (condFits(en.cond, b) || (en.cond.race.length && b.races.some((r) => en.cond.race.some((x) => r.includes(x)))))) {
      s += 0.6;
      why.push(`${short(a.n)}でコストが下がる`);
    }
  });
  // 文で指定された種族・名前
  const named = (ctx.namedRaces && ctx.namedRaces(a)) || [];
  const hitR = named.filter((r) => b.races.some((x) => x.includes(r)));
  if (hitR.length) {
    s += 1.2;
    why.push(`${short(a.n)}が指定する種族（${hitR[0]}）`);
  }
  const nm = namesIn(a);
  if (nm.some((x) => b.n.includes(x))) {
    s += 1.5;
    why.push(`${short(a.n)}の文に名前が出てくる`);
  }
  // 同じ種族（弱め）
  const same = a.races.filter((r) => b.races.includes(r) && !/^(?:クリーチャー)$/.test(r));
  if (same.length && !hitR.length) {
    s += 0.35;
    if (!why.length) why.push(`同じ種族（${same[0]}）`);
  }
  return { s, why };
}

// このデッキで実際に何ターン目に出せそうか（ざっくり。くわしくは buildSolo.js の一人回し）
// deckInfos：デッキのカードの info（重なりなし）、boost：マナ加速の枚数
export function landTurn(info, deckInfos = [], boost = 0) {
  const base = Math.max(1, info.cost - (boost >= 8 ? 2 : boost >= 4 ? 1 : 0));
  let best = { t: base, how: "手札から" };
  const others = deckInfos.filter((x) => x.n !== info.n);
  const take = (t, how) => {
    // 同じターンなら手札から以外（マナを残せる・出たターンに攻撃できる）を選ぶ
    if (t < best.t || (t === best.t && best.how === "手札から")) best = { t: Math.max(1, t), how };
  };
  info.entries.forEach((en) => {
    if ((en.k === "invade" || en.k === "revchange") && en.cond) {
      const src = others.filter((x) => condFits(en.cond, x));
      if (src.length) {
        const c0 = Math.min(...src.map((x) => (x.roles.has("speed") ? x.cost - 1 : x.cost)));
        take(c0 + 1, `${ENTRY_LABEL[en.k]}（${short(src.sort((p, q) => p.cost - q.cost)[0].n)}などから）`);
      }
    }
    if (en.k === "ddd" || en.k === "kirifu") take(Math.max(en.pay, 2) + 1, ENTRY_LABEL[en.k]);
    if (en.k === "joe" || en.k === "altpay") take(Math.max(1, en.pay), ENTRY_LABEL[en.k]);
    if (en.k === "sympathy") take(info.cost - 2, "シンパシー");
    if (en.k === "gzero") take(2 + Math.min(3, en.need), "G・ゼロ");
    if (en.k === "freeSelf") take(Math.min(base, 4), "条件で無料");
  });
  others.forEach((o) =>
    o.enablers.forEach((en) => {
      if (en.k === "meclaid" && info.creature && info.cost <= en.n && (!en.race || info.races.some((r) => r.includes(en.race)))) take(Math.max(o.cost, 2) + (o.roles.has("speed") ? 0 : 1), `メクレイド（${short(o.n)}）`);
      if ((en.k === "cheatHand" || en.k === "cheatDeck") && info.cost <= en.n && (!en.cond || en.cond.any || condFits(en.cond, info) || (en.kind === "呪文" && info.spell))) take(o.cost, `踏み倒し（${short(o.n)}）`);
      if (en.k === "reanim" && info.creature && info.cost <= en.n) {
        const mill = others.some((x) => x.roles.has("mill"));
        take(o.cost + (mill ? 1 : 2), `墓地から（${short(o.n)}）`);
      }
      if (en.k === "reduce" && (en.cond.any || condFits(en.cond, info))) take(Math.max(o.cost + 1, info.cost - en.n - 1), `軽減（${short(o.n)}）`);
    })
  );
  return best;
}
