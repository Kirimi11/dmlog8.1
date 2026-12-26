// フレンドの画面で使う、ボタンと入れ物の形（12-27）
export const FONT = "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif";
export const btn = (P, main, x) => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 44, padding: "6px 14px", boxSizing: "border-box", borderRadius: 10, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer", ...x });
export const input = (P, x) => ({ flex: 1, minWidth: 0, minHeight: 44, boxSizing: "border-box", padding: "8px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit", ...x });
export const wrap = { overflowWrap: "anywhere", minWidth: 0 };
export const HOW = { code: "フレンドコードから", vs: "対戦した相手" };
