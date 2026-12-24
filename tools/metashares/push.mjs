// 田園補完計画の週間使用率を、枝 meta-data の meta-shares.json に足す（公開し直しはいらない。アプリがその枝を直に読む）。
// 使い方：node tools/metashares/push.mjs <1週1ファイルのフォルダ> [--dry]        … 枝 meta-data へ送る（gh を使う）
//         node tools/metashares/push.mjs <フォルダ> --out public/meta-shares.json … 手元のファイルに書く
// 1ファイルの形：{"weekKey":"月曜の日付","period":"M/D～M/D","total":母数,"src":"田園補完計画","url":"記事のURL","rows":[["デッキ名",件数,"内訳（あれば）"],…],"singles":母数1のデッキの数}
// 形や合計がおかしい週は送らずに知らせる。今ある週は、同じ週のファイルがあれば置きかえる
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { checkWeek } from "../../src/metaAuto.js";

const REPO = "repos/Kirimi11/dmlog8.1";
const BRANCH = "meta-data";
const FILE = "meta-shares.json";
const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--"));
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "";
const dry = args.includes("--dry");
const gh = (a, input) => execFileSync("gh", ["api", ...a], { encoding: "utf8", input, stdio: ["pipe", "pipe", "pipe"] });

export const pack = (weeks) =>
  `{"src":"田園補完計画","site":"https://supersolenoid.jp/","weeks":[\n${weeks
    .sort((a, b) => (a.weekKey < b.weekKey ? -1 : 1))
    .slice(-30)
    .map((w) => JSON.stringify(w))
    .join(",\n")}\n]}\n`;

let bad = 0;
const fresh = [];
for (const f of fs.readdirSync(dir).filter((x) => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort()) {
  let r;
  try {
    r = checkWeek(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
    if (r.week && r.week.weekKey + ".json" !== f) r = { week: null, errors: ["ファイル名と weekKey がちがいます"], warnings: [] };
  } catch (e) {
    r = { week: null, errors: ["JSON として読めません"], warnings: [] };
  }
  r.warnings.forEach((w) => console.log(`注意 ${f}：${w}`));
  if (r.week) fresh.push(r.week);
  else bad++, console.log(`入れない ${f}：${r.errors.join("・")}`);
}

let cur = { weeks: [] };
let sha = "";
if (out) {
  if (fs.existsSync(out)) cur = JSON.parse(fs.readFileSync(out, "utf8"));
} else {
  try {
    const j = JSON.parse(gh([`${REPO}/contents/${FILE}?ref=${BRANCH}`]));
    sha = j.sha;
    cur = JSON.parse(Buffer.from(j.content, "base64").toString("utf8"));
  } catch (e) {
    if (!/404/.test(String(e.stderr || e.message))) throw e;
    console.log("枝 meta-data にまだファイルがありません（新しく作ります）");
  }
}
const by = new Map((cur.weeks || []).map((w) => [w.weekKey, w]));
fresh.forEach((w) => by.set(w.weekKey, w));
const text = pack([...by.values()]);
const keys = [...by.keys()].sort();
if (cur.weeks.length && text === pack([...cur.weeks])) console.log("変更なし：", keys.slice(-6).join(" "));
else if (dry) console.log("送る中身（--dry）：", keys.join(" "));
else if (out) fs.writeFileSync(out, text), console.log("書きました：", keys.join(" "));
else {
  gh(["-X", "PUT", `${REPO}/contents/${FILE}`, "--input", "-"], JSON.stringify({ message: `週間使用率を更新（${keys[keys.length - 1]} の週まで）`, branch: BRANCH, content: Buffer.from(text).toString("base64"), ...(sha ? { sha } : {}) }));
  console.log("送りました：", keys.join(" "));
}
process.exit(bad ? 1 : 0);
