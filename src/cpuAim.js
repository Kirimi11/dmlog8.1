// CPUの狙い（担当 cpurl）：デッキと盤面から今の勝ち筋を決め、数ターン先までの計画（やること）を持つ。
// 先読み（cpuLook.js）は、候補ごとの試し打ちの勝率に「このターンの終わりに計画がどれだけ進んだか」を少し足して選ぶ（同じくらいの手なら狙いに合う手）。
// 教えた攻め・守り（方針 atk・def・plan）も勝ち筋の選び方に入る。状況が変わったら毎ターン（盤面が大きく変わったらその場で）決め直す。
// 判断ごとの勝ち筋・計画・候補手と試し打ちの勝率は、あとで会話から読めるように端末に残す（THINK_KEY。recordThink）。
export const AIMS = { race: "殴り切る", fin: "切り札を出して勝つ", combo: "コンボ・ループを完成させる", hold: "耐えて逆転する", build: "準備する（マナと手札を整える）" };
export const AIM_LAM = 0.05; // 計画の進み具合を足す強さ（勝率で5%ぶんまで）
export const THINK_KEY = "dmlog_cpu_think";

const nm = (n) => `《${String(n || "").split("／")[0]}》`;
// s：{ type（デッキのタイプ）, turn, shield, oshield, board, oboard, myPow, oPow, mana, hand, olethal, blk（自分のブロッカー）,
//      fin: [切り札の名前], finCost, finHave（手札かバトルゾーンにある）, combo: { have（0〜1）, pieces: [名前], goal }, pf: { atk, plan },
//      intent（デッキの構築意図。src/build/buildIntent.js の形：type・plan・fins[{ n, turn, how }]・keep・stance） }
// 構築意図があれば出発点にする：型と攻め/受けの構え（stance）、切り札とその出し方・出せる見込みのターン、温存するカード
export function pickAim(s0 = {}) {
  const it = s0.intent || null;
  const s = it ? { ...s0, fin: [...new Set([...(it.fins || []).map((f) => f.n), ...(s0.fin || [])])], type: s0.type || it.type || "" } : s0;
  const pf = s.pf || {};
  const aggro = /速攻|ビート/.test(s.type || "") || (it && it.stance === "attack");
  const slow = (/コントロール|ランプ/.test(s.type || "") && !(it && it.stance === "attack")) || (it && it.stance === "defend" && !/速攻|ビート/.test(s0.type || ""));
  const behind = !!s.olethal || (s.shield <= 2 && s.oboard > s.board) || ((s.oPow || 0) > (s.myPow || 0) * 1.5 && s.shield < s.oshield);
  let k = "";
  let why = "";
  if (s.combo && s.combo.have >= 0.5 && (s.combo.pieces || []).length) (k = "combo"), (why = `部品が${Math.round(s.combo.have * 100)}%そろった`);
  else if (behind && !(pf.atk > 0.3)) (k = "hold"), (why = s.olethal ? "相手の次のターンにとどめを受けそう" : "相手のほうが盤面が強い");
  else if ((s.oshield <= 2 && s.board >= 1) || (pf.atk > 0 && s.board >= s.oboard) || (aggro && s.board >= s.oboard && !(pf.atk < 0))) (k = "race"), (why = s.oshield <= 2 ? `相手のシールドが${s.oshield}枚` : pf.atk > 0 ? "教えてもらった方針（攻める）" : "速いデッキで盤面が互角以上");
  else if ((s.fin || []).length && s.finCost && (slow || pf.plan > 0 || s.mana >= s.finCost - 2)) (k = "fin"), (why = slow ? "遅いデッキで切り札がある" : "切り札に手が届きそう");
  else if (pf.atk < 0 || behind) (k = "hold"), (why = pf.atk < 0 ? "教えてもらった方針（慎重に・守る）" : "相手のほうが盤面が強い");
  else if ((s.turn || 1) <= 3) (k = "build"), (why = "序盤");
  else if (s.board >= s.oboard) (k = "race"), (why = "盤面が互角以上");
  else (k = "hold"), (why = "盤面が負けている");
  const plan = [];
  if (k === "race") {
    if (s.oblk) plan.push("相手のブロッカーをどかす");
    plan.push(`毎ターンシールドをブレイクして、${Math.max(1, Math.ceil((s.oshield || 0) / Math.max(1, s.board || 1)))}ターンほどで相手のシールドを0に`, "シールドが0になったらとどめ");
  } else if (k === "fin") {
    const f = (s.fin || [])[0];
    const fi = it && (it.fins || []).find((x) => x.n === f);
    if (fi && fi.how && fi.how !== "手札から") plan.push(`${nm(f)}を${fi.how}で出す${fi.turn ? `（${fi.turn}ターン目ごろ）` : ""}`);
    else plan.push(`${nm(f)}をマナに置かず、マナ${s.finCost}枚で出す${s.mana < s.finCost ? `（あと${s.finCost - s.mana}枚）` : ""}`);
    plan.push("出すまでは守りながらマナを伸ばす", `${nm(f)}が出たら攻める`);
  } else if (k === "combo") {
    const miss = (s.combo.pieces || []).filter((n) => !(s.combo.got || []).includes(n));
    plan.push(miss.length ? `足りない部品：${miss.map(nm).join("")}` : "部品はそろった：順番に使う", "部品はマナに置かない", s.combo.goal ? `${nm(s.combo.goal)}で決める` : "そろったら決める");
  } else if (k === "hold") plan.push("ブロッカーを残す", "相手のいちばん大きい攻撃役をどかす", "シールドを守ってから反撃");
  else plan.push("マナを伸ばす", "手札を減らしすぎない", "次のターンに使うカードを残す");
  const keep = it ? (it.keep || []).filter((n) => !(s.fin || []).slice(0, 1).includes(n)).slice(0, 3) : [];
  if (keep.length && k !== "race") plan.push(`温存：${keep.map(nm).join("")}`);
  if (it && it.plan) why += `／構築の狙い：${it.plan}`;
  return { k, text: AIMS[k], why, plan, intent: it ? { src: it.src, type: it.type, plan: it.plan, stance: it.stance } : null, fin: s.fin || [], finCost: s.finCost || 0, pieces: (s.combo && s.combo.pieces) || [] };
}

