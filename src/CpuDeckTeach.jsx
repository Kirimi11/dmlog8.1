// デッキごとの「CPUへの動き方（このデッキを使う時）」の欄：文を足す・一覧で見る・消す・「こういう意味かな？」に答える
// デッキ一覧（cards.jsx の DeckBuilder）と、CPU対戦のチャットの「デッキ」（CpuLearn.jsx の DeckView）で使う
import React, { useEffect, useState } from "react";
import { askBox } from "./askBox.jsx";
import { listDeckTeach, dropDeckTeach, answerDeckGuess } from "./cpuDeckTeach.js";
import { cardAttrs } from "./cpuAnswer.js";
import { talkDeck, deckLes } from "./cpuTalk.js"; // 担当 cpurl：Gemini が主役で考える会話
import { HoldNote, useTalkWait } from "./TalkHold.jsx"; // Gemini が答えられない時の返事待ち
import { trainOn } from "./cpuLock.js";
import { propose } from "./cpuPropose.js";
import { loadNickEnv } from "./cardNick.js";
import { forgetTaught, loadChat } from "./cpu.js";
import { lessonLabel, lessonSub } from "./cpuThink.js";
import { guideOf, learnGuide, GUIDE_EV } from "./cpuGuide.js";
import { labOn } from "./cpuLock.js";

const btn = (P, on = false) => ({ flexShrink: 0, padding: "6px 11px", borderRadius: 14, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.sub, fontSize: 12, fontFamily: "inherit", cursor: "pointer" });

