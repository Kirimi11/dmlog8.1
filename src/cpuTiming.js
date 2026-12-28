// 出す番の読み（2026-12-28。「改善の提案」の flag:timing）：先読みの「簡単な対戦」（cpuSim.js）に、出し方と止め方を足すための読み取り。計算だけ。
// これがないと、簡単な対戦では「相手はマナの数より大きいクリーチャーを出してこない・メタは何も止めない」ので、メタを出す番を変えても差が出なかった。
// カードの名前では見ない（効果文の形だけ）。効果の中で何を選ぶかはここでは決めない（だいたいの動きだけ）。
import { swapOf } from "./cpuKnown.js";

const clean = (t) => String(t || "").normalize("NFKC").replace(/\([^()]*\)/g, "");
const NOT_RACE = /^(?:光|水|闇|火|自然|無色|多色|クリーチャー|進化|自分|相手|カード)$/;
// 「ジョーカーズ・クリーチャー」「火または自然のコスト5以下のドラゴン」→ { civ, race, max, min }。読めない条件（合計・〜より小さい など）は null
export function whoOf(t0) {
  let t = t0.replace(/、?(?:進化|NEO|GR)(?:クリーチャー)?(?:では|で)ない/g, "").replace(/^[、。▶►\s]+|^(?:その後|さらに|そして)、?/g, "").replace(/^[A-Z]+−/, "");
  if (/合計|より|同じ|枚数|数字|好きな|「|選/.test(t)) return null;
  const mx = t.match(/コスト(\d+)以下/), mn = t.match(/コスト(\d+)以上/), pw = t.match(/パワー(\d+)以下/), nm = t.match(/名前に《([^》]+)》とある/);
  t = t.replace(/名前に《[^》]+》とある/, "").replace(/(?:コスト|パワー)\d+以[上下]の?/g, "").replace(/・?クリーチャー$/, "");
  const ws = t.split(/、|または|の/).map((x) => x.trim().replace(/^(?:多色|進化)(?=.)/, "")).filter(Boolean);
  const race = ws.filter((x) => !NOT_RACE.test(x));
  if (race.some((x) => x.length > 14 || /[をがはにで]/.test(x) || /コスト|パワー|自身/.test(x))) return null;
  return { civ: ws.filter((x) => /^(?:光|水|闇|火|自然)$/.test(x)), race, ...(nm ? { nm: nm[1] } : {}), ...(mx ? { max: +mx[1] } : {}), ...(mn ? { min: +mn[1] } : {}), ...(pw ? { pw: +pw[1] } : {}) };
}
export const whoOk = (w, c) => !!(c && c.creature && (w.max == null || c.cost <= w.max) && (w.min == null || c.cost >= w.min) && (w.pw == null || c.power <= w.pw) && (!w.nm || String(c.n || "").includes(w.nm)) && (!w.civ.length || w.civ.some((v) => (c.civ || []).includes(v))) && (!w.race.length || w.race.some((r) => (c.race || "").includes(r))));

