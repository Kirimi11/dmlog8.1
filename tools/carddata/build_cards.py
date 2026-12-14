# convert crawled stat tables into compact cards.json (basic facts only, no rules text)
import sys,json,re,html,unicodedata,os
src,out=sys.argv[1],sys.argv[2]
IMG={}
FRONT={}
ALTS={}
if len(sys.argv)>3:
    for l in open(sys.argv[3],encoding='utf-8'):
        r=json.loads(l)
        if r.get('id'): IMG[unicodedata.normalize('NFC',r['name'])]=r.get('img') or r['id']
        # 別バージョン（再録・別イラスト）の画像
        if r.get('alts'): ALTS[unicodedata.normalize('NFC',r['name'])]=[a for a in dict.fromkeys(r['alts']) if a!=(r.get('img') or r.get('id'))]
        # 両面カード：裏の面の名前 -> 表の面の名前（デッキには表の名前で入れる）
        fs=[unicodedata.normalize('NFC',x) for x in r.get('faces') or []]
        if len(fs)>1:
            for x in fs[1:]: FRONT[x]=fs[0]
# 公式サイトのカードリストにまだ載っていない新弾の先行公開画像（previews.py）。公式の画像がないカードだけに使う
# argv[4] … previews.py が書いた previews.json（今も商品ページにある画像だけ使う）。なければ preview_names.json のものを全部使う
def pkey(s): return re.sub(r'[\s・=＝!！?？&＆:：「」]','',unicodedata.normalize('NFKC',s).lower())
PREV={}
_pn=os.path.join(os.path.dirname(os.path.abspath(__file__)),'preview_names.json')
if os.path.exists(_pn):
    _live=None
    if len(sys.argv)>4 and os.path.exists(sys.argv[4]):
        _live={x for v in json.load(open(sys.argv[4],encoding='utf-8')).values() for x in v}
    for _n,_v in json.load(open(_pn,encoding='utf-8')).items():
        _v=[x for x in _v if _live is None or x in _live]
        if _v: PREV[pkey(_n)]=_v
def ckey(s): return re.sub(r'[\s~〜～・=＝]','',unicodedata.normalize('NFKC',s).lower())
IMGK={}
for _n in IMG: IMGK.setdefault(ckey(_n),_n)
# 字の違う同じカードのページ（Wiki の名前 -> 画像のある方の名前）
SAMECARD={'超魔導書グリモア第I章':'超魔導書グリモア第1章'}
CIVS=['光','水','闇','火','自然','ゼロ','無色']
HEAD=re.compile(r'^(?P<name>.+?)(?:[\u3000]+(?P<rar>[A-Za-z0-9()（）]+))?[\u3000]+(?P<civ>[^\u3000]*?(?:文明|無色)[^\u3000]*)[\u3000 ]+[(（](?P<cost>[^)）]*)[)）]\s*$')
def clean(x): return html.unescape(re.sub(r'<[^>]+>','',x)).strip()
def reading(h2):
    # h2 like 《<ruby><rb>漢字</rb><rp>(</rp><rt>よみ</rt>...》 -> replace rb with rt
    s=re.sub(r'<a class="anchor_super".*','',h2 or '',flags=re.S)
    s=re.sub(r'<ruby><rb>(.*?)</rb>.*?<rt>(.*?)</rt>.*?</ruby>',r'\2',s,flags=re.S)
    s=clean(s).strip()
    s=re.sub(r'\s*\[編集\]\s*$','',s)
    return s.strip('《》 ')
def parse_civ(c):
    if '無色' in c and '文明' not in c: return ['無色']
    c=c.replace('文明','')
    return [x for x in re.split(r'[/／・]',c) if x]
ABIL_SKIP=re.compile(r'^(\d+|SUN|MON|TUE|WED|THU|FRI|SAT)$')
def abilities(raw):
    out=[]
    for x in re.findall(r'<strong>(.*?)</strong>',raw,re.S):
        x=clean(x).strip('　 ：:')
        if not x or x.startswith('※') or ABIL_SKIP.match(x) or len(x)>24: continue
        if x not in out: out.append(x)
    return out
def parse_stats(rows,raws=None):
    parts=[];cur=None
    for i,r in enumerate(rows):
        if cur is not None and raws is not None and cur.get('_i')!=i:
            for a in abilities(raws[i]):
                if a not in cur.setdefault('a',[]): cur['a'].append(a)
        m=HEAD.match(r)
        if m:
            cur={'n':m.group('name').strip(),'x':(m.group('rar') or '').strip(),'c':parse_civ(m.group('civ')),'k':m.group('cost').strip()}
            parts.append(cur); cur['_i']=i; continue
        if cur is not None and cur.get('_i')==i-1:
            # type line: "種類：種族　パワー" or "呪文"
            t=r
            m2=re.match(r'^(?P<t>[^：:]+)(?:[：:](?P<r>.*?))?(?:[　 ]+(?P<p>[+＋\-−]?[0-9∞?？]+[+＋\-−]?))?$',t)
            if m2:
                cur['t']=m2.group('t').strip()
                if m2.group('r'): cur['r']=[x for x in m2.group('r').strip().split('/') if x]
                if m2.group('p'): cur['p']=m2.group('p').replace('＋','+')
            else: cur['t']=t
            continue
        if cur is not None and i>cur['_i']+1 and r:
            cur.setdefault('_e',[]).append(r)
    for p in parts: p.pop('_i',None)
    return parts
