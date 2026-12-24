// 「田園補完計画」（https://supersolenoid.jp/ ・FC2ブログ）の週1記事「オリジナルCS入賞数ランキング(M/D～M/D)」の文を
// 貼り付けると、その週のデッキ使用率（外部の使用率 externalMetaShares）として読み取る。
// - 記事の本文は「入賞数N位(X件、Y%) ・デッキA(内訳) ・デッキB」の形。同じ順位に複数のデッキが並ぶ（同率）。
// - 「母数1のデッキ」は1件ずつの寄せ集めなので入れない（これまでの手入力と同じ）。
// - ページ全体をコピーしても、複数週の記事をまとめて貼ってもよい（順位が1位に戻るたびに別の週として読む）。
// - サーバーからの自動取得は、ブログ側がデータセンターからのアクセスを断っているため行わない（2026-12-19 確認）。
// - デッキ名は guessDeckName で、図鑑（別名・統合しない指定）と過去の使用率の名前に寄せる。純粋な関数のみ（テスト：tools/metapaste-test.mjs）。

export const METAPASTE_SOURCE = { name: "田園補完計画", url: "https://supersolenoid.jp/" };

const pad = (n) => String(n).padStart(2, "0");

// その日を含む週の月曜（"YYYY-MM-DD"）
export function mondayOf(y, m, d) {
  const t = new Date(Date.UTC(y, m - 1, d));
  const day = t.getUTCDay(); // 0=日
  t.setUTCDate(t.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

// 年の書かれていない月日は、today（"YYYY-MM-DD"）より先にならない一番近い年にする
function withYear(m, d, today) {
  let y = Number(today.slice(0, 4));
  if (`${y}-${pad(m)}-${pad(d)}` > today) y -= 1;
  return y;
}

const RANK_RE = /入賞数\s*(\d+)\s*位\s*[(（]\s*(\d+)\s*件\s*[、,，]\s*([\d.]+)\s*[%％]\s*[)）]/g;
const PERIOD_RE = /(?:(\d{4})\s*[/／年]\s*)?(\d{1,2})\s*[/／月]\s*(\d{1,2})\s*日?\s*[～~〜\-－]\s*(?:\d{4}\s*[/／年]\s*)?(\d{1,2})\s*[/／月]\s*(\d{1,2})/g;
const TOTAL_RE = /母数\s*[:：]?\s*(\d+)/g;

// pos より前で一番近いもの
function lastBefore(re, text, pos) {
  re.lastIndex = 0;
  let hit = null;
  let m;
  while ((m = re.exec(text)) && m.index < pos) hit = m;
  return hit;
}

// 1つの順位の後ろの文から「・デッキ名(内訳)」を取り出す。かっこの外の空白・改行か次の「・」で区切る
function splitDecks(seg) {
  const out = [];
  let depth = 0;
  let cur = null;
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i];
    if (c === "(" || c === "（") depth++;
    else if ((c === ")" || c === "）") && depth > 0) depth--;
    if (depth === 0 && (c === "・" || c === "･")) {
      const prev = i === 0 ? " " : seg[i - 1];
      if (/[\s)）]/.test(prev) || cur === null) {
        if (cur !== null && cur.trim()) out.push(cur);
        cur = "";
        continue;
      }
    }
    if (depth === 0 && /\s/.test(c)) {
      if (cur !== null && cur.trim()) {
        out.push(cur);
        cur = null;
      }
      continue;
    }
    if (cur !== null) cur += c;
  }
  if (cur !== null && cur.trim()) out.push(cur);
  return out
    .map((s) => {
      const m = s.match(/^([^(（]+)(?:[(（](.*)[)）])?/);
      if (!m) return null;
      return { name: m[1].trim(), detail: (m[2] || "").trim() };
    })
    .filter((x) => x && x.name && !/^母数/.test(x.name));
}

