// マナに置く直前の用心（src/cpuWaste.js）のテスト：node tools/cpu-waste-test.mjs
import { canPay, spend, wasteCharge } from "../src/cpuWaste.js";
let ng = 0; const ok = (c, t) => { console.log((c ? "OK  " : "NG  ") + t); if (!c) ng++; };
const W = ["光"], G = ["自然"], WG = ["光", "自然"], big = { n: "大", cost: 7, civ: WG, s: -3 }, two = { n: "二", cost: 2, civ: G, s: 2 }, one = { n: "一", cost: 1, civ: W, s: 1 };
ok(canPay(two, [G, W]) && !canPay(two, [W, W]) && !canPay({ n: "多", cost: 2, civ: WG }, [W, W]) && canPay({ n: "多", cost: 2, civ: WG }, [WG, W]), "文明ごとに別のマナで払えるか");
ok(spend([two, one], [G, W]) === 2 && spend([two, one], [G, W, W]) === 3, "この番に使える分の合計");
let r = wasteCharge([two, big, { ...big, n: "大2" }], 0, { free: [G, G, W, W], mana: 4 });
ok(r && r.j === 1 && r.was === 0 && r.now === 2, "使える札を置いてマナが余る：この番に使えない札を置く");
ok(wasteCharge([two, { ...big, prot: 1 }], 0, { free: [G, W], mana: 2 }) === null, "ほかの札が残す札だけで、マナが少ない：そのまま");
r = wasteCharge([two], 0, { free: [G, G, W, W, W, W], mana: 6 });
ok(r && r.j === -1, "最後の1枚が使えて、マナが足りている：置かずに使う");
ok(wasteCharge([{ n: "三", cost: 3, civ: G, s: 1 }, two, big], 0, { free: [G, W], mana: 2 }) === null, "置いた後に別の札でマナを使い切る：そのまま");
r = wasteCharge([{ n: "光の大", cost: 6, civ: W, s: 3 }, { n: "緑の大", cost: 5, civ: G, s: 1 }, two], 0, { free: [W], mana: 1 });
ok(r && r.j === 1 && r.now === 2, "置く札の文明を替えれば何か使える");
r = wasteCharge([{ ...big, s: 5 }, { n: "緑の大", cost: 5, civ: G, s: 1 }, two], 0, { free: [W], mana: 1 });
ok(r && r.j === 1, "多色はタップして置かれるので、単色を置いて使う");
ok(wasteCharge([{ n: "光の大", cost: 6, civ: W, s: 3 }, { n: "緑の大", cost: 5, civ: G, s: 1 }, { ...two, block: 1 }], 0, { free: [W], mana: 1 }) === null, "使っても意味がない札のためには替えない");
console.log(ng ? `NG ${ng}` : "全部 OK"); process.exit(ng ? 1 : 0);
