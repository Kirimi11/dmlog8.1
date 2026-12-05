# 公式の「よくある質問」（qa.py で集めたもの）から、アプリで使う public/qa.json を作る
#   python build_qa.py qa.jsonl [qa_old.jsonl ...] cards.json out.json
# 形：{ "n": 件数, "q": [[id, 日付, 問い, 答え, 過去の質問なら1], ...], "by": { カード名: [q の番号, ...] } }
# 質問に出てくるカードは、公式のカード画像 id（cards.json の i / v）で結びつけ、なければ名前の表記ゆれをそろえて結びつける
import json, re, sys, unicodedata

*srcs, cards_path, out = sys.argv[1:]


def norm(s):
    s = unicodedata.normalize("NFKC", s or "").lower()
    s = re.sub(r"[ァ-ヶ]", lambda m: chr(ord(m.group(0)) - 0x60), s)
    return re.sub(r"[\s《》「」『』<>・=\-‐ー―~、。,.!?'\"()\[\]/\\:;#&★☆♪…*+_|～〜]", "", s)


cards = json.load(open(cards_path, encoding="utf-8"))
by_img, by_name = {}, {}
for c in cards:
    for i in [c.get("i")] + (c.get("v") or []):
        if i:
            by_img.setdefault(i, c["n"])
    by_name.setdefault(norm(c["n"]), c["n"])
    # ツインパクトなどは「表／裏」のどちらの名前でも
    for part in re.split(r"[／/]", c["n"]):
        if part.strip():
            by_name.setdefault(norm(part), c["n"])

rows = {}
for src in srcs:
    for l in open(src, encoding="utf-8"):
        try:
            r = json.loads(l)
        except Exception:
            continue
        rows[(bool(r.get("old")), r["id"])] = r
# 新しい質問を先に
lst = sorted(rows.values(), key=lambda r: (bool(r.get("old")), -r["id"]))
q, by = [], {}
linked = 0
for k, r in enumerate(lst):
    q.append([r["id"], r.get("date", ""), r["q"], r["a"], 1 if r.get("old") else 0])
    names = []
    for i in r.get("ids", []):
        if i in by_img:
            names.append(by_img[i])
    for n in r.get("cards", []):
        hit = by_name.get(norm(n))
        if not hit:
            parts = [p for p in re.split(r"[／/]", n) if p.strip()]
            hit = next((by_name[norm(p)] for p in parts if norm(p) in by_name), None)
        if hit:
            names.append(hit)
    names = list(dict.fromkeys(names))
    if names:
        linked += 1
    for n in names:
        by.setdefault(n, []).append(k)
json.dump({"n": len(q), "q": q, "by": by}, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("質問", len(q), "カードに結びついた質問", linked, "カード", len(by))
