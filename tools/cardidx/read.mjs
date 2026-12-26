// カードの仕分け表の材料：全カードの文1行ごとの「アプリの読み取り」を作り直す（4本に分けて同時に動かす。2分前後）
// 使い方：node tools/cardidx/read.mjs [--full]   … tools/cardidx/read.br を作る（中身は読まない。引くのは tools/find-card.mjs）
//   --full＝いつも空の関数も飛ばさずに全部動かす（読み取りの関数の作りを大きく変えた時だけ）
import fs from "node:fs"; import os from "node:os"; import zlib from "node:zlib"; import path from "node:path"; import { spawn } from "node:child_process";
import { srcHash, READ } from "./lib.mjs";
const R = path.join(import.meta.dirname, "../.."), args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const old = () => { try { return JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(READ))); } catch { return null; } };
if (opt("--part")) { // 子：担当の分だけ読む
  const [i, N] = opt("--part").split("/").map(Number), out = opt("--out");
  process.argv.push("--lib"); const V = await import("../line-view.mjs");
  const names = Object.keys(JSON.parse(fs.readFileSync(path.join(R, "public/cards-text.json"), "utf8"))).filter((_, j) => j % N === i);
  const one = (n) => [n, V.viewCard(n, true).map((x) => [x.f, x.l, x.r, x.s.length ? 1 : 0])], all = V.allFns();
  // 25枚に1枚は、いつも空の関数も動かす（空でなくなった関数があれば、親がそれを足してもう一度読む）
  const v = names.filter((_, j) => j % 25 === 0).map(one);
  if (!args.includes("--full")) V.skipFns(JSON.parse(fs.readFileSync(opt("--quiet"), "utf8")));
  v.push(...names.filter((_, j) => j % 25 !== 0).map(one));
  fs.writeFileSync(out, JSON.stringify({ v, used: [...V.used], all }));
} else {
  const N = Math.max(2, Math.min(8, os.cpus().length)), dir = fs.mkdtempSync(path.join(os.tmpdir(), "cardidx-")), q = path.join(dir, "quiet.json"), o = old(), full = args.includes("--full") || !o;
  fs.writeFileSync(q, JSON.stringify(o ? o.quiet : []));
  const h = srcHash(), t0 = Date.now();
  const code = await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok) => spawn(process.execPath, [import.meta.filename, "--part", `${i}/${N}`, "--out", path.join(dir, i + ".json"), "--quiet", q, ...(full ? ["--full"] : [])], { stdio: ["ignore", "ignore", "inherit"] }).on("exit", ok))));
  if (code.some((c) => c)) { console.log("NG：読み取りの途中で止まった", code.join(",")); process.exit(1); }
  const P = code.map((_, i) => JSON.parse(fs.readFileSync(path.join(dir, i + ".json"), "utf8"))), used = new Set(P.flatMap((p) => p.used));
  const v = Object.fromEntries(P.flatMap((p) => p.v)), names = Object.keys(JSON.parse(fs.readFileSync(path.join(R, "public/cards-text.json"), "utf8")));
  if (!full && o.quiet.some((k) => used.has(k)) && !args.includes("--again")) { // 空でなくなった関数がある
    fs.writeFileSync(q, JSON.stringify(o.quiet.filter((k) => !used.has(k)))); console.log("空でなくなった関数：" + o.quiet.filter((k) => used.has(k)).join("・") + " → 飛ばさずに読み直す");
    o.quiet = o.quiet.filter((k) => !used.has(k)); fs.writeFileSync(READ, zlib.brotliCompressSync(Buffer.from(JSON.stringify(o)))); fs.rmSync(dir, { recursive: true });
    await new Promise((ok) => spawn(process.execPath, [import.meta.filename, "--again"], { stdio: "inherit" }).on("exit", (c) => { process.exitCode = c; ok(); })); process.exit();
  }
  const quiet = full ? P[0].all.filter((k) => !used.has(k)) : o.quiet;
  const buf = Buffer.from(JSON.stringify({ src: h, quiet, v: names.map((n) => [n, v[n]]) }));
  fs.writeFileSync(READ, zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } }));
  fs.rmSync(dir, { recursive: true });
  console.log(`読み取り ${names.length}枚・${(buf.length / 1e6).toFixed(1)}MB→${(fs.statSync(READ).size / 1e6).toFixed(2)}MB・${Math.round((Date.now() - t0) / 1000)}秒（飛ばした空の関数 ${quiet.length}）`);
}
