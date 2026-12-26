// 公式の「よくある質問」（public/qa.json）を、対戦の処理で試す順に仕分ける（12-26）
//   node tools/qa/sort.mjs           … 表（件数）と一覧（JSON）を作る
//   node tools/qa/sort.mjs --show 環境:置き換え 0 40   … その組の質問を短く並べる（読む用。1行目＝番号・カード）
// 済んだ番号：コード・テスト・報告に書いてある番号と、tools/qa/s-*.mjs の場面・tools/qa/done.json（番号: 理由。場面にしなくてよいと決めた物）
import fs from "node:fs"; import path from "node:path"; import { execSync } from "node:child_process";
const R = path.join(import.meta.dirname, "../.."), J = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
const Q = J("public/qa.json"), tier = J("public/tier-lists.json"), bench = J("tools/headless/bench-decks.json");
const envs = new Set(); for (const d of [...tier.decks, ...bench.decks]) for (const c of d.cards) for (const n of c.n.split("／")) envs.add(n), envs.add(c.n);
const ids = new Map(Q.q.map((x, i) => [x[0], i])), cards = Q.q.map(() => []);
for (const [n, l] of Object.entries(Q.by)) for (const i of l) cards[i].push(n);
const cited = new Set((execSync(`rg -o --no-filename -g '!tools/qa' -g '!node_modules' '\\b[1-4][0-9]{4}\\b' src tools docs CLAUDE.md PROGRESS.md; true`, { cwd: R, maxBuffer: 1e8 }) + "").split("\n").map(Number).filter((n) => ids.has(n)));
const doneF = path.join(R, "tools/qa/done.json"), done = fs.existsSync(doneF) ? J("tools/qa/done.json") : {};
for (const f of fs.readdirSync(path.join(R, "tools/qa")).filter((x) => /^s-.*\.mjs$/.test(x))) for (const m of fs.readFileSync(path.join(R, "tools/qa", f), "utf8").matchAll(/\bq: (\d{5})/g)) done[m[1]] = f; // 場面にした番号
// 対戦の処理に関係しない物
const NOT = [/殿堂|プレミアム殿堂|ツイン殿堂|デッキに(?!加え|戻|入れ直)[^。？]{0,20}(枚|入れ|組|構築)|構築(できます|する際|時)|超GRゾーンに[^。]{0,12}枚入れ|大会|イベント|フロア|スリーブ|イラスト違|同名カードとして|ドルマゲドン・?Xを使う場合.*最初/, /(とは(どういう|どのような|何です|なんです)|の意味|読み方|何と読|どういう意味)/];
const MECH = [
  ["敗北・山札切れ", /ゲームに負け|ゲームに勝|敗北|勝利|山札(が|の最後)[^。]{0,14}(なく|0枚|最後)|エクストラウィン|引き分け/],
  ["置き換え", /かわりに|代わりに|置換/],
  ["同時の誘発の順番", /同時に|どちら(を|が|の効果)?(先|から)|好きな順|順番|先に(解決|使|処理)|待機|誘発/],
  ["S・トリガー等", /S・トリガー|Ｓ・トリガー|S・バック|G・ストライク|サバキ|スーパー・S|シールド・フォース|鬼エンド|手札に加え(る|た)(時|前|かわり)/],
  ["封印・禁断", /封印|禁断/], ["進化・下のカード", /進化|下にある|下に(ある|重ね|置)|NEO|再構築|退化|メテオバーン/],
  ["合体・裏返し", /リンク|ゴッド|サイキック|ドラグハート|龍解|覚醒|ドリームメイト・フィールド|裏返|超次元|零龍|GRクリーチャー|GR召喚/],
  ["攻撃とブレイク", /攻撃|ブレイク|ブロック|革命チェンジ|侵略|アタック|シンパシー・アタック|ダイレクトアタック/],
  ["コストと使い方", /コスト|支払|マナの数字|マナ武装|シンパシー|召喚(する|でき)|唱え/], ["バトルとパワー", /バトル(し|に勝|に負|さ)|パワー/],
  ["選び方", /選(ぶ|べ|ばれ|ん|び)|指定|宣言/], ["常在の効果", /間、|常在|与え|無視|能力を(失|得)|すべて/],
];
const key = (t) => t.replace(/《[^》]*》|「[^」]*」/g, "#").replace(/類似例[\s\S]*/, "").replace(/\s+/g, "");
const seen = new Map(), out = [];
Q.q.forEach((x, i) => {
  const [no, date, q, a, old] = x, t = q + a, r = { no, i, date, old: !!old, cards: cards[i] };
  r.why = done[no] ? "済み（ここで）" : cited.has(no) ? "済み（前の作業）" : NOT.some((re) => re.test(q)) ? "対象外" : null;
  r.mech = (MECH.find(([, re]) => re.test(q)) || MECH.find(([, re]) => re.test(a)) || ["その他"])[0];
  r.env = cards[i].some((n) => envs.has(n));
  // 同じ文（カード名だけ違う）は、新しい方を代表にして1回にまとめる
  if (!r.why) { const k = key(q) + "|" + key(a).slice(0, 60); if (seen.has(k)) { r.why = "同じ質問"; r.same = seen.get(k); } else seen.set(k, no); }
  out.push(r);
});
const group = (r) => `${r.env ? "環境" : /敗北|置き換え|順番|封印|進化|S・トリガー/.test(r.mech) ? "複雑" : "残り"}:${r.mech}`;
const [, , cmd, ...arg] = process.argv, live = out.filter((r) => !r.why);
if (cmd === "--show") {
  const [g, from = 0, n = 40, w = 260] = arg, l = live.filter((r) => group(r).startsWith(g));
  console.log(`${g}：残り ${l.length}件`);
  const cut = (s, k) => { s = s.replace(/\s+/g, " ").replace(/類似例[:：][\s\S]*/, "").trim(); return s.length > k ? s.slice(0, k) + "…" : s; };
  for (const r of l.slice(+from, +from + +n)) console.log(`■${r.no}${r.old ? "旧" : " " + r.date} Q:${cut(Q.q[r.i][2], +w * 1.3)}\n A:${cut(Q.q[r.i][3], +w)}`);
} else {
  const cnt = (l, f) => l.reduce((m, r) => ((m[f(r)] = (m[f(r)] || 0) + 1), m), {});
  const res = { all: out.length, why: cnt(out.filter((r) => r.why), (r) => r.why), live: live.length, group: cnt(live, group) };
  console.log(res);
  if (cmd) { const by = {}; for (const r of live) (by[group(r)] ||= []).push(r.no); fs.writeFileSync(cmd, JSON.stringify({ ...res, by }, null, 0)); }
}
