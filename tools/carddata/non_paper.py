# 紙のデュエル・マスターズにないカード（デュエル・マスターズ プレイス・家庭用ゲームだけのカード）を、アプリのカードデータに入れない
#   python tools/carddata/non_paper.py          … 今の public/cards.json・cards-text.json から外す
#   build_cards.py からも呼ばれる（自動更新で作り直しても、また入らない）
# 外す条件（どちらも、公式の紙のカードリスト・先行公開に画像の番号がないカードだけ。番号が付いたら紙で出たということなので自動で戻る）
#   1. non_paper.json の cards に名前がある（根拠ごとにまとめてある）
#   2. 効果文にデュエプレだけの書き方がある（「バトルゾーンに出た時」「最大マナ」「探索」など。今の紙のカードは「出た時」と書く）
# non_paper.json の keep（紙のカードと分かっている・まだ決められないもの）は外さない
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
DMPS = re.compile(r"バトルゾーンに出た時|バトルゾーンに出す|バトルゾーンにある|バトルゾーンから離れ|最大マナ|探索|ランダム|プレイヤー入手不可能|（このカードは《[^》]*》として扱う）|キズナ[ 　]|P'S")


def key(s):
    return re.sub(r"[\s・=＝]", "", unicodedata.normalize("NFKC", s).replace("’", "'").replace("〜", "~")).lower()


def rules():
    d = json.load(open(os.path.join(HERE, "non_paper.json"), encoding="utf-8"))
    return {key(n): r for r, v in d["cards"].items() for n in v}, {key(n) for n in d["keep"]}


def why(card, text, names, keep):
    """外す理由（外さないなら None）"""
    if card.get("i") or key(card["n"]) in keep:
        return None
    if key(card["n"]) in names:
        return names[key(card["n"])]
    if DMPS.search("\n".join(text or [])):
        return "dmps-text"
    return None


def drop(cards, text):
    """紙にないカードを除いた一覧を返す。一覧にない新しいものは、名前を出して知らせる"""
    names, keep = rules()
    out, new, unknown = [], [], []
    for c in cards:
        r = why(c, text.get(c["n"]), names, keep)
        if r is None:
            out.append(c)
            if not c.get("i") and key(c["n"]) not in keep:
                unknown.append(c["n"])
        elif r == "dmps-text":
            new.append(c["n"])
    gone = {c["n"] for c in cards} - {c["n"] for c in out}
    # 表の面を外したら、その裏の面も外す
    out = [c for c in out if c.get("fr") not in gone]
    print("紙にないカードを外した", len(cards) - len(out), "うち一覧にない新しいもの", new, "公式の番号がなく確かめられないもの", unknown, file=sys.stderr)
    return out


if __name__ == "__main__":
    pub = os.path.join(HERE, "..", "..", "public")
    cp, tp = os.path.join(pub, "cards.json"), os.path.join(pub, "cards-text.json")
    cards, text = json.load(open(cp, encoding="utf-8")), json.load(open(tp, encoding="utf-8"))
    out = drop(cards, text)
    names = {c["n"] for c in out}
    json.dump(out, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({n: v for n, v in text.items() if n in names}, open(tp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(cards), "→", len(out))
