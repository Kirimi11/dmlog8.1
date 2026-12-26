// 続き5：曜日で能力が変わるカード（ロックマンエグゼ＆勝太）：読み込む時に、その日の曜日の能力だけを残す
//  「召喚する時、右のコードを読み取り、能力を相手に見せてもよい。そうしたら、このクリーチャーにその能力を与える」→ その日の行（「月：」などを外す）
const DAYS = "日月火水木金土";
export function dayFix(name, e, now = new Date()) {
  if (e && /クリーチャ[―—–−]/.test(e)) e = String(e).replace(/クリーチャ[―—–−]/g, "クリーチャー"); // カードの文の「ー」が横棒になっている物（ニルヴァーナ・ゼニシアのDスイッチが読めなかった。44599）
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

// 12-24：《開発部の守護者 ミッチー》「相手のクリーチャーが午後6時から午前8時の間にバトルゾーンに出た時、このクリーチャーはそのクリーチャーとバトルする」
//  → 読み込む時はふつうの「相手のクリーチャーが出た時、〜バトルさせる」にして、時間（[開始, 終わり] の時）を nightOf で返す。対戦では出た時の時計で確かめる（nightNow）
const NIGHT_RE = /^相手のクリーチャーが午(前|後)(\d+)時から午(前|後)(\d+)時の間にバトルゾーンに出た時、このクリーチャーはそのクリーチャーとバトルする。$/m;
const h24 = (ap, h) => (ap === "後" ? (Number(h) % 12) + 12 : Number(h) % 12);
export function nightOf(e) {
  const m = String(e || "").match(NIGHT_RE);
  return m ? [h24(m[1], m[2]), h24(m[3], m[4])] : null;
}
export function nightText(e) {
  return String(e || "").replace(NIGHT_RE, "相手のクリーチャーが出た時、相手のクリーチャーを1体選び、このクリーチャーとその選んだクリーチャーをバトルさせる。");
}
export function nightNow(w, now = new Date()) {
  if (!w) return true;
  const h = now.getHours();
  return w[0] <= w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1];
}

// 12-24 ユーザーの答え：超魂X「より下の能力は、そのカード自身がある時も、クリーチャーの下にある時も働く」
//  読み込む時に「超魂X（…）」の行だけを外して自分の能力として読み、下の分を sx に残す（上のクリーチャーへは SoloPlay の soulSync が足す）
export function soulSplit(e) {
  const ls = String(e || "").split("\n");
  const i = ls.findIndex((l) => /^\s*超魂X/.test(l));
  if (i < 0) return null;
  const below = ls.slice(i + 1).filter((l) => l.trim());
  return { e: [...ls.slice(0, i), ...ls.slice(i + 1)].join("\n"), sx: below.join("\n") };
}
// 盤面 n：バトルゾーンのクリーチャーに、下にあるカードの sx を足す（_sxB：足す前のカード）。離れたら元に戻す
export function soulSync(n) {
  if (!n || !n.cards || !n.z) return;
  const inB = new Set(n.z.battle || []);
  for (const id of Object.keys(n.cards)) {
    const cd = n.cards[id];
    if (!cd || !cd.c) continue;
    const base = cd.c._sxB || cd.c;
    const add = inB.has(isNaN(+id) ? id : +id) || inB.has(id) ? (cd.under || []).map((u) => n.cards[u] && n.cards[u].c && (n.cards[u].c._sxB || n.cards[u].c).sx).filter(Boolean) : [];
    if (add.length) {
      const e = `${base.e || ""}\n${add.join("\n")}`;
      if (cd.c.e !== e) n.cards[id] = { ...cd, c: { ...base, e, _sxB: base } };
    } else if (cd.c._sxB) n.cards[id] = { ...cd, c: base };
    // bz：バトルゾーンにある印（名前を選んで能力を無視する効果は、バトルゾーンのクリーチャーだけに効く）
    const b = inB.has(isNaN(+id) ? id : +id) || inB.has(id);
    if (b && !n.cards[id].bz) n.cards[id] = { ...n.cards[id], bz: Date.now() };
    else if (!b && n.cards[id].bz) { const x = { ...n.cards[id] }; delete x.bz; n.cards[id] = x; }
  }
}
