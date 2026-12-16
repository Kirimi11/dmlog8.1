// CPU対戦（実験）：「なぜそうした？」の答えや教える文のうち、こみいった文を読む（読む所の分担）。
// 文を節（から・ので・けど・なら・たら・れば・ために・てから・次のターン）に分け、節ごとに
//   ・先の予定（「3ターン目に《A》」「次のターンに《X》を出したい」）→ plan
//   ・色が足りない（「水が必要」）→ civ（マナにない文明のカードをマナへ：覚えた例 gen civNeed）
//   ・2枚目（「《Y》は2枚目だから」）→ dup
//   ・コンボ（「《A》→《B》→《C》の順」「Aでコストを下げてからBを出してCでとどめ」「コストを下げるカードを出してから大型を出す」）→ combo（役わりの手順。cpuCombo.js）
//   ・切り札・守るカード（「《B》でとどめ」「《A》を守るために」）→ fin・protect
//   ・条件と反対の条件（「ブロッカーがいなければ攻撃、いるなら《Z》で除去してから」）→ cardpol・pol
// に分ける。読めなかった節（rest）は、これまでの読み方（cpu.js の teachCpu：readAnswer・parsePolicy・cpuVague の「こういう意味かな？」）に回す。
// ここは localStorage を使わない（覚えるのは cpu.js の learnReason）
import { normText, condsIn, parsePolicy, policyLabel, condLabel } from "./cpuPolicy.js";
import { findCardsIn } from "./cpuAnswer.js";
import { STEP } from "./cpuDeck.js";
import { TEACH } from "./cpuPrinciples.js";

