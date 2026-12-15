// CPU対戦（実験）：CPUに聞く（「《X》はどう使う？」「マナに置くカードはどう考えてる？」「前に何て答えた？」など）
// CPUが覚えていること（前に答えてもらった文 notes.free・覚えた例 notes.ex・考え方 notes.policy・カードの役わり roles・理由 why・メモ memo・
// マナに置いた数や使った数）から、日本語で答える。何も覚えていなければ、正直に言う。
// 教える文（teachCpu）と見分ける：isCpuQuestion
import { condsIn, policyLabel, condLabel } from "./cpuPolicy.js";
import { findCardsIn, aliasOf, exLabel } from "./cpuAnswer.js";

const ROLE_L = { early: "序盤に出す", draw: "手札やマナを増やす", def: "守り（受け）", fin: "とどめ・切り札", mana: "マナに置いてよい" };
const WHY_L = { nouse: "使う予定がない", civ: "色（文明）が必要", extra: "同じカードが多い", miss: "まちがえて置いた" };
const short = (n) => `《${String(n).split("／")[0]}》`;
const md = (at) => {
  if (!at) return "";
  const d = new Date(at);
  return isNaN(d) ? "" : `${d.getMonth() + 1}/${d.getDate()}`;
};
const cut = (s, n = 60) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n) + "…" : t;
};

// ---- 質問か、教える文か ----
// 「？」で終わる・「どう」「なぜ」「何」「教えて」「確認」などがある → CPUへの質問
// ただし「〜して」「〜にして」のような頼み（教える文）は、？がなければ教える文
export function isCpuQuestion(text) {
  const t = String(text || "").trim();
  if (!t) return false;
  if (/[？?]\s*$/.test(t)) return true;
  if (/(?:覚えて(?:る|いる)こと|何て答え|なんて答え|前に(?:何|なに|なんて)|教えたこと|答えたこと)/.test(t)) return true;
  if (/(?:どう(?:する|して|使|考え|思|やって|なって|置)|どうなの|どんな|どれ(?:を|が)|なぜ|なんで|何で|何を|なにを|何が|いつ使|理由は|わかる|知ってる|確認(?:した|させ|して)?い?$|教えて(?:ほしい|くれ|ね|よ)?$)/.test(t) && !/(?:して|にして|使って|置いて|残して|攻めて|出して)(?:ね|よ|ください)?[。！!]*$/.test(t)) return true;
  return false;
}

