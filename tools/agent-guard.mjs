// 役割ごとのエージェント（.claude/agents/）が、担当外のファイルを書きかえないようにする見張り。
// エージェント定義の hooks（PreToolUse の Edit|Write|NotebookEdit）から呼ばれる。
// 使い方: node tools/agent-guard.mjs <担当のパターン…>
//   パターンはリポジトリからの道のり。* は「/ 以外の何文字でも」、** は「何階層でも」。
//   例: node tools/agent-guard.mjs "src/effects.js" "src/fx/**" "tools/*-test.mjs" "docs/**"
// 担当内なら何も出さずに終わる（0）。担当外なら理由を出して止める（2 = ツールの実行を止める）。
// 手元での確かめ方: echo '{"tool_input":{"file_path":"src/cards.jsx"}}' | node tools/agent-guard.mjs "src/fx/**"
import { relative, isAbsolute, resolve } from "node:path";

const toRe = (g) =>
  new RegExp("^" + g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\/?/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*") + "$");

export function allowed(file, patterns, cwd = process.cwd()) {
  if (!file) return true; // 道のりのない操作は対象外
  const abs = isAbsolute(file) ? file : resolve(cwd, file);
  const bases = [cwd, process.env.CLAUDE_PROJECT_DIR].filter(Boolean);
  const rels = bases.map((b) => relative(b, abs)).filter((r) => r && !r.startsWith(".."));
  // リポジトリの外（一時フォルダなど）は止めない。ただし作業用の別フォルダ（worktree）の中は道のりで判定する
  const wt = abs.match(/\.claude\/worktrees\/[^/]+\/(.*)$/);
  if (wt) rels.push(wt[1]);
  if (!rels.length) return true;
  const res = patterns.map(toRe);
  return rels.some((r) => res.some((re) => re.test(r.split("\\").join("/"))));
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());
if (isMain) {
  const patterns = process.argv.slice(2);
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => (raw += c));
  process.stdin.on("end", () => {
    let input = {};
    try { input = JSON.parse(raw || "{}"); } catch { process.exit(0); }
    const ti = input.tool_input || {};
    const file = ti.file_path || ti.notebook_path || ti.path;
    if (allowed(file, patterns, input.cwd || process.cwd())) process.exit(0);
    process.stderr.write(
      `担当外のファイルです: ${file}\nこの係が書きかえてよいのは: ${patterns.join(" / ")}\n` +
      `担当外の直しが要るときは、自分では直さず「担当外で直したいこと（ファイル・関数・理由）」として報告に書いてください。\n`
    );
    process.exit(2);
  });
}
