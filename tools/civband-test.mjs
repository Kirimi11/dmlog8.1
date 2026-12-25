// マナの文明の印（12-25）：自分・相手・前の表示の全部で同じ印を使い、小さい丸だけの古い印が残っていないか
import fs from "fs";
const s = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8"), n = (s.match(/<CivBand /g) || []).length;
const ok = n >= 4 && !/CivDots|CivPips/.test(s); console.log(ok ? "OK" : "NG", `文明の印 ${n}か所`); process.exit(ok ? 0 : 1);
