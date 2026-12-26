// 12-25：「攻撃してブロックされなかった時」（総合ルール 507.3c：ブロックの段階の終わり＝ブレイク・バトルの前）を持つカードがあるか
// 攻撃を送る時（ublHas）と、ブロックしないと決めた時（ublFoe）に見て、あれば先に処理する。能力の読み取りは effects.js の unblk・fx/s5.js の unblk と ounblk・fx/aura.js
const N = (c) => [c, ...((c && c.b) || [])].map((f) => String((f && f.e) || "").normalize("NFKC")).join("\n");
const memo = (f) => { const m = new Map(); return (c, x) => { const k = (x ? "1" : "0") + ((c && c.n) || "") + "|" + ((c && c.e) || ""); if (!m.has(k)) m.set(k, f(c, x)); return m.get(k); }; };
const ANY = /(?:^|\n|[−\-:：、])(?!相手)(?:このクリーチャー|自分の[^、。\n]{1,30}|これを(?:クロスした|付けた)クリーチャー|[^、。\n]{0,20}自分の他のクリーチャー)が、?(?:相手(?:プレイヤー)?を)?攻撃(?:して|し)、?ブロックされなかった(?:時|とき)/;
const CRE = /(?:このクリーチャー|自分の[^、。\n]{1,30})が攻撃して、?ブロックされなかった(?:時|とき)/;
const FRZ = /(?:^|\n)\s*(?:ダブル・)?フリーズ(?:\s*[(\n]|\s*$)/;
// 攻撃したクリーチャー自身のもの（player：相手プレイヤーへの攻撃）
export const ublSelf = memo((c, player) => { const t = N(c); return player ? ANY.test(t) || FRZ.test(t) : CRE.test(t); });
const okW = (w) => w && w.c && w.up !== false && !(w.seal || []).length;
export const ublHas = (s, id, player) => s.z.battle.some((b) => okW(s.cards[b]) && (ublSelf(s.cards[b].c, player) || (s.tmp || []).some((t) => t && t.id === b && (t.dc || []).some((c) => ublSelf(c, player))) /* ダイナモで加えられた分 */)) || s.z.hand.some((h) => s.cards[h].c && /バイオ・K/.test(N(s.cards[h].c)) && ublSelf(s.cards[h].c, player));
// 守る側の「相手のクリーチャーが（自分を）攻撃してブロックされなかった時」
const FOE = memo((c, player) => new RegExp(`相手の?クリーチャーが${player ? "(?:自分を)?" : ""}攻撃して、?ブロックされなかった(?:時|とき)`).test(N(c)));
export const ublFoe = (s, player) => s.z.battle.some((b) => okW(s.cards[b]) && FOE(s.cards[b].c, player));
