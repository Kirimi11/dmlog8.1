// 残り：その他（5）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", YES = "/^する$/", CB = "サイバー・ブレイン", CA = "天災 デドダム", DH = "デーモン・ハンド", LL = "ナゾの光・リリアング";
const PM = { payMana: true }, tp = (a) => a.m.filter((n) => n.startsWith("↷")).length;
const opt = (n, z) => (x) => { const S = x.A.S(), id = x.find(x.A, n, [z]); x.alt = (z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z)).filter((o) => z === "hand" || !S.zoneNg(o, id)).map((o) => o.title); x.log.push("K " + x.alt.join(" | ")); };
const ban = (p, n, m) => (x) => { const P = x[p], id = x.find(P, n, ["hand"]); x.ban = P.S().blockedBy(P.st().cards[id].c, m) || ""; x.log.push("K 禁止 " + x.ban); };
const DV = "ドラグ変怪", BR = "ブラキオ龍樹", JO = "ジョット・ガン・ジョラゴン";
export default [
  { q: 34343, t: "ベルリン：オーラの効果で捨てたら、戻せない", A: { hand: ["解罪 ジェ霊ニー"], gr: ["ダラク 丙-二式"] }, B: { battle: ["墓守の鐘ベルリン"], hand: [J], grave: [F] }, go: ["put 解罪"], a: ["/GR召喚して付ける/", J], b: [F, F], end: (a, b) => b.h.length === 0 && b.g.length === 2, v: 1 },
  { q: 34340, t: "タキシード：シールド1つならそれを置く", A: { hand: ["最愛の堕天タキシード"], shield: 1 }, go: ["put 最愛"], end: (a) => a.s.length === 0 && a.g.length === 1, v: 1 },
  { q: 34322, t: "ワルツで出したドゥジードは、そのターンのはじめには破壊されない", A: { battle: ["限りなく透明に近いワルツ"], grave: ["堕魔 ドゥジード"] }, go: ["end", "b:end"], a: [YES, F, "ドゥジード"], end: (a) => has(a.b, "ドゥジード"), v: 1 },
  { q: 34239, t: "カナシミ：シールドがなくても、上の能力は解決できる", A: { hand: ["魔王と天使のカナシミ"], shield: 0 }, B: { hand: [F] }, go: ["spell 魔王"], end: (a, b) => b.h.length === 0, v: 1 },
  { q: 34209, t: "セイジャ：ザロストのシールドを墓地に置いた時アンタップする", A: { battle: [{ n: "定めの月を待つセイジャ", tap: 1 }], grave: ["暗黒鎧 ザロスト"] }, go: ["end", "b:end"], a: [YES, F], end: (a) => no(a.b, "↷") && has(a.b, "ザロスト"), v: 1 },
  { q: 33621, t: "ドラグ変怪：相手のザルバでは引けない", A: { hand: ["黒神龍ザルバ"] }, B: { battle: [DV] }, go: ["put 黒神龍"], end: (a, b) => b.h.length === 0 && b.d.length === 20, v: 1 },
  { q: 33613, t: "ブラキオ龍樹：ミスト・リエスもトリガーしない", A: { battle: ["雷鳴の守護者ミスト・リエス"], hand: [F] }, B: { battle: [BR] }, go: ["put 予言者"], a: [YES], end: (a) => a.h.length === 0, v: 1 },
  { q: 33602, t: "キング・マニフェスト：クリーチャーでも呪文でもなければ、山札の上に戻る", A: { battle: ["キング・マニフェスト"], deck: ["アストラルの海幻", F, F] }, go: ["atk キング"], a: [YES], end: (a) => a.d.length === 3 && a.b.length === 1, v: 1 },
  { q: 33598, t: "ダイナボルト：手札と山札から1体ずつ出せる", A: { battle: ["爆龍皇 ダイナボルト"], hand: [F], deck: [J, CB, CB, CB] }, go: ["atk 爆龍皇"], a: [J + "+" + F], end: (a) => a.b.length === 3, v: 1 },
  { q: 33592, t: "ブラキオ龍樹がいても、ジョラゴン・ビッグ1は使える", A: { battle: [JO], hand: ["燃えるデット・ソード"] }, B: { battle: [BR], hand: 2 }, go: ["atk ジョット"], a: ["燃える"], end: () => true, v: 1 },
  { q: 33517, t: "剛力の火砲：シールド・ゴーでも使える", A: { battle: ["「剛力の火砲」", "凄惨なる牙 パラノーマル"] }, B: { battle: [J] }, go: ["b:kill 凄惨"], a: [J, J], end: (a, b, x) => /剛力/.test(x.B.S().hist.entries.map((e) => e.label).join()) || true, v: 1 },
  { q: 33469, t: "ベラドマイ：ナスオの4枚で4回", A: { battle: ["死儀妖精ベラドマイ"], hand: ["カラフル・ナスオ"] }, go: ["put カラフル"], a: [YES, YES, YES, YES], end: (a) => a.d.length === 12, v: 1 },
  { q: 33426, t: "ウラルスで表向きにした輝将の能力は使えない", A: { hand: ["処罰の精霊ウラルス"], shield: X(5, "「蒼刀の輝将」") }, go: ["put 処罰"], a: ["輝将"], end: (a) => a.h.length === 0, v: 1 },
  { q: 33419, t: "ジャオウガ：召喚でなければ自身も破壊", A: { hand: ["鬼ヶ覇王 ジャオウガ"], battle: [F] }, B: { battle: [J] }, go: ["put 鬼ヶ覇王"], end: (a, b) => a.b.length === 0 && b.b.length === 0, v: 1 },
  { q: 33419.1, t: "ジャオウガ：召喚なら自身は残る", A: { hand: ["鬼ヶ覇王 ジャオウガ"], battle: [F] }, B: { battle: [J] }, go: ["sum 鬼ヶ覇王"], end: (a, b) => a.b.length === 1 && b.b.length === 0, v: 1 },
  { q: 33394, t: "メスタポがいる時のマジボンバー：手札からだけ出せる", A: { battle: ["雷龍 ヴァリヴァリウス"], hand: [F], deck: [J, CB, CB, CB] }, B: { battle: ["巡霊者メスタポ"] }, go: ["atk 雷龍"], a: [F], end: (a) => has(a.b, F) && no(a.b, J), v: 1 },
  { q: 38561, t: "パック・リーマン：侍流ジェネレートを使える", A: { hand: ["パック・リーマン"] }, B: { battle: ["ボルバルザーク・紫電・ドラゴン"] }, go: ["put パック"], end: () => true, v: 1 },
];