cards=[];bad=0;seen=set();TEXT={}
for l in open(src,encoding='utf-8'):
    r=json.loads(l)
    if r.get('error') or not r.get('tables'): bad+=1; continue
    raws=[]
    for tb in r['tables']:
        raws+= re.findall(r'<td[^>]*>(.*?)</td>',tb,re.S)
    rows=[clean(x) for x in raws]
    parts=parse_stats(rows,raws)
    if not parts: bad+=1; continue
    page=unicodedata.normalize('NFC',r['url'].split('/',3)[3].replace('+',' ')).strip('《》')
    key=re.sub(r'[\s~〜～・=＝]','',unicodedata.normalize('NFKC',page).lower())
    if key in seen: continue
    seen.add(key)
    c=dict(parts[0]); c['n']=page if '／' in page or len(parts)==1 else page
    y=reading(r.get('h2'))
    if y and y!=page: c['y']=y
    if page not in IMG:
        # Wiki に表記違いの同じカードのページが2つあり、公式の画像が片方にだけ結びついているもの（空白・全角半角の違いなど）
        alt=SAMECARD.get(page) or IMGK.get(key)
        if alt and alt in IMG:
            IMG[page]=IMG[alt]
            if alt in ALTS and page not in ALTS: ALTS[page]=ALTS[alt]
    if page in IMG: c['i']=IMG[page]
    elif pkey(page) in PREV:
        c['i']=PREV[pkey(page)][0]
        if len(PREV[pkey(page)])>1: c['v']=PREV[pkey(page)][1:]
    if page in FRONT and FRONT[page]!=page: c['fr']=FRONT[page]
    if ALTS.get(page): c['v']=ALTS[page]
    TEXT[page]=['\n'.join(p.get('_e',[])) for p in parts[:4]]
    c.pop('_e',None)
    if len(parts)>1:
        c['b']=[{k:v for k,v in p.items() if k not in ('x','_e')} for p in parts[1:4]]
    for k in list(c):
        if c[k] in ('',[],None): del c[k]
    cards.append(c)
# Wiki にまだページのない新弾のカード：先行公開画像から書き起こした preview_cards.json（仮）。Wiki に載ったらそちらを使う
_pc=os.path.join(os.path.dirname(os.path.abspath(__file__)),'preview_cards.json')
if os.path.exists(_pc):
    _have={pkey(c['n']) for c in cards}|{pkey(c['n'].split('／')[0]) for c in cards}
    for p in json.load(open(_pc,encoding='utf-8')):
        if pkey(p['n']) in _have or pkey(p['n'].split('／')[0]) in _have: continue
        c={k:v for k,v in p.items() if k!='e'}
        alts=[x for x in PREV.get(pkey(p['n'].split('／')[0]),[]) if x!=c.get('i')]
        if alts: c['v']=alts
        TEXT[p['n']]=p.get('e',[])
        cards.append(c)
cards.sort(key=lambda c:c['n'])
# 新カード順（o）：公式の商品一覧（新しい順に並んでいる）で、そのカードが最初に収録された商品の順番（小さいほど新しい）。
# 先行公開画像だけのものは -1。プロモだけに入っているものは、その年の最初の商品の順番。画像がないものは付けない
try:
    import gzip
    _pp=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','data','raw','products.jsonl.gz')
    _prods=[json.loads(l) for l in gzip.open(_pp,'rt',encoding='utf-8')]
    _main=[p for p in _prods if not p['product'].startswith('promo') and p['product']!='_all']
    _rank={p['product']:i for i,p in enumerate(_main)}
    _first_year={}
    for i,p in enumerate(_main):
        m=re.match(r'(\d\d)',p['product'])
        if m: _first_year.setdefault(m.group(1),i)
    _old=len(_main)
    REL={}
    for p in _prods:
        if p['product']=='_all': continue
        if p['product'] in _rank: r=_rank[p['product']]
        else:
            m=re.match(r'promoy(\d+)$',p['product'])
            r=_first_year.get('%02d'%int(m.group(1)),_old) if m else _old
            r+=0.5
        for ids in p['cards']:
            for x in ids:
                if x not in REL or r>REL[x]: REL[x]=r
    # プロモの順番は本商品よりあと：本商品に入っていれば本商品の順番を使う
    for c in cards:
        ids=[c.get('i')]+list(c.get('v') or [])
        ids=[x for x in ids if x]
        if not ids: continue
        if any(x.startswith('p/') for x in ids): c['o']=-1; continue
        rs=[REL[x] for x in ids if x in REL]
        if not rs: continue
        main=[r for r in rs if r==int(r)]
        c['o']=int(max(main) if main else max(rs))
except Exception as e:
    print('新カード順を付けられませんでした',e,file=sys.stderr)
json.dump(cards,open(out,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
# 効果文は別ファイル（能力・テキスト検索のときだけ読み込む）
names={c['n'] for c in cards}
txt={n:[x for x in v] for n,v in TEXT.items() if n in names and any(v)}
json.dump(txt,open(out.replace('.json','-text.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('cards',len(cards),'skipped',bad,'with image',sum(1 for c in cards if 'i' in c), file=sys.stderr)
