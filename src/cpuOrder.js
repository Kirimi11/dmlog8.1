// CPU対戦（実験）：チャットの「CPUへの指示」のうち、質問の設定（この質問はもう聞かないで・マナの質問はしばらくいい・質問は1回の対戦で3つまで・質問をまた聞いて）を読む
// 動き方（もっと攻めて・序盤はマナを伸ばして・カードのこと）は teachCpu（parsePolicy・カード）で読む。ここは質問の設定だけ
// 戻り値 { k: "mute", fams: [...] | ["this"], off } / { k: "unmute", fams: [...] | [] (すべて) } / { k: "cap", n } / { k: "uncap" } / { k: "off" }（質問モードオフ） / { k: "on" }（質問モードオン） / null

// 話題 → 質問の種類（cpuAskLimit.js の ASK_LABEL）
export const ORDER_TOPIC = [
  [/マナ|チャージ/, ["charge", "cpucharge"]],
  [/攻撃|攻め|殴/, ["noatk", "cpuatk"]],
  [/役わり|役割|どんな時|どんなとき/, ["role"]],
  [/タイミング|使った|使う時/, ["cpuuse"]],
  [/感想/, ["cpufb"]],
  [/デッキ/, ["deck", "cpupred"]],
  [/効果|手で/, ["manual"]],
];
const KN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, ひとつ: 1, ふたつ: 2, みっつ: 3, よっつ: 4, いつつ: 5 };
const num = (s) => (/^\d+$/.test(s) ? +s : /^[０-９]+$/.test(s) ? +s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)) : KN[s] != null ? KN[s] : NaN);
const famsIn = (s) => [...new Set(ORDER_TOPIC.filter(([re]) => re.test(s)).flatMap(([, f]) => f))];

// 質問の設定の文か（「質問」「聞」がある指示）
export function parseAskOrder(text) {
  const s = String(text || "").trim();
  if (!s || !/質問|聞(?:か|い|く|け)/.test(s)) return null;
  // 質問モードのオン・オフ（cpuAskLimit.js の askSetOff）
  const md = s.match(/質問モード(?:を|は)?\s*(オフ|OFF|off|Off|切|きっ|止め|とめ|やめ|なし|オン|ON|on|On|入れ|いれ|つけ|戻|もど|再開)/);
  if (md) return { k: /^(オン|ON|on|On|入れ|いれ|つけ|戻|もど|再開)/.test(md[1]) ? "on" : "off" };
  // 上限なし
  if (/(?:制限|上限|数)(?:は|を)?(?:なし|なくし|いらな|外し|はずし|戻し|もどし|元に)|何個でも|いくつでも|何問でも/.test(s)) return { k: "uncap" };
  // 1回の対戦で3つまで
  const m = s.match(/(\d+|[０-９]+|[一二三四五六七八九十]|ひとつ|ふたつ|みっつ|よっつ|いつつ)\s*(?:つ|個|問|こ)(?:まで|だけ|以内|以下|にして|くらい|ぐらい)/);
  if (m && !isNaN(num(m[1]))) return { k: "cap", n: num(m[1]) };
  // また聞いて
  if (/また(?:聞いて|聞いても|質問して|聞く)|聞いて(?:も)?(?:いい|大丈夫|OK)|質問(?:を|は)?(?:再開|戻して|もどして|また)|質問して(?:も)?(?:いい|大丈夫|OK)|もう一度聞いて/.test(s) && !/聞かな/.test(s)) return { k: "unmute", fams: famsIn(s) };
  // 聞かないで
  if (/聞かな|聞かず|もういい|しばらくいい|しばらくは?いらな|いらない|要らない|やめて|しないで|止めて|とめて|なくていい|不要/.test(s)) {
    const fams = famsIn(s);
    const off = /もう|ずっと|二度と|今後|永久|一生/.test(s) && !/しばらく|少し|ちょっと/.test(s);
    // 話題がなく「この質問」でもない「質問しないで」は、質問モードオフ（「質問をまた聞いて」で戻る）
    if (!fams.length && !/この|今の|いまの|その|それ|さっきの|こういう|こんな|同じ|似た/.test(s) && /質問(?:は|を)?(?:しないで|いらない|やめて|不要|なくていい|しなくていい)/.test(s)) return { k: "off" };
    return { k: "mute", fams: fams.length ? fams : ["this"], off };
  }
  return null;
}
