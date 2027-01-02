// 全カード点検（2回目）担当 ga（12-24）：機械の照合では見つからなかった読み漏れを、文の型ごとに直す
//   normGA：能力の文を、決まった形のものだけ印（【GA:…】）に書きかえる（effects.js の cleanText0）
//   sentGA：印や決まった文 → 手順（effects.js の parseSentenceX）
import { parseFilter } from "../effects.js";
const opt = (text, steps) => ({ text, steps });
const modes = (text, options) => ({ k: "modes", n: 1, rep: false, text, options });
const ogr = (o) => ({ k: "oact", who: "me", zone: "grave", n: 1, upTo: false, may: false, f: {}, tapf: null, cond: "相手の墓地のカード", ...o });

export function normGA(t0) {
  let t = t0;
  // 「いずれかのプレイヤーの墓地から〜」：前は自分の墓地だけだった
  t = t.replace(/いずれかのプレイヤーの墓地から呪文を1枚、コストを支払わずに唱えてもよい。そうした場合、その後、その呪文を持ち主の墓地に置く。/g, "【GA:ANYCAST::】。"); // 亜空艦 ダイスーシドラ
  t = t.replace(/コスト(\d+)以下の呪文を1枚、いずれかのプレイヤーの墓地からコストを支払わずに唱える。それを唱えた後、墓地のかわりに持ち主の山札の下に置く。/g, "【GA:ANYCAST:$1:bot】。"); // 裏魔導書グリモア-I章
  t = t.replace(/カードを1枚、いずれかのプレイヤーの墓地から選び、持ち主の山札の一番上か一番下に置いてもよい。/g, "【GA:ANYTB:】。"); // 悪臭怪人ゴキーン
  t = t.replace(/いずれかのプレイヤーの墓地から呪文を1枚選び、持ち主の山札の一番上か一番下に置いてもよい。/g, "【GA:ANYTB:呪文】。"); // 黒神龍アンヤク・アンヤト
  t = t.replace(/いずれかのプレイヤーの墓地から、すべてのカードを持ち主の山札に加えてシャッフルする。/g, "【GA:ANYSHUF】。"); // 流離の頭目 鬼流院 刃
  t = t.replace(/いずれかのプレイヤーの墓地からカードを(\d+)枚選び、そのプレイヤーはそれらを好きな順序で山札の下に置く。/g, "【GA:ANYBOT:$1】。"); // 芸魔獅子 レオジンロ
  t = t.replace(/(?<=。|、)そのうちの1枚ずつ、マナゾーン、墓地、山札の下に置く。/g, "その中から1枚をマナゾーンに置き、残りを1枚ずつ、墓地と山札の下に置く。"); // 死神信徒バーロウ・ビリーバー（前は1枚を山札の下に置くだけだった）
  t = t.replace(/((?:各)?相手は)自身のクリーチャーを(\d+)体と自身の手札を(\d+)枚選び、シールド化する。/g, "$1自身のクリーチャーを$2体選び、シールド化する。$1自身の手札を$3枚選び、シールド化する。"); // 「祝福」の頂天 ウェディング（前は手札だけ）
  t = t.replace(/(このクリーチャーが出た時)または(自分のターンの終わりに、カードを1枚引いてもよい。その後、自分の手札を1枚、表向きでこのクリーチャーの下に置いてもよい。)/g, "$2\n$1、カードを1枚引いてもよい。その後、自分の手札を1枚、表向きでこのクリーチャーの下に置いてもよい。"); // ～邪眼帝 PARTⅡ～（ターンの終わりが抜けていた）
  t = t.replace(/このクリーチャーが出た時、またはクリーチャーが攻撃する時、([^\n]+)/g, "このクリーチャーが出た時、$1\nクリーチャーが攻撃する時、$1"); // 芸魔香車 マンカラダイル（攻撃する時が抜けていた）
  t = t.replace(/自分のマナゾーンにあるカードを(\d+)枚墓地に置く。/g, "カードを$1枚、自分のマナゾーンから墓地に置く。"); // 大感動！ディス・イズ・大横綱（前は自分のバトルゾーンから選んでいた）
  // 「〜してもよい。そうしたら、A。その後、B」：しなかった時は B もしない（公式Q&A 42366）。B の文に印を付けて、もとの「してもよい」を見る（ifRoot）
  t = t.replace(/(もよい。そうし(?:たら|た場合)、[^。\n]*。)(その後、(?:自分の山札の上から2枚をマナゾーンに置く|相手のクリーチャーを1体選んで破壊する|相手は自身の手札を1枚選び、捨てる|相手は自身のクリーチャー1体を破壊する|コスト9以下のカードを1枚、自分の手札からコストを支払わずに実行してもよい|相手のパワー11000以下のクリーチャー1体を破壊する)。)/g, "$1【GAR】$2");
  t = t.replace(/キッカー\[火\]\n【OD:】/g, "【GA:KICK:火:9】。そうしたら、"); // ウルザの激怒（このカードだけ。数字は前の整理で消えている）：追加の支払いができず、OD能力が使えなかった
  // 「水のクリーチャー1体または水のタマシード1枚につき」：クリーチャーしか数えていなかった（ギュウジン丸の海幻・式神デイズ）
  t = t.replace(/自分の([光水闇火]|自然)のクリーチャー1体または\1のタマシード1枚につき、(?=カードを1枚引い|自分の山札の上から1枚目を)/g, "自分の$1のクリーチャーまたは$1のタマシード1つにつき、");
  t = t.replace(/(相手は自身の手札を\d+枚選んで捨てる。)相手がそうしなければ、/g, "$1そうしなければ、"); // トゥリナーツァッチ：いつも引けた（公式Q&A 41167・41168）
  t = t.replace(/相手は自身の山札の上から1枚目を見せ、その後、山札の一番下に置く。そのカードがコスト(\d+)以上なら、/g, "【OTOP1B】。そのカードがコスト$1以上なら、"); // 奇天烈 ベガス
  t = t.replace(/相手は自身の山札の上から1枚目を墓地に置く。それがコスト(\d+)以上なら、([^。\n]+。)(?:それが)?コスト(\d+)以下なら、([^。\n]+。)/g, "【OTOP1G】。それがコスト$3以下なら、$4それがコスト$1以上なら、$2"); // 天気君（先に「以下」を見る：どちらか一方しか当てはまらない）
  t = t.replace(/自分のシールドをすべて墓地に置く。このようにして墓地に置いたシールド1枚につき、相手は自身のクリーチャーを1体選んで破壊し、それができない場合、このクリーチャーは相手のシールドを1枚ブレイクする。/g, "自分のシールドをすべて墓地に置く。【GA:GIGAJA】。");
  if (/^\s*(?:S・トリガー[^\n]*\n\s*)?自分のターンの終わりに、バトルゾーンにある自分のクリーチャーを2体まで、アンタップする。\s*$/.test(t)) t = t.replace("自分のターンの終わりに、バトルゾーンにある自分の", "このターンの終わりに、自分の"); // ダブル・ディフェンス（すぐにアンタップしていた）
  t = t.replace(/自分の手札またはマナゾーンから無色でない、コスト(\d+)以下のツインパクト・呪文1枚をコストを支払わずに唱える。/g, "無色ではないコスト$1以下のツインパクトの呪文を1枚、自分の手札またはマナゾーンからコストを支払わずに唱える。"); // スペクトラム・サイン（コストの上限がなく5枚まで選べた）
  t = t.replace(/(もよい。そうし(?:たら|た場合)、[^。\n]*。[^。\n]*。)(その後、進化ではないクリーチャーを1体、自分の墓地から出す。)/g, "$1【GAR】$2"); // 超神星DOOM・ドラゲリオン
  return t;
}

