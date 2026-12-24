// CPUの番の長さを測る（2026-12-25）：片方の席を、人との対戦と同じ速さ（cpufast なし）で動かして、番ごとの時間（仮の時計）と、この機械での計算の時間を出す。
//   node tools/headless/turntime.mjs --deck 創世竜 --opp レッドゾーン,バード --seeds 201,202 --flags '{"intro":1}' [--min 20（出す番の秒数）]
import fs from "node:fs";
import { newPair } from "./match.mjs";
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const D = JSON.parse(fs.readFileSync(new URL("./bench-decks.json", import.meta.url), "utf8")).decks, dk = (n) => D.find((d) => d.name.includes(n));
const f = JSON.parse(opt("flags", "{}")), min = +opt("min", 20), all = [];
const P = await newPair("t", { look: false, slow: "a" });
for (const o of opt("opp", "レッドゾーン").split(",")) for (const seed of opt("seeds", "201").split(",")) {
  let n = 0, at = 0, w0 = Date.now(), who = null; const T = [];
  const r = await P.play({ seed: +seed, first: +seed % 2 ? "a" : "b", a: { ...dk(opt("deck", "創世竜")), storage: { dmlog_cpu_flags: f } }, b: dk(o), maxWall: 280, onStep(Q) {
    const m = Q.room(), l = m ? m.log : [];
    for (; n < l.length; n++) if (l[n].t === "turn" || l[n].t === "start") { const nw = l[n].t === "turn" ? (l[n].from === "p1" ? "b" : "a") : null; if (who === "a") T.push([(Q.C.now - at) / 1000, (Date.now() - w0) / 1000]); who = nw; at = Q.C.now; w0 = Date.now(); }
  } });
  if (who === "a") T.push([(P.C.now - at) / 1000, (Date.now() - w0) / 1000]);
  const k = (P.kit.log || []);
  all.push(...T);
  console.log(`${o} 種${seed}：${r.why} ${r.win === "a" ? "勝ち" : "負け"}（${r.reason || ""}）ループ${k.some((x) => /start/.test(x)) ? "始めた" : "なし"}${k.some((x) => /declare/.test(x)) ? "・宣言" : ""}　番の長さ(秒)：${T.map((x) => Math.round(x[0]) + (x[0] >= min ? `(計算${x[1].toFixed(1)})` : "")).join(" ")}`);
}
process.exit(0);
