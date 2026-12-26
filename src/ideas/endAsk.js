import { askBox } from "../askBox.jsx";
import { chargeCount } from "../manaCharge.js";
// 案23：対戦で、マナを置かないままターン終了を押した時だけ聞く（マナが7枚以上・手札なし・設定で切った時は聞かない）
export const needEndAsk = (st, opt, vs) => !!vs && opt.endAsk !== false && st.turn > 0 && !st.ended && st.z.hand.length > 0 && st.z.mana.length < 7 && !chargeCount(st);
export async function endAsk() {
  return askBox("マナを置いていません。終えますか？\nこの確認は、メニューの「表示」で切れます。", { ok: "終える", no: "もどる" });
}