// ---- 話題 ----
const TOPICS = [
  ["recall", /前に|何て答え|なんて答え|教えたこと|答えたこと|覚えて(?:る|いる)|覚えたこと|知ってる(?:こと)?/],
  ["mana", /マナ|チャージ/],
  ["atk", /攻撃|攻め|殴|ブレイク|とどめ|打点/],
  ["use", /使う順|順番|タイミング|いつ使|早め|使い方|どう使|出す順/],
  ["def", /守り|守る|受け|ブロッ|トリガー|防御/],
  ["deck", /デッキ(?:の)?(?:タイプ|型)|どんなデッキ|アーキタイプ/],
];
export const RECALL_TOPICS = [
  ["mana", "マナに置くカードはどう考えてる？"],
  ["atk", "攻撃しない理由は？"],
  ["use", "カードを使う順番はどう考えてる？"],
  ["def", "守りはどう考えてる？"],
  ["recall", "前に何て答えた？"],
];
// プリセット（覚えていることを聞く）：話題と、カード（手札・デッキで覚えていることが多い順）
export function recallPresets(profs, cards = [], n = 4) {
  const ps = (profs || []).filter(Boolean);
  const score = (c) => {
    const al = aliasOf(c);
    let s = 0;
    ps.forEach((p) => {
      const no = p.notes || {};
      if (no.roles && no.roles[c]) s += 2;
      (no.free || []).forEach((f) => f && (f.card === c || al.some((a) => String(f.q || "").includes(a) || String(f.a || "").includes(a))) && (s += 3));
      (no.ex || []).forEach((e) => e && e.card && e.card.n === c && (s += 1));
    });
    return s;
  };
  const cs = [...new Set(cards.filter(Boolean))].map((c) => [c, score(c)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
  return { topics: RECALL_TOPICS.map((x) => x[1]), cards: cs.map((c) => `${short(c)}はどう使う？`) };
}

const PK = {
  mana: ["charge", "chargeKind"],
  atk: ["atk", "aim", "lethal", "extra"],
  use: ["use", "card", "fin", "removal", "hand"],
  def: ["keepBlk", "blk"],
};
const polTopic = (x) => {
  const k = x && x.act && x.act.k;
  if (k === "order") return x.act.v === "chargeLater" ? ["mana", "use"] : ["atk", "use"];
  if (k === "atk" && x.act.v === "def") return ["def", "atk"];
  return Object.keys(PK).filter((t) => PK[t].includes(k));
};
const freeTopic = (f) => {
  const s = String(f.q || "") + " " + String(f.a || "");
  const q = String(f.q || "");
  const out = [];
  if (/マナ/.test(q) || /マナ|チャージ|キープ/.test(f.a || "")) out.push("mana");
  if (/攻撃|攻め|殴/.test(s)) out.push("atk");
  if (/タイミング|どんな時に使う|使った/.test(q) || /序盤|ターン目|早め|先に|あとで/.test(f.a || "")) out.push("use");
  if (/守|受け|ブロッ|トリガー|防御/.test(s)) out.push("def");
  return out;
};
// 文の中の言葉（漢字・カタカナ・英字の2文字以上）
const words = (s) => (String(s || "").match(/[一-龯々ァ-ヴー]{2,}|[A-Za-zＡ-Ｚａ-ｚ]{3,}/g) || []).filter((w) => !/^(?:どう|する|カード|ターン|時|とき|こと|もの|CPU|教え|答え|覚え|確認)$/.test(w));

// 前に答えてもらった文を引用する
const quote = (f) => `「${cut(f.a, 70)}」${md(f.at) ? `（${md(f.at)}）` : ""}${f.q && f.q !== "教えてくれたこと" ? `\n　└ 質問：${cut(f.q, 40)}` : ""}`;

// 答える。profs：覚えている記録（CPUがまねする記録・すべての対戦）。cards：カード名の候補。戻り値：返事の文
export function recallAnswer(text, profs, cards = []) {
  const t = String(text || "").trim();
  const ps = (profs || []).filter(Boolean);
  const notes = ps.map((p) => p.notes || {});
  // 同じものは1つ（記録が2つあっても同じ答えを2回言わない）
  const uniq = (arr, key) => {
    const s = new Set();
    return arr.filter((x) => x && !s.has(key(x)) && s.add(key(x)));
  };
  const free = uniq(notes.flatMap((n) => n.free || []), (f) => JSON.stringify([f.q, f.a])).sort((a, b) => (b.at || 0) - (a.at || 0));
  const exs = uniq(notes.flatMap((n) => n.ex || []), (e) => e.id || JSON.stringify(e));
  const pols = uniq(notes.flatMap((n) => n.policy || []), (x) => x.id || JSON.stringify(x)).filter((x) => x && x.act);
  const memos = uniq(notes.flatMap((n) => n.memo || []), (m) => m.text);
  const roles = Object.assign({}, ...notes.map((n) => n.roles || {}).reverse());
  const whys = Object.assign({}, ...notes.map((n) => n.why || {}).reverse());
  // カード名：候補と、覚えているカード（役わり・答え・例・数）から探す
  const known = new Set(cards);
  Object.keys(roles).forEach((c) => known.add(c));
  free.forEach((f) => f.card && known.add(f.card));
  exs.forEach((e) => e.card && e.card.n && known.add(e.card.n));
  ps.forEach((p) => [...Object.keys(p.charge || {}), ...Object.keys(p.use || {})].forEach((c) => known.add(c)));
  // 《》で書いたカードは、その名前で探す（名前の一部「ドラゴン」などで別のカードにしない）
  const br = [...t.matchAll(/《([^》]+)》/g)].map((m) => m[1].trim()).filter(Boolean);
  const kn = [...known].filter(Boolean);
  const fit = (b) => kn.find((c) => c === b) || kn.find((c) => String(c).split("／").some((f) => f.trim() === b)) || kn.find((c) => String(c).includes(b) && b.length >= 3) || "";
  const unknownBr = br.filter((b) => !fit(b));
  let cs = br.length ? [...new Set(br.map(fit).filter(Boolean))] : findCardsIn(t, kn);
  // 《》がなく名前も見つからない：カタカナなどの4文字以上の言葉を名前の一部として探す（「ジョギメラゴンについて」）
  if (!br.length && !cs.length) {
    const ws = (t.match(/[ァ-ヴー・]{4,}|[一-龯々ァ-ヴー]{5,}/g) || []).filter((w) => !/^(?:クリーチャー|カード|ブロッカー|トリガー|ターン|チャージ)$/.test(w));
    cs = kn.filter((c) => ws.some((w) => String(c).includes(w)));
    if (cs.length > 2) cs = [];
  }
  cs = cs.slice(0, 3);
  const topics = TOPICS.filter(([, re]) => re.test(t)).map(([k]) => k);
  const conds = condsIn(t);
  const out = [];
  unknownBr.forEach((b) => out.push(`《${b}》のことは、まだ何も教えてもらっていないよ。「《${b}》は早めに使って」「《${b}》はマナに置いていい」のように教えてくれたら覚えるね。`));

  // ---- カードについて ----
  cs.forEach((c) => {
    const al = aliasOf(c);
    const nm = short(c);
    const lines = [];
    if (roles[c]) lines.push(`${nm}は「${ROLE_L[roles[c]] || roles[c]}」カードだと覚えているよ。`);
    if (whys[c]) lines.push(`マナに置いた理由は「${WHY_L[whys[c]] || whys[c]}」だったね。`);
    const ff = free.filter((f) => f.card === c || al.some((a) => String(f.q || "").includes(a) || String(f.a || "").includes(a))).slice(0, 3);
    if (ff.length) lines.push(`前にこう教えてもらったよ：\n${ff.map(quote).join("\n")}`);
    const pp = pols.filter((x) => x.act.n === c || al.some((a) => String(x.text || "").includes(a))).slice(0, 3);
    if (pp.length) lines.push(`考え方：${pp.map(policyLabel).join("。")}。`);
    const ee = exs.filter((e) => e.card && e.card.n === c).slice(-3).map(exLabel).filter(Boolean);
    if (ee.length) lines.push(`覚えた例：${[...new Set(ee)].join("。")}。`);
    const mm = memos.filter((m) => al.some((a) => String(m.text || "").includes(a))).slice(0, 2);
    if (mm.length) lines.push(`メモ：${mm.map((m) => `「${cut(m.text, 40)}」`).join("")}`);
    // 数（記録）
    const ch = Math.max(0, ...ps.map((p) => +(p.charge || {})[c] || 0));
    const u = ps.map((p) => (p.use || {})[c]).filter((x) => x && x.c).sort((a, b) => b.c - a.c)[0];
    const st = [];
    if (u) st.push(`使った ${u.c}回（だいたい${Math.max(1, Math.round(u.t / u.c))}ターン目）`);
    if (ch > 0) st.push(`マナに置いた ${Math.round(ch)}回くらい`);
    if (st.length) lines.push(`記録では：${st.join("・")}。`);
    if (!lines.length) out.push(`${nm}のことは、まだ何も教えてもらっていないよ。「${nm}は早めに使って」「${nm}はマナに置いていい」のように教えてくれたら覚えるね。`);
    else out.push(lines.join("\n"));
  });

  // ---- 「〜の時どうする？」（条件つき） ----
  if (!cs.length && !unknownBr.length && conds.length) {
    const ks = new Set(conds.map((c) => c.k));
    const pp = pols.filter((x) => (x.cond || []).some((c) => ks.has(c.k)));
    const when = conds.map(condLabel).join("・");
    const ff = free.filter((f) => conds.some((c) => c.k === "turn" ? new RegExp(`${c.v}ターン`).test(f.q + f.a) || (c.v <= 3 && /序盤|先行|後攻|1ターン|2ターン|3ターン/.test(f.a)) : c.k === "oblk" ? /ブロッカー/.test(f.q + f.a) : c.k === "oshield" || c.k === "shield" ? /シールド/.test(f.q + f.a) : c.k === "hand" ? /手札/.test(f.a) : c.k === "otype" ? String(f.a).includes(c.v) : false)).slice(0, 3);
    if (pp.length || ff.length) {
      const L = [`${when}のときは…`];
      if (pp.length) L.push(`考え方：${pp.slice(0, 4).map(policyLabel).join("。")}。`);
      if (ff.length) L.push(`前にこう教えてもらったよ：\n${ff.map(quote).join("\n")}`);
      out.push(L.join("\n"));
    } else if (!topics.length) out.push(`${when}のときのことは、まだ教えてもらっていないよ。「${when}なら〜する」のように教えてくれたら覚えるね。`);
  }

  // ---- 話題（マナ・攻撃・使う順番・守り・デッキ・前の答え） ----
  if (!cs.length && !unknownBr.length)
    topics.forEach((tp) => {
      if (tp === "recall") {
        if (!free.length) return out.push("まだ何も教えてもらっていないよ。質問に答えたり、「CPUに教える」から教えてくれたら覚えるね。");
        // ほかの話題もあれば、そちらに任せる
        if (topics.some((x) => x !== "recall" && x !== "deck")) return;
        return out.push(`最近教えてもらったこと（${Math.min(5, free.length)}つ）：\n${free.slice(0, 5).map(quote).join("\n")}`);
      }
      if (tp === "deck") {
        const arch = notes.map((n) => n.arch).find(Boolean);
        return out.push(arch ? `あなたのデッキは「${arch}」だと教えてもらったよ。` : "あなたのデッキのタイプは、まだ教えてもらっていないよ。");
      }
      const TL = { mana: "マナに置くカード", atk: "攻撃", use: "カードを使う順番・タイミング", def: "守り" }[tp];
      const L = [];
      const pp = pols.filter((x) => polTopic(x).includes(tp)).slice(0, 4);
      if (pp.length) L.push(`考え方：${pp.map(policyLabel).join("。")}。`);
      if (tp === "def") {
        const rr = Object.entries(roles).filter(([, r]) => r === "def").map(([c]) => short(c));
        if (rr.length) L.push(`守りのカード：${rr.slice(0, 6).join("")}`);
      }
      if (tp === "mana") {
        const rr = Object.entries(roles).filter(([, r]) => r === "mana").map(([c]) => short(c));
        if (rr.length) L.push(`マナに置いてよいカード：${rr.slice(0, 6).join("")}`);
        const kk = Object.entries(roles).filter(([, r]) => r === "fin").map(([c]) => short(c));
        if (kk.length) L.push(`マナに置かずに残すカード（切り札）：${kk.slice(0, 6).join("")}`);
      }
      if (tp === "use") {
        const rr = Object.entries(roles).filter(([, r]) => r === "early").map(([c]) => short(c));
        if (rr.length) L.push(`早めに使うカード：${rr.slice(0, 6).join("")}`);
      }
      if (tp === "atk") {
        const cau = Math.max(...ps.map((p) => (p.notes && +p.notes.caution) || 0), 0);
        const bur = Math.max(...ps.map((p) => (p.notes && +p.notes.burst) || 0), 0);
        if (cau > 0) L.push("攻撃は少し慎重にする（S・トリガーやブロッカーを警戒する）ように教えてもらったよ。");
        if (bur > 0) L.push("次のターンに一気に攻めるために、攻撃をためることもあると教えてもらったよ。");
      }
      const actK = { mana: "charge", atk: "atk", use: "use" }[tp];
      const ee = actK ? [...new Set(exs.filter((e) => e.act === actK).slice(-3).map(exLabel).filter(Boolean))] : [];
      if (ee.length) L.push(`覚えた例：${ee.join("。")}。`);
      const ff = free.filter((f) => freeTopic(f).includes(tp)).slice(0, 3);
      if (ff.length) L.push(`前にこう教えてもらったよ：\n${ff.map(quote).join("\n")}`);
      // 記録の数
      if (tp === "mana") {
        const top = Object.entries(Object.assign({}, ...ps.map((p) => p.charge || {}))).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
        if (top.length) L.push(`記録で、よくマナに置くカード：${top.map(([c]) => short(c)).join("")}`);
      }
      if (tp === "use") {
        const top = Object.entries(Object.assign({}, ...ps.map((p) => p.use || {}))).filter((x) => x[1] && x[1].c > 0).sort((a, b) => b[1].c - a[1].c).slice(0, 3);
        if (top.length) L.push(`記録で、よく使うカード：${top.map(([c, u]) => `${short(c)}（${Math.max(1, Math.round(u.t / u.c))}ターン目くらい）`).join("")}`);
      }
      out.push(L.length ? `${TL}のことは…\n${L.join("\n")}` : `${TL}のことは、まだ何も教えてもらっていないよ。教えてくれたら覚えるね。`);
    });

  // ---- 何の話かわからない：言葉が重なる前の答えを探す ----
  if (!out.length) {
    const ws = words(t);
    const hit = ws.length
      ? free
          .map((f) => [f, ws.filter((w) => String(f.q || "").includes(w) || String(f.a || "").includes(w)).length])
          .filter((x) => x[1] > 0)
          .sort((a, b) => b[1] - a[1] || (b[0].at || 0) - (a[0].at || 0))
          .slice(0, 3)
          .map((x) => x[0])
      : [];
    if (hit.length) out.push(`それに近いことを、前にこう教えてもらったよ：\n${hit.map(quote).join("\n")}`);
    else out.push("ごめん、そのことはまだ何も覚えていないみたい。カードの名前（《》）や「マナ」「攻撃」「使う順番」「守り」などの言葉で聞いてくれると探しやすいよ。教えてくれたら覚えるね。");
  }
  return out.join("\n\n");
}