// findC(n)：カードのデータ（あれば、カードの特徴＝文明・コスト・種類で似たカードにも広げる）
// 担当 cpurl：解説記事から学んだ回し方（cpuGuide.js）。出どころの記事の題名とリンク、Google 検索の候補（Google の決まりで見せる）、学び直すボタン
function GuidePanel({ P, deck, names }) {
  const [, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    window.addEventListener(GUIDE_EV, f);
    return () => window.removeEventListener(GUIDE_EV, f);
  }, []);
  const g = guideOf(names);
  const run = () => {
    setBusy(true);
    learnGuide({ ...deck, cards: names.map((n) => [n, 1]) }, { force: true }).finally(() => setBusy(false));
  };
  const msg = !g ? "まだ学んでいません" : g.ok ? `学んだ日：${new Date(g.at).toLocaleDateString("ja-JP")}（下の「教えた動き方」に入っています）` : g.none ? "解説記事が見つかりませんでした" : "Gemini に聞けませんでした（キー・無料枠をご確認ください）";
  return (
    <div data-cpuguide="1" style={{ padding: "7px 9px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 12, lineHeight: 1.5, color: P.text }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>解説記事から学ぶ</b>
          <div style={{ color: P.sub, fontSize: 11.5 }}>{busy ? "Gemini が記事を探して読んでいます…" : msg}</div>
        </div>
        <button onClick={run} disabled={busy} style={{ ...btn(P), opacity: busy ? 0.5 : 1 }}>
          {g && g.ok ? "学び直す" : "学ぶ"}
        </button>
      </div>
      <div style={{ color: P.sub, fontSize: 11, marginTop: 2 }}>公開されている回し方の記事を Gemini（Google 検索）で探し、要約だけを覚えます（記事の文は保存しません）。デッキ1つにつき1回、無料枠を使います。</div>
      {g && g.src && g.src.length ? (
        <div style={{ marginTop: 4, fontSize: 11.5 }}>
          出どころ：
          {g.src.map((x, i) => (
            <span key={i}>
              {i ? "・" : ""}
              <a href={x.u} target="_blank" rel="noopener noreferrer" style={{ color: P.accent }}>
                {x.t || "記事"}
              </a>
            </span>
          ))}
        </div>
      ) : null}
      {g && g.sugg ? <iframe title="Google 検索の候補" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={g.sugg} style={{ width: "100%", height: 64, border: 0, marginTop: 4 }} /> : null}
    </div>
  );
}

export default function CpuDeckTeach({ P, names, attr = null, findC = null, compact = false, deck = null, db = null }) {
  const at = attr || (findC ? (n) => cardAttrs(findC(n), n) : null);
  useEffect(() => {
    loadNickEnv();
  }, []);
  const [t, setT] = useState("");
  const [last, setLast] = useState(null); // 今書いた文の返事
  const [, setN] = useState(0);
  const re = () => setN((n) => n + 1);
  useEffect(() => {
    const f = () => re();
    window.addEventListener("dmlog-cpu-chat", f);
    window.addEventListener("storage", f);
    return () => {
      window.removeEventListener("dmlog-cpu-chat", f);
      window.removeEventListener("storage", f);
    };
  }, []);
  const talkOpts = { attr: at, card: findC, db, ...(trainOn() ? { propose } : {}) };
  useTalkWait(talkOpts);
  const list = listDeckTeach(names);
  const send = () => {
    const s = t.trim();
    if (!s) return;
    setT("");
    setLast({ reply: "考えているよ…" });
    talkDeck(names, s, talkOpts).then((g) => {
      setLast(g && g.reply ? g : null); // 返事待ちの時は、下に理由を出す
      re();
    });
  };
  // このデッキの返事待ち
  const held = loadChat().filter((x) => x.hold && !x.wait && x.deck && x.deck.join() === names.join());
  return (
    <div data-deckteach="1" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: compact ? 0 : 6 }}>
      {deck && labOn() ? <GuidePanel P={P} deck={deck} names={names} /> : null}
      <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>CPUがこのデッキを使う時だけの動き方を、ふだんの言葉で書けます（例：「3ターン目に《カード名》を出す」「序盤はマナを伸ばす」「相手のシールドが2枚以下なら全員で攻撃」）。</div>
      <div style={{ display: "flex", gap: 6 }}>
        <textarea
          value={t}
          onChange={(e) => setT(e.target.value)}
          rows={2}
          placeholder="このデッキの動き方を書く"
          aria-label="CPUへの動き方を書く"
          style={{ flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 14, fontFamily: "inherit", resize: "vertical" }}
        />
        <button onClick={send} disabled={!t.trim()} style={{ ...btn(P, true), alignSelf: "stretch", opacity: t.trim() ? 1 : 0.5 }}>
          教える
        </button>
      </div>
      {last && (
        <div data-deckteach-reply="1" style={{ padding: "8px 10px", borderRadius: 10, background: P.card, border: `1.5px solid ${P.accent}`, fontSize: 12.5, lineHeight: 1.55, whiteSpace: "pre-wrap", color: P.text }}>
          {last.reply || "（下の「こういう意味かな？」から選んでね）"}
          {last.unk && last.unk.length > 0 && !/よくわからなかった|うまく使えない/.test(last.reply || "") ? `\nここはよくわからなかった：「${last.unk.map((u) => String(u).slice(0, 24)).join("」「")}」（メモしておくね）` : ""}
        </div>
      )}
      {held.map((q, i) => (
        <div key={q.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12.5, color: P.text }}>「{q.user}」</div>
          <HoldNote P={P} q={q} last={i === held.length - 1} opts={talkOpts} />
        </div>
      ))}
      {deckLes(names).map((l) => (
        <div key={l.id} style={{ display: "flex", gap: 6, alignItems: "flex-start", padding: "7px 9px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 12.5, lineHeight: 1.5, color: P.text }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{lessonLabel(l)}</b>
            <div style={{ color: P.sub, fontSize: 11.5 }}>{lessonSub(l)}</div>
          </div>
          <button onClick={async () => (await askBox("この動き方を消しますか？", { ok: "消す", danger: true })) && (forgetTaught(l.id), re())} aria-label="この動き方を消す" style={btn(P)}>
            消す
          </button>
        </div>
      ))}
      {list.length > 0 && <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "4px 2px 0" }}>このデッキに教えた動き方（{list.length}）</div>}
      {list.map((x) => (
        <div key={x.id} style={{ padding: "7px 9px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 12.5, lineHeight: 1.5, color: P.text }}>
          <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
            <div style={{ flex: 1, minWidth: 0, fontWeight: 700, whiteSpace: "pre-wrap" }}>「{x.text}」</div>
            <button
              onClick={async () => {
                if (!(await askBox("この動き方を消しますか？"))) return;
                dropDeckTeach(names, x.id, x.dk);
                if (last && last.id === x.id) setLast(null);
                re();
              }}
              aria-label="この動き方を消す"
              style={btn(P)}
            >
              消す
            </button>
          </div>
          {x.reply ? <div style={{ color: P.sub, whiteSpace: "pre-wrap", marginTop: 2 }}>{x.reply}</div> : null}
          {/* 担当 cpurl：動きに使えていない教え（読めなかった・まだ Gemini が読んでいない）は、そうと分かるように */}
          {!((x.pol || []).length || (x.ex || []).length || Object.keys(x.roles || {}).length || Object.keys(x.want || {}).length || (x.combos || []).length || Object.keys(x.princ || {}).length || x.type || (x.guess || []).length) ? (
            <div data-teach-unread="1" style={{ marginTop: 3, color: "#c0392b", fontWeight: 700, fontSize: 11.5 }}>まだ動きに使えていません（言いかえると読めることがあります。例：「序盤は4コスト以下のクリーチャーを優先」）</div>
          ) : (x.unk || []).length ? (
            <div data-teach-unread="1" style={{ marginTop: 3, color: "#c0392b", fontSize: 11.5 }}>読めなかった所：「{x.unk.map((u) => String(u).slice(0, 24)).join("」「")}」</div>
          ) : null}
          {(x.guess || []).map((g) => (
            <div key={g.id} style={{ marginTop: 5, padding: "6px 8px", borderRadius: 8, border: `1px dashed ${P.accent}` }}>
              <div style={{ fontWeight: 700 }}>{g.q}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 4 }}>
                {(g.gopts || []).map((o, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      const m = answerDeckGuess(names, x.id, g.id, i, x.dk);
                      if (last && last.id === x.id) setLast({ ...last, reply: m, unk: [] });
                      re();
                    }}
                    style={{ ...btn(P), flexShrink: 1, maxWidth: "100%", boxSizing: "border-box", whiteSpace: "normal", textAlign: "left", color: P.text, lineHeight: 1.45 }}
                  >
                    {o.label}
                  </button>
                ))}
                <button
                  onClick={() => {
                    const m = answerDeckGuess(names, x.id, g.id, "none", x.dk);
                    if (last && last.id === x.id) setLast({ ...last, reply: m, unk: [] });
                    re();
                  }}
                  style={btn(P)}
                >
                  どれでもない
                </button>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
