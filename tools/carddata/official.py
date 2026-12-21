# map card name -> official image id (dm.takaratomy.co.jp), politely; resumable
import sys,re,json,time,urllib.parse,urllib.request,os,threading,html,unicodedata
from concurrent.futures import ThreadPoolExecutor
UA="Mozilla/5.0 (compatible; personal-card-list/1.0)"
src,out=sys.argv[1],sys.argv[2]
limit=int(sys.argv[3]) if len(sys.argv)>3 else None
workers=int(sys.argv[4]) if len(sys.argv)>4 else 2
DELAY=0.8
names=[]
for l in open(src,encoding='utf-8'):
    l=l.strip()
    if not l: continue
    n=urllib.parse.unquote(l.split('/',3)[3]) if l.startswith('http') else l
    names.append(n.replace('+',' ').strip('《》'))
done=set()
if os.path.exists(out):
    for l in open(out,encoding='utf-8'):
        try: done.add(json.loads(l)['name'])
        except: pass
todo=[n for n in names if n not in done][:limit]
lock=threading.Lock(); f=open(out,'a',encoding='utf-8')
def norm(s): return re.sub(r'[\s~〜～・=＝《》「」\-ー‐－]','',unicodedata.normalize('NFKC',s).lower())
def req(url,data=None):
    for a in range(4):
        try:
            body=urllib.parse.urlencode(data,doseq=True).encode() if data else None
            r=urllib.request.urlopen(urllib.request.Request(url,data=body,headers={'User-Agent':UA}),timeout=30)
            t=r.read().decode('utf-8','replace'); time.sleep(DELAY); return t
        except Exception as e:
            time.sleep(5*(a+1)); err=e
    raise err
def detail_name(i):
    t=req('https://dm.takaratomy.co.jp/card/detail/?id='+urllib.parse.quote(i))
    hs=[html.unescape(re.sub('<[^>]+>','',x)).strip() for x in re.findall(r'<h3[^>]*>(.*?)</h3>',t,re.S)]
    return [re.sub(r'\s*\([^()]*\)\s*$','',h) for h in hs if h]
def detail_faces(i):
    # 両面のカード（サイキックの覚醒・ドラグハートの龍解など）は、詳細ページに面ごとの名前と画像がある
    t=req('https://dm.takaratomy.co.jp/card/detail/?id='+urllib.parse.quote(i))
    b=t[t.find('<body'):]
    return [(html.unescape(alt).strip(),fn) for fn,alt in re.findall(r'<img src="/wp-content/card/cardimage/([^"]+)\.jpg" alt="([^"]*)"',b)]
def apply_faces(rec,name):
    fs=detail_faces(rec['id'])
    names=[]
    for n,fn in fs:
        if n not in names: names.append(n)
        if norm(n)==norm(name): rec['img']=fn
    if len(names)>1: rec['faces']=names
def work(name):
    rec={'name':name}
    try:
        parts=[x.strip() for x in name.split('／') if x.strip() and x.strip()!='*']
        first=max(parts,key=len) if parts else name
        t=req('https://dm.takaratomy.co.jp/card/',{'keyword':first,'keyword_type[]':['card_name']})
        lst=t[t.find('id="cardlist"'):]
        ids=[]; img={}
        for i,fn in re.findall(r"data-href='/card/detail/\?id=([A-Za-z0-9_+\-$]+)' src='/wp-content/card/cardthumb/([^']+)\.jpg'",lst):
            if i not in ids: ids.append(i); img[i]=fn
        rec['n']=len(ids)
        target={norm(name),norm(first)}
        # 検索は部分一致なので、1件だけでも名前を確かめる（《アビスベル＝ジャシン帝》で《至高の魂 アビスベル＝ジャシン帝》が出ていた）
        if True:
            for i in ids[:10]:
                dn=detail_name(i)
                if any(norm(d) in target or norm(d.split('／')[0]) in target for d in dn):
                    rec['id']=i; break
    except Exception as e:
        rec['error']=str(e)
    if rec.get('id'):
        rec['img']=img.get(rec['id'],rec['id'])
        try: apply_faces(rec,name)
        except Exception as e: rec['face_error']=str(e)
    with lock: f.write(json.dumps(rec,ensure_ascii=False)+'\n'); f.flush()
with ThreadPoolExecutor(workers) as ex: list(ex.map(work,todo))
print('done',len(todo))
