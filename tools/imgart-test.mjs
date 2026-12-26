// 担当 imgart：カード画像が別のカードの画像にならないことのテスト（node tools/imgart-test.mjs）
// ①表示する画像ID（cards.jsx の pickArt）：渡された絵柄がそのカードの画像（i・v）でなければ使わず、そのカードのふつうの絵柄にする
// ②デッキの行の1枚ずつの絵柄（a）が、一人回し・対戦の盤面と拡大表示にも出る（SoloPlay.jsx：場のカードの art）
// ③手元のデータの点検（tools/carddata/image_dupes.py）：今のデータは0件・別のカードの画像を混ぜると見つける
import fs from "node:fs";
import { spawnSync } from "node:child_process";
let ng = 0;
const ok = (c, name) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${name}`); };
const cardsSrc = fs.readFileSync(new URL("../src/cards.jsx", import.meta.url), "utf8");
const solo = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const ana = fs.readFileSync(new URL("../src/DeckAnalysis.jsx", import.meta.url), "utf8");

// ① cards.jsx の関数を取り出して動かす（artMap は「アプリ全体で選んだ絵柄」）
const fnSrc = (name) => {
  const i = cardsSrc.indexOf(`export function ${name}(`);
  if (i < 0) return "";
  let d = 0, j = cardsSrc.indexOf("{", i);
  for (let k = j; k < cardsSrc.length; k++) {
    if (cardsSrc[k] === "{") d++;
    else if (cardsSrc[k] === "}" && !--d) return cardsSrc.slice(i, k + 1).replace("export ", "");
  }
  return "";
};
const code = ["cardVersions", "artOf", "copyArt", "pickArt"].map(fnSrc).join("\n");
const make = new Function("artMap", `${code}\nreturn { cardVersions, artOf, copyArt, pickArt };`);
const A = { n: "A", i: "a-001", v: ["a-002", "a-003"] };
const B = { n: "B", i: "b-001" };
const { pickArt, copyArt } = make({ A: "a-003" });
ok(pickArt(A, "a-002") === "a-002", "そのカードの別バージョンは使う");
ok(pickArt(A, "b-001") === "a-003", "別のカードの画像IDは使わず、そのカードの絵柄（全体で選んだもの）にする");
ok(make({}).pickArt(A, "b-001") === "a-001", "全体で選んでいなければ、ふつうの絵柄");
ok(pickArt(B, "a-002") === "b-001", "別バージョンのないカードに別のカードの画像IDが来ても、そのカードの画像");
ok(pickArt({ n: "C" }, "a-001") === null, "画像のないカードは別のカードの画像を出さない（色の板）");
ok(pickArt(A, ["a-002"]) === "a-003", "行の a（配列）がそのまま来ても使わない");
ok(copyArt(A, { n: "A", q: 3, a: [null, "a-002", "b-001"] }, 1) === "a-002" && copyArt(A, { n: "A", q: 3, a: [null, "a-002", "b-001"] }, 2) === "a-003", "1枚ずつの絵柄：別のカードの画像IDの枚は使わない");
ok(/export function cardImageUrl\(card, img\) \{\s*const i = pickArt\(card, img\)/.test(cardsSrc), "画像のURLは pickArt で選ぶ");
ok(/const artOrImg = \(card, img\) => pickArt\(card, img\)/.test(cardsSrc), "読み直し（公式から直接）も同じ選び方");
ok(/export function CardZoom\(\{ card, name, onClose, footer, img(?:, note)? \}\)/.test(cardsSrc) && /<CardImage card=\{card\} name=\{name\} img=\{img\}/.test(cardsSrc), "拡大表示は渡された絵柄を出す");
ok(/<CardZoom card=\{zoom\.c\} name=\{zoom\.n\} img=\{zoom\.c \? copyArt\(zoom\.c, zoom, 0\)/.test(cardsSrc), "デッキリストの拡大もデッキの絵柄");
ok(/img=\{zoom\.c \? copyArt\(zoom\.c, cards\.find\(\(x\) => x\.n === zoom\.n\), zoom\.i \|\| 0\)/.test(cardsSrc), "デッキ編集の拡大は、今のデッキの行の i 枚目の絵柄");

// ② 盤面
ok(/const art = Array\.isArray\(x\.a\) && x\.a\[i\] \? x\.a\[i\] : null;[\s\S]{0,200}\.\.\.\(art \? \{ art \} : \{\}\)/.test(solo), "ゲームの準備：行の a の i 枚目を場のカードの art に持つ");
ok(!/\.\.\.\(a \? \{ a \} : \{\}\)/.test(solo), "場のカードに a（カードの能力の名前と同じ名前）を付けない");
const imgs = [...solo.matchAll(/<CardImage (?:key=\{[^}]*\} )?card=\{([A-Za-z0-9_.[\]]+)\.c\} name=\{\1\.n\}( img=\{\1\.art\})?/g)];
ok(imgs.length >= 50 && imgs.every((m) => m[2]), `場のカードの画像はすべて art を渡す（${imgs.filter((m) => m[2]).length}/${imgs.length}）`);
const zooms = [...solo.matchAll(/onZoom\(\{ c: ([A-Za-z0-9_.[\]]+)\.c, n: \1\.n( , img: \1\.art)? ?\}\)/g)];
const zoomsArt = [...solo.matchAll(/onZoom\(\{ c: ([A-Za-z0-9_.[\]]+)\.c, n: \1\.n, img: \1\.art \}\)/g)];
ok(zoomsArt.length >= 20 && zooms.length === 0, `場のカードの拡大も art を渡す（${zoomsArt.length}・渡していない ${zooms.length}）`);
ok(/<CardImage card=\{card\.c\} name=\{card\.n\} img=\{card\.art\} width=\{w\} wide=\{land\} \/>/.test(solo), "盤面のカード（PlayCard）");
ok(/\.\.\.\(c\(id\)\.up && c\(id\)\.art \? \{ art: c\(id\)\.art \} : \{\}\)/.test(solo) && /img=\{o\.battle\[j\]\.art\}/.test(solo), "対戦：相手のバトルゾーンにも相手の選んだ絵柄（表向きのときだけ送る）");
ok(/<CardZoom card=\{zoom\.c\} name=\{zoom\.n\} img=\{zoom\.img \|\| \(zoom\.c \? copyArt\(zoom\.c, zoom, 0\)/.test(ana), "一人回しの拡大表示は渡された絵柄");
ok(/ai: i \}/.test(ana) && /copyArt\(x\.c, x, x\.ai \|\| 0\)/.test(ana), "初手の確認：1枚ずつの絵柄");

// ③ 手元のデータの点検
const py = spawnSync("python3", ["-I", "tools/carddata/image_dupes.py", "--strict"], { encoding: "utf8" });
if (py.error) console.log("（python3 がないので image_dupes.py は飛ばす）");
else {
  ok(py.status === 0, `今のカードデータに怪しい画像はない：${(py.stdout || "").split("\n")[0]}`);
  const fake = spawnSync("python3", ["-I", "-c", `
import json,sys
sys.argv=['x']; sys.path.insert(0,'tools/carddata')
import image_dupes as m
cards=json.load(open('public/cards.json',encoding='utf-8')); dets=m.load_dets('data/raw/details.jsonl.gz')
by={c['n']:c for c in cards}
by['アビスベル＝ジャシン帝'].setdefault('v',[]).append(by['ボルシャック・ドラゴン']['i'])
r=m.check(cards,dets); print(len(r['shared']), any('ボルシャック・ドラゴン' in x['names'] for x in r['shared']))
`], { encoding: "utf8" });
  ok(/^1 True/.test(fake.stdout || ""), `別のカードの画像を混ぜると見つける：${(fake.stdout || fake.stderr || "").trim().split("\n").pop()}`);
}

console.log(ng ? `${ng} NG` : "imgart ALL OK");
process.exit(ng ? 1 : 0);
