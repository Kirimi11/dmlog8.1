// CPU が「捨てたカードの『出た時』の能力を使ってもよい」を使う（本物の処理の場面。tools/headless/scenes.json）。
// 前は、いつも「使わない」を押していた（12-24 ユーザー報告：旅路でメラベンチャーを捨てても出さない）
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const out = execFileSync(process.execPath, [fileURLToPath(new URL("./headless/scenes.mjs", import.meta.url)), "--only", "旅路で", "--seeds", "2"], { encoding: "utf8", timeout: 100000 });
const ok = /○ 2\/2/.test(out);
console.log(`${ok ? "OK" : "NG"} 旅路でメラベンチャーを捨てたら、「出た時」を使って手札からジョーカーズを出す${ok ? "" : "\n" + out.slice(0, 500)}`);
process.exit(ok ? 0 : 1);