// このターンの終わりに計画がどれだけ進んだか（0〜1）。H：練習の対戦の盤面（cpuSim.js）、me：自分の番号、base：判断した時の { oshield }
export function aimProgress(H, me, aim, base = {}) {
  if (!aim || !aim.k) return 0;
  const P = H.P[me];
  const O = H.P[1 - me];
  const cr = (b) => b.filter((x) => x.c.creature);
  const cl = (x) => Math.max(0, Math.min(1, x));
  if (aim.k === "race") return cl(0.6 * (((base.oshield != null ? base.oshield : 5) - O.shield.length) / 3) + 0.4 * (cr(P.board).length / 4));
  if (aim.k === "fin") {
    const have = [...P.hand, ...P.board].some((x) => (aim.fin || []).includes(x.c.n));
    const out = P.board.some((x) => (aim.fin || []).includes(x.c.n));
    return cl(0.4 * (P.mana.length / Math.max(1, aim.finCost || 7)) + (out ? 0.6 : have ? 0.3 : 0));
  }
  if (aim.k === "combo") {
    const ps = aim.pieces || [];
    if (!ps.length) return 0;
    const pool = [...P.hand, ...P.board, ...P.grave].map((x) => x.c.n);
    return cl(ps.filter((n) => pool.includes(n)).length / ps.length);
  }
  if (aim.k === "hold") return cl(0.4 * (P.shield.length / 5) + 0.3 * (P.board.filter((x) => x.c.blocker).length / 2) + 0.3 * (1 - cr(O.board).length / 4));
  return cl(0.5 * (P.mana.length / 6) + 0.5 * (P.hand.length / 6));
}

// 判断の記録（あとで会話から読む）：{ at, g（対戦）, t（ターン）, kind, aim: { k, text, why, plan }, cands: [{ label, rate }], pick, changed }
export function recordThink(e) {
  try {
    const a = JSON.parse(localStorage.getItem(THINK_KEY) || "[]");
    const l = Array.isArray(a) ? a : [];
    l.push({ at: Date.now(), ...e });
    localStorage.setItem(THINK_KEY, JSON.stringify(l.slice(-200)));
  } catch {
    // 入らなくてもよい（会話で読むための記録）
  }
}
export function loadThink() {
  try {
    const a = JSON.parse(localStorage.getItem(THINK_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
