// 対戦中に、カードを手で直接ほかのゾーンへ動かすのを止める決まり（12-26 ユーザー「処理系が完成したら手札をそのままシールドに置いたり墓地に置いたりとかをできなくしたい」）
// 止めるのは人が手で動かす時だけ（SoloPlay.jsx の moveGate・draw・look など）。召喚・呪文・効果・CPU・リプレイ・続きから・ループは move・change を直接使うので、ここを通らない
export const ZJ = { hand: "手札", battle: "バトルゾーン", mana: "マナゾーン", grave: "墓地", shield: "シールド", deck: "山札", hyper: "超次元", gr: "超GR", look: "見ているカード", under: "下のカード" };
// 効果を手で処理している手順か：読めない文（manual）・相手に頼む文（opp）・「手で処理」と書いたお知らせ。ほかのお知らせ（「S・トリガーは使えない」など）の間は動かせない
export const handStep = (y) => !!y && (y.k === "manual" || y.k === "opp" || (y.k === "note" && /手で(?:も)?(?:処理|動か)/.test(y.text || "")));
// いま手で自由に動かしてよいか：一人回し・対戦の始まる前と終わった後・CPUの画面・臨時・自動の処理を切っている時・手で処理する手順・相手からの「手で処理してください」
export const handFree = ({ vs, game, over, cpu, tmp, auto = true, step, reqs = 0 }) => !vs || !game || !!over || !!cpu || !!tmp || !auto || handStep(step) || reqs > 0;
// 動かしてよければ ""、だめなら知らせる文。froms：動かすカードの今のゾーン。grave：墓地からもマナチャージできる（《マタン＝スイセン》）
//   手札→マナ（マナチャージ。回数は manaCharge.js）と、見ているカードを山札へ戻すのは、いつでもよい
export const MOVE_WAY = "処理が止まった時は、メニューの「臨時で動かす」で動かせます";
export function moveStop(froms, to, { grave = false } = {}) {
  const bad = froms.find((f) => !((to === "mana" && (f === "hand" || (f === "grave" && grave))) || (to === "deck" && f === "look")));
  if (bad === undefined) return "";
  return `対戦中は、${ZJ[bad] || bad}から${ZJ[to] || to}へ直接動かせません。${MOVE_WAY}`;
}
// 「手で軽減」を残すカード：カードのデータにない物（イラストレーターの名前）で決まる軽減
export const redByHand = (c) => /イラストレーター名が[^。]*コストを\d+少なく/.test(String((c && c.e) || "").normalize("NFKC"));
