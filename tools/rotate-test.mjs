// 対戦中の画面の向き（src/rotate.js）：座標の読みかえ・回す向き・余白の辺
import { toIn, toOut, rotOf, SIDES } from "../src/rotate.js";
import fs from "node:fs";
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const r of [0, 1, -1]) { const a = toOut(r, 440, 956, 100, 30); ok(eq(toIn(r, 440, 956, a.x, a.y), { x: 100, y: 30 }), `押した位置が、行って戻って同じ（${r}）`); }
ok(eq(toOut(1, 440, 956, 0, 0), { x: 440, y: 0 }) && eq(toOut(-1, 956, 440, 0, 0), { x: 0, y: 440 }), "中の左上は、縦の端末では右上、横の端末では左下");
ok(rotOf(null, true, 0) === 0 && rotOf("tate", true, 0) === 0 && rotOf("yoko", false, 90) === 0, "選んでいない時・端末と同じ向きの時は回さない");
ok(rotOf("yoko", true, 0) === 1 && rotOf("tate", false, 90) === -1 && rotOf("tate", false, 270) === 1 && rotOf("tate", false, -90) === 1, "端末と違う向きを選んだ時だけ回す（持ち方に合わせる）");
ok([1, -1].every((r) => new Set(Object.values(SIDES[r])).size === 4) && SIDES[1].left === "top" && SIDES[-1].top === "left", "カメラをよける余白は、4辺とも別の辺に読みかえる");
// 回した中で、端末の座標・大きさ・余白をそのまま使っていないか（使うと位置がずれる）
for (const f of ["SoloPlay", "FieldPop", "ZoneView", "BreakView", "ShieldView", "DuelBoard", "MarkGuide", "LoopMacroUI", "LoopStockUI"]) {
  const p = new URL(`../src/${f}.jsx`, import.meta.url); if (!fs.existsSync(p)) continue;
  const L = fs.readFileSync(p, "utf8").split("\n").map((x, i) => [i + 1, x]);
  const bad = L.filter(([, x]) => /window\.inner(Width|Height)|document\.elementFromPoint/.test(x) || (/client[XY]/.test(x) && !/u\.clientX - e\.clientX/.test(x)) || (/getBoundingClientRect/.test(x) && !/rectIn\(/.test(x)) || /(?<!, )env\(safe-area/.test(x));
  ok(!bad.length, `${f}：端末の座標を直に使っていない ${bad.slice(0, 3).map(([i]) => i + "行目").join("・")}`);
}
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
