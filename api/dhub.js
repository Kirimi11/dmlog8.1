// CSシミュレーター（src/csSim.js）：リストのないデッキ名を DUEL HUB（CS 結果・オリジナル）で探し、その型の主流の形に近い入賞リストを返す（Vercel のサーバー関数）。
// GET /api/dhub?names=名前1,名前2（8件まで）→ { found: { 名前: { arch, slug, url, entries, cards: [{ name, q, zone }] } }, archetypes: 件数 }
// 取りに行くのは「CS 結果」1ページ＋見つかった型のページだけ（間を少しあける）。結果は 6 時間キャッシュ。
// 読み方は tools/tierlists/update.py と同じ（Next.js のページに埋め込まれたデータ）。
const BASE = "https://www.duel-hub.com";
const UA = "Mozilla/5.0 (compatible; DmLog-cssim/1.0)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path) {
  const r = await fetch(BASE + path, { headers: { "User-Agent": UA, "Accept-Language": "ja" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

export function rscText(html) {
  const out = [];
  const re = /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g;
  let m;
  while ((m = re.exec(html))) {
    try {
      const a = JSON.parse(m[1]);
      if (a.length > 1 && typeof a[1] === "string") out.push(a[1]);
    } catch {
      /* 読めない塊は飛ばす */
    }
  }
  return out.join("");
}

const strip = (s) =>
  s
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

// 「CS 結果」のページにある型の一覧：[{ slug, name }]（上位も「その他」も）
export function parseArchetypes(html) {
  const out = new Map();
  const add = (slug, name) => {
    const n = String(name || "").normalize("NFC").trim();
    if (!slug || !n || out.has(slug) || /^[\d.%％]+$/.test(n) || /^[▲▼±]/.test(n) || /^(入賞|優勝|その他|もっと見る)/.test(n)) return;
    out.set(slug, n);
  };
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const re = /<a[^>]*href="\/cs\/archetypes\/([\w-]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(body))) {
    // 数字・入賞数・前の週との差（▲ 2.4pt など）は名前ではない
    const parts = strip(m[2]).filter((t) => !/^[\d.%％#]+$/.test(t) && !/^(入賞|優勝)/.test(t) && !/名$/.test(t) && !/^[▲▼±]/.test(t) && !/pt$/.test(t));
    add(m[1], parts.sort((a, b) => b.length - a.length)[0]);
  }
  // 埋め込みデータ側（"href":"/cs/archetypes/slug" の近くの "children":"名前"）
  const s = rscText(html);
  const re2 = /"href":"\/cs\/archetypes\/([\w-]+)"[^\]]{0,400}?"children":"([^"]{2,40})"/g;
  while ((m = re2.exec(s))) add(m[1], m[2]);
  return [...out].map(([slug, name]) => ({ slug, name }));
}

// 型のページの入賞リスト：[{ place, tournament, date, tid, cards: [{ name, zone, q }] }]（ページの順）
export function parseEntries(html) {
  const s = rscText(html);
  const out = [];
  const re = /"entryId":"([^"]+)","cards":/g;
  let m;
  while ((m = re.exec(s))) {
    let arr = null;
    // 配列の終わりを括弧の数で探す
    let depth = 0;
    let inStr = false;
    for (let i = m.index + m[0].length; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (ch === "\\") i++;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === "[" || ch === "{") depth++;
      else if (ch === "]" || ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            arr = JSON.parse(s.slice(m.index + m[0].length, i + 1));
          } catch {
            arr = null;
          }
          break;
        }
      }
    }
    const cards = (Array.isArray(arr) ? arr : [])
      .filter((x) => x && x.card && x.card.name)
      .map((x) => ({ name: x.card.name, zone: x.zone || "main", q: +x.quantity || 0 }));
    const head = s.slice(Math.max(0, m.index - 3000), m.index);
    const t = [...head.matchAll(/"href":"\/cs\/tournaments\/([\w-]+)","className":"[^"]*","children":"([^"]*)"\}\],\["\$","span",null,\{"className":"[^"]*","children":"([^"]*)"/g)];
    const place = [...head.matchAll(/"(優勝|準優勝|3位|4位|ベスト4|ベスト8|ベスト16|\d+位)"/g)];
    const last = t[t.length - 1];
    out.push({ place: place.length ? place[place.length - 1][1] : "", tid: last ? last[1] : "", tournament: last ? last[2] : "", date: last ? last[3] : "", cards });
  }
  return out;
}

