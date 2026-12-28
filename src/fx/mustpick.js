// 12-28（must-choose）：「可能ならこれを選ぶ」（《同期の妖精》など9枚）と「可能ならこれを攻撃する」（《ドンジャングルS7》など）の決まりを1か所に
// ・相手の盤面には、選ばせる物に pr、攻撃させる物に lu の印が届く（SoloPlay.jsx の vsSnapOf）
// ・選ぶ：その効果で選べる物の中に pr があれば、それを選び切るまでほかは選べない（Q&A 43961・45129・43872・45558）。pr が「選ばれない」なら数えない（46146）
// ・攻撃：アンタップなどで攻撃できない物は数えない（32492）。攻撃先はその中から（2体いれば好きなほう）。「攻撃する時」なら、攻撃しなくてもよい（416352）
// 文：相手が選ぶ時いつでも働く物（条件つきのデコイ・パス・オクタン・ギタロー・じょらごんは vsSnapOf で見る）
export const MUST_SEL = /(?:^|\n)相手がクリーチャーを選ぶなら、可能ならこのクリーチャーを選ぶ|(?:^|\n)相手が自分のクリーチャーを選ぶ時、(?:相手は)?可能ならこのクリーチャーを選ぶ/;
export const isMustSel = (c) => [c, ...((c && c.b) || [])].some((f) => f && f.e && MUST_SEL.test(f.e));
// 選べる物の一覧 l のうち、先に選ばなければならない物（on で見分ける）
export const mustOnes = (l, on) => (l || []).filter((x) => on(x));
// 1つだけ選ぶ時に選べる物：先に選ばなければならない物があれば、それだけ
export const keepMust = (l, on) => { const m = mustOnes(l, on); return m.length ? m : l || []; };
export const hasPr = (o) => !!(o && typeof o === "object" && o.pr);
// 相手の盤面の印で「選ばれない」か（nx：いつでも、nxs：呪文、nxc：クリーチャーの能力、nxsK：コストN以下の呪文、nxaK：コストN以下のカード）
// how：{ spell, creature, sk（呪文のコスト）, ck（カードのコスト） }
export const nxNg = (o, how = {}) => !!o && typeof o === "object" && !!(o.nx || (o.nxs && how.spell) || (o.nxc && how.creature) || (o.nxsK != null && how.sk != null && how.sk <= o.nxsK) || (o.nxaK != null && how.ck != null && how.ck <= o.nxaK));
// CPU：攻撃先を選ばされた時（一覧 l：{ i, p（パワー）, v（倒す価値） }、myP：自分のパワー）：勝てる物のうち価値の高い物、なければパワーの小さい物
export function lureBest(l, myP) {
  const w = l.filter((x) => (x.p || 0) < myP).sort((a, b) => (b.v || 0) - (a.v || 0) || (b.p || 0) - (a.p || 0));
  return w[0] || l.slice().sort((a, b) => (a.p || 0) - (b.p || 0))[0] || null;
}
// 「クリーチャーを1体（2体）選ぶ」（自分のでも相手のでもよい）を、だれのを選ぶかの選択肢に分けた物：選ばせる物が相手に n 体いる時に、選んでよい選択肢だけにする
// （43917：自分のクリーチャーは選べない。45129：2体選ぶ効果で2体いれば、2体とも選ぶ）
const OWN_ONLY = /^自分の(?:クリーチャー|エレメント)(?:を選ぶ|2体|を入れ替える|を山札の[上下]に)$/, ONE_EACH = /^自分のクリーチャー1体と相手のクリーチャー1体$|^自分と相手のクリーチャーを1体ずつ選ぶ$/;
export const ownSide = (opts) => (opts || []).some((o) => o && OWN_ONLY.test(o.text || ""));
export const mustModes = (opts, n) => (n > 0 ? opts.filter((o) => !OWN_ONLY.test(o.text || "") && !(n > 1 && ONE_EACH.test(o.text || ""))) : opts);
