// 続き17：数に出ない穴の残り（ゴルファウンデーション・エンデザーク・復活の儀・真悠・アモン・ベルス・デストラーデ）と未自動の残り
import { effectsOf, parseFace } from "../src/effects.js";
import { s1Watchers } from "../src/fx/s1.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const hasK = (v, f) => JSON.stringify(v).includes(f);
const s1 = (n) => s1Watchers(findCard(n));
ok(s1("創世竜 ゴルファウンデーション").some((d) => d.zone === "hand" && hasK(d.steps, '"entElm":4')), "ゴルファウンデーション");
ok(hasK(parseFace(findCard("卍∞ ジ・エンデザーク ∞卍").e, "start"), '"selfZone":"grave"'), "エンデザーク");
ok(s1("復活の儀").some((d) => (d.steps || [])[0].k === "zlink"), "復活の儀");
{ const fs = await import("node:fs"); const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8")); ok(hasK(parseFace(tx["静謐の啓き 真悠"][0], "end"), '"k":"seqmode"'), "真悠"); }
ok(s1("魔流星アモン・ベルス").some((d) => hasK(d.steps, '"special":"h3"')), "アモン・ベルス");
ok(s1("龍聖大河・L・デストラーデ").some((d) => hasK(d.steps, '"entMineEq":1') && !hasK(d.steps, '"k":"manual"')), "デストラーデ");
ok(hasK(effectsOf(findCard("「呪」の頂 サスペンス"), "creature"), '"all":true'), "サスペンス");
console.log(ng ? `holes17: NG ${ng}` : "holes17: OK");
process.exit(ng ? 1 : 0);
