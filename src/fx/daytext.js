// 続き5：曜日で能力が変わるカード（ロックマンエグゼ＆勝太）：読み込む時に、その日の曜日の能力だけを残す
//  「召喚する時、右のコードを読み取り、能力を相手に見せてもよい。そうしたら、このクリーチャーにその能力を与える」→ その日の行（「月：」などを外す）
const DAYS = "日月火水木金土";
export function dayFix(name, e, now = new Date()) {
  if (!e || !/^(?:[月火水木金土日])[：:]/m.test(e) || !/右のコードを読み取り/.test(e)) return e;
  const today = DAYS[now.getDay()];
  const out = [];
  for (const l of String(e).split("\n")) {
    const m = l.match(/^([月火水木金土日])[：:]\s*(.*)$/);
    if (m) { if (m[1] === today) out.push(m[2]); continue; }
    if (/右のコードを読み取り/.test(l)) continue;
    out.push(l);
  }
  return out.join("\n");
}
