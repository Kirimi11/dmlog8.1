// 一度きりの確認：api/dhub.js の読み方が DUEL HUB の今のページで動くか（GitHub Actions で走らせる）
import handler, { parseArchetypes, parseEntries, pickRepresentative, findArch } from "../api/dhub.js";
const get = async (p) => (await fetch("https://www.duel-hub.com" + p, { headers: { "User-Agent": "Mozilla/5.0 (compatible; DmLog-cssim/1.0)" } })).text();
const top = await get("/cs");
const archs = parseArchetypes(top);
console.log("archetypes", archs.length, JSON.stringify(archs.slice(0, 60)));
for (const n of ["火水闇アビス", "水闇自然フィオナアカシック", "光水自然ゴルギーオージャー", "4cドギラゴン王道", "闇自然アビス", "火光水ヒカリスマ"]) console.log(n, "→", JSON.stringify(findArch(n, archs)));
const e = parseEntries(await get("/cs/archetypes/redzone?sort=rank"));
const r = pickRepresentative(e);
console.log("entries", e.length, "pick", r && r.place, r && r.tournament, JSON.stringify(r && r.cards.slice(0, 5)));
const res = { status: (c) => ({ json: (j) => console.log("handler", c, JSON.stringify(j).slice(0, 1500)) }), setHeader() {} };
await handler({ query: { names: "火水闇アビス,4cドギラゴン王道" } }, res);
