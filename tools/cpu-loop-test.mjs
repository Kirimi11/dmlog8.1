// CPUのループ（src/cpuLoop.js。担当 cpurl）のテスト：node tools/cpu-loop-test.mjs
// 保存したループ → 部品をそろえるコンボのルート・見つけたループを宣言する回数（相手にだけ効くループだけ）
const L = await import(new URL("../src/cpuLoop.js", import.meta.url).href);
const F = await import(new URL("../src/loopFind.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const sv = { id: "lp1", labels: ["《真邪連結 バウ・M・ロマイオン》の効果：山札の上から1枚をシールド化", "《死神ゼノミックナウ》を墓地からバトルゾーンへ", "効果：《ブレイン・スラッシュ》を唱える", "《真邪連結 バウ・M・ロマイオン》で攻撃"] };
const deck = ["真邪連結 バウ・M・ロマイオン", "死神ゼノミックナウ", "ブレイン・スラッシュ", "ウルの天宝"];
ok(L.loopPieces(sv.labels, deck).join(",") === "真邪連結 バウ・M・ロマイオン,死神ゼノミックナウ,ブレイン・スラッシュ", "1周で使ったカードを出てきた順に");
const cb = L.loopCombos([sv], deck);
ok(cb.length === 1 && cb[0].routes[0].steps.length === 3 && cb[0].goal === "ブレイン・スラッシュ", "保存したループがコンボのルートになる");
ok(L.loopCombos([sv], ["死神ゼノミックナウ", "ウルの天宝"]).length === 0, "部品がデッキに足りないループはルートにしない");
// 宣言する回数
ok(L.cpuLoopTimes({ oppD: -2, done: 2 }, { oshield: 5 }) === 3, "相手のシールドが減るループ：0枚にする回数");
ok(L.cpuLoopTimes({ oppD: -1, done: 2 }, { oshield: 1 }) === 2, "回数はすでにくり返した周より少なくしない");
ok(L.cpuLoopTimes({ acts: [{ t: "act" }], done: 2 }) === F.ACT_CAP, "相手への効果のループ：上限の回数");
ok(L.cpuLoopTimes({ acts: [{ t: "act" }], gain: [{ key: "x", n: 1 }], done: 2 }) === 0, "自分の待機中の効果が増えるループは宣言しない");
ok(L.cpuLoopTimes({ done: 2 }) === 0, "何も起きないループは宣言しない");
ok(L.cpuLoopTimes({ acts: [{}], manual: true }) === 0, "手で区切ったループ（人の操作）は宣言しない");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