// 「そうしたら」のもとになった「〜してもよい」（ifPrev でない、いちばん近い選べる手順）をしなかったか（SoloPlay の advance）
export function rootSkipGA(steps, i) {
  for (let j = i - 1; j >= 0; j--) if (steps[j] && (steps[j].may || steps[j].upTo) && !steps[j].ifPrev && !steps[j].ifRoot) return !!steps[j].skipped;
  return false;
}

// 「プレイヤーを1人選ぶ（選んでもよい）。そのプレイヤーは、自身の墓地をシャッフルし、山札の下に置く」（パーリ騎士の心絵・バース＝ターブ など）
//   選ばなかった時は何もしない（前は自分の墓地を戻していた）。相手を選んだ時は、相手の画面で自動で処理する（前は「相手のプレイヤーとして：〜」と手作業を頼んでいた）
//   → 変えた手順の並び（変えるものがなければ null）。SoloPlay の advance から
export function plOppGA(steps, i, pl, vs) {
  const x = steps[i];
  if (!x || x.skipped || !/^(?:plall|reshuffle)$/.test(x.k)) return null;
  let j = i - 1;
  while (j >= 0 && steps[j].k !== "plsel") j--;
  if (j < 0) return null;
  let e = i + 1;
  while (e < steps.length && /^(?:plall|shuffle)$/.test(steps[e].k) && !steps[e].skipped) e++;
  if (steps[j].skipped) return steps.map((y, k) => (k >= i && k < e ? { ...y, skipped: true } : y));
  if (pl === "opp" && !vs && steps.slice(i, e).some((y) => y.k === "shuffle")) return steps.map((y, k) => (k >= i && k < e && y.k === "shuffle" ? { ...y, skipped: true } : y)); // 12-28：一人回しで相手を選んだ時に、自分の山札をシャッフルしていた
  if (pl !== "opp" || !vs) return null;
  const st = steps.slice(i, e).map(({ g, ig, src, ifPrev, ...y }) => y); // eslint-disable-line no-unused-vars
  return [...steps.slice(0, i), { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", text: `相手のプレイヤーが：${x.text || "自身の墓地のカードを山札に加える"}`, steps: st, ...(x.ig != null ? { ig: x.ig } : {}), ...(x.src != null ? { src: x.src } : {}) }, ...steps.slice(e)];
}

// 「このクリーチャー（タマシード）から進化できる（コストN以下の）クリーチャーを〜この上に置いてもよい」：NEOクリーチャーも選べ、進化元に合わないものは選べない（evoOk は resolveDyn が見る）
const evoOkGA = (s, steps) => steps.map((x) => {
  if (x.k === "modes" && Array.isArray(x.options)) return { ...x, options: x.options.map((o) => ({ ...o, steps: evoOkGA(s, o.steps || []) })) };
  if (x.k !== "pick" || !(x.evoOnSrc || x.evoOnThat)) return x;
  const f = x.f || {};
  const wide = /から進化できる、?(?:コスト\d+以下の)?クリーチャー/.test(s) && f.type === "進化";
  if (!wide) return { ...x, evoOk: true };
  const { type, evo, ...rest } = f; // eslint-disable-line no-unused-vars
  return { ...x, evoOk: true, f: { ...rest, any: [{ type: "進化" }, { type: "クリーチャー", word: "NEO" }] }, cond: String(x.cond || "").replace(/進化クリーチャー/, "進化クリーチャー（NEOもよい）") };
});
// 候補のうち、base の上に進化できるもの（info＝effects.js の evoInfo、match＝evoMatch）
export const evoOkIds = (ids, cards, base, evoInfo, evoMatch, canMeet) => ids.filter((id) => {
  const c = cards[id] && cards[id].c;
  const info = c && evoInfo(c);
  return !!info && (info.froms || [info.from]).includes("battle") && (info.n > 1 || info.many ? (canMeet ? canMeet(info, id) : info.many) : true) && evoMatch(info, base);
});

// 「相手のパワー3000以下のクリーチャーをすべて破壊する。こうして破壊したクリーチャー1体につき、カードを1枚引く」：
//   数えるのは動かした自分のカードだけだったので、相手のカードを動かした後はいつも0だった → 直前の手順を見て印を付ける（SoloPlay の perCount が oppSel・oHandN を数える）
//   opp＝動かした相手のカード、oppHand＝相手が捨てた手札の枚数、mine＝自分のカードも数える（「各プレイヤーは〜」「クリーチャーをすべて〜」）
export function movedOppGA(steps) {
  if (!Array.isArray(steps)) return steps;
  const out = steps.map((x) => (x && x.k === "modes" && Array.isArray(x.options) ? { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: movedOppGA(o.steps) } : o)) } : x));
  for (let i = 0; i + 1 < out.length; i++) { // 「（お互いの）〜をすべて破壊してもよい」：自分の分と相手の分を別々に聞いていた → 1回だけ選ぶ（禁断竜王 Vol-Val-8・スター・イン・ザ・ラブ・シス＝魔＝シャル）
    const p = out[i], q = out[i + 1];
    if (p && q && p.k === "all" && p.both && p.may && q.k === "oact" && q.who === "all" && q.may && q.zone === p.from) {
      const { may: m1, ...p1 } = p; // eslint-disable-line no-unused-vars
      out.splice(i, 2, { k: "modes", n: 1, rep: false, may: true, text: `${p.cond || "カード"}（お互い）をすべて${p.to === "mana" ? "マナゾーンに置く" : "破壊する"}（しなくてもよい）`, options: [{ text: `すべて${p.to === "mana" ? "マナゾーンに置く" : "破壊する"}`, steps: [{ ...p1, may: false }, { ...q, may: false, ...(q.to === "mana" && p.tap ? { tap: true } : {}) }] }], ...(p.ig != null ? { ig: p.ig } : {}), ...(p.og != null ? { og: p.og } : {}), ...(p.ifPrev ? { ifPrev: true } : {}) });
    }
  }
  const prevOf = (i) => { let j = i - 1; while (j >= 0 && out[j] && /^(?:if|note|ask)$/.test(out[j].k)) j--; return j; };
  return out.map((x, i) => {
    if (i && x && x.k === "oact" && x.who === "all" && x.zone === "battle" && x.to === "mana" && !x.tap && out[i - 1].k === "all" && out[i - 1].both && out[i - 1].to === "mana" && out[i - 1].tap) return { ...x, tap: true }; // シス＝魔＝シャル・ハーメルン・ハーモニー：相手の分もタップして置く
    if (x && x.k === "pick" && x.from === "battle" && x.to === "tap" && x.may && x.tapf === "untapped" && x.n === 1 && !/アンタップ|タップして|タップされ/.test(x.cond || "") && steps[i + 1] && steps[i + 1].k === "grant" && steps[i + 1].target === "last" && !steps[i + 1].ifPrev) return { ...x, tapf: null }; // Q&A 48948：完全熱血革命「1体タップしてもよい。…そのクリーチャーのパワーを+4000」（「そうしたら」がない）は、もうタップしているクリーチャーも選べる
    if (x && x.k === "pick" && x.from === "battle" && x.to === "tap" && x.may && !x.either && !x.tapf && (x.n === 99 || (steps[i + 1] && steps[i + 1].ifPrev))) return { ...x, tapf: "untapped" }; // 「自分のクリーチャーを1体タップしてもよい。そうしたら」：もうタップしているカードは代価にできない（カラカラ・警・ルピア ほか）
    if (x && x.k === "if" && x.c && x.c.ref === "it" && /^\d枚とも/.test(x.c.w || "")) return { ...x, c: { lookAll: x.c.w.replace(/^\d枚とも/, "").replace(/・カード$/, ""), mv: true, ...(/^こうして表向きに/.test(x.text || "") ? { both: true } : {}), ...(x.c.neg ? { neg: true } : {}) } }; // 「2枚ともアビスなら」：最初の1枚しか見ていなかった（カンフーパンヤオ カツドン・カーペット＝ガペット・爆熱DX バトライ武神）
    if (x && x.k === "if" && x.c && x.c.ref === "it" && !/^(?:見せた|リンク|でき)/.test(x.text || "") && !/^(?:でき|リンク)/.test(x.c.w || "")) { // 「相手のクリーチャーを1体選び…。それが多色クリーチャーなら」：自分が動かしたカードを見ていた（なければいつも満たす扱い）→ 選んだ（捨てさせた）相手のカードを見る
      const q = out[prevOf(i)] || out[i - 1];
      const op = [...out.slice(0, i)].reverse().find((y) => y && !/^(?:if|note|ask)$/.test(y.k) && y.ig == null);
      const p0 = q && q.k === "oact" && !q.special ? q : op && op.k === "oact" && op.look && op.zone === "deck" ? op : null;
      if (p0 && p0.zone === "hand" && p0.to === "grave") return { ...x, c: { gaOpp: x.c.w, h2: true, ...(x.c.neg ? { neg: true } : {}) }, h2: "ask" };
      if (p0 && p0.who === "me" && (p0.zone === "battle" || (p0.zone === "deck" && p0.look))) return { ...x, c: { gaOpp: x.c.w, ...(p0.zone === "deck" ? { gz: "deck" } : {}), ...(x.c.neg ? { neg: true } : {}) } };
    }
    const key = x && x.per && x.per.moved ? "per" : x && x.dynN && x.dynN.moved ? "dynN" : null;
    if (!key || x.k === "pick") return x;
    const j = prevOf(i), p = out[j];
    if (!p || p.k !== "oact" || p.special) return x;
    const q = out[prevOf(j)];
    if (p.zone === "battle" && /^(?:grave|hand|mana|shield|deck|hyper)$/.test(p.to || "")) return { ...x, [key]: { ...x[key], opp: true, ...(q && q.k === "all" && q.both ? { mine: true } : {}) } };
    if (p.zone === "hand" && p.to === "grave" && p.who !== "me") return { ...x, [key]: { ...x[key], oppHand: true, ...(/^相手も同じく/.test(p.text || "") ? { mine: true } : {}) } };
    return x;
  });
}
// 途中の文に条件がある時も同じ：「〜をマナゾーンに置く。それが〜なら、A。その後、B」（公式Q&A 47050 叡光の精霊アレックス・46246 爆裂英雄 A・R・T）
export function gateMidGA(text, steps) {
  if (!Array.isArray(steps)) return steps;
  const i = steps.findIndex((x) => x && x.k === "if" && x.g != null), l = String(text || "").split("。").map((x) => x.trim()).filter(Boolean), k = l.length - 2;
  if (i < 1 || k < 1 || steps.filter((x) => x && (x.k === "if" || x.k === "ask")).length > 1 || !/^その後、(?!.*(?:残り|見せた|表向き|シャッフル|(?:あれば|なければ|なら|いれば|ければ)、))/.test(l[k + 1]) || !/^(?:それが|このターン、)[^、。]{2,40}(?:なら|であれば|いれば)、/.test(l[k])) return steps;
  return steps.map((x, j) => (j <= i || !x || x.ig != null || x.og != null || x.elsePrev || x.k === "rest" || x.k === "shuffle" ? x : { ...x, ig: steps[i].g }));
}
// 「〜した時、（条件）があれば、A。その後、B」：条件を満たさなければ B もしない（公式Q&A 39794・31547・39160）。前は A だけに条件がかかっていた
//   text はきっかけの後の文。別の条件や「そうでなければ」が後の文にあるもの、《燃えるデット・ソード》（公式Q&A 31537：3枚引くのは条件を見ない）はそのまま
export function gateAllGA(text, steps) {
  steps = gateMidGA(text, steps);
  if (!Array.isArray(steps) || steps.length < 3 || !steps[0] || steps[0].k !== "if" || steps[0].g == null || (steps[0].c && steps[0].c.atkTgt)) return steps;
  const t = String(text || "").trim();
  if (/\n|[▶►]|そうでなければ|それ以外|そうしなければ|かわりに/.test(t) || !/^(?:[^:：。、]{1,14}[:：−—―-]\s*)?[^。、]{3,80}?(?:あれば|なければ|なら|いれば|ければ)、/.test(t)) return steps;
  if (/山札の下に置く。その後、自分はカードを3枚引く/.test(t)) return steps;
  const rest = t.split("。").slice(1).map((x) => x.trim()).filter(Boolean);
  if (!rest.length || rest.some((x) => /^(?!それ|その|こうして|そう|この)[^、]*(?:あれば|なければ|なら|いれば|ければ)、/.test(x))) return steps;
  const g = steps[0].g;
  return steps.map((x, i) => (!i || !x || x.ig != null || x.og != null || x.elsePrev ? x : { ...x, ig: g }));
}
// 条件「それが〜なら」（相手のカード）：c.gaOpp。cur＝いまの効果（oppSel・h2）、match(文, カード) → 真偽。相手のカードがなければ満たさない
export function condOppGA(c, cur, oppCard, match) {
  const h = cur && cur.h2;
  const ns = c.h2 ? (h && h.name ? String(h.name).split("》《") : []) : (cur && cur.oppSel) || [];
  if (!ns.length) return false;
  const cd = oppCard(ns[0]);
  if (!cd) return true;
  const z = c.h2 ? "hand" : c.gz; // 2027-01-02：捨てたカード・山札のカードのツインパクトは両方の面で見る
  return c.neg ? !match(c.gaOpp, cd, z) : match(c.gaOpp, cd, z);
}
// 「相手は自身の手札を2枚選んで捨てる。そうしなければ、〜」：相手がその数だけできなければ、1つもせずに「そうしなければ」へ（公式Q&A 41168）
//   handN・battle：相手の手札の枚数・バトルゾーン（分からなければ null）。次の手順が「そうしなければ」でなければ見ない
export function oppCannotGA(steps, i, handN, battle, fit) {
  const x = steps[i];
  if (!x || x.k !== "oact" || x.who !== "opp" || x.special || x.may || x.upTo || x.dynN) return false;
  if (!steps.slice(i + 1, i + 2).some((y) => y && y.elsePrev)) return false;
  if (x.zone === "hand") return handN != null && handN < (x.n || 1);
  if (x.zone === "battle") return Array.isArray(battle) && battle.filter(fit).length < (x.n || 1);
  return false;
}
// 「（どちらの）クリーチャーをN体まで選ぶ」：相手のクリーチャーを選んだ後、残りの数を自分のクリーチャーから選べるように2つに分ける（前は片方の側からしか選べなかった）
//   opp は「相手のクリーチャーから選ぶ」の手順（oact）
export function eitherSplitGA(x, opp) {
  if (!(x.n > 1) || x.n >= 99) return [opp];
  const { either, ...own } = x; // eslint-disable-line no-unused-vars
  return [{ ...opp, upTo: true }, { ...own, eitherRest: x.n }];
}
// 2つに分けた後ろの手順（自分のクリーチャーから残りを選ぶ）：残りの数。0 ならこの手順はいらない
export function eitherRestGA(steps, i, oppSel) {
  const p = steps[i - 1];
  if (!p || (p.k !== "oact" && p.k !== "oppwait")) return 0; // 12-26：対戦では、相手の処理を待つ手順（oppwait）に置きかわっている。前は残りの数を自分のクリーチャーから選べなかった（Q&A 42962 ノチェス）
  return Math.max(0, steps[i].eitherRest - (p.skipped ? 0 : (oppSel || []).length));
}
export function movedCountGA(p, own, oppNames, oHandN, fit, oppCard) {
  if (!p.opp && !p.oppHand) return own;
  return (p.mine ? own : 0) + (p.opp ? (oppNames || []).filter((n) => { const c = oppCard(n); return c && fit(c); }).length : 0) + (p.oppHand ? oHandN || 0 : 0);
}

