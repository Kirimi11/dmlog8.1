// スクショ・写真からデッキリストを作る画面
import React, { useRef, useState } from "react";
import { OnBack } from "./PageBox.jsx";
import { X, ImagePlus, Loader2, Sparkles, Minus, Plus, Trash2, Check } from "lucide-react";
import { CardImage, CardPicker, findCard, loadCards, normCard, palette, useCards } from "./cards.jsx";
import { canvasJpeg, fileToImageData, loadCardHashes, scanImage } from "./cardscan.js";
import { callGemini, geminiUsedUp, readGeminiKey } from "./gemini.js";

const PASS_KEY = "dmlog_scan_passcode";

let seq = 0;
const nid = () => `s${++seq}`;

// AI が返した名前をカードデータの正式名に合わせる
function resolveName(db, raw) {
  const name = (raw || "").trim().replace(/^《|》$/g, "");
  if (!name) return null;
  const c = findCard(db, name) || findCard(db, name.replace(/\s+/g, ""));
  if (c) return c.n;
  const key = normCard(name);
  if (!key) return null;
  let hit = null;
  for (const card of db.list) {
    if (card._n === key) return card.n;
    if (!hit && key.length >= 4 && (card._n.includes(key) || key.includes(card._n))) hit = card;
  }
  return hit ? hit.n : null;
}

// サーバー（api/scan.js の Anthropic）で読む。サーバーにキーがないと分かったら、このあとは試さない
let serverDown = false;
async function callServer(payload) {
  const headers = { "Content-Type": "application/json" };
  const pass = localStorage.getItem(PASS_KEY);
  if (pass) headers["x-scan-passcode"] = pass;
  let r;
  try {
    r = await fetch("/api/scan", { method: "POST", headers, body: JSON.stringify(payload) });
  } catch {
    const err = new Error("network");
    err.code = "network";
    throw err;
  }
  let data = null;
  try {
    data = await r.json();
  } catch {
    // ignore
  }
  if (!r.ok) {
    const err = new Error((data && data.error) || `HTTP ${r.status}`);
    err.code = (data && data.error) || (r.status === 404 ? "no_api" : "http");
    if (err.code === "no_key" || err.code === "no_api" || err.code === "bad_key") serverDown = true;
    throw err;
  }
  if (!data || typeof data !== "object") {
    // サーバー関数がない（手元のプレビューなど）
    serverDown = true;
    const err = new Error("no_api");
    err.code = "no_api";
    throw err;
  }
  return data;
}

// --- Gemini（ユーザーが端末に保存した無料キー）で読む。指示と出力の形は api/scan.js と同じ ---
const RULES = `カード名のルール:
- カードに印刷されている正式なカード名を書く。ふりがな（ルビ）は含めない。
- ツインパクト（上下2つの名前があるカード）は「上の名前／下の名前」と全角スラッシュでつなぐ。
- 文字が読めないカードは推測で作らず、name を空文字にする。`;
const WHOLE_PROMPT = `この画像はデュエル・マスターズのデッキ（デッキ作成サイトのスクリーンショット、または机に並べたカードの写真など）です。写っているカードをすべて読み取り、カード名と枚数を返してください。
- 同じカードが複数枚写っていれば、その枚数を数える。「×4」「4枚」などの表記があればその数を使う。
- 重なって一部しか見えないカードも、名前が読めれば数に入れる。
- 同じカード名は1行にまとめる。
${RULES}`;
const CELLS_PROMPT = `上の各画像はデュエル・マスターズのカード1枚を切り出したものです。画像ごとにカード名を読み取り、index（画像の番号）と name を返してください。候補は絵柄が近いだけの参考で、正しいとは限りません。印刷された名前を優先してください。\n${RULES}`;
const listSchema = (key, props, required) => ({
  type: "OBJECT",
  properties: { [key]: { type: "ARRAY", items: { type: "OBJECT", properties: props, required } } },
  required: [key],
});
const WHOLE_SCHEMA = listSchema("cards", { name: { type: "STRING" }, count: { type: "INTEGER" } }, ["name", "count"]);
const CELLS_SCHEMA = listSchema("cells", { index: { type: "INTEGER" }, name: { type: "STRING" } }, ["index", "name"]);

