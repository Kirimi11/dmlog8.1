# 公式サイトの「カード周辺商品」から、ラバーマット・プレイマットの番号と名前を拾い、src/officialMats.js に貼る形で出す
# 使い方: python3 tools/carddata/mats.py            （公式サイトを1ページずつ、1秒あけて読む）
#         python3 tools/carddata/mats.py 保存した1.html 2.html …  （保存したページから）
# 新しい物は、公式の大きい絵（…/img/product/protect/番号_o.jpg）を開き、余白・宣伝の文字・影と、四隅の白い角を見てから足す。最後の2つの数は端から切る割合 [左右, 上下]（角が白くなければ 0）
import html, re, sys, time, urllib.error, urllib.request

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
URL = "https://dm.takaratomy.co.jp/product/supplies/"


def mats(t):
    out = {}
    for tag in re.findall(r"<img\b[^>]*>", t):
        n = re.search(r"/product/protect/(\d+)(?:_o)?\.jpg", tag)
        a = re.search(r'\balt="([^"]*)"', tag)
        name = html.unescape(a.group(1)).strip() if a else ""
        if n and re.search(r"(ラバー|プレイ)マット", name):
            out[int(n.group(1))] = re.sub(r"^デュエル・マスターズ\s*|(?:ラバー|プレイ)マット\s*", "", name).strip() or name
    return out


if __name__ == "__main__":
    got = {}
    if len(sys.argv) > 1:
        for f in sys.argv[1:]:
            got.update(mats(open(f, encoding="utf-8").read()))
    else:
        for p in range(1, 50):
            try:
                r = urllib.request.urlopen(urllib.request.Request(URL if p == 1 else f"{URL}page/{p}/", headers={"User-Agent": UA}), timeout=60)
            except urllib.error.HTTPError as e:
                if e.code == 404 and p > 1:
                    break
                raise
            t = r.read().decode("utf-8", "replace")
            got.update(mats(t))
            if f"/supplies/page/{p + 1}/" not in t:
                break
            time.sleep(1)
    for n in sorted(got, reverse=True):
        print(f'  [{n}, "{got[n]}", [0.012, 0.016]],')
    print(f"{len(got)}枚", file=sys.stderr)
