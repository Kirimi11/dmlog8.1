// 担当 tsweep（2026-12-24）：全カードの誘発の点検で見つけて直したもののテスト：node tools/tsweep-test.mjs
// 実際のエンジン（SoloPlay.jsx を jsdom で動かす）に通す。jsdom・esbuild がない時は飛ばす（render-test と同じ）
// ① 効果の中の手順を待機に入れて止まっていた（runStep が手順を返す13か所・ドギラゴン・ガチャ）
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const R = new URL("..", import.meta.url).pathname;
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const eb = path.join(R, "node_modules/.bin/esbuild");
let jsd = process.env.JSDOM || "";
if (!jsd) try { await import("jsdom"); jsd = "jsdom"; } catch { /* なし */ }
if (!fs.existsSync(eb) || !jsd) { console.log("（esbuild か jsdom がないので飛ばす）"); process.exit(0); }
const out = path.join(os.tmpdir(), `tsweep-${process.pid}.mjs`);
const b = spawnSync(eb, ["tools/ui/harness.jsx", "--bundle", "--format=esm", "--platform=node", `--outfile=${out}`, "--jsx=automatic", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", '--define:import.meta.env={"BASE_URL":"/","PROD":false,"DEV":true,"MODE":"test"}', "--log-level=error"], { cwd: R, encoding: "utf8" });
ok(b.status === 0, "SoloPlay.jsx をまとめられる");
const res = path.join(os.tmpdir(), `tsweep-${process.pid}.jsonl`);
const NAMES = ["ドギラゴン・チャンス", "ゴゴゴ“Z-滅”ドライブ", "パペット・ナイト", "流星アーシュ", "レオ", "悪魔龍 ダークマスターズ"];
const r = spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: NAMES.join(","), OUT: res }, timeout: 120000 });
ok(r.status === 0, `点検の道具が最後まで動く${r.status ? "：" + (r.stderr || "").slice(-300) : ""}`);
const rows = fs.existsSync(res) ? fs.readFileSync(res, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const get = (n) => rows.find((x) => x.n === n) || { t: {} };
const noErr = (n) => !Object.values(get(n).t).some((v) => typeof v === "string" && /^err/.test(v));
ok(noErr("ドギラゴン・チャンス") && get("ドギラゴン・チャンス").t.spell === 1, "ドギラゴン・チャンス：ガチャの結果をその場の手順にする（前は待機に入って例外）");
ok(noErr("ゴゴゴ“Z-滅”ドライブ") && get("ゴゴゴ“Z-滅”ドライブ").t.spell === 1, "ゴゴゴ“Z-滅”ドライブ：G・G・G の手順をこの効果の次に入れる（前は待機に入って例外）");
ok(noErr("パペット・ナイト"), "パペット・ナイト：1体ずつバトルの手順で止まらない");
ok(get("流星アーシュ").t.strig === 1 && get("流星アーシュ").t.mek === 1, "流星アーシュ：S・トリガー・効果で出した時も出た時が1回");
ok(get("レオ").t.grant === 1, "レオ：シールドのカードに与えた「S・トリガー」で宣言できる");
ok(get("悪魔龍 ダークマスターズ").t.summon === 1 && get("悪魔龍 ダークマスターズ").t.put === 1, "ダークマスターズ：出た時が1回");
for (const f of [out, res]) try { fs.unlinkSync(f); } catch { /* なし */ }
console.log(ng ? `${ng} NG` : "ALL OK");
process.exit(ng ? 1 : 0);