function imagePart(url) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(url || "");
  return m ? { inline_data: { mime_type: m[1], data: m[2] } } : null;
}

async function callGeminiScan(key, payload) {
  let parts = [];
  let schema;
  if (payload.mode === "cells") {
    payload.cells.slice(0, 60).forEach((c, i) => {
      const im = imagePart(c.image);
      if (!im) return;
      const hint = c.hints && c.hints.length ? `（絵柄が近い候補: ${c.hints.slice(0, 4).join(" / ")}）` : "";
      parts.push({ text: `画像 ${i}${hint}` }, im);
    });
    parts.push({ text: CELLS_PROMPT });
    schema = CELLS_SCHEMA;
  } else {
    parts = [imagePart(payload.image), { text: WHOLE_PROMPT }].filter(Boolean);
    schema = WHOLE_SCHEMA;
  }
  let text;
  try {
    text = await callGemini(key, parts, 16000, { responseMimeType: "application/json", responseSchema: schema });
  } catch (e) {
    const err = new Error(String(e.message || ""));
    err.code = { quota: "quota", minute: "busy", busy: "busy", timeout: "busy", key: "gemini_key", net: "network" }[e.kind] || "gemini";
    throw err;
  }
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    const err = new Error("json");
    err.code = "gemini";
    throw err;
  }
}

// 使える読み方を選ぶ：端末に Gemini キー → サーバー（使えるときだけ）→ なし（端末の中の絵柄照合だけ）
// Gemini は遅いので、自動の読み取りでは使わない（「AIで読む」ボタンを押したときだけ）
async function pickReader(manual) {
  const key = manual ? await readGeminiKey() : null;
  if (key) {
    if (await geminiUsedUp()) return { why: "quota" };
    return { call: (p) => callGeminiScan(key, p), name: "Gemini" };
  }
  if (!serverDown) return { call: callServer, name: "AI", server: true };
  return { why: "nokey" };
}

const OCR_NOTE = "端末の中でカードの絵を見比べて読み取りました（写真が斜め・暗いとまちがえやすいので、要確認のカードを確かめてね）";
// AIが使えず、端末の中の照合だけにしたときの説明（key: キーの登録ボタンを出す）
const FALLBACK = {
  quota: { text: `今日のGeminiの無料の回数を使い切ったので、${OCR_NOTE}` },
  nokey: { text: `AIのキーがないので、${OCR_NOTE}。Geminiの無料キーを登録すると、机に並べた写真などもAIで読めます。`, key: true },
  gemini_key: { text: `Gemini APIキーが正しくないようです。${OCR_NOTE}`, key: true },
  network: { text: `AIと通信できなかったので、${OCR_NOTE}` },
  busy: { text: `Geminiが混み合っているので、${OCR_NOTE}。数分おくと読めることがあります。` },
  gemini: { text: `AIでうまく読み取れなかったので、${OCR_NOTE}` },
};
// サーバー（Anthropic）のエラー
const AI_ERR = {
  passcode: "合言葉が違います",
  rate_limit: "AIが混み合っています。少し待ってからもう一度お試しください",
  refusal: "AIがこの画像を読み取れませんでした",
};

