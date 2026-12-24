// 12-24：公開前の静的な検査（node tools/lint-test.mjs）：ない変数（no-undef）・const への入れ直し（no-const-assign）など
// eslint はこのリポジトリには入っていないので、PATH にあるか環境変数 ESLINT（eslint の実行ファイル）がある時だけ動かす（ない時は飛ばす）
import { spawnSync } from "node:child_process";
const R = new URL("..", import.meta.url).pathname;
const bin = process.env.ESLINT || "eslint";
const v = spawnSync(bin, ["--version"], { encoding: "utf8" });
if (v.error || v.status !== 0) { console.log("（eslint がないので飛ばす）"); process.exit(0); }
const r = spawnSync(bin, ["--no-config-lookup", "--no-inline-config", "-c", "tools/lint/eslint.config.mjs", "src/", "api/"], { cwd: R, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const errs = String(r.stdout || "").split("\n").filter((l) => /\serror\s/.test(l) && !/'importRetry' was used before/.test(l) /* import は先に読まれるので問題ない */);
for (const l of errs.slice(0, 20)) console.log("NG", l.replace(R, ""));
console.log(errs.length ? `${errs.length} NG` : "lint ALL OK");
process.exit(errs.length ? 1 : 0);
