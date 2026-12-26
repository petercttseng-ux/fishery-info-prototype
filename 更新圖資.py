"""下載臺灣周邊最新衛星水溫與水色，計算鋒面，輸出原型使用的 data.js。
用法：python 更新圖資.py [下載暫存資料夾]
水溫與水色皆取自 Copernicus Marine（須先執行 copernicusmarine 登入一次）。水色無法取得時改用 NOAA 三顆衛星的 14 日合成。
需要 copernicusmarine、numpy、scipy、xarray、shapely、cartopy。"""
import sys,os,io,json,zlib,base64,time,tempfile,urllib.request
import numpy as np,xarray as xr,shapely
from scipy import ndimage as nd
from shapely.geometry import box
from shapely.validation import make_valid
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'data.js')
TMP=sys.argv[1] if len(sys.argv)>1 else tempfile.mkdtemp(prefix='fishery_');os.makedirs(TMP,exist_ok=True)
C='https://coastwatch.noaa.gov/erddap/griddap/';
NX,NY,W,N,D=1448,1448,112.,33.,.0125;LO=W+np.arange(NX)*D;LA=N-np.arange(NY)*D;E,S=LO[-1],LA[-1]
DOWN='%5B(33.3):1:(14.7)%5D%5B(111.7):1:(130.3)%5D';L=lambda n:f'%5Blast-{n-1}:1:last%5D'
SRC={**{k:C+v+'.nc?chlor_a'+L(14)+'%5B0%5D'+DOWN for k,v in dict(n20='noaacwN20VIIRSchlaDaily',s3a='noaacwS3AOLCIchlaDaily',s3b='noaacwS3BOLCIchlaDaily').items()}}
def get(k):
    f=os.path.join(TMP,k+'.nc')
    if not os.path.exists(f):
        for i in range(3):
            try:
                with urllib.request.urlopen(SRC[k],timeout=60) as r:b=r.read()
                open(f,'wb').write(b);break
            except Exception as e:
                print(k,'重試',e);time.sleep(5*(i+1))
        else:raise SystemExit('無法下載 '+k)
    return xr.open_dataset(io.BytesIO(open(f,'rb').read()),engine='scipy')  # 路徑含中文時 netCDF4 無法直接開檔
# Copernicus Marine：檔名、資料集代號、變數、天數
CM={'ostia':('METOFFICE-GLO-SST-L4-NRT-OBS-SST-V2',('analysed_sst',),1),
 'gir':('cmems_obs-sst_glo_phy_l3s_gir_P1D-m',('adjusted_sea_surface_temperature','quality_level'),5),
 'pir':('cmems_obs-sst_glo_phy_l3s_pir_P1D-m',('adjusted_sea_surface_temperature','quality_level'),5),
 'cop':('cmems_obs-oc_glo_bgc-plankton_nrt_l4-gapfree-multi-4km_P1D',('CHL','flags'),7)}
def fetch(k):
    f=os.path.join(TMP,k+'.nc');i,V,n=CM[k]
    if os.path.exists(f):return
    import copernicusmarine as cm
    # 只要求最近 12 天，否則會載入整個時間序列而非常慢
    q=cm.open_dataset(dataset_id=i,variables=list(V),start_datetime=str(np.datetime64('now','D')-12),minimum_longitude=111.7,maximum_longitude=130.3,minimum_latitude=14.7,maximum_latitude=33.3)
    q=q[list(V)].isel(time=slice(-n,None)).load();q=xr.Dataset({str(v):(d.dims,d.values,{a:d.attrs[a] for a in('units','long_name') if a in d.attrs}) for v,d in q.data_vars.items()},{c:q[c].values for c in('time','latitude','longitude')},{'source':'E.U. Copernicus Marine Service Information, '+i})
    q.to_netcdf(f,engine='scipy',format='NETCDF3_64BIT')
def grab():
    miss=[k for k in CM if not os.path.exists(os.path.join(TMP,k+'.nc'))]
    if not miss:return
    import copernicusmarine as cm
    from concurrent.futures import ThreadPoolExecutor
    if not cm.login(check_credentials_valid=True):raise SystemExit('尚未登入 Copernicus Marine，請先執行登入指令')
    with ThreadPoolExecutor(4) as t:J={k:t.submit(fetch,k) for k in miss}
    for k,j in J.items():
        if j.exception():
            if k!='cop':raise SystemExit(f'無法下載水溫 {k}：{j.exception()}')
            print('Copernicus 水色無法取得，改用 NOAA 合成：',j.exception())
def cmo(k):
    f=os.path.join(TMP,k+'.nc');return xr.open_dataset(io.BytesIO(open(f,'rb').read()),engine='scipy') if os.path.exists(f) else None
grab()
near=lambda a:a.interp(latitude=LA,longitude=LO,method='nearest').values
day=lambda t:str(np.datetime_as_string(t,'D'))

