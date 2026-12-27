// 攻撃の流れの7回目の2。「バトルとパワー」の質問の続き。表は reports/attack-flow.md
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", BR = "青銅の鎧", YES = "/^する$/", FL = "嘆きの影ベルベットフロー", GEN = "∞龍 ゲンムエンペラー";
const pw = (n, z = "A") => (x) => { const o = x[z === "A" ? "B" : "A"].S().oppSnap.battle.find((b) => b && b.n && b.n.includes(n)); x.log.push(`P ${n}=${o ? o.p : "なし"}`); };
const P = (n, v) => (a, b, x) => x.log.includes(`P ${n}=${v}`);
const tapB = (n) => (x) => { const S = x.B.S(), id = x.find(x.B, n, ["battle"]); S.change("t", (s) => void (s.cards[id] = { ...s.cards[id], tap: true })); };
export default [
  ...[0, 0.2, 0.4, 0.6, 0.8].map((w) => ({ q: 47483, t: `バロム・リモーネどうしが相打ち：どちらも手札を捨てない（届く間 ${w}）`, A: { battle: ["悪魔神バロム・リモーネ"], hand: X(3, F) }, B: { battle: [{ n: "悪魔神バロム・リモーネ", tap: 1 }], hand: X(3, F) }, go: [`wait ${w}`, "atk 悪魔神 > 悪魔神"], end: (a, b) => a.b.length === 0 && b.b.length === 0 && a.h.length === 3 && b.h.length === 3 })),
  { q: 46868, t: "ジャシン＝ヴリドガルド：パワー0で破壊される時も、下を離れた時が使える", A: { hand: ["邪闘 シス"] }, B: { battle: [{ n: "究極の虚 ジャシン＝ヴリドガルド", under: [J] }] }, go: ["put 邪闘"], v: 1, end: () => true },
  { q: 46568, t: "バウ・M・ロマイオン：パワー0で EXライフ のシールドが離れたら、呪文を唱えられる", A: { hand: ["邪闘 シス"] }, B: { hand: ["真邪連結 バウ・M・ロマイオン", "デーモン・ハンド"] }, go: ["b:put 真邪連結", "put 邪闘"], b: [YES, "デーモン・ハンド", "邪闘"], end: (a, b) => a.b.length === 0 && b.b.length === 0 && has(b.g, "ロマイオン") },
  { q: 42496, t: "真価と代価のチェスト：スレイヤーで破壊されたクリーチャーは、ターンの終わりに出ない", A: { battle: ["真価と代価のチェスト", DR] }, B: { battle: [{ n: FL, tap: 1 }] }, go: ["atk ボルシャック > 嘆き", "end", "wait 2"], end: (a, b) => no(a.b, DR) && has(a.g, DR) },
  { q: 42496, t: "負けて破壊されたなら、ターンの終わりに出る", A: { battle: ["真価と代価のチェスト", J] }, B: { battle: [{ n: DR, tap: 1 }] }, go: ["atk ジェニー > ボルシャック", "end", "wait 2"], end: (a, b) => has(a.b, J) },
  { q: 40829, t: "ヴォルジャアク：ゲンムエンペラーを出しても、相手のゲンムエンペラーは選べない（ほかは選べる）", A: { battle: ["炎龍神ヴォルジャアク"], hand: [GEN] }, B: { battle: [GEN, DR] }, go: ["put ∞龍"], a: ["=∞龍 ゲンム", DR], end: (a, b) => has(b.b, "ゲンム") && no(b.b, DR) },
  { q: 38679, t: "タコンチュ：相手のターンに −10000。5枚ずつ、パワーが0より大きくなるまで引かせる", A: { hand: ["「邪」の化神ペインティ・モッフモフ"], deck: X(30, F) }, B: { battle: ["宇宙 タコンチュ"] }, go: ["put 「邪」の化神"], end: (a, b) => has(b.b, "タコンチュ") && a.h.length === 10 },
  { q: 38669, t: "オブザ08号：後で墓地のクリーチャーが増えても、マイナスは変わらない", A: { hand: ["龍装鬼 オブザ08号／終焉の開闢"], battle: [J], grave: [BR, BR, BR] }, B: { battle: [DR] }, go: ["put 龍装鬼", "b:kill ジェニー", pw("ボルシャック", "B")], a: [DR], end: P("ボルシャック", 3000) },
  { q: 33597, t: "イッスン：ゾンビポンの助（−5000）がいれば、パワーは1000−5000 で破壊", A: { battle: ["イッスン・スモールワールド"] }, B: { hand: ["ゾンビポンの助"] }, go: ["b:put ゾンビポン"], end: (a, b) => no(a.b, "イッスン") },
  { q: 31744, t: "ドルツヴァイ：マナが10枚なら、山札の上から10枚（5枚だけは選べない）", A: { battle: ["ドルツヴァイ・アステリオ"], mana: 10, deck: X(30, F) }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk ドルツヴァイ > ジェニー"], a: [YES], end: (a, b) => a.m.length === 20 },
  { q: 36501, t: "ローズ・ベルト（−1000）：相手が出したパワー1000のクリーチャーは破壊されるが、出た時は使える", A: { battle: ["薔薇男爵 ローズ・ベルト"], hand: [F] }, B: { hand: [J] }, go: ["b:put ジェニー"], end: (a, b) => no(b.b, J) && a.h.length === 0 },
  { q: 36616, t: "ローズ・ベルトを出したら、相手のパワー1000は破壊される", A: { hand: ["薔薇男爵 ローズ・ベルト"] }, B: { battle: [J, DR] }, go: ["put 薔薇男爵"], end: (a, b) => no(b.b, J) && has(b.b, DR) },
  { q: 40112, t: "「ブロッカー」を2体使う：両方タップして、最後の1体だけがバトルする。タップした時は両方使える", A: { battle: [J] }, B: { battle: ["ルナ・ブルーバード", "賢門の精霊ヘブンストライク"] }, go: ["atk ジェニー"], b: ["/2体以上で使う/", "/🛡.*ルナ/", "/🛡.*ヘブン/", "/がバトル/", YES], end: (a, b) => a.b.length === 0 && b.b.length === 2 && b.b.every((x) => x.startsWith("↷")) && b.h.length === 1 && b.s.length === 5 },
  { q: 37449, t: "シールド・セイバー：どちらのシールドを守るかは、守る側が選ぶ（1つ目のジェニーを守る）", A: { battle: [DR] }, B: { battle: ["神座の伝道師バーニアン"], shield: [J, BR, F, F, F] }, go: ["atk ボルシャック"], b: ["/^破壊して防ぐ$/", "/^1つ目/"], end: (a, b) => b.s.length === 4 && has(b.s, J) && has(b.h, BR) },
  { q: 37449, t: "選び直さなければ、2つ目が守られる", A: { battle: [DR] }, B: { battle: ["神座の伝道師バーニアン"], shield: [J, BR, F, F, F] }, go: ["atk ボルシャック"], b: ["/^破壊して防ぐ$/"], end: (a, b) => b.s.length === 4 && has(b.s, BR) && has(b.h, J) },
  { q: 42494, t: "スレイヤーを2つ持つ（真価と代価のチェスト）：EXライフで残っても、もう1回破壊する", A: { battle: [FL, J, "真価と代価のチェスト"] }, B: { hand: ["龍風混成 ザーディクリカ"] }, go: ["b:put 龍風混成", tapB("ザーディクリカ"), "atk 嘆き > 龍風混成"], end: (a, b) => no(b.b, "ザーディクリカ") && has(b.g, "ザーディクリカ") },
  { q: 42494, t: "スレイヤーが1つなら、EXライフのシールドが墓地に置かれて残る", A: { battle: [FL, J] }, B: { hand: ["龍風混成 ザーディクリカ"] }, go: ["b:put 龍風混成", tapB("ザーディクリカ"), "atk 嘆き > 龍風混成"], end: (a, b) => has(b.b, "ザーディクリカ") && b.g.length === 1 },
  { q: 42494, t: "攻撃されて守った側のスレイヤーが2つでも同じ", A: { hand: ["龍風混成 ザーディクリカ"] }, B: { battle: [{ n: FL, tap: 1 }, J, "真価と代価のチェスト"] }, go: ["put 龍風混成", (x) => x.A.S().change("t", (s) => void (s.turn += 1)), "atk 龍風混成 > 嘆き"], end: (a, b) => no(a.b, "ザーディクリカ") },
];
