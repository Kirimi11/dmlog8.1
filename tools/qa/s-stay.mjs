// 「離れない」を自分のクリーチャー全体に付ける効果（12-27。ドギラゴン逆の極限ファイナル革命・インビンシブル・アポカリプスなど）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k;
const W = "ウィリデ・ゴル・ゲルス", G = "闘門の精霊ウェルキウス", DG = "烈しき切札 ドギラゴン逆", RZ = "轟く侵略 レッドゾーン", TS = "ジャスミンの地版";
const chg = ["/^革命チェンジ$/", "ドギラゴン逆"], bTurn = ["end", "wait 2", (x) => x.B.S().nextTurn(), "wait 2"];
const A = (o = {}) => ({ battle: [W, F, G], hand: [DG], deck: X(20, F), ...o });
const marks = (P) => new Set(P.w.document.querySelectorAll("[data-stay]").map((e) => e.dataset.stay).concat(P.w.document.querySelectorAll("[data-marks]").filter((e) => /stay/.test(e.props["data-marks"])).map((_, i) => "c" + i))).size;
export default [
  { q: 1, t: "革命チェンジ→横のクリーチャーにも付き、盤面の全部に「離れない」が出る", A: A(), go: ["atk ウィリデ", (x) => { const s = x.A.st(); x.n = s.z.battle.filter((i) => (s.tmp || []).some((t) => t.id === i && t.oppStay)).length; x.mk = marks(x.A); x.os = (x.B.S().oppSnap.battle || []).filter((b) => b.os).length; }], a: chg, end: (a, b, x) => x.n === 3 && x.mk === 3 && x.os === 3 },
  { q: 2, t: "相手のターン：破壊・マナ送り・手札に戻す", A: A(), B: { hand: ["スパイラル・ゲート"], battle: [F] }, go: ["atk ウィリデ", ...bTurn, "b:kill 予言者", "b:tomana ウェルキウス", "b:spell スパイラル"], a: chg, b: ["予言者", "ウェルキウス", "相:予言者"], end: (a) => a.b.length === 3 },
  { q: 3, t: "全体破壊・攻撃中のS・トリガー", A: A(), B: { shield: X(5, "デーモン・ハンド"), hand: ["アポカリプス・デイ"], battle: X(3, F) }, go: ["atk ウィリデ", ...bTurn, "b:spell アポカリプス・デイ"], a: chg, b: ["/唱える/", "予言者", "/唱える/", "ウェルキウス"], end: (a) => a.b.length === 3 },
  { q: 49027, t: "あとから出たクリーチャーには付かない", A: A(), go: ["atk ウィリデ", (x) => x.fx(x.A, [{ k: "top", n: 1, to: "battle" }]), "wait 1", (x) => { const s = x.A.st(); x.n = (s.tmp || []).filter((t) => t.oppStay).length; x.b = s.z.battle.length; }], a: chg, end: (a, b, x) => x.n === 3 && x.b === 4 },
  { q: 5, t: "付いたあとに侵略で進化しても続く", A: A({ battle: [W, F, RZ], hand: [DG, RZ] }), go: ["atk ウィリデ", "atk レッドゾーン", (x) => { const s = x.A.st(), i = s.z.battle.find((y) => (s.cards[y].under || []).length); x.n = !!i && (s.tmp || []).some((t) => t.id === i && t.oppStay); }], a: [...chg, "/侵略する/", "レッドゾーン"], end: (a, b, x) => x.n },
  { q: 6, t: "次の自分のターンのはじめに切れる", A: A(), go: ["atk ウィリデ", ...bTurn, "b:end", "wait 2", (x) => x.A.S().nextTurn(), "wait 2", (x) => { x.n = (x.A.st().tmp || []).filter((t) => t.oppStay).length; }], a: chg, end: (a, b, x) => x.n === 0 },
  { q: 7, t: "インビンシブル・アポカリプス：タマシードも離れない・あとから出た物は離れる", A: { battle: [F, TS], hand: ["インビンシブル・アポカリプス"], deck: X(20, F) }, go: ["spell インビンシブル", (x) => x.fx(x.A, [{ k: "top", n: 1, to: "battle" }]), "wait 1", (x) => { const s = x.A.st(), l = s.z.battle.map((i) => (s.tmp || []).some((t) => t.id === i && /離れない/.test(t.text))); x.n = l.filter(Boolean).length; x.b = l.length; }], end: (a, b, x) => x.n === 2 && x.b === 3 },
  { q: 8, t: "ダウンフォース・サーキュラー：横のクリーチャーも離れない", A: { battle: [F, G], hand: ["ゴルパガーニ-A7／ダウンフォース・サーキュラー"], deck: X(20, F) }, go: ["spell ゴルパガーニ", ...bTurn, "b:kill 予言者", "b:tomana ウェルキウス"], end: (a) => has(a.b, F) && has(a.b, G) },
];
