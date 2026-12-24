// 12-24：シールドをブレイクされた時の S・トリガーの判定（trigDecl）で、stBanAtk を作る前に使っていて止まった（node tools/p1224d-test.mjs）
import fs from "node:fs";
const s = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const a = s.indexOf("const stBanAtk = "), b = s.indexOf("const st1 = brk && !stBanAtk");
const ok = a > 0 && b > 0 && a < b;
console.log(ok ? "OK" : "NG stBanAtk を st1 より先に作る");
process.exit(ok ? 0 : 1);
