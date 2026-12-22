// 続き20：カード自動化の残り
// powDieAt：「このクリーチャーのパワーがN以上なら、このクリーチャーを破壊する」（フーセンの寅さん）の N（なければ null）。パワーを数えた後で破壊する（SoloPlay の状況起因処理と同じところ）
const dieCache = new Map();
export function powDieAt(card) {
  const e = String((card && card.e) || "");
  if (!e) return null;
  if (dieCache.has(e)) return dieCache.get(e);
  const m = e.normalize("NFKC").match(/(?:^|\n)\s*このクリーチャーのパワーが(\d+)以上なら、このクリーチャーを破壊する/);
  const v = m ? +m[1] : null;
  dieCache.set(e, v);
  return v;
}