// 貼り付けた文 → [{ weekKey, from, to, total, rows:[{name, detail, count, percentage}], warnings:[] }]
export function parseRankingText(text, today = new Date().toISOString().slice(0, 10)) {
  const src = String(text || "").normalize("NFC");
  const heads = [];
  RANK_RE.lastIndex = 0;
  let m;
  while ((m = RANK_RE.exec(src))) {
    heads.push({ idx: m.index, end: m.index + m[0].length, rank: Number(m[1]), count: Number(m[2]), pct: Number(m[3]) });
  }
  if (!heads.length) return [];
  // 順位が戻ったところで別の週（別の記事）
  const runs = [];
  heads.forEach((h, i) => {
    if (i === 0 || h.rank <= heads[i - 1].rank) runs.push([]);
    runs[runs.length - 1].push(h);
  });
  const weeks = [];
  runs.forEach((run) => {
    const start = run[0].idx;
    const p = lastBefore(PERIOD_RE, src, start);
    const tot = lastBefore(TOTAL_RE, src, start);
    const warnings = [];
    let weekKey = null;
    let from = "";
    let to = "";
    if (p) {
      const fm = Number(p[2]);
      const fd = Number(p[3]);
      const y = p[1] ? Number(p[1]) : withYear(fm, fd, today);
      weekKey = mondayOf(y, fm, fd);
      from = `${y}-${pad(fm)}-${pad(fd)}`;
      to = `${pad(Number(p[4]))}-${pad(Number(p[5]))}`;
    } else warnings.push("集計期間が見つかりませんでした");
    const total = tot ? Number(tot[1]) : null;
    const rows = [];
    run.forEach((h, i) => {
      const next = i + 1 < run.length ? run[i + 1].idx : src.length;
      let seg = src.slice(h.end, next);
      if (i + 1 === run.length) {
        const stop = seg.search(/母数\s*1\s*の|\n\s*\n/);
        if (stop >= 0) seg = seg.slice(0, stop);
      }
      const decks = splitDecks(seg);
      if (!decks.length) warnings.push(`入賞数${h.rank}位のデッキ名が見つかりませんでした`);
      decks.forEach((d) => rows.push({ name: d.name, detail: d.detail, count: h.count, percentage: h.pct }));
      // 件数と割合が母数と合っているか（読み取りの確かめ）
      if (total && Math.abs((h.count / total) * 100 - h.pct) > 0.2) {
        warnings.push(`入賞数${h.rank}位の割合（${h.pct}%）が件数と合いません`);
      }
    });
    // 同率の並びが順位の数と合っているか
    run.forEach((h, i) => {
      if (i + 1 < run.length) {
        const n = rows.filter((r) => r.count === h.count && r.percentage === h.pct).length;
        const gap = run[i + 1].rank - h.rank;
        if (n !== gap) warnings.push(`入賞数${h.rank}位のデッキ数（${n}）が順位の並び（${gap}）と合いません`);
      }
    });
    if (rows.length) weeks.push({ weekKey, from, to, total, rows, warnings });
  });
  // 同じ週が2回出たら後のほう
  const byWeek = new Map();
  weeks.forEach((w) => byWeek.set(w.weekKey || `?${byWeek.size}`, w));
  return [...byWeek.values()];
}

// ---- デッキ名を自分の名前に寄せる ----

export function normName(n) {
  return (n || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･\-_/＆&+＋()（）]/g, "");
}

// 内訳から「ほとんどがこの型」を取り出す：「全てトリーヴァ」→トリーヴァ、「アナカラー16、型不明1」→アナカラー（2/3以上）
export function mainType(detail) {
  const d = (detail || "").normalize("NFC");
  const all = d.match(/^(?:内)?全て(.+?)(?:型)?$/);
  if (all) return all[1].trim();
  const parts = d.split(/[、,，]/).map((s) => s.trim()).filter(Boolean);
  const nums = parts
    .map((s) => s.match(/^(?:内)?(.+?)(\d+)$/))
    .filter(Boolean)
    .map((x) => ({ t: x[1].replace(/型$/, "").trim(), n: Number(x[2]) }));
  const sum = nums.reduce((a, x) => a + x.n, 0);
  if (!sum) return "";
  // 「トリーヴァ25、トリーヴァドギラゴン逆入り18」は、どちらもトリーヴァとして数える
  const sumOf = (t) => nums.reduce((a, x) => a + (x.t.startsWith(t) ? x.n : 0), 0);
  const top = nums.map((x) => ({ t: x.t, n: sumOf(x.t) })).reduce((a, x) => (x.n > a.n ? x : a));
  if (top.n / sum < 2 / 3 || /不明/.test(top.t)) return "";
  return top.t;
}