// 出るのを止める・遅らせる効果 → [{ k:"over"(マナの数より大きい)|"free"(コストを払わない)|"nonhand"(手札以外から)|"all", turn:"any"|"opp"|"own"（持ち主から見て）, to:"mana"|"deck"|"grave"|"hand"|"no", max? } ]、slow＝出たターンに攻撃できない
export function gatesOf(txt) {
  const out = [];
  clean(txt).split(/[。\n]/).forEach((s0) => {
    const s = s0.trim();
    if (!s) return;
    if (/出たターン[^。]*攻撃できない/.test(s) && !/このクリーチャー|このターン/.test(s)) {
      const nt = s.match(/^([^、。]{1,12})ではないクリーチャーは/);
      if (/^相手の[^、。]*クリーチャーは/.test(s) || nt) out.push({ k: "slow", turn: "any", ...(nt ? { not: nt[1] } : {}) });
      return;
    }
    if (/^相手の[^、。]*クリーチャーは[^。]*タップして出る/.test(s) && !/このターン/.test(s)) return void out.push({ k: "slow", turn: "any" });
    const alt = !/クリーチャーが出(?:る|た)時/.test(s) && /クリーチャーが[^。、]{1,12}(?:方法で|から)出(?:る|た)時/.test(s); // 「クリーチャーが召喚以外の方法で出る時」：flag:field の時だけ数える
    if (!alt && !/クリーチャーが出(?:る|た)時|クリーチャーを出(?:す|した)時|クリーチャーを[^。]*出せない/.test(s) || /このクリーチャーが出|自分の[^。、]{0,20}クリーチャーが出|このターン|選/.test(s)) return;
    const opp = /相手/.test(s);
    if (!opp) return;
    const to = /かわりに|相手はそれを|持ち主/.test(s) ? (/マナゾーンに置/.test(s) ? "mana" : /山札の下に置/.test(s) ? "deck" : /墓地に置|破壊/.test(s) ? "grave" : /手札に/.test(s) ? "hand" : "") : /出せない/.test(s) ? "no" : "";
    if (!to) return;
    const turn = /自分のターン/.test(s) ? "own" : /相手のターン/.test(s) ? "opp" : "any";
    const k = /マナゾーン[^。]*(?:枚数|数)より[^。]*コスト[^。]*大きい/.test(s) ? "over" : /コストを支払わずに|召喚以外/.test(s) ? "free" : /手札以外/.test(s) ? "nonhand" : turn === "own" && to !== "no" ? "all" : "";
    if (!k) return;
    const m = s.match(/コスト(\d+)以下/);
    out.push({ k, turn, to, ...(m ? { max: +m[1] } : {}), ...(alt ? { f: 1 } : {}) });
  });
  return out;
}
// 場に残っている間、相手のカードが離れる先を変える（「バトルゾーンにある相手のカードが離れる時、かわりに〜」）→ 革命チェンジは手札に戻せないので失敗する（公式Q&A 42489）
export const stopSwap = (txt) => /バトルゾーンにある相手の(?:カード|クリーチャー|エレメント)が離れる時、かわりに[^。]*(?:マナゾーン|墓地|山札|シールド)/.test(clean(txt));
// 出た時（呪文なら唱えた時）に、手札・マナ・墓地・山札の上から出す → { from, n, top?, who, sa?, back?（ターンの終わりに山札の下へ） }
export function putOf(txt, spell) {
  for (const l of clean(txt).split("\n")) {
    const i = l.indexOf("このクリーチャーが出た時");
    if (i < 0 && !spell) continue;
    if (i > 0 && !/^.{0,12}$/.test(l.slice(0, i))) continue;
    const b = i < 0 ? l : l.slice(i + 12);
    for (const s of b.split("。")) {
      if (!/出(?:す|し(?!た)|してもよい)/.test(s) || /相手の(?:手札|マナ|墓地|山札)/.test(s)) continue;
      const at = s.search(/を?\d+体/), m = at < 0 ? null : s.slice(at).match(/(\d+)体/);
      const hand = /手札から/.test(s), mana = /マナゾーンから/.test(s), gr = /墓地から/.test(s), top = b.match(/山札の上から(\d+)枚/), dk = /その中から/.test(s) && top;
      if (!m || !(hand || mana || gr || dk)) continue;
      const who = whoOf(s.slice(0, at).replace(/^.*(?:手札|マナゾーン|墓地|その中)から/, "").replace(/^.*?、(?=(?:光|水|闇|火|自然|コスト|名前))/, ""));
      if (!who) continue;
      return { from: hand ? "hand" : mana ? "mana" : gr ? "grave" : "deck", n: Math.min(3, +m[1]), ...(dk && !hand ? { top: +top[1] } : {}), who, ...(/スピードアタッカー/.test(b) ? { sa: 1 } : {}), ...(/ターンの終わりに[^。]*山札の下/.test(b) ? { back: 1 } : {}) };
    }
  }
  return null;
}
// 手札を捨てて、捨てたカードの「出た時」を使う → 捨てるカードの条件
export function copyOf(txt) {
  const m = clean(txt).match(/手札を1枚捨て[^\n]{0,20}こうして([^。\n]{0,20}?)を?捨てたら、そのカードの「[^」]*出た時/);
  return m ? whoOf(m[1]) : null;
}
// 自分のカードがそろっていると安くなる：「自分の、Xとマナゾーンにある X・カードが合計N以上なら、…コストをM少なくする」
export function cutOf(txt) {
  const m = clean(txt).match(/自分の、?([^、。\n]{1,12}?)とマナゾーンにある[^。\n]{1,16}が合計(\d+)[つ枚体]?以上なら、このクリーチャーの召喚コストを(\d+)少なく/);
  return m ? { race: m[1], n: +m[2], d: +m[3] } : null;
}
// 除去の届く範囲：相手のクリーチャーを選んで動かす文のコスト・パワーの上限
export function reachOf(txt) {
  let r = null;
  clean(txt).split(/[。\n]/).forEach((s) => {
    if (!/相手の[^。]*(?:クリーチャー|エレメント)/.test(s) || !/破壊|山札の|手札に戻|マナゾーンに置|墓地に置|シールド化/.test(s)) return;
    const c = s.match(/コスト(\d+)以下/), p = s.match(/パワー(\d+)以下/);
    const x = { max: c ? +c[1] : 99, pw: p ? +p[1] : 999999 };
    r = r ? { max: Math.max(r.max, x.max), pw: Math.max(r.pw, x.pw) } : x;
  });
  return r;
}
// ターンの終わりごとに増える分：「相手のターンの終わりに、（相手のタップしているクリーチャーがなければ、）自分の山札の上からN枚をマナゾーンに」「カードをN枚引く」
export function endOf(txt) {
  for (const l of clean(txt).split("\n")) {
    const m = l.match(/^(相手|自分)のターンの終わりに([^\n]*)/);
    if (!m || /選んだ|このターン/.test(m[2])) continue;
    const b = m[2].match(/山札の上から(\d+)枚を[^。]{0,6}マナゾーンに/), d = m[2].match(/カードを(\d+)枚引/);
    if (!b && !d) continue;
    if (/なら|なければ|あれば|いたら/.test(m[2].split("。")[0]) && !/相手のタップしているクリーチャーがなければ/.test(m[2])) continue; // 読めない条件の物は数えない
    return { who: m[1] === "相手" ? "opp" : "own", ...(b ? { boost: +b[1] } : {}), ...(d ? { draw: +d[1] } : {}), ...(/マナゾーンから手札に戻/.test(m[2]) ? { back: 1 } : {}), ...(/タップしているクリーチャーがなければ/.test(m[2]) ? { calm: 1 } : {}) };
  }
  return null;
}
// simCard（cpuSim.js）に足す分
export function timeCard(c, creature, spell) {
  const ab = (c.a || []).join("\n"), txt = [c.e || "", ab].join("\n"), out = {};
  if (creature) {
    const g = gatesOf(c.e || ab);
    if (g.length) out.gate = g;
    const j = clean(txt).match(/J・O・E\s*(\d+)/);
    if (j) out.joe = +j[1];
    const k = cutOf(txt);
    if (k) out.cut = k;
    const ee = endOf(c.e || "");
    if (ee) out.end = ee;
    const y = copyOf(txt);
    if (y) out.copy = y;
  }
  // 場に残るカード（タマシード・城・フィールドなど）のメタと、革命チェンジを止めるカード（flag:field の時だけ使う）
  if (!spell) {
    const g = creature ? [] : gatesOf(c.e || ab).map((x) => ({ ...x, f: 1 }));
    if (stopSwap(c.e || ab)) g.push({ k: "swap", turn: "any", to: "no", f: 1 });
    if (g.length) out.gate = [...(out.gate || []), ...g];
  }
  // 出た時（呪文なら唱えた時）に起きる分だけの文。相手を止める文・ずっと効く文は「出た時の除去・マナ加速」に数えない
  out.on = creature ? clean(c.e || ab).split("\n").filter((l) => /このクリーチャーが(?:バトルゾーンに)?出た時/.test(l)).join("\n") : clean(txt);
  const p = creature || spell ? putOf(c.e || "", spell) : null;
  if (p) out.put = p;
  const r = reachOf(out.on);
  if (r) out.reach = r;
  return out;
}
export { swapOf };
