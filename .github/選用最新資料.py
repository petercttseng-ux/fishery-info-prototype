"""比較儲存庫與線上網站的資料檔，留下較新的一份；--check 則確認三個資料檔完整。"""
import sys,os,json,urllib.request,datetime as dt
SITE='https://petercttseng-ux.github.io/fishery-info-prototype/'
KEY={'data.js':lambda j:(j['meta']['sst'],j['meta']['chl1']),'cur.js':lambda j:j['got'],'cwa.js':lambda j:j['got']}
def read(s):return json.loads(s[s.index('=',s.index('window.'))+1:s.rindex('}')+1])
if '--need' in sys.argv:
    age=(dt.datetime.now().timestamp()-KEY['cur.js'](read(open('cur.js',encoding='utf-8').read())))/3600
    print('full='+str(os.environ.get('FORCE')=='true' or age>18).lower());sys.exit()
for f,k in KEY.items():
    here=open(f,encoding='utf-8').read();a=k(read(here))
    if '--check' in sys.argv:print(f,a,len(here)//1024,'KB');continue
    try:
        with urllib.request.urlopen(SITE+f+'?t='+str(int(dt.datetime.now().timestamp())),timeout=60) as r:s=r.read().decode('utf-8')
        b=k(read(s))
        if b>a:open(f,'w',encoding='utf-8',newline='\n').write(s)
        print(f,'儲存庫',a,'線上',b,'採用','線上' if b>a else '儲存庫')
    except Exception as e:print(f,'線上檔案無法使用，採用儲存庫版本：',type(e).__name__,e)
