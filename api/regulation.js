// 公式サイトの殿堂レギュレーションのページを読み、プレミアム殿堂・殿堂入り・コンビの一覧を返す（Vercel のサーバー関数）。
// 結果は1日キャッシュするので、公式が更新されると遅くとも1日ほどでアプリに反映される。
const URL = "https://dm.takaratomy.co.jp/rule/regulation/";

function decode(s) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

export function parseRegulation(html) {
  const text = decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "\n"));
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const section = (start, end) => {
    const i = lines.indexOf(start);
    if (i < 0) return null;
    const j = lines.indexOf(end, i + 1);
    return lines.slice(i, j < 0 ? undefined : j);
  };
  const names = (ls) => {
    const out = [];
    for (const l of ls || []) {
      const m = /^[《≪](.+)[》≫]$/.exec(l);
      if (!m) continue;
      const n = m[1].replace(/\s*\/\s*/g, "／").trim();
      if (!out.includes(n)) out.push(n);
    }
    return out;
  };
  const premium = names(section("プレミアム殿堂入りカード", "殿堂入りカード"));
  const hall = names(section("殿堂入りカード", "殿堂解除カード"));
  const cn = names(section("プレミアム殿堂コンビカード", "プレミアム殿堂超次元コンビカード"));
  const combos = [];
  for (let i = 0; i + 1 < cn.length; i += 2) combos.push([cn[i], cn[i + 1]]);
  const date = (/(\d{4})\/(\d{1,2})\/(\d{1,2})より適用/.exec(text) || []).slice(1).map((x) => x.padStart(2, "0")).join("-");
  return { date, premium, hall, combos };
}

export default async function handler(req, res) {
  try {
    const r = await fetch(URL, { headers: { "user-agent": "Mozilla/5.0 (compatible; DmLog)" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = parseRegulation(await r.text());
    // 読み取りに失敗したとき（ページの形が変わったなど）は、空の一覧を返さずエラーにする
    if (data.premium.length < 10 || data.hall.length < 10) throw new Error("parse");
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    res.status(200).json(data);
  } catch (e) {
    res.setHeader("Cache-Control", "no-store");
    res.status(502).json({ error: String(e.message || e) });
  }
}
