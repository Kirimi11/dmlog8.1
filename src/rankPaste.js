// 大会の順位のページの文 → 自分の順位・ポイント・参加人数（2026-12-27）
// ページを自動で取りに行くことはしない（大会サイトの規約で、まとめて取ることが止められている）。本人が開いてコピーした文だけを読む。
// ほかの人の名前は、どの大会かを当てるのに使うだけで、どこにも残さない。
import { clean, dayOf, fk, takeDate, tcore } from "./memoParse.js";

export const NAMES_KEY = "dmlog_entry_names"; // 大会での登録名（1行に1つ・この端末だけ）
export const loadNames = () => { try { return String(localStorage.getItem(NAMES_KEY) || ""); } catch { return ""; } };
export const saveNames = (v) => { try { localStorage.setItem(NAMES_KEY, v); } catch { /* 保存できなくても使える */ } };

// 名前をくらべる形：絵文字・空白・全角半角・大文字小文字の違いだけをならす（一部だけ同じ名前は、別の人）
const nk = (x) => String(x || "").normalize("NFKC").replace(/[\p{Extended_Pictographic}\u200d\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}\s]/gu, "").toLowerCase();
const PT = /\s*([\d,]+) ?(?:pt|ポイント)$/i;
const RANK = /^(?:(\d{1,4})位?|(棄権|ドロップ|drop))$/i;

// → [{ title, date, prelim, people, rows:[{ rank, name, pts }] }]
export function parseStandings(text) {
  // 表は、1行に並ぶ形（空白・タブ）と、1マスずつ改行される形の両方がある
  const cells = [];
  for (const line of String(text || "").replace(/\r/g, "").split("\n")) {
    const l = line.replace(/[\ue000-\uf8ff\u{f0000}-\u{fffff}]/gu, "").trim();
    if (!l) continue;
    const m = /^(\d{1,4}位?|棄権|ドロップ)[ \t\u3000]+(\S.*)$/.exec(l);
    if (/^順位[ \t\u3000]+/.test(l)) cells.push(...l.split(/[ \t\u3000]+/));
    else if (m) { cells.push(m[1], ...m[2].split("\t")); }
    else cells.push(...l.split("\t"));
  }
  const c = cells.map((x) => x.trim()).filter(Boolean);
  const out = [];
  let title = "", date = "", prelim = false;
  for (let i = 0; i < c.length; i++) {
    if (c[i] === "順位" && /^(?:名前|プレイヤー|選手|参加者|氏名)/.test(c[i + 1] || "")) {
      let j = i + 1;
      while (j < c.length && j - i < 9 && !RANK.test(c[j])) j++;
      const extra = j - i - 2; // 名前の後ろの列の数（勝点など）
      const rows = [];
      while (j < c.length && RANK.test(c[j]) && c[j + 1] !== undefined) {
        const m = RANK.exec(c[j]);
        let name = c[j + 1], pts = null;
        j += 2;
        const p = PT.exec(name);
        if (p && p.index > 0) { pts = +p[1].replace(/,/g, ""); name = name.slice(0, p.index); }
        else if (/^[\d,]+ ?pt$/i.test(c[j] || "")) { pts = +c[j].replace(/[^\d]/g, ""); j++; }
        for (let k = 0; k < extra && j < c.length && /^[\d.,%\-–/ ]+$/.test(c[j]); k++) j++;
        rows.push({ rank: m[1] ? +m[1] : null, name, pts });
      }
      if (rows.length) out.push({ title, date, prelim, people: rows.length, rows });
      title = ""; date = ""; prelim = false;
      i = j - 1;
      continue;
    }
    if (/^予選順位$|予選.*順位$/.test(c[i])) prelim = true;
    if (/最終順位/.test(c[i])) prelim = false;
    if (/cs|杯|カップ|チャンピオンシップ|championship/i.test(c[i]) && c[i].length <= 60 && !(title && / in /i.test(title) && !/ in /i.test(c[i]))) title = c[i];
    const d = /(20\d\d)[/.年-] ?(\d{1,2})[/.月-] ?(\d{1,2})|(\d{1,2})月(\d{1,2})日/.exec(c[i]);
    if (d) date = d[0];
  }
  return out;
}

