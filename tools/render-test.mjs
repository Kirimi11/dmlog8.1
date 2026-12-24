// 12-24：画面を実際に描画するテスト（node tools/render-test.mjs）
// ① SoloPlay.jsx を esbuild でまとめる（const への入れ直しなど、まとめる時に見つかる誤りで止める）
// ② jsdom がある時だけ、一人回しで「手札のカードを選ぶ→使う」を描画して、例外で画面が消えないかを見る（ない時は飛ばす）
//    jsdom の場所は環境変数 JSDOM（例：/tmp/jsd/node_modules/jsdom/lib/api.js）でも渡せる
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const out = path.join(os.tmpdir(), `dmlog-ui-${process.pid}.mjs`);
const eb = path.join(R, "node_modules/.bin/esbuild");
if (!fs.existsSync(eb)) console.log("（esbuild がないので飛ばす）");
else {
  const b = spawnSync(eb, ["tools/ui/harness.jsx", "--bundle", "--format=esm", "--platform=node", `--outfile=${out}`, "--jsx=automatic", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", '--define:import.meta.env={"BASE_URL":"/","PROD":false,"DEV":true,"MODE":"test"}', "--log-level=error"], { cwd: R, encoding: "utf8" });
  ok(b.status === 0, `SoloPlay.jsx をまとめられる${b.status ? "：" + (b.stderr || "").split("\n").slice(0, 6).join(" ") : ""}`);
  let has = !!process.env.JSDOM;
  if (!has) try { await import("jsdom"); has = true; } catch { /* なし */ }
  if (b.status === 0 && has) {
    const r = spawnSync(process.execPath, ["tools/ui/steps.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, CARDS: "ボルシャック・ドラゴン,天災 デドダム,予言者ファルシ" }, timeout: 120000 });
    const txt = `${r.stdout || ""}${r.stderr || ""}`;
    ok(r.status === 0, `一人回しで手札のカードを使っても画面が消えない${r.status ? "：" + txt.split("\n").filter((l) => /Error|NG|errs/.test(l)).slice(0, 4).join(" ") : ""}`);
  } else if (b.status === 0) console.log("（jsdom がないので描画は飛ばす）");
  try { fs.unlinkSync(out); } catch { /* なし */ }
}
console.log(ng ? `${ng} NG` : "render ALL OK");
process.exit(ng ? 1 : 0);