// 読んだ手順に、落ちていた印を足す（parseSentence の最後）
export function postGA(s0, steps, ctx) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  const s = String(s0 || "");
  if (/マナゾーンにあるカード[とを]同じ文明を持つ/.test(s)) steps = steps.map((x) => (x.k === "pick" && x.from === "hyper" && x.f && !x.f.civMana ? { ...x, f: { ...x.f, civMana: true } } : x)); // モルトLEGEND など：マナゾーンにない文明のウエポンも出せた
  { // 「残りを1枚ずつ、マナゾーン、墓地、このクリーチャーの下に置く」：最後の場所にまとめて置いていた（クエーサー・ラブエクスパンジョン、BEN-K1000、電脳の女王 アリス）
    const m = s.match(/残りを1枚ずつ、?([^。]+?)に置く/), i = steps.findIndex((x) => x.k === "rest");
    if (m && i >= 0 && !steps[i].markCost) {
      const ZG = { マナゾーン: ["mana"], 墓地: ["grave"], 手札: ["hand"], 山札の上: ["deck"], 山札の下: ["deck", true] };
      const ps = m[1].split(/、|と/).map((x) => x.trim()).filter(Boolean);
      if (ps.length > 1 && ps.slice(0, -1).every((p) => ZG[p])) steps = [...steps.slice(0, i), ...ps.slice(0, -1).map((p) => ({ k: "pick", from: "look", n: 1, upTo: false, may: false, to: ZG[p][0], bottom: !!ZG[p][1], tap: false, f: {}, cond: `${p}に置くカード（残りは${ps[ps.length - 1]}）` })), ...steps.slice(i)];
    }
  }
  if (/^それが呪文なら、自分はコストを支払わずに唱えてもよい/.test(s) && steps.length === 1 && steps[0].k === "pick" && steps[0].from === "look") steps = [{ k: "fxc7", op: "ocastg", n: 1, selOnly: true, text: "超次元ゾーンに置いた相手のカードが呪文なら、コストを支払わずに唱えてもよい" }, { k: "fxc7", op: "gaHyGrave", text: "唱えた呪文を持ち主の墓地に置く" }]; // 模倣の炎 ボルメテウス・エコー（前は見ている自分のカードから選ぼうとして何も出なかった）
  if (/(?:このクリーチャー|このタマシード|そのタマシード)から進化できる/.test(s)) steps = evoOkGA(s, steps);
  if (/1枚目を見て、手札、マナゾーン、墓地のいずれかに置く/.test(s)) steps = steps.map((x) => (x.k === "pick" && x.from === "look" && x.alt === "mana" && !x.may ? { ...x, may: true, cond: "カード（手札かマナゾーンに置く。選ばなければ墓地に置く）" } : x)); // A・A・A：墓地に置けなかった
  if (/^そのクリーチャー側のコストが自分の最大マナ以下なら/.test(s)) steps = steps.map((x) => (x.k === "ask" ? { ...x, k: "if", c: { gaFace: true } } : x)); // スペクトラム・サイン
  steps = steps.map((x) => (x.k === "pick" && x.cond === "出したクリーチャーにリンクして出すゴッド（好きな数）" ? { ...x, f: { loose: true }, cond: "そのゴッドにリンクできるゴッド・クリーチャー" } : x)); // ヨミとイズモの計画：リンクできないゴッドも選べた
  if (/^各プレイヤーは、「ウェーブストライカー」を持つクリーチャー、サバイバー、ダイナモをすべて/.test(s)) { // 漂流大陸の復活：「ウェーブストライカー」はクリーチャーだけの条件（サバイバー・ダイナモにも求めていた）
    const F1 = { anyF: [{ type: "クリーチャー", kw: "ウェーブストライカー" }, { word: "サバイバー" }, { word: "ダイナモ" }] };
    const g = (y) => (y.k === "all" && y.from === "grave" ? { ...y, f: F1 } : Array.isArray(y.steps) ? { ...y, steps: y.steps.map(g) } : y);
    steps = steps.map(g);
  }
  if (/そのクリーチャーは「スピードアタッカー」を得、可能なら攻撃し、その攻撃の後、そのクリーチャーを破壊する/.test(s) && steps.length === 1 && steps[0].k === "grant") steps = [ // ボルシャック・クリスド：「可能なら攻撃」「攻撃の後、破壊」が抜けていた
    { ...steps[0], text: "このターン、「スピードアタッカー」を得る" }, { ...steps[0], kws: [], text: "可能なら攻撃する（このターン）" }, { k: "afteratk", target: "last", to: "grave", text: "このターン、その攻撃の後、そのクリーチャーを破壊する" }];
  if (/それぞれのマナゾーンにタップして置く/.test(s)) steps = steps.map((x) => (x.k === "oact" && x.to === "mana" && !x.tap ? { ...x, tap: true } : x)); // 特級チューシ・シャオ・ハン：相手の分がアンタップで置かれていた
  const dn = /名前が異なる|異なる名前|名前の異なる/;
  steps = steps.map((x) => (x.k === "pick" && (dn.test(s) || dn.test(x.cond || "")) && (x.n > 1 || x.dynN) && !x.difName && !(x.f && x.f.difName) && !x.onlyMoved ? { ...x, difName: true } : x)); // 最高にして彩光なる再興・アセビ＝アンドロメダ
  if (/山札の上から\d+枚まで、?(?:タップして|裏向きで)/.test(s)) steps = steps.map((x) => (x.k === "top" && !x.upTo ? { ...x, upTo: true } : x)); // 野生への回帰：「3枚まで」
  if (/選んだクリーチャー以下のコスト/.test(s)) { // 機怪人形ガチャック2：選んだのは相手のクリーチャー（自分が動かしたカードのコストを見て0になっていた）
    const ls = ((ctx && ctx.steps) || []).filter((x) => x && !/^(?:if|note)$/.test(x.k)).slice(-1)[0];
    if (ls && ls.k === "oact" && ls.zone === "battle") steps = steps.map((x) => (x.f && x.f.dyn && Array.isArray(x.f.dyn.cnt) && x.f.dyn.cnt[0] === "movedCost" ? { ...x, f: { ...x.f, dyn: { ...x.f.dyn, cnt: { qa4: "oCost" } } } } : x));
  }
  if (/手札(?:を|をすべて)?[^。]{0,8}裏向き(?:にして|で)マナゾーンに置/.test(s)) { // 蠅の王 クリス＝タブラ＝ラーサ・策士のシダン ニャハン（表向きで置いていた）
    const dn1 = (y) => (y.to === "mana" && y.from === "hand" ? { ...y, down: true } : y.k === "oact" && Array.isArray(y.steps) ? { ...y, steps: y.steps.map(dn1) } : y);
    steps = steps.map(dn1);
  }
  if (/表向きにし、手札またはマナゾーンに置く/.test(s)) steps = steps.map((x) => (x.k === "pick" && x.from === "look" && x.to === "mana" && !x.alt ? { ...x, to: "hand", alt: "mana" } : x)); // 鬼退治の心絵（手札に加えられなかった）
  steps = steps.map((x) => (x.k === "pick" && x.f && x.f.civ && Array.isArray(x.f.any) && x.f.any.some((y) => y.word === "無色") && /[光水闇火自然]または無色の/.test(x.cond || "") ? { ...x, f: (({ civ, any, ...r }) => ({ anyF: [{ ...r, type: "クリーチャー", civ }, { ...r, type: "クリーチャー", word: "無色" }] }))(x.f) } : x)); // ライオネル・ゲート（無色のクリーチャーが選べなかった）
  if (/「[^」]+」を持つクリーチャー(?:と|または)呪文/.test(s)) steps = steps.map((x) => (x.f && x.f.kw && Array.isArray(x.f.any) && x.f.any.some((y) => y.type === "呪文") ? { ...x, f: { anyF: x.f.any.map((y) => (y.type === "呪文" ? y : { ...y, kw: x.f.kw })) } } : x)); // オブリビオン（呪文にも「ブロッカー」を求めていた）
  return steps;
}

