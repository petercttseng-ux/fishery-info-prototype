"""下載中央氣象署最新海面天氣預報、浮標與潮位觀測、漁港潮汐、天氣特報與颱風消息，輸出原型使用的 cwa.js。
用法：python 更新氣象.py [原始檔存放資料夾]
來源：中央氣象署氣象資料開放平臺的公開檔案，免授權碼。只需要 Python 標準函式庫。"""
import sys,os,io,json,zipfile,datetime as dt,tempfile,urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
B='https://cwaopendata.s3.ap-northeast-1.amazonaws.com/';OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'cwa.js')
TMP=sys.argv[1] if len(sys.argv)>1 else tempfile.mkdtemp(prefix='cwa_');os.makedirs(TMP,exist_ok=True)
F={'fc':'Forecast/F-A0012-001.json','tide':'Forecast/F-A0021-001.json','obs':'Observation/O-B0075-001.zip','stn':'Observation/O-B0076-001.json','warn':'Warning/W-C0033-002.json','ty':'Warning/W-C0034-005.json'}
def get(k):
    for i in range(3):
        try:
            with urllib.request.urlopen(B+F[k],timeout=40) as r:b=r.read()
            open(os.path.join(TMP,F[k].split('/')[-1]),'wb').write(b);return b
        except Exception as e:err=e
    raise SystemExit(f'無法下載 {F[k]}：{err}')
with ThreadPoolExecutor(6) as t:R=dict(zip(F,t.map(get,F)))
J=lambda k:json.loads(R[k].decode('utf-8-sig'))['cwaopendata']
L=lambda x:x if isinstance(x,list) else [] if x is None else [x]
now=dt.datetime.now(dt.timezone(dt.timedelta(hours=8)));T=dt.datetime.fromisoformat
# 海面天氣預報：每個海域每段 [開始, 結束, 天氣, 風向, 風級, 浪高, 浪型]
D=J('fc')['Dataset'];loc=D['Locations'];loc=loc.get('Location',loc) if isinstance(loc,dict) else loc;fc=[]
for a in loc:
    E={e['ElementName']:e['Time'] for e in a['WeatherElement']};K=[('天氣現象','Weather'),('風向描述','WindDirectionDescription'),('蒲福風級描述','BeaufortScaleDescription'),('浪高描述','WaveHeightDescription'),('浪型描述','WaveTypeDescription')]
    fc.append({'n':a['LocationName'],'d':[[t['StartTime'][:16],t['EndTime'][:16]]+[E[n][i]['ElementValue'][k] for n,k in K] for i,t in enumerate(E['天氣現象'])]})
# 浮標與潮位站：取 6 小時內最新觀測，另留 48 小時浪高
S={x['Station']['StationID']:x['Station'] for x in J('stn')['Resources']['Resource']['Data']['SeaSurfaceObs']['Location']}
def num(v):
    try:return float(v)
    except(TypeError,ValueError):return None
z=zipfile.ZipFile(io.BytesIO(R['obs']));obs=[]
for n in z.namelist():
    if not n.endswith('.xml') or n[:-4] not in S:continue
    r=ET.fromstring(z.read(n))
    for e in r.iter():e.tag=e.tag.split('}')[-1]
    H=[]
    for o in r.iter('StationObsTime'):
        v={e.tag:e.text for e in o.iter() if not len(e)};H.append((T(v['DataTime']),v))
    H.sort(key=lambda h:h[0]);g=S[n[:-4]];o={}
    for t,v in H:
        if (now-t).total_seconds()>6*3600:continue
        for k,q in(('wh','WaveHeight'),('wp','WavePeriod'),('sst','SeaTemperature'),('ws','WindSpeed'),('wg','MaximumWindSpeed'),('wsc','WindScale'),('ap','StationPressure'),('at','Temperature'),('cs','CurrentSpeed'),('tide','TideHeight')):
            x=num(v.get(q))
            if x is not None:o[k]=x;o['t']=t.isoformat()[:16]
        for k,q in(('wd','WindDirectionDescription'),('wvd','WaveDirectionDescription'),('cd','CurrentDirectionDescription')):
            if v.get(q) not in(None,'None',''):o[k]=v[q]
    if 'wh' in o or 'ws' in o:
        obs.append({'id':n[:-4],'n':g['StationName'],'k':g['StationAttribute'],'lon':float(g['StationLongitude']),'lat':float(g['StationLatitude']),**o,'h':[num(v.get('WaveHeight')) for t,v in H] if 'wh' in o else []})
# 漁港潮汐：未來 5 日
td=[]
for x in J('tide')['Resources']['Resource']['Data']['TideForecasts']:
    a=x['Location']
    if not a['LocationName'].startswith('漁港'):continue
    td.append({'n':a['LocationName'][2:]+'漁港','lon':float(a['Longitude']),'lat':float(a['Latitude']),'d':[[q['DateTime'][:16],q['Tide'],num(q['TideHeights']['AboveLocalMSL'])] for y in L(a['TimePeriods']['Daily'])[:5] for q in L(y['Time'])]})
W=[]
for w in L(J('warn').get('dataset')):
    i=w['datasetInfo'];v=i.get('validTime') or {}
    if v.get('endTime') and T(v['endTime'])<now:continue
    hz=((w.get('hazardConditions') or {}).get('hazards') or {}).get('hazard');ar=[l['locationName'] for q in L(hz) for l in L(((q['info'].get('affectedAreas') or {}).get('location')))]
    W.append({'n':i['datasetDescription'],'t':i['issueTime'][:16],'to':(v.get('endTime') or '')[:16],'s':w['contents']['content']['contentText'].split('\n')[0].replace('一、概述：','').strip(),'a':ar})
ty=[]
for c in L(((J('ty').get('Dataset') or {}).get('TropicalCyclones') or {}).get('TropicalCyclone')):
    f=L((c.get('AnalysisData') or {}).get('Fix'))
    if f and (now-T(f[-1]['DateTime'])).total_seconds()<86400:
        f=f[-1];ty.append({'n':c.get('CwaTyphoonName') or c.get('TyphoonName') or '熱帶性低氣壓','t':f['DateTime'][:16],'lon':float(f['CoordinateLongitude']),'lat':float(f['CoordinateLatitude']),'ws':num(f['MaxWindSpeed']),'p':num(f['Pressure'])})
O={'got':now.isoformat()[:16],'issue':D['DatasetInfo']['IssueTime'][:16],'fc':fc,'obs':obs,'tide':td,'warn':W,'ty':ty}
open(OUT,'w',encoding='utf-8').write('// 由 更新氣象.py 產生。資料來源：中央氣象署\nwindow.CWA='+json.dumps(O,ensure_ascii=False,separators=(',',':'))+';\n')
print('預報',O['issue'],len(fc),'海域；觀測',len(obs),'站，最新',max(o['t'] for o in obs),'；漁港潮汐',len(td),'；特報',[w['n'] for w in W],'；颱風',[t['n'] for t in ty],'；KB',os.path.getsize(OUT)//1024)
if os.environ.get('CHECK'):
    for o in obs:print({k:v for k,v in o.items() if k!='h'},len(o['h']))
    print(fc[25]);print(td[0]);print(W)
