// CPUの学習が入っている置き場（localStorage のキー）の一覧。ここ1か所だけ（2026-12-27 ユーザー「間違えて消しちゃってもいいようにバックアップ取っといて復元できるように」）。
// バックアップ（learnBackup.js）は LEARN を全部しまい、「学習をリセット」は reset の付いた物だけを消す。
// 【学習を覚えるキーを新しく足したら、必ずここへ】学習なら LEARN、学習でなければ NOT_LEARN。どちらにもない dmlog_cpu_… があると tools/learn-backup-test.mjs が NG になる
// g：画面に出す種類・n：中身の数え方（1件以上の時だけ出す）・u：数の単位・ev：戻した後に知らせるイベント
const len = (v) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);
const taught = (v) => Object.values(v || {}).reduce((a, p) => { const n = (p && p.notes) || {}; return a + len(n.policy) + len(n.ex) + len(n.order) + len(n.les) + len(n.words) + len(n.memo) + len(n.roles) + len(n.demo) + len(n.free); }, 0);
const plays = (v) => Math.max(0, ...Object.values(v || {}).map((p) => (p && +p.games) || 0));
export const LEARN = [
  { k: "dmlog_cpu_rl", g: "強化学習", n: (v) => (v && +v.games) || 0, u: "回の対戦", ev: "dmlog-cpu-rl", reset: 1 },
  { k: "dmlog_cpu_rl", g: "まねして学んだ判断", n: (v) => (v && +v.bc) || 0, u: "回", reset: 1 },
  { k: "dmlog_cpu_prof", g: "教えたこと", n: taught, u: "件", ev: "dmlog-cpu-askmode" },
  { k: "dmlog_cpu_prof", g: "あなたのプレーの記録", n: plays, u: "戦" },
  { k: "dmlog_cpu_nick", g: "呼び名", n: len, u: "件", ev: "dmlog-cpu-nick" },
  { k: "dmlog_cpu_nick_pend" },
  { k: "dmlog_cpu_chat", g: "チャット", n: len, u: "件", ev: "dmlog-cpu-chat" },
  { k: "dmlog_cpu_deckinfo", g: "デッキごとの動き方", n: len, u: "個" },
  { k: "dmlog_cpu_guide", ev: "dmlog-cpu-guide" }, // 記事から学んだ回し方（中身は deckinfo に入る。これは「もう調べた」の印）
  { k: "dmlog_cpu_games", g: "試合のまとめ", n: len, u: "戦" },
  { k: "dmlog_cpu_princ", g: "考え方の直し", n: len, u: "件" },
  { k: "dmlog_cpu_lessons", g: "振り返りの教え", n: len, u: "件" },
  { k: "dmlog_cpu_recheck", ev: "dmlog-cpu-recheck" },
  { k: "dmlog_cpu_proposals", g: "入れた改善", n: (v) => (Array.isArray(v) ? v : []).filter((p) => p && p.st === "adopted").length, u: "件", ev: "dmlog-cpu-proposals" },
  // 「改善の提案」で入れた物の中身
  { k: "dmlog_cpu_flags" },
  { k: "dmlog_cpu_fix" },
  { k: "dmlog_cpu_tune" },
  { k: "dmlog_cpu_value", ev: "dmlog-cpu-self" },
  { k: "dmlog_cpu_dplan", g: "デッキの方針", n: (v) => ((v && v.list) || []).filter((p) => p && !p.del).length, u: "件" }, // 本人が貼った方針（cpuDeckPlan.js）
  { k: "dmlog_cpu_joseki" }, // 定石（枝 joseki。先に入れてある）
];
export const LEARN_KEYS = [...new Set(LEARN.map((x) => x.k))];
export const RESET_KEYS = [...new Set(LEARN.filter((x) => x.reset).map((x) => x.k))];
// 学習ではない物：設定・デッキ・対戦の途中・見るだけの記録・自己対戦のためしの途中
export const NOT_LEARN = ["dmlog_cpu_rl_opt", "dmlog_cpu_deck", "dmlog_cpu_mydeck", "dmlog_cpu_first", "dmlog_cpu_rand", "dmlog_cpu_skip", "dmlog_cpu_demo", "dmlog_cpu_selfwant", "dmlog_cpu_selflive", "dmlog_cpu_selfheavy", "dmlog_cpu_job", "dmlog_cpu_plan", "dmlog_cpu_cand", "dmlog_cpu_meta", "dmlog_cpu_think", "dmlog_cpu_review", "dmlog_cpu_review_on", "dmlog_cpu_selfreal", "dmlog_cpu_selfrev", "dmlog_cpu_joslearn", "dmlog_cpu_booklearn", "dmlog_cpu_reach", "dmlog_cpu_selfmark", "dmlog_cpu_selfpace"];

// 中身を短い文に：[["強化学習", "312回の対戦"], …]（data：{ キー：文字列 }）
export function learnSum(data) {
  const out = [];
  LEARN.forEach(({ k, g, n, u }) => {
    if (!g || typeof data[k] !== "string") return;
    try {
      const c = n(JSON.parse(data[k]));
      if (c > 0) out.push([g, `${c.toLocaleString()}${u}`]);
    } catch { /* 読めない物は数えない */ }
  });
  return out;
}
