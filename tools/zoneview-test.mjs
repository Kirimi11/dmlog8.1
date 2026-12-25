// 墓地・マナなどを見る窓（src/zoneView.js）：見せてはいけない物を出さないか。相手へ送る「今していること」に中身が入らないか
import fs from "node:fs";
import { ownZone, oppZone, zoneTabs, DOING, doingOf, canCharge } from "../src/zoneView.js";
let ng = 0; const ok = (c, m) => { if (!c) (ng++, console.log("NG", m)); };
const C = (n) => ({ n, e: "" }), st = { z: { shield: [1, 2], mana: [3, 4], battle: [], hand: [], grave: [] }, cards: { 1: { n: "秘密A", c: C("秘密A"), up: false, under: [9] }, 2: { n: "表B", c: C("表B"), up: true }, 3: { n: "マナC", c: C("マナC"), up: true, tap: true }, 4: { n: "裏マナ", c: C("裏マナ"), up: false } } };
const own = ownZone(st, "shield");
ok(own.length === 2 && !own[0].n && !own[0].c && own[0].under === 1 && own[1].n === "表B", "自分の裏向きのシールドの名前を出さない");
ok(!JSON.stringify(ownZone(st, "mana")[1]).includes("裏マナ") && ownZone(st, "mana")[0].tap, "裏向きのマナ・タップ");
const o = { battle: [{ n: "場D", tap: true }, { n: null }, { n: "封E", sl: 1 }], mana: [{ n: "マF" }, { n: "裏G", dn: 1 }], grave: ["墓H"], shield: [null, "表I"], sb: [2, 0], hz: 3 };
const all = (h) => ["battle", "hand", "mana", "grave", "shield", "hyper", "dt"].map((z) => oppZone(h ? { ...o, ho: h } : o, z, C, 4));
const a = JSON.stringify(all());
ok(!/裏G/.test(a) && /マF/.test(a) && /墓H/.test(a) && /表I/.test(a), "相手の裏向きの名前を出さない");
ok(all()[1].length === 4 && all()[1].every((x) => !x.n && !x.c) && all(["見J"])[1][0].n === "見J", "相手の手札は枚数だけ（見せている時は名前も）");
ok(all()[5].length === 3 && all()[5].every((x) => !x.n), "相手の超次元は枚数だけ");
ok(zoneTabs({ battle: 0, hyper: 0 }).length === 5 && zoneTabs({ hyper: 2, dt: 1 }).length === 7, "札の出し方");
// 相手へ送るのは、決まった短い印だけ。S・トリガーがあるかどうかは字に出さない
for (const x of [{ trig: 1 }, { fx: 1 }, { oppAtk: 1 }, { atk: { target: "player" }, oppSh: 3 }, { atk: { target: "player" }, oppSh: 0 }, { atk: { target: "creature" }, oppSh: 3 }]) ok(Object.keys(DOING).includes(doingOf(x)), "印は一覧の物だけ " + JSON.stringify(x));
ok(doingOf({}) === "" && !/トリガー|ストライク/.test(Object.values(DOING).join()), "字に、S・トリガーなどの有無を出さない");
const b = { my: true, turn: 3, ended: false, hand: 2, done: 0, busy: false, atkN: 0 };
ok(canCharge(b) && ![{ my: false }, { turn: 0 }, { ended: true }, { hand: 0 }, { done: 1 }, { busy: true }, { atkN: 1 }].some((x) => canCharge({ ...b, ...x })), "マナの置き忘れの光");
const S = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/doNow = vs && !cpuMode && !String\(vs\.room\)\.startsWith\("cpu-"\)/.test(S), "CPU対戦では印を送らない");
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exitCode = ng ? 1 : 0;
