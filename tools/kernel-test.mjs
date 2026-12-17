// 担当 kernel：ツインパクトの片面と同じ名前のふつうのカード（《青寂の精霊龍 カーネル》など）のテスト：node tools/kernel-test.mjs
import { readFileSync } from "node:fs";
const K = await import(new URL("../src/fx/kernel.js", import.meta.url).href);
const list = JSON.parse(readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
// cards.jsx の normCard と同じ
const norm = (s) => (s || "").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60)).replace(/[\s《》「」『』〈〉＜＞<>・･·•∙=＝\-‐－ー―〜~、。,.!！?？'‘’"“”〝〟´`()（）\[\]【】{}/／\\:：;；#＃&＆★☆♪…‥*＊+＋_|｜]/g, "");
const byName = new Map(list.map((c) => [norm(c.n), c]));
list.forEach((c) => c.n.includes("／") && c.n.split("／").forEach((p) => { const k = norm(p); if (k && !byName.has(k)) byName.set(k, c); }));
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const n = K.markTwinVersions(list, byName, norm);
const single = list.filter((c) => c._tw);
console.log(`ツインパクト版があるふつうのカード：${single.length}種類（組み合わせ ${n}）`);
ok(n >= 200, "同じ名前の組み合わせが200以上ある");
const TW = "青寂の精霊龍 カーネル／サイレント・ジェラシー";
const old = list.find((c) => c.n === "青寂の精霊龍 カーネル");
const tw = list.find((c) => c.n === TW);
ok(old && K.twinVersionsOf(old).includes(TW), "カーネル（ふつう）にツインパクト版がつく");
ok(tw && !tw._tw && tw.b && tw.b[0].n === "サイレント・ジェラシー", "ツインパクトのほうには _tw がつかない・呪文側がある");
ok(byName.get(norm(TW)) === tw, "ツインパクトの名前ではツインパクトを引く");
const hs = list.find((c) => c.n === "ホーリー・スパーク");
ok(hs && K.twinVersionsOf(hs).some((t) => t.endsWith("／ホーリー・スパーク")), "下の面と同じ名前（ホーリー・スパーク）もつく");
ok(list.every((c) => !c._tw || !c.n.includes("／")), "ツインパクトどうしにはつかない");
// 検索の並び：ツインパクト版をすぐ後ろに
const res = K.placeTwinsAfter([old, list.find((c) => c.n === "聖騎士リーンカーネル"), list.find((c) => c.n.startsWith("オクトーパ")), tw]);
ok(res.length === 4 && res[0] === old && res[1] === tw, "検索結果でツインパクト版がすぐ後ろ：" + res.map((c) => c.n).join(" / "));
const res2 = K.placeTwinsAfter([tw, old]);
ok(res2[0] === old && res2[1] === tw && res2.length === 2, "ツインパクトが先でもふつうの後ろに");
ok(K.placeTwinsAfter([tw]).length === 1, "ふつうのカードがなければそのまま");
// デッキ：ヒントと入れ替え
const find = (nm) => byName.get(norm(nm)) || null;
const deck = [{ n: "青寂の精霊龍 カーネル", q: 3 }, { n: "ホーリー・スパーク", q: 1 }];
const hints = K.twinHints(deck, find);
ok(hints.length === 2 && hints[0].tw.includes(TW), "デッキのヒントが出る");
const d2 = K.swapToTwin(deck, "青寂の精霊龍 カーネル", TW);
ok(d2[0].n === TW && d2[0].q === 3 && d2.length === 2, "入れ替えると枚数そのままでツインパクトに");
const d3 = K.swapToTwin([{ n: "青寂の精霊龍 カーネル", q: 2 }, { n: TW, q: 1 }], "青寂の精霊龍 カーネル", TW);
ok(d3.length === 1 && d3[0].n === TW && d3[0].q === 3, "すでにツインパクトがあれば枚数を足す");
ok(K.twinHints([{ n: TW, q: 4 }], find).length === 0, "ツインパクトだけのデッキにはヒントなし");
console.log(fail ? `NG ${fail}件` : "ALL OK");
process.exit(fail ? 1 : 0);