const short = (n) => `《${String(n || "").split("／")[0]}》`;
const CIVS = ["光", "水", "闇", "火", "自然"];
// 節に分ける（つなぎの言葉は前の節に残す）
const CONN = /(てから|でから|ので|から|けど|けれど|なら|たら|れば|ために|ため、|次のターン)/g;
export function splitClauses(text) {
  const out = [];
  String(text || "")
    .split(/[。！!？?\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((sent, si) => {
      const marked = sent.replace(CONN, (m, _x, i) => (m === "次のターン" ? "\u0001" + m : m + "\u0001")).split(/[\u0001、,，]/);
      marked.map((c) => c.trim()).filter(Boolean).forEach((c) => out.push({ s: si, text: c }));
    });
  return out;
}
// 手順の役わりの言葉
const ROLE_WORDS = [
  ["reduce", /コスト(?:を)?(?:下げ|さげ|軽減|減ら|少なく)/],
  ["search", /サーチ|探(?:し|す)|手札に加え|ドロー|カードを引/],
  ["mill", /墓地(?:を|に)?(?:肥や|ため|増や|落と|置)/],
  ["reanim", /踏み倒|墓地から(?:出|復活|呼)|コストを支払わずに/],
  ["boost", /マナ(?:を)?(?:加速|増や|伸ば)|ブースト/],
  ["evo", /進化元|進化させ|進化する/],
  ["big", /大型|大きい(?:クリーチャー|の)|重いカード|重いクリーチャー/],
  ["fin", /とどめ|フィニッシュ|フィニッシャー|切り札|勝ち筋|で決め|で勝/],
];
const roleIn = (t) => (ROLE_WORDS.find(([, re]) => re.test(t)) || [])[0] || "";
const USE = /出|使|唱え|召喚|プレイ|置か(?:ず|ない)|撃/;
// 「Aを出したいから」などの先の予定のターン
function turnRef(t, sitTurn) {
  let m;
  if ((m = t.match(/(\d+)ターン目/))) return { turn: +m[1] };
  if (/次のターン|次ターン|来ターン/.test(t)) return sitTurn ? { turn: sitTurn + 1 } : { rel: 1 };
  if (/このターン|今のターン/.test(t)) return sitTurn ? { turn: sitTurn } : { rel: 0 };
  return null;
}

// text を読む → { items: [{ k, …, label }], rest: [読めなかった節], clauses }
// opts：{ cards: カード名の候補, card: 話のカード（お手本のカードなど）, sit: { turn … } }
export function readReason(text, opts = {}) {
  const t = String(text || "").trim().slice(0, 400);
  const cards = opts.cards || [];
  const items = [];
  const used = new Set();
  const cl = splitClauses(t);
  const sitTurn = opts.sit && opts.sit.turn;
  // ---- 1. コンボ（文ごと）：カード・役わりの言葉を出てくる順に並べる ----
  const sents = t.split(/[。！!？?\n]+/).map((s) => s.trim()).filter(Boolean);
  sents.forEach((sent, si) => {
    const cs = findCardsIn(sent, cards);
    const arrow = /→|->|⇒|の順/.test(sent);
    const seqWord = /てから|でから|のあと|あとで|後に|して.{0,12}(?:出|使|唱え)|コンボ|組み合わせ|で(?:とどめ|決め|フィニッシュ)/.test(sent);
    // 手順（カードか役わり）を文の中の位置で並べる
    const marks = [];
    const occ = []; // カード名の出てくる所すべて（役わりの言葉がどのカードの説明かを見る）
    cs.forEach((n) => {
      const base = String(n).split("／")[0];
      const i = sent.indexOf(base) >= 0 ? sent.indexOf(base) : sent.indexOf(n);
      const mk = { i: i < 0 ? 999 : i, n };
      marks.push(mk);
      for (let k = sent.indexOf(base); k >= 0; k = sent.indexOf(base, k + 1)) occ.push({ i: k, end: k + base.length + (sent[k + base.length] === "》" ? 1 : 0), mk });
    });
    // カード名のない役わりの言葉（「コストを下げるカード」「大型」）も手順に
    const sentNoCard = cs.reduce((s, n) => s.split(String(n).split("／")[0]).join("□".repeat(String(n).split("／")[0].length)), sent);
    ROLE_WORDS.forEach(([r, re]) => {
      const g = new RegExp(re.source, "g");
      let m;
      while ((m = g.exec(sentNoCard))) {
        // そのカードの説明（「《A》でコストを下げ」）なら、カードの役わりとして読む
        const o = occ.filter((x) => x.end <= m.index && m.index - x.end <= 5).pop();
        const near = o && o.mk;
        if (near) near.r = near.r || r;
        else marks.push({ i: m.index, r });
      }
    });
    marks.sort((a, b) => a.i - b.i);
    const steps = marks.filter((x) => x.n || x.r);
    if (steps.length < 2 || !(arrow || seqWord) || (cs.length < 2 && steps.filter((x) => !x.n).length < 1)) return;
    // とどめの言葉だけで、手順が1つなら、コンボではない
    const last = steps[steps.length - 1];
    const route = steps.map((x, i) => {
      // ゴール（最後）は、カードがあればそのカード。手順は、役わりの言葉があれば役わり（代わりのカードも使える）
      if (x.n && (i === steps.length - 1 || !x.r || x.r === "fin" || x.r === "big")) return "card:" + x.n;
      return x.r || "card:" + x.n;
    });
    const ex = {};
    steps.forEach((x, i) => x.n && (ex[route[i]] = [...new Set([...(ex[route[i]] || []), x.n])]));
    const roles = {};
    steps.forEach((x, i) => x.n && (roles[x.n] = i === steps.length - 1 ? "fin" : "combo"));
    const lbl = route.map((s, i) => (s.startsWith("card:") ? short(s.slice(5)) : `${STEP[s] || s}${ex[s] ? `（${ex[s].map(short).join("")}など）` : "（デッキの同じ役わりのカード）"}`)).join("→");
    items.push({ k: "combo", steps: route, ex, roles, strict: arrow, goal: route[route.length - 1], label: `コンボ：${lbl}${last.r === "fin" || /とどめ/.test(sent) ? "（最後でとどめ）" : ""}` });
    cl.forEach((c, j) => c.s === si && used.add(j));
  });
  // ---- 2. 節ごと ----
  let lastCond = null;
  let then = null; // 条件つきの「〜してから」の節：次の節も同じ条件 { s, conds }
  let pend = null; // 条件だけの節（「相手が速攻なら」）：次の節の条件にする { j, conds }
  const glue = {}; // 読めなかった節につなげる、前の条件だけの節（j → 前の j）
  cl.forEach((c, j) => {
    const s = c.text;
    const cs = findCardsIn(s, cards);
    let took = false;
    const pj = pend && pend.s === c.s ? pend : null;
    pend = null;
    // 反対の条件（「いるなら」「あるなら」）：前の節の条件を反対にする
    let conds = condsIn(s);
    if (!conds.length && lastCond && /^(?:い|あ|持って(?:い)?)(?:る|たら|れば)(?:なら|時|とき|場合)?|^(?:そうでなければ|それ以外|逆に)/.test(s)) conds = lastCond.map((x) => (x.k === "oblk" ? { ...x, op: x.op === "<=" ? ">=" : "<=", v: x.op === "<=" ? 1 : 0 } : x.k === "lethal" ? { ...x, v: x.v ? 0 : 1 } : x));
    if (conds.length) lastCond = conds;
    if (!conds.length && pj) conds = pj.conds;
    // 「〜なら《Z》で除去してから、攻撃」：「てから」の後ろの節も同じ条件
    const th = then && then.s === c.s ? then.conds : null;
    then = null;
    if (!conds.length && th) conds = th;
    if (conds.length && /[てで]から$/.test(s)) then = { s: c.s, conds };
    // コンボの文の中の「4ターン目に《A》」も予定として読む
    if (used.has(j)) {
      const tr0 = /\d+ターン目/.test(s) ? turnRef(s, sitTurn) : null;
      if (tr0 && cs.length) cs.forEach((n) => items.push({ k: "plan", n, ...tr0, label: `${tr0.turn}ターン目に${short(n)}を使う予定` }));
      return;
    }
    // 条件だけの節：次の節に回す
    if (!cs.length && conds.length && !/攻撃|攻め|殴|守|ブロック|マナ|使|出|除去|引/.test(s.replace(/ブロッカー/g, ""))) {
      pend = { j, s: c.s, conds };
      return;
    }
    if (pj) glue[j] = pj.j;
    // 判断をくり返しただけの節（「マナに置いた」「使った」）
    if (!cs.length && /^(?:だから)?(?:マナに置い|使っ|出し|攻撃し|ブロックし|唱え)(?:た|ている|てる)?(?:んだ|よ)?$/.test(s)) {
      used.add(j);
      return;
    }
    // ゲームの考え方（cpuPrinciples.js）の言い方なら、考え方として（learnReason が teachPrinciple で覚える）
    if (!cs.length && TEACH.some(([, re]) => re.test(s))) {
      items.push({ k: "princ", text: s, label: "" });
      used.add(j);
      return;
    }
    // 先の予定
    const tr = turnRef(s, sitTurn);
    if (tr && cs.length && (USE.test(s) || /に《|で《|》で/.test(s) || /たい/.test(s))) {
      cs.forEach((n) => items.push({ k: "plan", n, ...tr, label: tr.turn ? `${tr.turn}ターン目に${short(n)}を使う予定` : `次のターンに${short(n)}を使う予定` }));
      took = true;
    }
    // 色が足りない
    const cv = s.match(/(光|水|闇|火|自然)(?:文明)?(?:の)?(?:マナ|色|カード)?(?:が|も|は)?(?:必要|足りな|たりな|ほしい|欲しい|いる|ない|要る)/);
    if (cv) {
      items.push({ k: "civ", civ: cv[1], label: `${cv[1]}が足りないときは、${cv[1]}のカードをマナに置く` });
      took = true;
    }
    // 2枚目
    if (cs.length && /2枚目|二枚目|かぶ|重な|ダブ|何枚も|2枚ある|被っ|同じカード(?:が|は)?(?:多|たくさん)|枚数が多/.test(s)) {
      cs.forEach((n) => items.push({ k: "dup", n, label: `${short(n)}は2枚目（手札で重なっている）ならマナに置いてよい` }));
      took = true;
    }
    // 切り札・守る
    if (cs.length && !took && /でとどめ|フィニッシュ|フィニッシャー|切り札|勝ち筋|で決め/.test(s)) {
      cs.forEach((n) => items.push({ k: "fin", n, label: `${short(n)}は切り札（とどめ）` }));
      took = true;
    }
    if (cs.length && /を守(?:る|り)|守るため|守りたい/.test(s)) {
      const m = cs.find((n) => s.indexOf(String(n).split("／")[0]) < s.search(/を守/));
      if (m) items.push({ k: "protect", n: m, label: `${short(m)}は大事なカード（守る）` });
      took = !!m || took;
    }
    // 条件つきのカードの使い方（「いるなら《Z》で除去」）
    if (!took && cs.length && conds.length && /除去|使|出|唱え|撃|で倒|破壊/.test(s)) {
      cs.forEach((n) => items.push({ k: "cardpol", n, cond: conds, v: "use", label: `${conds.map(condLabel).join("・")}なら、${short(n)}を使う` }));
      took = true;
    }
    // カードのない節：条件と行動（parsePolicy）
    if (!took && !cs.length) {
      const P = parsePolicy(s, { noDefault: !conds.length });
      if (P.items.length) {
        P.items.forEach((it) => {
          const x = conds.length && !(it.cond || []).length ? { ...it, cond: conds } : it;
          items.push({ k: "pol", item: x, label: policyLabel(x) });
        });
        took = true;
      } else if (/マナ(?:を)?(?:使い切|余らせな|無駄にしな)/.test(s)) {
        items.push({ k: "pol", item: { cond: [], act: { k: "plan", v: "more" }, text: s }, label: "マナはなるべく使い切る（先を考えて使う順番を決める）" });
        took = true;
      }
    }
    if (took) {
      used.add(j);
      if (pj) used.add(pj.j);
    }
  });
  // 読めなかった節（前の条件だけの節はつなげる）
  const rest = [];
  cl.forEach((c, j) => {
    if (used.has(j)) return;
    if (Object.values(glue).includes(j) && !used.has(+Object.keys(glue).find((k) => glue[k] === j))) return; // あとの節といっしょに出す
    rest.push(glue[j] != null && !used.has(glue[j]) ? cl[glue[j]].text + "、" + c.text : c.text);
  });
  return { items, rest, clauses: cl.map((c) => c.text) };
}
// 決まりの文の一部か（「今は」「だから」だけ）：読めなくても言わない
export const isFiller = (s) => normText(s).replace(/[□\s]/g, "").replace(/^(?:今は|いまは|だから|なので|それで|あと|で)/, "").replace(/(?:から|ので|けど|て|で|に|は|を|が)$/, "").length <= 1;