// 自分の行：全部同じ名前だけ。絵文字まで同じ人が1人なら、その人
export function findMe(rows, names) {
  const list = String(names || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
  const same = rows.filter((r) => list.some((n) => nk(n) && nk(n) === nk(r.name)));
  if (same.length < 2) return same;
  const exact = same.filter((r) => list.includes(r.name.trim()));
  return exact.length === 1 ? exact : same;
}

// どの大会の順位か。evs：[{ key, date, tournament, opps:[相手の名前], rank }]
export function guessEvent(st, evs, today) {
  const names = new Set(st.rows.map((r) => fk(r.name)).filter(Boolean));
  const tk = fk(st.title), d = st.date ? takeDate(st.date, today) : null;
  const sc = evs.map((e) => {
    const t = tcore(e.tournament);
    const met = new Set(e.opps.map(fk).filter((n) => n.length >= 2 && names.has(n))).size;
    const named = t.length >= 2 && tk.includes(t);
    return { e, v: met * 3 + (named ? 4 : 0) + (d ? (d.date === e.date ? 6 : -20) : 0) - (e.need ? 0 : 3), met, named };
  }).sort((a, b) => b.v - a.v);
  const [a, b] = sc;
  const sure = a && a.v >= 4 && (!b || a.v > b.v);
  return { key: sure ? a.e.key : "", met: sure ? a.met : 0, order: sc.map((x) => x.e.key) };
}

// 自分の成績が一覧で出るページ（1行〜数行に、日付・大会名・順位）を貼った時
export function parseMyList(text, evs, today) {
  const ls = String(text || "").split("\n").map(clean).filter(Boolean);
  const recs = [];
  for (const l of ls) {
    const m = /(20\d\d)[/.年-] ?(\d{1,2})[/.月-] ?(\d{1,2})日?/.exec(l);
    const d = m ? takeDate(l.slice(m.index), today) : takeDate(l, today);
    if (d) recs.push({ date: d.date, t: l });
    else if (recs.length) recs[recs.length - 1].t += ` ${l}`;
  }
  const out = [];
  for (const r of recs) {
    const rk = /準優勝/.test(r.t) ? 2 : /優勝/.test(r.t) ? 1 : +((/(\d{1,4}) ?位/.exec(r.t) || [])[1] || 0);
    if (!rk) continue;
    const pts = (/([\d,]+) ?(?:pt|ポイント)/i.exec(r.t) || [])[1], pp = (/(\d{1,4}) ?(?:人|名)/.exec(r.t) || [])[1];
    const f = fk(r.t);
    const hit = evs.filter((e) => e.date === r.date && tcore(e.tournament).length >= 2 && f.includes(tcore(e.tournament)));
    if (hit.length === 1) out.push({ key: hit[0].key, rank: rk, pts: pts ? +pts.replace(/,/g, "") : null, people: pp ? +pp : null });
  }
  return out;
}
// 大会1つに順位・ポイントを入れた後の表（貼った時は fill：空いている所だけ埋める）
export function putRank(points, ev, r, fill) {
  const i = points.findIndex((p) => p.tournament === ev.tournament && p.date === ev.date), old = i >= 0 ? points[i] : null;
  const v = (a, b) => (fill ? a || b : b || a);
  const e = old
    ? { ...old, rank: v(old.rank, r.rank) || null, points: v(old.points, r.pts) || 0, participants: v(old.participants, r.people) || undefined }
    : { id: `pt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, tournament: ev.tournament, date: ev.date, points: r.pts || 0, rank: r.rank || null, deck: ev.deck || "", alwaysReflect: false, participants: r.people || undefined, judgeBonus: r.auto ? true : undefined };
  return old ? points.map((p, j) => (j === i ? e : p)) : [...points, e];
}
// 参加人数と順位からのポイント（ジャッジの分をふくむ。アプリの入力欄と同じ）
export const autoPts = (calc, people, rank) => { const c = calc && people > 0 && rank > 0 ? calc(people, rank, true) : null; return c && c.ok ? c.points : null; };
// 記録した大会（新しい順）。need：順位もポイントもまだ
export function eventsOf(matches, points) {
  const m = new Map();
  for (const x of matches) {
    const t = (x.tournament || "").trim();
    if (!t || t === "通信対戦") continue;
    const d = dayOf(x.date), k = `${d}|${t}`;
    if (!m.has(k)) m.set(k, { key: k, date: d, tournament: t, deck: x.myDeck || "", opps: [], w: 0, l: 0, rank: null, need: true });
    const e = m.get(k);
    if (x.opponent) e.opps.push(x.opponent);
    if (x.result === "win") e.w++; else if (x.result === "lose") e.l++;
  }
  for (const p of points) { const e = m.get(`${p.date}|${p.tournament}`); if (e) { e.rank = p.rank || null; e.pts = p.points; e.need = !(p.rank > 0 || p.points > 0); } }
  return [...m.values()].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
}
// 主催のページ（リンク集の題名が、大会名にふくまれる物。長く合う物を先に）
export function linkOf(ev, links) {
  const t = fk(ev.tournament);
  return (links || []).filter((l) => /^https:\/\//.test(l.url || "") && tcore(l.title || "").length >= 2 && (t.includes(tcore(l.title)) || fk(l.title).includes(tcore(ev.tournament)))).sort((a, b) => tcore(b.title).length - tcore(a.title).length)[0] || null;
}