# 陸地遮罩與海岸線：Natural Earth 10m
from cartopy.io import shapereader as sr
bb=box(W-6,S-3,E+6,N+3);land=shapely.unary_union([make_valid(g).intersection(bb) for g in sr.Reader(sr.natural_earth('10m','physical','land')).geometries() if g.intersects(bb)])
shapely.prepare(land);X,Y=np.meshgrid(LO,LA);LAND=shapely.contains_xy(land,X.ravel(),Y.ravel()).reshape(X.shape);coast=nd.binary_dilation(LAND,iterations=2)
def fill(v,ok,ss):
    o=np.where(ok,v,np.nan);w=ok.astype(float);v=np.where(ok,v,0.)
    for s in ss:
        a=nd.gaussian_filter(v,s);b=nd.gaussian_filter(w,s);o=np.where(np.isnan(o)&(b>.04),a/np.maximum(b,1e-9),o)
    i=nd.distance_transform_edt(np.isnan(o),return_distances=False,return_indices=True);return o[tuple(i)]

# 水溫：OSTIA 無缺漏分析為底圖（0.05 度，內插至繪圖網格）；ODYSSEA L3S 為實測，靜止衛星 0.05 度優先，缺漏處用繞極衛星 0.1 度，近三日取最新
os_=cmo('ostia').analysed_sst[-1];t5=os_.values-273.15;t5=fill(t5,np.isfinite(t5),(1,2,4));SDAY=os_.time.values.astype('M8[D]')
glat,glon=os_.latitude.values,os_.longitude.values
sst=xr.DataArray(t5,coords={'latitude':glat,'longitude':glon},dims=('latitude','longitude')).interp(latitude=LA,longitude=LO,method='linear').values
O=np.full((NY,NX),np.nan);DAYO=O.copy();lay={k:cmo(k) for k in('gir','pir')}
for b in(2,1,0):
    for k in('pir','gir'):
        l=lay[k];j=np.where(l.time.values.astype('M8[D]')==SDAY-b)[0]
        if len(j):
            v=near(l.adjusted_sea_surface_temperature[j[0]])-273.15;v=np.where((near(l.quality_level[j[0]])>=4)&np.isfinite(v)&(np.abs(v-sst)<5)&~LAND,v,np.nan);O=np.where(np.isfinite(v),v,O)
            if b==0:DAYO=np.where(np.isfinite(v),v,DAYO)
g=np.isfinite(DAYO)&~coast;d=(sst-DAYO)[g] if g.any() else np.array([np.nan])

# 鋒面：Cayula-Cornillon（SIED），以 OSTIA 原始 0.05 度網格計算，再平滑放大為線
def thin(im):
    im=im.astype('u1').copy()
    while True:
        ch=0
        for st in(0,1):
            p=[np.roll(im,a,(0,1)) for a in((1,0),(1,-1),(0,-1),(-1,-1),(-1,0),(-1,1),(0,1),(1,1))];B=sum(p);A=sum((p[i]==0)&(p[(i+1)%8]==1) for i in range(8))
            c=(p[0]*p[2]*p[4]==0)&(p[2]*p[4]*p[6]==0) if st==0 else (p[0]*p[2]*p[6]==0)&(p[0]*p[4]*p[6]==0)
            k=(im==1)&(B>=2)&(B<=6)&(A==1)&c;im[k]=0;ch+=k.sum()
        if not ch:return im.astype(bool)
def big(m,n):
    q,k=nd.label(m,np.ones((3,3)));z=nd.sum(m,q,range(1,k+1));return np.isin(q,1+np.where(z>=n)[0])
