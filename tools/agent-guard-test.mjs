// 役割ごとのエージェント（.claude/agents/）と、担当外のファイルを止める見張り（tools/agent-guard.mjs）のテスト
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { allowed } from "./agent-guard.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const ok = (c, m) => { if (c) console.log("OK " + m); else { fail++; console.log("NG " + m); } };

// 1) パターンの判定
const P = ["src/effects.js", "src/fx/**", "tools/*-test.mjs", "docs/**"];
ok(allowed("src/effects.js", P, root), "担当のファイルは通す");
ok(allowed(path.join(root, "src/fx/a.js"), P, root), "フォルダの下（絶対の道のり）も通す");
ok(allowed("docs/engine-spec/04-bug-catalogue.md", P, root), "** は何階層でも");
ok(allowed("tools/mera-test.mjs", P, root), "* はテストの名前に合う");
ok(!allowed("tools/run-tests.mjs", P, root), "テスト以外の道具は止める");
ok(!allowed("src/SoloPlay.jsx", P, root), "担当外のファイルは止める");
ok(!allowed("src/fxx.js", P, root), "似た名前でもフォルダ外は止める");
ok(allowed("/tmp/scratch.txt", P, root), "リポジトリの外は止めない");
ok(allowed(path.join(root, ".claude/worktrees/w1/src/fx/b.js"), P, root), "作業用の別フォルダ（worktree）の中も道のりで判定");
ok(!allowed(path.join(root, ".claude/worktrees/w1/src/cards.jsx"), P, root), "worktree の中の担当外は止める");
ok(allowed("src/cpu.js", ["src/cpu*.js"], root) && allowed("src/cpuMeta.js", ["src/cpu*.js"], root), "src/cpu*.js は cpu.js も cpuMeta.js も");

// 2) フックとして呼んだとき（終了コード 0=通す / 2=止める）
const run = (file, pats) => spawnSync(process.execPath, [path.join(root, "tools/agent-guard.mjs"), ...pats],
  { input: JSON.stringify({ tool_name: "Edit", tool_input: { file_path: file }, cwd: root }), encoding: "utf8" });
const r1 = run("src/fx/a.js", P), r2 = run("src/cards.jsx", P);
ok(r1.status === 0, "フック：担当内は 0");
ok(r2.status === 2 && /担当外/.test(r2.stderr), "フック：担当外は 2 と理由");

// 3) エージェント定義
const dir = path.join(root, ".claude/agents");
const agents = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
const guide = fs.readFileSync(path.join(root, "docs/agents.md"), "utf8");
for (const f of agents) {
  const s = fs.readFileSync(path.join(dir, f), "utf8");
  const fm = (s.match(/^---\n([\s\S]*?)\n---\n/) || [])[1] || "";
  const name = (fm.match(/^name:\s*(\S+)/m) || [])[1];
  const tools = (fm.match(/^tools:\s*(.+)$/m) || [])[1] || "";
  ok(name === f.replace(/\.md$/, ""), `${f}：name がファイル名と同じ`);
  ok(/^description:\s*\S/m.test(fm) && /^model:\s*(opus|sonnet|haiku)/m.test(fm), `${f}：説明とモデルがある`);
  ok(/omitClaudeMd:\s*true/.test(fm), `${f}：CLAUDE.md を読まずに始まる（必要な決まりは本文に）`);
  ok(guide.includes(name), `${f}：docs/agents.md の一覧にある`);
  ok(s.split("\n").length <= 60, `${f}：60行以内`);
  const writes = !tools || /\b(Edit|Write)\b/.test(tools);
  if (writes) {
    const cmd = (fm.match(/command:\s*(.+agent-guard\.mjs.+)$/m) || [])[1];
    ok(!!cmd && /matcher:\s*"Edit\|Write\|NotebookEdit"/.test(fm), `${f}：書きかえる係には見張りがある`);
    const pats = cmd ? [...cmd.split("agent-guard.mjs\"")[1].matchAll(/"([^"]*)"/g)].map((m) => m[1]) : [];
    // パターンが実在のファイルかフォルダを指しているか（書き間違いで全部止まる・全部通るのを防ぐ）
    for (const p of pats) {
      const base = p.split("*")[0].replace(/\/$/, "");
      const hit = p.includes("*") ? fs.existsSync(path.join(root, path.dirname(p.replace(/\*\*.*$/, "x")))) : fs.existsSync(path.join(root, p));
      ok(hit, `${f}：担当のパターン ${p} が実在する（${base}）`);
    }
  }
}

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
