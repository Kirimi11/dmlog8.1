const P = "刀志猫のプワソン", R = "ロウの深像", D = "デプス・ノーブル";
const go = ["put ロウの深像"], has = (a, n) => a.some((x) => x.includes(n));
export default [
 { q: 96040, t: "効果のバトル：相手の《KENJI》がかわりにバトルする", A: { battle: [P], hand: [R] }, B: { battle: [D, "KENJI-番練羅999"] }, go, a: ["刀志猫", "デプス"], b: ["KENJI"], end: (a, b) => has(b.b, D) && has(b.g, "KENJI") && has(a.g, P) },
 { q: 96041, t: "効果のバトル：《KENJI》を使わなければ、選ばれたクリーチャーがバトルする", A: { battle: [P], hand: [R] }, B: { battle: [D, "KENJI-番練羅999"] }, go, a: ["刀志猫", "デプス"], b: ["no"], end: (a, b) => has(b.b, "KENJI") && has(b.g, D) },
 { q: 96042, t: "効果のバトル：《安土の超人》はタップして、かわりにバトルする", A: { battle: [P], hand: [R] }, B: { battle: [D, "安土の超人"] }, go, a: ["刀志猫", "デプス"], b: ["安土"], end: (a, b) => has(b.b, D) && has(b.g, "安土") },
 { q: 96043, t: "効果のバトル：タップしている《安土の超人》は、かわりにバトルできない", A: { battle: [P], hand: [R] }, B: { battle: [D, { n: "安土の超人", tap: 1 }] }, go, a: ["刀志猫", "デプス"], end: (a, b) => has(b.b, "安土") && has(b.g, D) },
 { q: 96044, t: "効果のバトル：《ユートピア・エヴァー》は、必ずかわりにバトルする", A: { battle: [P], hand: [R] }, B: { battle: [D, "「破滅」の頂 ユートピア・エヴァー"] }, go, a: ["刀志猫", "デプス"], end: (a, b) => has(b.b, D) },
];