def sied(f,sea,w=20,st=4):
    ny,nx=f.shape;M=nd.median_filter(f,3);H=np.zeros(f.shape,int)
    for y in range(0,ny-w+1,st):
        for x in range(0,nx-w+1,st):
            s=sea[y:y+w,x:x+w]
            if s.mean()<.5:continue
            a=M[y:y+w,x:x+w];q=np.sort(a[s]);n=q.size;c=np.cumsum(q);k=np.arange(1,n);m1=c[:-1]/k;m2=(c[-1]-c[:-1])/(n-k);J=(k*(n-k)/n**2)*(m2-m1)**2;i=J[n//4:3*n//4].argmax()+n//4
            if J[i]/max(a[s].var(),1e-9)<.76 or m2[i]-m1[i]<.6:continue
            h=a>q[i];ct=[0,0];cc=[0,0]
            for A,B,Z in((h[:-1],h[1:],s[:-1]&s[1:]),(h[:,:-1],h[:,1:],s[:,:-1]&s[:,1:])):
                for j in(0,1):r=Z&(A==j);ct[j]+=r.sum();cc[j]+=(r&(B==j)).sum()
            if min(cc[j]/max(ct[j],1) for j in(0,1))<.88 or sum(cc)/sum(ct)<.9:continue
            H[y:y+w,x:x+w]+=(h^nd.binary_erosion(h,border_value=1))&s
    return H
gx,gy=np.meshgrid(glon,glat);s5=~nd.binary_dilation(shapely.contains_xy(land,gx.ravel(),gy.ravel()).reshape(gx.shape))
H=sied(t5,s5).astype(float);H=xr.DataArray(nd.gaussian_filter(H,.7),coords={'latitude':glat,'longitude':glon},dims=('latitude','longitude')).interp(latitude=LA,longitude=LO,method='linear').values
front=big(thin(big(H>=float(os.environ.get('FH','3')),256))&~coast,20)

# 水色：Copernicus 無缺漏產品（旗標 2 為內插）；備援為三顆衛星 14 日對數中位數
import warnings;warnings.simplefilter('ignore')
K=cmo('cop');c=[];days=set()
for k in(() if K is not None else('n20','s3a','s3b')):
    a=get(k).chlor_a[:,0]
    for i in range(a.time.size):
        z=near(a[i]);z=np.where((z>.01)&(z<20)&~LAND,np.log10(np.maximum(z,1e-6)),np.nan)
        if np.isfinite(z).any():c.append(z);days.add(day(a.time.values[i]))
if K is not None:
    z=near(K.CHL[-1]);z=np.where((z>.01)&~LAND,np.log10(np.maximum(z,1e-6)),np.nan);days={day(K.time.values[-1])};c=[z]
    real=[(near(K.flags[i].astype(float)).astype(int)&3)==0 for i in range(-min(3,K.time.size),0)];chlDay=real[-1];chl3=np.logical_or.reduce(real)
cl=np.nanmedian(np.array(c),0);cok=np.isfinite(cl);CH=nd.gaussian_filter(fill(cl,cok,(3,8,20)),1.5)
if K is None:chlDay=chl3=cok

sea=~LAND;enc=lambda b:base64.b64encode(zlib.compress(b,9)).decode();bits=lambda b:enc(np.packbits(b).tobytes())
def diff(a):return enc(np.diff(a.astype('i2'),axis=1,prepend=0).astype('u1').tobytes())
code=lambda t,ok:np.where(ok,np.clip(np.round((np.nan_to_num(t,nan=2)-2)*8),0,253),254).astype('u1')
u=code(sst,sea);u[LAND]=255;o=code(O,np.isfinite(O));o[LAND]=255
h=np.where(LAND,255,np.clip(np.round((CH+2)*70),0,254)).astype('u1')[::4,::4]
dist=np.clip(nd.distance_transform_edt(~front)*D*106,0,254)[::4,::4].astype('u1')
poly=[]
for a in getattr(g2:=land.simplify(.006),'geoms',[g2]):
    if a.geom_type=='Polygon' and a.area>.0003:poly.append([round(z,3) for q in a.exterior.coords for z in q])
R={'w':W,'e':round(float(E),4),'s':round(float(S),4),'n':N,'nx':NX,'ny':NY,'sst':diff(u),'obs':diff(o),'front':bits(front),'dist':enc(dist.tobytes()),'chl':diff(h),'land':poly,
 'meta':{'sst':str(SDAY),'obs':str(SDAY),'obs0':str(SDAY-2),'chl0':min(days),'chl1':max(days),'obsCover':round(float(np.isfinite(O)[sea].mean()),3),'obsDay':round(float(g[~coast].mean()),3),'chlSrc':'cop' if K is not None else 'noaa','chlCover':round(float(cok[sea].mean()),3),'chlDay':round(float(chlDay[sea].mean()),3),'chl3':round(float(chl3[sea].mean()),3),'bias':round(float(np.mean(d)),2),'rmsd':round(float(np.sqrt(np.mean(d**2))),2),'nmatch':int(d.size)}}
open(OUT,'w',encoding='utf-8').write('// 由 更新圖資.py 產生。水溫：OSTIA、ODYSSEA L3S（E.U. Copernicus Marine Service Information）；水色：'+('E.U. Copernicus Marine Service Information' if K is not None else 'NOAA-20 VIIRS、Sentinel-3A/3B OLCI（Contains modified Copernicus Sentinel data）')+'；海岸線：Natural Earth\nwindow.GRID='+json.dumps(R,separators=(',',':'))+';\n')
print(R['meta'],'鋒面像元',int(front.sum()),'KB',os.path.getsize(OUT)//1024)
if os.environ.get('CHECK'):
    import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
    f,ax=plt.subplots(1,3,figsize=(27,7));ex=(W,E,S,N);ms=lambda a:np.where(LAND,np.nan,a)
    p=ax[0].imshow(ms(sst),extent=ex,cmap='turbo');plt.colorbar(p);y,x=np.where(front);ax[0].plot(LO[x],LA[y],'k.',ms=1.5)
    p=ax[1].imshow(O,extent=ex,cmap='turbo');plt.colorbar(p);p=ax[2].imshow(ms(CH),extent=ex,cmap='viridis',vmin=-1.3,vmax=1);plt.colorbar(p);ax[2].contour(LO,LA,cok,[.5],colors='w',linewidths=.6);plt.tight_layout();plt.savefig(os.environ['CHECK'],dpi=60)
