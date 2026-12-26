"""下載臺灣周邊表層海流分析與預報，輸出 cur.js。
用法：python 更新海流.py [下載暫存資料夾]
取自 Copernicus Marine（須先執行 copernicusmarine 登入一次）：日平均海流（不含潮流）與每小時海流（含潮流與波浪漂流，取每 3 小時）。
需要 copernicusmarine、numpy、xarray、scipy。"""
import sys,os,io,json,zlib,base64,tempfile
import numpy as np,xarray as xr
from concurrent.futures import ThreadPoolExecutor
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'cur.js')
TMP=sys.argv[1] if len(sys.argv)>1 else tempfile.mkdtemp(prefix='fishery_');os.makedirs(TMP,exist_ok=True)
NOW=np.datetime64('now','h');H=np.timedelta64(1,'h');D0=NOW.astype('M8[D]');T0=D0+(int((NOW-D0)/H)//3)*3*H
# 檔名、資料集代號、變數、起訖（UTC）、取樣間隔
SET={'cur_day':('cmems_mod_glo_phy-cur_anfc_0.083deg_P1D-m',('uo','vo'),D0-np.timedelta64(1,'D'),D0+np.timedelta64(4,'D'),1),
 'cur_tide':('cmems_mod_glo_phy_anfc_merged-uv_PT1H-i',('utotal','vtotal'),T0,T0+72*H,3)}
def fetch(k):
    f=os.path.join(TMP,k+'.nc');i,V,a,b,n=SET[k]
    if not os.path.exists(f):
        import copernicusmarine as cm
        q=cm.open_dataset(dataset_id=i,variables=list(V),minimum_longitude=111.9,maximum_longitude=130.1,minimum_latitude=14.9,maximum_latitude=33.1,minimum_depth=0,maximum_depth=1,start_datetime=str(a),end_datetime=str(b)).isel(depth=0)
        q=q[list(V)].isel(time=slice(None,None,n)).load()
        q=xr.Dataset({v:(q[v].dims,q[v].values.astype('f4'),{'units':'m s-1','long_name':q[v].attrs.get('long_name','')}) for v in V},{c:q[c].values for c in('time','latitude','longitude')},{'source':'E.U. Copernicus Marine Service Information, '+i})
        q.to_netcdf(f,engine='scipy',format='NETCDF3_64BIT')
    return xr.open_dataset(io.BytesIO(open(f,'rb').read()),engine='scipy')
if not all(os.path.exists(os.path.join(TMP,k+'.nc')) for k in SET):
    import copernicusmarine as cm
    if not cm.login(check_credentials_valid=True):raise SystemExit('尚未登入 Copernicus Marine，請先執行登入指令')
with ThreadPoolExecutor(2) as t:d,h=t.map(fetch,SET)
Q=.05  # 量化單位 m/s，約 0.1 節
def pack(z,u,v):
    a=np.stack([z[u].values,z[v].values],1)[:,:,::-1]  # 時間、分量、緯度由北往南、經度
    if a.shape[0]<2 or not np.isfinite(a).any():raise SystemExit('海流資料不完整')
    b=np.where(np.isfinite(a),np.clip(np.round(np.nan_to_num(a)/Q),-127,127),-128).astype('i2')
    return {'t':[int(x) for x in z.time.values.astype('M8[s]').astype('i8')],'b':base64.b64encode(zlib.compress(np.diff(b,axis=-1,prepend=0).astype('u1').tobytes(),9)).decode()}
la,lo=d.latitude.values,d.longitude.values
assert np.allclose(la,h.latitude) and np.allclose(lo,h.longitude)
R={'w':round(float(lo[0]),5),'n':round(float(la[-1]),5),'d':round(float(lo[1]-lo[0]),6),'nx':len(lo),'ny':len(la),'q':Q,'got':int(np.datetime64('now','s').astype('i8')),'day':pack(d,'uo','vo'),'tide':pack(h,'utotal','vtotal')}
open(OUT,'w',encoding='utf-8').write('// 由 更新海流.py 產生。Generated using E.U. Copernicus Marine Service Information（GLOBAL_ANALYSISFORECAST_PHY_001_024）\nwindow.CUR='+json.dumps(R,separators=(',',':'))+';\n')
print('日平均',d.time.values[[0,-1]],'含潮流',h.time.values[[0,-1]],'KB',os.path.getsize(OUT)//1024,'最大流速',round(float(np.nanmax(np.hypot(h.utotal,h.vtotal))),2))
