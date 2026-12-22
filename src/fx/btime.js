// 続き16：「バトルする時」にパワー・勝ちを変えるもの（バトルを決める前に SoloPlay.jsx の battleMods で計算する）
// - ジャンケン（JK野郎チョッキー・炎舌実況 DJ・ショー）：勝てば +N（ジャンケンは五分五分で決める（仮））
// - 遊びだよ！切札一家なう！：「カレーパンはどこじゃぁぁぁ！」と聞いて +2000（いつも聞く）
// - 猛菌霊樹レインバレル：山札の上2枚の多色カード1枚につき +4000（戻す順番は変えない）
// - 爆獣の式神ブラッキー：相手が手札から1枚選ぶ（ランダム）。クリーチャーならそのパワーを足す（見せるのはいつも）
// - 輝く革命 ボルシャック・フレア：各ターン、はじめて自分のクリーチャーがバトルする時、そのバトルに勝つ（firstBattle）
// - ワンダーチューン・MOTORS：2枚引いて1枚捨てる（SoloPlay の wonderUse。ここでは「手で処理」から外すだけ）
// - 凶導の堕天ケーキ・カット：シールドを1つ墓地に置いて、そのターンすべてのバトルに勝つ（cake：使うかは呼ぶ側が決めて置く）
const norm = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
const linesOf = (c) => (c ? [c, ...(c.b || [])].flatMap((f) => String((f && f.e) || "").normalize("NFKC").split("\n")) : []).map((l) => norm(l.replace(/^\s*[■●▶]\s*/, "")));
const isMulti = (c) => !!c && (Array.isArray(c.c) ? c.c.length > 1 : false);
const powOf = (c) => parseInt(String((c && c.p) || "").replace(/[^\d]/g, ""), 10) || 0;
const isCr = (c) => !!c && /クリーチャー/.test(String(c.t || ""));

const JK = /^このクリーチャーがバトルする時、相手(?:プレイヤー)?とジャンケン(?:して|で)勝敗を決める。自分が勝った場合、(?:その|この)ターン、このクリーチャーのパワーは\+(\d+)される。?$/;
const CURRY = /^このクリーチャーがバトルする時、「[^」]{1,30}」と聞いてもよい。そうした場合、(?:その|この)ターン、このクリーチャーのパワーは\+(\d+)される。?$/;
const RAIN = /^このクリーチャーがバトルする時、自分の山札の上から(\d+)枚を表向きにする。そのターン、このクリーチャーのパワーは、表向きにしたカードの中の多色カード1枚につき、\+(\d+)される。その後、表向きにしたカードを好きな順序で山札の上に戻す。?$/;
const BLACKY = /^このクリーチャーがバトルする時、自分の手札を裏向きにして相手に1枚選ばせ、見せてもよい。それがクリーチャーであれば、そのターンの終わりまで、そのパワーをこのクリーチャーのパワーに追加する。?$/;
const FLARE = /^各ターン、はじめて自分のクリーチャーがバトルする時、そのクリーチャーはそのバトルに勝つ。?$/;
const CAKE = /^このクリーチャーがバトルする時、自分のシールドをひとつ、墓地に置いてもよい。そうした場合、そのターン、このクリーチャーはすべてのバトルに勝つ。?$/;
const WONDER = /^自分のクリーチャーがバトルする時、カードを2枚引いてもよい。そうしたら、自分の手札を1枚捨てる。そのカードがクリーチャーなら、バトルしている自分のクリーチャーのパワーを、バトルの終わりまで\+5000する。?(?:\(他のD2フィールドがバトルゾーンに出た時、このD2フィールドを自分の墓地に置く\))?$/; // ワンダーチューン・MOTORS（SoloPlay の wonderUse）
const THIRD = /^このクリーチャーがバトルする時、自分の山札の上から、クリーチャーが出るまでカードを表向きにする。そのターンの終わりまで、このクリーチャーは、表向きにされたクリーチャーになる。表向きにしたカードをすべて自分の墓地に置く。?$/; // 電磁無頼アカシック・サード（SoloPlay の thirdUse）
const ALL = [JK, CURRY, RAIN, BLACKY, FLARE, CAKE, WONDER, THIRD];

// s1.js の「手で処理」から外す行
export function btimeLine(l) {
  const t = norm(String(l || "").replace(/^\s*[■●▶]\s*/, ""));
  return ALL.some((re) => re.test(t));
}

// s0：盤面・id：バトルする自分のクリーチャー・ctx：{ firstBattle, rnd }
// → { bonus, win, cake（ケーキ・カットを使える）, notes: [文] }
export function btimeMods(s0, id, ctx = {}) {
  const out = { bonus: 0, win: false, cake: false, notes: [] };
  const cd = s0 && s0.cards && s0.cards[id];
  if (!cd || !cd.c || (cd.seal || []).length) return out;
  const rnd = ctx.rnd || Math.random;
  const nm = `《${cd.n}》`;
  linesOf(cd.c).forEach((l) => {
    let m;
    if ((m = l.match(JK))) {
      const win = rnd() < 0.5;
      if (win) out.bonus += +m[1];
      out.notes.push(`${nm}のジャンケン：${win ? `勝ち（パワー+${m[1]}）` : "負け"}`);
    } else if ((m = l.match(CURRY))) {
      out.bonus += +m[1];
      out.notes.push(`${nm}：聞いたのでパワー+${m[1]}`);
    } else if ((m = l.match(RAIN))) {
      const top = (s0.z.deck || []).slice(0, +m[1]);
      const k = top.filter((x) => s0.cards[x] && isMulti(s0.cards[x].c)).length;
      out.bonus += k * +m[2];
      out.notes.push(`${nm}：山札の上${top.length}枚を表向き（${top.map((x) => `《${s0.cards[x].n}》`).join("")}）・多色${k}枚でパワー+${k * +m[2]}（そのまま山札の上へ）`);
    } else if (BLACKY.test(l)) {
      const h = s0.z.hand || [];
      if (h.length) {
        const pick = h[Math.floor(rnd() * h.length)];
        const pc = s0.cards[pick] && s0.cards[pick].c;
        const p = isCr(pc) ? powOf(pc) : 0;
        out.bonus += p;
        out.notes.push(`${nm}：相手が手札から選んだ《${s0.cards[pick].n}》を見せた${p ? `（パワー+${p}）` : "（クリーチャーではない）"}`);
      }
    } else if (CAKE.test(l)) out.cake = true;
  });
  // 自分の場の《ボルシャック・フレア》
  if (ctx.firstBattle && isCr(cd.c)) {
    const fl = (s0.z.battle || []).find((b) => s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c && !(s0.cards[b].seal || []).length && linesOf(s0.cards[b].c).some((l) => FLARE.test(l)));
    if (fl != null) (out.win = true), out.notes.push(`《${s0.cards[fl].n}》：このターンはじめてのバトルなので${nm}が勝つ`);
  }
  return out;
}
// ケーキ・カットの「そのターン、すべてのバトルに勝つ」（tmp に入れて battleMods が読む）
export const CAKE_TMP = "このクリーチャーはすべてのバトルに勝つ";