// 主流の形に近いリスト（ほかのリストと共通する枚数がいちばん多い。同点なら順位の高いほう）。メイン40枚だけ
export function pickRepresentative(entries) {
  const main = (e) => e.cards.filter((c) => c.zone === "main").reduce((n, c) => n + c.q, 0);
  const ok = entries.filter((e) => main(e) === 40);
  if (!ok.length) return null;
  const ov = (a, b) => {
    const qa = {};
    a.cards.forEach((c) => (qa[c.name] = (qa[c.name] || 0) + c.q));
    return b.cards.reduce((n, c) => n + Math.min(c.q, qa[c.name] || 0), 0);
  };
  let best = null;
  let bs = -1;
  ok.forEach((e) => {
    const sc = ok.reduce((n, o) => (o === e ? n : n + ov(e, o)), 0);
    if (sc > bs) (best = e), (bs = sc);
  });
  return best;
}

// 名前どうしのそろえ（src/csSim.js の normArch と同じ考え。サーバー関数から src を読まないよう、ここにも置く）
const COLOR_RE = /^(?:[2-5]c|[2-5]色|単|火|水|光|闇|自然|ゼロ|無色|赤|青|白|黒|緑|黄|紫)+/;
const normFull = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･()（）[\]【】「」『』"'’”“!！?？、。,.:：/／\-‐－―ー〜~＆&]/g, "")
    .replace(/(組|系|型)$/, "");
const normArch = (s) => {
  const t = normFull(s);
  const c = t.replace(COLOR_RE, "");
  return c.length >= 2 ? c : t;
};
function lcs(a, b) {
  let best = 0;
  const prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const t = prev[j];
      prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      if (prev[j] > best) best = prev[j];
      diag = t;
    }
  }
  return best;
}
export function findArch(name, archs) {
  const full = normFull(name);
  const core = normArch(name);
  let best = null;
  archs.forEach((a) => {
    const af = normFull(a.name);
    const ac = normArch(a.name);
    let sc = af === full ? 1 : ac === core ? 0.95 : lcs(core, ac) / Math.max(core.length, ac.length);
    if (sc < 0.75) sc = 0;
    if (sc && (!best || sc > best.sc)) best = { ...a, sc };
  });
  return best;
}

let cache = { at: 0, archs: null };
export default async function handler(req, res) {
  const names = String((req.query && req.query.names) || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
  if (!names.length) return res.status(400).json({ error: "names がありません" });
  try {
    if (!cache.archs || Date.now() - cache.at > 6 * 3600 * 1000) {
      const top = await get("/cs");
      cache = { at: Date.now(), archs: parseArchetypes(top) };
    }
    const found = {};
    const pages = {};
    for (const n of names) {
      const a = findArch(n, cache.archs);
      if (!a) continue;
      if (!pages[a.slug]) {
        if (Object.keys(pages).length) await sleep(1500);
        try {
          pages[a.slug] = parseEntries(await get(`/cs/archetypes/${a.slug}?sort=rank`));
        } catch {
          pages[a.slug] = [];
        }
      }
      const e = pickRepresentative(pages[a.slug]);
      if (!e) continue;
      found[n] = {
        arch: a.name,
        slug: a.slug,
        url: e.tid ? `${BASE}/cs/tournaments/${e.tid}` : `${BASE}/cs/archetypes/${a.slug}`,
        from: [e.place, e.tournament, e.date].filter(Boolean).join(" "),
        entries: pages[a.slug].length,
        cards: e.cards,
      };
    }
    res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
    return res.status(200).json({ found, archetypes: cache.archs.length });
  } catch (e) {
    return res.status(502).json({ error: String((e && e.message) || e) });
  }
}
