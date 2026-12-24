// 片側の全部が一度に受けたか（横画面の囲み線）の点検（12-24）
import fs from "node:fs";
const s = fs.readFileSync(new URL("../src/DuelBoard.jsx", import.meta.url), "utf8"), i = s.indexOf("export function wholeHit"), f = new Function(`${s.slice(i + 7, s.indexOf("\n}\n", i) + 2)}; return wholeHit;`)();
const c = (k, tap, p) => ({ k, tap: !!tap, p }), A = [c(1, 0, 5000), c(2, 0, 3000)];
const T = [["全部いなくなった", f(A, []), true], ["1体だけの場", f([c(1)], []), false], ["1体残った", f(A, [c(2, 0, 3000)]), false], ["全部タップ", f(A, [c(1, 1, 5000), c(2, 1, 3000)]), true], ["1体だけタップ", f(A, [c(1, 1, 5000), c(2, 0, 3000)]), false], ["全部アンタップ", f([c(1, 1), c(2, 1)], [c(1), c(2)]), false], ["全部パワーが下がった", f(A, [c(1, 0, 3000), c(2, 0, 1000)]), true], ["変わっていない", f(A, A), false], ["進化で入れ替わった", f(A, [c(3, 0, 9000)]), false], ["前がない", f(null, A), false]];
let ng = 0; for (const [n, g, w] of T) if (g !== w) (ng++, console.log("NG", n, g)); console.log(ng ? "NG" : "ALL OK"); process.exitCode = ng ? 1 : 0;