// ctx：{ profiles:[{deckType, aliases, distinct}], meta:[{weekKey, deckType, src}] }
// 返り値：自分の名前（見つからなければ記事の名前のまま）
export function guessDeckName(raw, detail, ctx = {}) {
  const name = (raw || "").trim();
  if (!name) return name;
  const profiles = ctx.profiles || [];
  const meta = ctx.meta || [];
  const key = normName(name);
  // 「統合しない」と決めた名前はそのまま（「4c創世竜とは統合しない」でも、図鑑の別名でほかのデッキに寄せてある名前は下で寄せる）
  const aliased = profiles.some((p) => normName(p.deckType) !== key && (p.aliases || []).some((a) => normName(a) === key));
  if (!aliased && profiles.some((p) => (p.distinct || []).some((x) => normName(x) === key))) return name;
  // 1) 前に同じ記事名で取り込んだもの（いまの名前。名前を変えたり統合したりしても追いかける）
  const learned = meta
    .filter((e) => e.src && normName(e.src) === key)
    .sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1))[0];
  // 2) 図鑑の名前・別名
  const alias = {};
  profiles.forEach((p) => {
    const c = (p.deckType || "").trim();
    if (!c) return;
    alias[normName(c)] = c;
    (p.aliases || []).forEach((a) => {
      if (normName(a)) alias[normName(a)] = c;
    });
  });
  if (learned) return alias[normName(learned.deckType)] || learned.deckType;
  // 別名（代表の名前そのものは、下の「同じ名前」で扱う）
  if (alias[key] && normName(alias[key]) !== key) return alias[key];
  // 候補：図鑑の名前と、過去の使用率の名前（新しい週ほど優先）
  const recent = {};
  meta.forEach((e) => {
    const n = (e.deckType || "").trim();
    if (n && (!recent[n] || e.weekKey > recent[n])) recent[n] = e.weekKey;
  });
  profiles.forEach((p) => {
    const n = (p.deckType || "").trim();
    if (n && !(n in recent)) recent[n] = "";
  });
  const known = Object.keys(recent);
  const pick = (list) => {
    if (!list.length) return null;
    return [...list].sort((a, b) => (recent[b] || "").localeCompare(recent[a] || "") || a.length - b.length)[0];
  };
  const exact = known.find((n) => normName(n) === key);
  // 3) 内訳の型をつけた名前（創世竜＋全てトリーヴァ→トリーヴァ創世竜、生徒会組＋アナカラー16→アナカラー生徒会）。
  //    同じ名前もあるときは、最近の使用率で使っているほうにする
  const type = mainType(detail);
  const core = key.replace(/(組|系)$/, "");
  if (type && core.length >= 2) {
    const tk = normName(type);
    const hit = pick(known.filter((n) => n !== exact && normName(n).includes(tk) && normName(n).includes(core)));
    if (hit && (!exact || (recent[hit] || "") > (recent[exact] || ""))) return hit;
  }
  if (exact) return exact;
  if (key.length >= 3) {
    // 4) 記事名で終わる自分の名前（サムライ→リースサムライ）。1つに決まるときだけ
    const ends = known.filter((n) => normName(n).endsWith(key));
    if (ends.length === 1) return ends[0];
    // 「A/B」と付けた自分の名前の A か B（ザゼゼーン → ザゼゼーン/ウィリデ）。1つに決まるときだけ
    const slash = known.filter((n) => /[/／]/.test(n) && n.split(/[/／]/).some((x) => normName(x) === key));
    if (slash.length === 1) return slash[0];
    // 5) 自分の名前が記事名の頭（ゴルギーオージャー→ゴルギー）
    const heads = known.filter((n) => normName(n).length >= 3 && key.startsWith(normName(n)));
    const h = pick(heads.sort((a, b) => normName(b).length - normName(a).length).slice(0, 1));
    if (h) return h;
  }
  // 6) 「A&B」は A で探す（ドギラゴン王道&ドギラダンテ刈 → …ドギラゴン王道）
  const amp = name.split(/[&＆]/);
  if (amp.length > 1 && amp[0].trim().length >= 3) {
    const k0 = normName(amp[0]);
    const hit = pick(known.filter((n) => normName(n).endsWith(k0)));
    if (hit) return hit;
  }
  return name;
}

// 読み取った1週分を、保存する行にする（同じ名前に寄ったものは割合を合算。src に記事の名前を残す）
export function toMetaRows(week, ctx) {
  const merged = new Map();
  week.rows.forEach((r) => {
    const n = guessDeckName(r.name, r.detail, ctx);
    const cur = merged.get(n);
    if (cur) {
      cur.percentage = Math.round((cur.percentage + r.percentage) * 10) / 10;
    } else merged.set(n, { deckType: n, percentage: r.percentage, src: r.name });
  });
  return [...merged.values()];
}