export function CardScanScreen({ styles, onDone, onClose }) {
  const P = palette();
  const { db } = useCards(true);
  const fileRef = useRef(null);
  const [entries, setEntries] = useState(null); // [{id,name,q,sure,crop,cands}]
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [aiErr, setAiErr] = useState("");
  const [fb, setFb] = useState(null); // AIを使わず端末の中の照合だけにした理由（FALLBACK のキー）
  const [needPass, setNeedPass] = useState(false);
  const [pass, setPass] = useState(() => localStorage.getItem(PASS_KEY) || "");
  const [pickFor, setPickFor] = useState(null);
  const images = useRef([]); // 読み込んだ画像（AI全体読み取り用）

  const detected = useRef(0);
  // 見つかったカードが少ない（重なった写真など）ときは画像全体を、そうでなければ自信のないカードだけをAIで読む
  const runAI = async (list, imgs, manual = false) => {
    const unsure = list.filter((e) => !e.sure && e.crop);
    const noGrid = detected.current < 30;
    if (!noGrid && !unsure.length) return list;
    setAiErr("");
    setFb(null);
    const reader = await pickReader(manual);
    if (!manual && !reader.call) return list; // 自動のときは端末の中の照合の結果のまま
    if (!reader.call) {
      setFb(reader.why);
      return list;
    }
    const callAI = reader.call;
    setBusy(noGrid ? `${reader.name}で画像全体を読んでいます…` : `${reader.name}で ${unsure.length} 枚を読み直しています…`);
    try {
      const db = await loadCards();
      if (noGrid) {
        const merged = {};
        const unknown = [];
        for (const im of imgs) {
          const data = await callAI({ mode: "whole", image: canvasJpeg(im.canvas) });
          for (const c of data.cards || []) {
            const q = Math.max(1, Math.min(40, c.count || 1));
            const n = resolveName(db, c.name);
            if (n) merged[n] = (merged[n] || 0) + q;
            else if (c.name) unknown.push({ id: nid(), name: "", raw: c.name, q, sure: false, cands: [] });
          }
        }
        setNote(`${reader.name}で読み取りました`);
        return [...Object.entries(merged).map(([name, q]) => ({ id: nid(), name, q, sure: true, ai: true })), ...unknown];
      }
      const data = await callAI({ mode: "cells", cells: unsure.map((e) => ({ image: e.crop, hints: e.cands.map((c) => c.name) })) });
      const byIdx = {};
      (data.cells || []).forEach((c) => (byIdx[c.index] = c.name));
      const fixed = {};
      unsure.forEach((e, i) => {
        const n = resolveName(db, byIdx[i]);
        if (n) fixed[e.id] = n;
      });
      setNote((n) => `${n ? n + "・" : ""}${reader.name}で要確認のカードを読み直しました`);
      return list.map((e) => (fixed[e.id] ? { ...e, name: fixed[e.id], sure: true, ai: true } : e));
    } catch (e) {
      if (e.code === "passcode") setNeedPass(true);
      if (AI_ERR[e.code]) setAiErr(AI_ERR[e.code]);
      else setFb(reader.server ? (e.code === "network" ? "network" : "nokey") : FALLBACK[e.code] ? e.code : "gemini");
      return list;
    }
  };

  const onFiles = async (files) => {
    if (!files || !files.length) return;
    setBusy("画像を照合しています…");
    setNote("");
    setAiErr("");
    setFb(null);
    try {
      const [db, hashDb] = await Promise.all([loadCards(), loadCardHashes().catch(() => null)]);
      const imgToCard = new Map(db.list.filter((c) => c.i).map((c) => [c.i, c]));
      const imgs = [];
      let cells = [];
      for (const f of files) {
        const im = await fileToImageData(f);
        imgs.push(im);
        if (hashDb) cells = cells.concat(scanImage(im, hashDb, imgToCard));
      }
      images.current = imgs;
      detected.current = cells.length;
      // 確実なものは名前ごとにまとめる
      const sureMap = new Map();
      const list = [];
      for (const c of cells) {
        if (c.sure) {
          const e = sureMap.get(c.name);
          if (e) e.q += 1;
          else {
            const ne = { id: nid(), name: c.name, q: 1, sure: true, crop: c.crop, cands: c.cands };
            sureMap.set(c.name, ne);
            list.push(ne);
          }
        } else list.push({ id: nid(), name: "", q: 1, sure: false, crop: c.crop, cands: c.cands });
      }
      if (cells.length) setNote(`${cells.length}枚のカードを見つけました`);
      const after = await runAI(list, imgs);
      setEntries(after);
    } catch (e) {
      setAiErr("画像を読み込めませんでした");
      setEntries([]);
    }
    setBusy("");
  };

  const retryAI = async () => {
    const after = await runAI(entries || [], images.current, true);
    setEntries(after);
    setBusy("");
  };

  const update = (id, patch) => setEntries((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const remove = (id) => setEntries((es) => es.filter((e) => e.id !== id));
  const total = (entries || []).filter((e) => e.name).reduce((s, e) => s + e.q, 0);
  const unsureCount = (entries || []).filter((e) => !e.sure).length;

  const finish = () => {
    const m = new Map();
    for (const e of entries || []) if (e.name) m.set(e.name, (m.get(e.name) || 0) + e.q);
    onDone([...m.entries()].map(([n, q]) => ({ n, q })));
  };

  const chip = (on) => ({ padding: "4px 8px", borderRadius: 12, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.text, fontSize: 11.5, fontFamily: "inherit", cursor: "pointer" });
  const iconBtn = { width: 28, height: 28, borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: P.text, padding: 0 };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 250, background: P.bg, display: "flex", flexDirection: "column", color: P.text }}>
      <OnBack f={onClose} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 10px) 12px 10px", borderBottom: `1px solid ${P.line}`, background: P.card }}>
        <button onClick={onClose} aria-label="閉じる" style={{ border: "none", background: "none", padding: 4, cursor: "pointer", color: P.text }}>
          <X size={22} />
        </button>
        <b style={{ flex: 1, fontSize: 15 }}>画像からデッキリストを作る</b>
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} />
      <div style={{ flex: 1, overflow: "auto", padding: 12 }}>
        {busy ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "60px 0", color: P.sub, fontSize: 13 }}>
            <Loader2 size={28} className="spin" />
            {busy}
          </div>
        ) : entries === null ? (
          <div>
            <button onClick={() => fileRef.current.click()} style={{ width: "100%", padding: "34px 0", borderRadius: 10, border: `2px dashed ${P.line}`, background: P.card, color: P.text, fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <ImagePlus size={30} color={P.accent} />
              スクショ・写真を選ぶ
              <span style={{ fontSize: 11.5, fontWeight: 400, color: P.sub }}>2枚以上に分かれていてもまとめて選べます</span>
            </button>
            <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.8, marginTop: 14 }}>
              ・デッキ作成サイトのスクショのように、カードが並んだ画像はカードの絵柄で照合します（無料）。
              <br />・自信のないカードや、机に並べたカードの写真などはAIで読み取ります。
              <br />・読み取った結果は、保存する前に確かめて直せます。
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
              <b style={{ fontSize: 18 }}>{total}枚</b>
              {unsureCount > 0 && <span style={{ fontSize: 12, color: "#b07a00" }}>要確認 {unsureCount}</span>}
              <span style={{ flex: 1 }} />
              <button onClick={() => fileRef.current.click()} style={{ ...chip(false), display: "inline-flex", alignItems: "center", gap: 4 }}>
                <ImagePlus size={13} />
                画像を選び直す
              </button>
            </div>
            {note && <div style={{ fontSize: 12, color: P.sub, marginBottom: 6 }}>{note}</div>}
            {aiErr && (
              <div style={{ fontSize: 12, color: P.accent, background: P.card, border: `1px solid ${P.line}`, borderRadius: 6, padding: 8, marginBottom: 8 }}>
                {aiErr}
                {needPass && (
                  <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                    <input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="AI読み取りの合言葉" style={{ ...styles.input, flex: 1, padding: "6px 8px", fontSize: 13 }} />
                    <button
                      onClick={() => {
                        localStorage.setItem(PASS_KEY, pass.trim());
                        setNeedPass(false);
                        retryAI();
                      }}
                      style={chip(true)}
                    >
                      保存して再試行
                    </button>
                  </div>
                )}
              </div>
            )}
            {fb && FALLBACK[fb] && (
              <div data-testid="scan-fallback" style={{ fontSize: 12, color: P.text, background: P.card, border: `1px solid ${P.line}`, borderRadius: 6, padding: 8, marginBottom: 8, lineHeight: 1.6 }}>
                {FALLBACK[fb].text}
                {FALLBACK[fb].key && (
                  <div style={{ marginTop: 6 }}>
                    <button
                      onClick={() => {
                        onClose();
                        window.dispatchEvent(new Event("dmlog-open-gemini-key"));
                      }}
                      style={chip(true)}
                    >
                      Gemini APIキーを登録する（無料）
                    </button>
                  </div>
                )}
              </div>
            )}
            {(unsureCount > 0 || detected.current < 30) && !needPass && (
              <button onClick={retryAI} style={{ ...chip(false), display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 8 }}>
                <Sparkles size={13} />
                {detected.current < 30 ? "AIで画像全体を読む" : "要確認のカードをAIで読む"}
              </button>
            )}
            {entries.length === 0 && <div style={{ fontSize: 13, color: P.sub, padding: "20px 0" }}>カードを読み取れませんでした。別の画像を選ぶか、AIで読んでください。</div>}
            {entries.map((e) => (
              <div key={e.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", borderBottom: `1px solid ${P.line}` }}>
                {e.crop ? <img src={e.crop} alt="" style={{ width: 46, borderRadius: 3, flexShrink: 0 }} /> : <div style={{ width: 46, flexShrink: 0 }} />}
                {e.name ? <CardImage name={e.name} card={findCard(db, e.name)} width={46} /> : <div style={{ width: 46, height: 64, borderRadius: 3, border: `1px dashed ${P.line}`, flexShrink: 0 }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, wordBreak: "break-all" }}>
                    {e.name || <span style={{ color: "#b07a00" }}>{e.raw ? `「${e.raw}」が見つかりません` : "どのカードか選んでください"}</span>}
                  </div>
                  {!e.sure && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                      {(e.cands || []).slice(0, 3).map((c) => (
                        <button key={c.name} onClick={() => update(e.id, { name: c.name })} style={chip(e.name === c.name)}>
                          {c.name}
                        </button>
                      ))}
                      <button onClick={() => setPickFor(pickFor === e.id ? null : e.id)} style={chip(false)}>
                        検索して選ぶ
                      </button>
                      {e.name && (
                        <button onClick={() => update(e.id, { sure: true })} style={{ ...chip(false), display: "inline-flex", alignItems: "center", gap: 3 }}>
                          <Check size={12} />
                          これでOK
                        </button>
                      )}
                    </div>
                  )}
                  {pickFor === e.id && (
                    <div style={{ marginTop: 6 }}>
                      <CardPicker
                        styles={styles}
                        buttonLabel="決定"
                        onPick={(n) => {
                          update(e.id, { name: n, sure: true });
                          setPickFor(null);
                        }}
                      />
                    </div>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                    <button onClick={() => (e.q > 1 ? update(e.id, { q: e.q - 1 }) : remove(e.id))} style={iconBtn} aria-label="1枚減らす">
                      <Minus size={14} />
                    </button>
                    <b style={{ minWidth: 22, textAlign: "center" }}>×{e.q}</b>
                    <button onClick={() => update(e.id, { q: e.q + 1 })} style={iconBtn} aria-label="1枚増やす">
                      <Plus size={14} />
                    </button>
                    <span style={{ flex: 1 }} />
                    {e.ai && <span style={{ fontSize: 10.5, color: P.sub }}>AI</span>}
                    <button onClick={() => remove(e.id)} style={{ ...iconBtn, border: "none", background: "none", color: P.sub }} aria-label="外す">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {entries && entries.length > 0 && !busy && (
        <div style={{ padding: 12, borderTop: `1px solid ${P.line}`, background: P.card }}>
          <button onClick={finish} disabled={!total} style={{ width: "100%", padding: "12px 0", borderRadius: 8, border: "none", background: P.accent, color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
            この内容でデッキを作る（{total}枚）
          </button>
          {unsureCount > 0 && <div style={{ fontSize: 11, color: P.sub, textAlign: "center", marginTop: 4 }}>名前が決まっていないカードは入りません</div>}
        </div>
      )}
    </div>
  );
}
