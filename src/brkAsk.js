// 12-28：ブレイカー能力を本人に聞くか（枝 claude/break-auto）。
// どれを選んでも残りのシールドを全部ブレイクでき、ほかに起きる事も同じなら、聞かずに一番多い物でブレイクする。
// ほかに起きる事がちがう物：ドラゴン・（ブレイクの前に山札の上をシールドへ）・マスター・（ブレイクの前に破壊）・G・（攻撃の後に自分のシールドをすべてブレイク）・ネクスト・（表向きにする）
export const brkFam = (k) => {
  const s = String(k || "");
  if (/^ドラゴン・[WT]・/.test(s)) return "d";
  if (/^マスター・G・/.test(s)) return "mg";
  if (/^マスター・/.test(s)) return "m";
  if (/^(?:G・|ネクスト・|ドラゴン・)/.test(s)) return s;
  return "";
};
// bo：[{ k, n }]（選べるブレイカー能力）、left：相手のシールドの数
export const brkAsk = (bo, left) => (bo || []).length > 1 && (!(left > 0) || bo.some((o) => o.n < left) || bo.some((o) => brkFam(o.k) !== brkFam(bo[0].k)));
