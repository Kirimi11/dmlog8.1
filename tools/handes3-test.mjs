// 担当 handes3（2026-12-24）：CPU が「相手の手札を見て3枚まで選び、捨てさせる」（悪魔龍 ダークマスターズ）で1枚しか捨てさせなかった：node tools/handes3-test.mjs
import fs from "node:fs";
const H = await import(new URL("../src/cpuHandes.js", import.meta.url).href);
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const A = await import(new URL("../src/fx/a13.js", import.meta.url).href);
const H2 = await import(new URL("../src/fx/handes2.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } else console.log("OK", m); };
const flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : x && x.steps ? flat(x.steps) : x && typeof x === "object" ? [x] : []);
const st = flat(E.parseBody(texts["悪魔龍 ダークマスターズ"][0].split("\n").find((l) => /手札を見て/.test(l)).replace(/^このクリーチャーが出た時、/, ""))).find((y) => y.k === "oact");
ok(st && st.look && st.n === 3 && st.upTo && st.to === "grave" && st.zone === "hand", `ダークマスターズ：相手の手札を見て3枚まで・捨てさせる（${st && JSON.stringify({ n: st.n, upTo: st.upTo, to: st.to })}）`);
// CPU の選び方：最大の3枚まで、強いものから（前は1枚選んで決定していた）
const hand = [{ n: "a", v: 3000 }, { n: "b", v: 7000 }, { n: "c", v: 5000 }, { n: "d", v: 2000 }];
const picked = [];
let left = hand.slice();
for (let k = 0; k < 10; k++) { const nx = H.handesNext(left, 3, picked.length, true); if (!nx) break; picked.push(nx.n); left = left.filter((x) => x !== nx); }
ok(picked.join() === "b,c,a", `3枚まで：強いものから3枚（${picked.join()}）`);
ok(H.handesNext([{ n: "a", v: 1 }], 3, 0, true).n === "a" && !H.handesNext([], 3, 1, true), "相手の手札が1枚なら1枚（手札がなくなったら決定）");
// 捨てさせると相手が得をするもの（マッドネス・手札から捨てられた時）は「まで」なら選ばない
const mad = Object.keys(texts).find((n) => H2.h2IsMad({ n, e: texts[n][0] }));
const sd = Object.keys(texts).find((n) => A.hasSelfDisc({ n, e: texts[n][0] }, true));
ok(!!mad && !!sd, `得をするカードを読める（${mad}・${sd}）`);
const p2 = []; let l2 = [{ n: mad, v: 9000, bad: true }, { n: "x", v: 3000 }, { n: sd, v: 8000, bad: true }];
for (let k = 0; k < 10; k++) { const nx = H.handesNext(l2, 3, p2.length, true); if (!nx) break; p2.push(nx.n); l2 = l2.filter((x) => x !== nx); }
ok(p2.join() === "x", `残りが得をするものだけなら、そこで止める（${p2.join()}）`);
ok(H.handesNext([{ n: mad, v: 9000, bad: true }, { n: sd, v: 1, bad: true }], 1, 0, false).n === sd, "選ばないといけない時は、得をするもののうち弱いもの");
// 同じ穴：自分のカードの「N枚まで」
ok(H.pickMore({ k: "pick", to: "hand", from: "look", upTo: true, n: 2 }, null, 1, [{ v: 4 }, { v: 6 }]).v === 6, "山札を見て2枚まで手札へ：2枚目も選ぶ");
ok(!H.pickMore({ k: "pick", to: "hand", from: "look", upTo: true, n: 2 }, null, 2, [{ v: 4 }]), "2枚選んだら決定");
ok(!H.pickMore({ k: "pick", to: "grave", from: "hand", upTo: true, n: 2 }, null, 1, [{ v: 4 }]), "自分の手札を捨てる（損）は増やさない");
ok(!H.pickMore({ k: "pick", to: "hand", from: "battle", upTo: true, n: 2 }, null, 1, [{ v: 4 }]), "自分のバトルゾーンを手札へ戻す（損）は増やさない");
ok(!H.pickMore({ k: "pick", to: "battle", from: "hand", upTo: true, n: 2, forOpp: true }, null, 1, [{ v: 4 }]), "相手の効果（forOpp）は増やさない");
ok(!H.pickMore({ k: "pick", to: "battle", from: "hand", upTo: false, n: 2 }, null, 1, [{ v: 4 }]), "「まで」でない（必ず選ぶ）ものは画面が決めるので触らない");
ok(H.pickMore({ k: "pick", to: "battle", from: "grave", upTo: true, n: 99 }, null, 3, [{ v: 2 }]).v === 2, "「好きな数」も選べる限り");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