export function sentGA(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  if ((m = s.match(/^(?:その後、)?【GA:([A-Z0-9]+)(?::([^】]*))?】$/))) {
    const a = (m[2] || "").split(":");
    switch (m[1]) {
      case "KICK": return [{ k: "pick", from: "mana", n: +a[1], upTo: false, may: true, exact: true, to: "tap", f: {}, tapf: "untapped", kick: true, cond: `キッカー[${a[0]}(${a[1]})]を支払うマナ（${a[0]}を1枚以上ふくむ。支払ったら、続くOD能力も使う）` }];
      case "GIGAJA": return [{ k: "fxc7", op: "gaGigaja", text: "墓地に置いたシールド1枚につき、相手は自身のクリーチャーを1体選んで破壊する（できない分は相手のシールドをブレイク）" }];
      case "ANYCAST": {
        const w = `${a[0] ? `コスト${a[0]}以下の` : ""}呪文`, bot = a[1] === "bot";
        const f = { ...(a[0] ? { max: +a[0] } : {}), type: "呪文" };
        return [modes("どちらの墓地の呪文を唱えるか", [
          opt("自分の墓地から唱える", [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, ...(bot ? { must: true } : {}), to: "cast", bottom: false, tap: false, f, cond: w }, ...(bot ? [{ k: "spellto", to: "deck", bottom: true, target: "it", may: false, text: "それを唱えた後、墓地のかわりに山札の下に置く" }] : [{ k: "spellto", to: "grave", bottom: false, target: "it", now: true, ifPrev: true, may: false, text: "唱えた呪文を墓地に置く" }])]),
          opt("相手の墓地から唱える", [{ k: "fxc7", op: "ocastg", n: 1, ...(bot ? { bot: true, must: true } : {}), ...(a[0] ? { kmax: +a[0] } : {}), text: `相手の墓地にある${w}を1枚、コストを支払わずに唱える（その後、持ち主の${bot ? "山札の下" : "墓地"}へ）` }]),
          opt("唱えない", []),
        ])].map((y) => (bot ? { ...y, anyc: { f, kmax: a[0] ? +a[0] : null } } : y)); // 12-25 anyc：グリモア-I章は「唱えてもよい」と書いていないので、唱えられる呪文がどちらかの墓地にあれば唱える（SoloPlay で選べる物だけにする）
      }
      case "ANYTB": {
        const w = a[0] || "カード", f = a[0] ? { type: a[0] } : {};
        const mine = (bottom) => [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "deck", bottom, tap: false, f, cond: w }];
        const his = (bottom) => [ogr({ to: "deck", bottom, may: true, f, cond: `相手の墓地の${w}`, text: `相手の墓地の${w}を1枚選び、相手の山札の一番${bottom ? "下" : "上"}に置く` })];
        return [modes(`どちらの墓地の${w}を、山札のどこに置くか`, [
          opt(`自分の墓地の${w}を、山札の一番上に置く`, mine(false)), opt(`自分の墓地の${w}を、山札の一番下に置く`, mine(true)),
          opt(`相手の墓地の${w}を、相手の山札の一番上に置く`, his(false)), opt(`相手の墓地の${w}を、相手の山札の一番下に置く`, his(true)),
          opt("置かない", []),
        ])];
      }
      case "ANYSHUF":
        return [modes("どちらの墓地のカードを、すべて山札に加えてシャッフルするか", [
          opt("自分の墓地", [{ k: "all", from: "grave", to: "deck", f: {}, cond: "墓地のカード", may: false }, { k: "shuffle" }]),
          opt("相手の墓地", [ogr({ who: "all", n: 99, to: "deck", shuf: true, text: "相手の墓地のカードをすべて、相手の山札に加えてシャッフルする" })]),
        ])];
      case "ANYBOT":
        return [{ ...modes("どちらの墓地から選ぶか", [
          opt("自分の墓地", [{ k: "pick", from: "grave", n: +a[0], upTo: false, may: false, to: "deck", bottom: true, tap: false, f: {}, cond: "山札の下に置くカード" }]),
          opt("相手の墓地", [ogr({ n: +a[0], to: "deck", bottom: true, text: `相手の墓地のカードを${a[0]}枚選び、相手の山札の下に置く` })]),
        ]), gzOnly: 1 }];
      default:
        return null;
    }
  }
  // 「〜を1枚、自分の墓地から、自分の、NEOクリーチャーまたは進化クリーチャーの下に置く」（ピットアウト・時空の庭園）：前はこのカード自身の下に置こうとしていた
  if ((m = s.match(/^(?:その後、)?([^。、]+?)を1(?:枚|体)、自分の(墓地|マナゾーン|手札)から、?自分の、?(進化クリーチャー|NEOクリーチャーまたは進化クリーチャー|NEOクリーチャー)(?:1体)?の下に置(く|いてもよい)$/))) {
    const may = m[4] !== "く", from = { 墓地: "grave", マナゾーン: "mana", 手札: "hand" }[m[2]], w = m[1];
    const any = [...(/進化/.test(m[3]) ? [{ type: "進化" }] : []), ...(/NEO/.test(m[3]) ? [{ word: "NEO" }] : [])];
    return [
      { k: "pick", from: "battle", n: 1, upTo: false, may, to: "sel", f: { type: "クリーチャー", any }, cond: `下にカードを置く${m[3]}` },
      { k: "pick", from, n: 1, upTo: false, may, ifPrev: true, to: "under", hostMoved: true, f: w === "カード" ? {} : parseFilter(w), cond: w },
    ];
  }
  // クック・驚・ブルッチ：「（次に召喚した）そのクリーチャーが出た時、このターン、そのクリーチャーに「スピードアタッカー」を与える」（スクランブル・チャージャーと同じ手順）
  if (/^そのクリーチャーが出た時、このターン、そのクリーチャーに「スピードアタッカー」を与える$/.test(s)) return [{ k: "fxc8", op: "nextsa", text: "次に召喚したそのクリーチャーに、このターン「スピードアタッカー」を与える" }];
  // 桜龍パーフェクト・スターズ：前は手順はあったが、何も起きなかった
  if (/^次の自分のターンのはじめまで、このクリーチャーはそのクリーチャーになる$/.test(s)) return [{ k: "become", until: "mystart", mv: true, text: "次の自分のターンのはじめまで、このクリーチャーは、超次元ゾーンに置いたクリーチャーになる" }];
  return null;
}

// 盤面で決まる手順（src/fx/c7.js の fxc7Run から）。op は ga で始まる
export function gaRun(x, api) {
  const s0 = api.s0;
  switch (x.op) {
    case "gaCrossEach": { // バザガベルグ・閃光・ドラゴン：選んだクロスギアを1枚ずつ、別々のクリーチャーにもクロスできる（公式Q&A 48742）
      const gs = ((api.cur && api.cur.moved) || []).filter((g) => s0.z.battle.includes(g));
      return api.insert(gs.map((g) => ({ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "crossmoved", gear: g, f: { type: "クリーチャー" }, cond: `《${s0.cards[g].n}》をクロスするクリーチャー` })));
    }
    case "gaGigaja": { // ギガジャドウ：墓地に置いたシールド1枚につき、相手は自分のクリーチャーを1体選んで破壊。できなかった分、相手のシールドをブレイク
      const N = ((api.cur && api.cur.moved) || []).length;
      const M = ((api.oppSnap && api.oppSnap.battle) || []).filter((b) => b && !b.nc && !b.ns).length;
      const k = api.vs ? Math.min(N, M) : N;
      return api.insert([
        ...(k ? [{ k: "oact", who: "opp", zone: "battle", n: k, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手は自身のクリーチャーを${k}体選んで破壊する` }] : []),
        ...(N > k ? [{ k: "oact", who: "me", zone: "shield", n: N - k, upTo: false, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: `破壊できなかった${N - k}枚分、このクリーチャーは相手のシールドを${N - k}枚ブレイクする`, ...(x.src != null ? { src: x.src } : {}) }] : []),
      ]);
    }
    case "gaKeep1": { // ゴブレット＝ブレゴ：相手が自分のカードを1枚選び（残す）、その後、残りから1枚選んで破壊する
      const L = ((api.oppSnap && api.oppSnap.battle) || []).map((b) => b && b.n).filter(Boolean);
      const D = { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "カード", text: "相手が選んだもの以外の相手のカードを1枚選んで破壊する" };
      if (!api.vs) return api.insert([D]);
      if (L.length < 2) return api.flash("相手のカードが1枚以下なので、破壊するカードはありません", 3000), [];
      const N = [...new Set(L)];
      return N.length < 2 ? api.insert([D]) : api.insert([{ k: "fxc7", op: "faOppModes", text: "破壊されないように、自分のカードを1枚選ぶ", options: N.map((n) => ({ text: `《${n}》`, steps: [{ ...D, f: L.filter((y) => y === n).length > 1 ? {} : { notName: n }, text: `相手が選んだ《${n}》以外の相手のカードを1枚選んで破壊する` }] })) }]);
    }
    case "gaHyGrave": { // 唱えた相手の呪文を、相手の超次元ゾーンから墓地へ
      const nm = api.cur && api.cur.ocastName;
      if (!nm || !api.vs) return [];
      return api.insert([{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", text: `唱えた《${nm}》を持ち主の墓地に置く`, steps: [{ k: "pick", from: "hyper", n: 1, upTo: false, may: false, to: "grave", f: { name: nm }, cond: `唱えられた《${nm}》` }] }]);
    }
    default:
      return null;
  }
}
