// 狀態：S 會存於瀏覽器；S 的岸端資料與 S.ship（船上資料）分開，只透過 sync() 交換
const KEY=window.PILOT?'fishery-pilot-1':'fishery-proto-4',H=36e5,DAY=24*H;
const SP=['鯖魚','白帶魚','烏魚','鰹魚','鎖管'],GEAR=['拖網','圍網','棒受網','延繩釣','刺網'],UNIT={'公斤':1,'台斤':.6,'箱':20},KM={4:'5 km',8:'10 km'};
const VES=[{id:'v1',name:'示範一號',no:'示-001',gear:'拖網'},
 {id:'v2',name:'示範二號',no:'示-002',gear:'圍網',p:[[119.95,25.15],[120.45,24.85]],T:9},
 {id:'v3',name:'示範三號',no:'示-003',gear:'棒受網',p:[[121.8,25.45],[122.4,25.85]],T:11},
 {id:'v4',name:'示範四號',no:'示-004',gear:'拖網',p:[[119.05,22.95],[119.45,22.6]],T:12},
 {id:'v5',name:'示範五號',no:'示-005',gear:'延繩釣',p:[[121.75,23.4],[122.3,22.95]],T:14},
 {id:'v6',name:'示範六號',no:'示-006',gear:'刺網',p:[[120.3,22.05],[119.8,21.85]],T:10,off:1}];
const V=id=>S.ves.find(v=>v.id===id);
const PAGES={over:'總覽',prod:'圖資審核',map:'地圖分析',mon:'漁船監控',cat:'漁獲資料',wx:'氣象海象',zone:'區域管理',brief:'漁海況速報',msg:'訊息中心',log:'稽核紀錄',ves:'漁船管理'};
const ROLE={ana:['漁海況分析人員',['over','prod','map','mon','wx','cat','zone','brief','msg']],sys:['系統管理者',['over','ves','map','mon','wx','log']],res:['研究人員',['map','wx','cat']],pub:['一般使用者',['map','wx','cat']]};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

function fresh(){
  seed=7;const now=Date.now(),r=(lo,hi,wf,km,cl,ch,pub)=>({lo,hi,wf,km,cl,ch,wc:20,stop:false,pub:pub?{lo,hi,wf,km,cl,ch,wc:20}:null});
  const hauls=[];const hot=[[119.05,22.55,.4,.4],[121.7,25.28,.25,.2]],like={v1:[0,1],v2:[0,4],v3:[0,4],v4:[1,2],v5:[3],v6:[2,3]};
  for(let k=0;k<54;k++){const v=VES[k%6],h=hot[['v2','v3','v5'].includes(v.id)?1:0];let q;
    if((k/6|0)%2===0)q=[h[0]+rnd()*h[2],h[1]+rnd()*h[3]];else{const p=v.p||[[119.4,22.8],[119.9,22.3]],f=rnd();q=[p[0][0]+(p[1][0]-p[0][0])*f+rnd()*.12-.06,p[0][1]+(p[1][1]-p[0][1])*f+rnd()*.12-.06]}
    const it={};for(const s of like[v.id])if(rnd()<.75||!Object.keys(it).length)it[SP[s]]=Math.round(60+rnd()**2*900);
    hauls.push({id:'h'+k,vid:v.id,t:now-(54-k)*9*H-rnd()*6*H,lon:q[0],lat:q[1],gear:v.gear,hours:+(1.5+rnd()*4).toFixed(1),sst:sstAt(...q),it,st:k>50?'wait':'ok'})}
  hauls[53].it={'鰹魚':12000};
  return{now,view:'admin',role:'ana',page:'over',ver:1,verT:now-3*H,zv:1,spec:'鯖魚',
    rules:{'鯖魚':r(18,22,40,20,.2,1,1),'白帶魚':r(20,24,40,20,.2,1,0),'烏魚':r(20,22,30,25,.3,2,0),'鰹魚':r(24,27,40,25,.05,.3,0),'鎖管':r(22,26,30,15,.2,1,0)},
    zones:[{id:'z1',name:'示範禁漁區',type:'禁漁區',from:now-10*DAY,to:now+60*DAY,pts:[[119.72,22.4],[119.95,22.4],[119.95,22.62],[119.72,22.62]]},
      {id:'z2',name:'示範射擊區',type:'射擊區',from:now+2*DAY,to:now+4*DAY,pts:[[121.5,22.5],[121.95,22.5],[121.95,22.85],[121.5,22.85]]}],
    msgs:[{id:'m1',to:'all',pri:'一般',text:'本週水溫鋒面圖已更新，出港前請先下載圖資。',t:now-5*H,got:{v1:now-5*H,v2:now-5*H,v3:now-5*H,v4:now-5*H,v5:now-5*H},read:{v2:now-4*H,v4:now-3*H}}],
    hauls,brief:{text:'',t:0,pub:0},log:[{t:now-3*H,who:'系統',what:'水溫與鋒面圖通過自動品管並發布'}],
    srvs:{v1:{lon:120.12,lat:22.52,hdg:270,spd:0,t:now,track:[]}},
    F:{z:{name:'',type:'禁漁區',from:ymd(now),to:ymd(now+30*DAY)},m:{to:'all',pri:'一般',text:''},c:{it:{},cur:'',amt:0,unit:'公斤',hours:2}},
    ship:{lon:120.12,lat:22.52,hdg:270,mode:'航行',go:false,dest:null,net:'4g',track:[],tq:[],q:[],mine:hauls.filter(h=>h.vid==='v1').map(h=>({...h})),zones:null,zv:0,msgs:['m1'],spots:[{id:'s1',name:'常用作業點',lon:119.3,lat:22.66}],pack:null,range:3,step:4,used:0,cap:2000,dl:null,night:false,snd:true,tw:{on:false,lo:20,hi:23}}}}
const pad=n=>String(n).padStart(2,'0'),ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())},hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())},md=t=>{const d=new Date(t);return d.getMonth()+1+'/'+d.getDate()+' '+hm(t)};
const day0=s=>new Date(s+'T00:00').getTime();
const ago=t=>{const m=Math.max(0,Math.round((S.now-t)/6e4));return m<1?'剛剛':m<60?m+' 分前':m<2880?Math.round(m/60)+' 小時前':Math.round(m/1440)+' 天前'};
const kg=n=>Math.round(n).toLocaleString('en-US')+' kg',sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
let S,U={base:'sst',lo:10,hi:28,iso:1,front:true,enh:false,ea:20,eb:22,tool:'val',pt:null,ln:[],four:false,back:0,play:false,sel:null,dr:null,hs:null,gear:'全部',inview:false,peek:false,sheet:'',ob:null,aa:'臺灣海峽北部',wa:'',wp:'',sb:'sst',siso:0,sfront:true,ssp:'鯖魚',spt:null,sprof:false,pk:null,cur:'day',cd:0,ch:0,scur:true,sch:0,mute:'',ack:''};
let AM,SM,F4=[];
const save=()=>{if(window.PILOT)return pilotSave();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const log=what=>{S.log.unshift({t:S.now,who:ROLE[S.role][0],what});S.log.length=Math.min(S.log.length,60)};
let tt;const toast=s=>{const e=$('toast');e.textContent=s;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3200)};
const live=(z,t=S.now)=>z.from<=t&&t<=z.to,bans=zs=>zs.filter(z=>z.type==='禁漁區'&&live(z));
const mz=zs=>zs.filter(z=>z.to>=S.now).map(z=>({...z,live:live(z)}));

// ---- 船隊 ----
function posAt(v,t){if(v.off)t=Math.min(t,NOW0-5*H);const f=(t/H/v.T)%2,q=f<1?f:2-f,[a,b]=v.p;return{lon:a[0]+(b[0]-a[0])*q,lat:a[1]+(b[1]-a[1])*q,hdg:f<1?brg(a,b):brg(b,a),t,fish:v.gear==='拖網'?q>.3&&q<.75:false}}
function fleet(back=0){const t=S.now-back*H;return onV().filter(v=>v.p||S.srvs[v.id]).map(v=>{let p;const R=S.srvs[v.id];
  if(v.p){p=posAt(v,t);p.spd=nm(v.p[0],v.p[1])/v.T}else{const k=R.track.filter(x=>x.t<=t);p=back&&k.length?k[k.length-1]:R}
  return{...v,...p,off:S.now-(v.p?(v.off?NOW0-5*H:S.now):R.t)>1.25*H}})}
function trackOf(id,back=0){const v=V(id),t=S.now-back*H;if(!v.p)return(S.srvs[id]?.track||[]).filter(x=>x.t<=t);const o=[];for(let k=24;k>=0;k-=.5)o.push(posAt(v,t-k*H));return o}
const flag=h=>[sum(h.it)>5000&&'漁獲量偏高',S.zones.some(z=>z.type==='禁漁區'&&live(z,h.t)&&inPoly([h.lon,h.lat],z.pts))&&'位於禁漁區',isLand(h.lon,h.lat)&&'位置在陸地'].filter(Boolean);

// ---- 岸端圖層 ----
function layers(over={}){const u={...U,...over},r=S.rules[S.spec],draft=S.page==='prod';
  const L={base:u.base,lo:u.lo,hi:u.hi,iso:u.iso,front:u.front,enh:u.enh?[u.ea,u.eb]:null,rule:draft?pick(r):r.pub||pick(r),ban:bans(S.zones),sp:S.spec,zones:mz(S.zones)};return L}
const pick=r=>({lo:r.lo,hi:r.hi,wf:r.wf,km:r.km,cl:r.cl,ch:r.ch,wc:r.wc});
function adminLayers(){const p=S.page;let L;
  if(p==='map'){L=layers();if(L.base==='suit'&&!S.rules[S.spec].pub)L.base='sst';L.cur=flowSel();L.curX=CU&&U.cur&&!L.cur;L.line=U.tool==='prof'?U.ln:U.pt?[U.pt]:[]}
  else if(p==='prod')L=layers({base:'suit',iso:0});
  else if(p==='cat'){L=layers({base:'none',iso:0,front:false});L.zones=[];if(S.role==='pub')L.cells=grid().cells;else L.hauls=shown().map(h=>({...h,sel:h.id===U.hs}))}
  else if(p==='wx'){L=layers({base:'none',iso:0,front:false});L.zones=[];L.stn=CW?CW.obs.map(o=>({...o,sel:o.id===U.ob})):[]}
  else if(p==='zone'){L=layers({base:'sst',iso:0});L.draw=U.dr||[]}
  else{L=layers({base:'sst',iso:0});const f=canSee()?fleet(p==='mon'?U.back:0):[];L.ships=f.map(s=>({...s,me:s.id===U.sel}));if(p==='mon'&&U.sel&&canSee())L.tracks=[trackOf(U.sel,U.back)]}
  L.cap=capFor(L,p==='mon'&&U.sel?'<div>洋紅色航跡為研判作業中</div>':p==='cat'?(S.role==='pub'?'<b>0.5° 網格漁獲彙整（公噸）</b>':'<b>漁獲回報位置</b>'):p==='wx'?'<b>海象測站</b><div>數字為最新浪高，灰點未提供浪高</div>':'');L.capH=100;return L}
const canSee=()=>S.role==='ana'||S.role==='sys'&&U.peek;

// ---- 漁獲統計 ----
const shown=()=>S.hauls.filter(h=>(U.gear==='全部'||h.gear===U.gear)&&(S.role!=='res'||h.st==='ok')).map(h=>S.role==='res'?{...h,lon:Math.floor(h.lon*2)/2+.25,lat:Math.floor(h.lat*2)/2+.25}:h);
function cpue(hs){const o={};for(const h of hs)if(h.st==='ok')for(const s in h.it){o[s]=o[s]||[0,0,0];o[s][0]+=h.it[s];o[s][1]+=h.hours;o[s][2]++}return Object.entries(o).map(([s,a])=>[s,a[0]/a[1],a[0],a[2]]).sort((a,b)=>b[1]-a[1])}
function grid(){const m=new Map();for(const h of S.hauls)if(h.st==='ok'){const x=Math.floor(h.lon*2)/2,y=Math.floor(h.lat*2)/2,k=x+','+y,c=m.get(k)||{x,y,kg:0,v:new Set};c.kg+=sum(h.it);c.v.add(h.vid);m.set(k,c)}
  const a=[...m.values()],ok=a.filter(c=>c.v.size>=3),mx=Math.max(1,...ok.map(c=>c.kg));return{cells:ok.map(c=>({x:c.x,y:c.y,n:c.v.size,s:(c.kg/1000).toFixed(1),t:.45+.5*c.kg/mx})),hid:a.length-ok.length}}
const bars=(a,f)=>{const m=Math.max(...a.map(x=>x[1]),1e-9);return a.map(x=>`<div class="bar"><span>${esc(x[0])}</span><i style="width:${x[1]/m*100}%"></i><span>${f(x)}</span></div>`).join('')};

// ---- 畫面工具 ----
function put(el,h){if(el._h===h)return;el._h=h;const a=document.activeElement,k=el.contains(a)?a.id?'#'+a.id:a.dataset.a?`[data-a="${a.dataset.a}"][data-v="${a.dataset.v||''}"]`:'':'',s=el.scrollTop;el.innerHTML=h;el.scrollTop=s;if(k){try{el.querySelector(k)?.focus({preventScroll:true})}catch(e){}}}
const B=(a,t,v='',c='',d='')=>`<button data-a="${a}" data-v="${esc(v)}" class="${c}" ${d}>${t}</button>`;
const opt=(a,v)=>a.map(o=>{const[k,t]=Array.isArray(o)?o:[o,o];return`<option value="${esc(k)}"${String(k)===String(v)?' selected':''}>${esc(t)}</option>`}).join('');
const sel=(id,l,a,v)=>`<label for="${id}">${l}<select id="${id}" data-i="${id}">${opt(a,v)}</select></label>`;
const inp=(id,l,v,t='text',x='')=>`<label for="${id}">${l}<input id="${id}" data-i="${id}" type="${t}" value="${esc(v)}" ${x}></label>`;
const ck=(id,l,v)=>`<label class="ck" for="${id}"><input type="checkbox" id="${id}" data-i="${id}"${v?' checked':''}>${l}</label>`;
const rg=(id,l,v,a,b,s,u)=>`<label for="${id}">${l} <b id="${id}_o" style="color:var(--ink)">${v}${u}</b><input type="range" id="${id}" data-i="${id}" data-u="${u}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`;
const waiting=()=>S.hauls.filter(h=>h.st==='wait'),drafts=()=>SP.filter(s=>{const r=S.rules[s];return!r.stop&&JSON.stringify(r.pub)!==JSON.stringify(pick(r))});
const vtag=v=>v.off?'<span class="tag w">逾 1 小時未回報</span>':'<span class="tag g">連線中</span>';

const PG={
ves:vesPage,
wx:wxAdmin,
over(){const f=fleet(),w=waiting().length,d=drafts().length,off=f.filter(x=>x.off).length;return`<h2>${w+d?`今天有 ${w+d} 件待處理`:'今天沒有待處理事項'}</h2>
<div class="fig">${S.role==='ana'?B('page',`<b>${d}</b>適合度圖待核可`,'prod')+B('page',`<b>${w}</b>漁獲回報待審`,'cat'):''}${B('page',`<b>${f.length-off} / ${f.length}</b>漁船連線`,'mon')}${S.role==='ana'?B('page',`<b>${S.zones.filter(z=>live(z)).length}</b>管制區生效中`,'zone'):B('page',`<b>${S.log.length}</b>稽核紀錄`,'log')}</div>
<div><h3>今日資料到位狀況</h3><table><tr><th>資料</th><th>時間</th><th>狀態</th></tr>
<tr><td>無缺漏水溫（OSTIA）</td><td>${mdd(M.sst)}</td><td><span class="tag g">已發布</span></td></tr><tr><td>實測水溫（ODYSSEA）</td><td>${mdd(M.obs0)} 至 ${mdd(M.obs)}</td><td><span class="tag g">已發布</span></td></tr><tr><td>葉綠素（${M.chlSrc==='cop'?'Copernicus':'VIIRS、OLCI'}）</td><td>${M.chl0===M.chl1?'':mdd(M.chl0)+' 至 '}${mdd(M.chl1)}</td><td><span class="tag g">已發布</span></td></tr>${CU?`<tr><td>海流分析與預報（Copernicus）</td><td>預報至 ${md(flowEnd())}</td><td>${flowEnd()>S.now?'<span class="tag g">已發布</span>':'<span class="tag w">已過期，請更新</span>'}</td></tr>`:''}${CW?`<tr><td>海面天氣預報（氣象署）</td><td>${md(cT(CW.issue))}</td><td><span class="tag g">已發布</span></td></tr><tr><td>浮標與潮位觀測（氣象署）</td><td>${md(Math.max(...CW.obs.map(o=>cT(o.t))))}</td><td><span class="tag g">已發布</span></td></tr>`:''}</table></div>
${CW&&(warnNow(S.now).length||CW.ty.length)?`<div><h3>生效中的特報</h3>${wxWarn(S.now)}${B('page','查看氣象海象','wx')}</div>`:''}<div><h3>資料品質</h3><p>近三日實測水溫涵蓋海域 ${(M.obsCover*100).toFixed(0)}%。水溫圖採 OSTIA 無缺漏分析，與當日實測相比平均相差 ${Math.abs(M.bias).toFixed(1)}°C，均方根差 ${M.rmsd.toFixed(1)}°C。</p><p>${M.chlSrc==='cop'?`葉綠素圖無缺漏。當日實測占海域 ${(M.chlDay*100).toFixed(0)}%，近三日占 ${(M.chl3*100).toFixed(0)}%，其餘由前後日與鄰近資料內插。`:`葉綠素合成圖涵蓋海域 ${(M.chlCover*100).toFixed(0)}%，其餘為補值。`}</p></div>
<div><h3>最近操作</h3>${S.log.slice(0,5).map(l=>`<div class="item"><span>${esc(l.what)}</span><small>${esc(l.who)}，${md(l.t)}</small></div>`).join('')}</div>`},
prod(){const r=S.rules[S.spec],z=suit(pick(r),bans(S.zones)),dirty=JSON.stringify(r.pub)!==JSON.stringify(pick(r));return`<h2>審核漁場適合度圖</h2>${U.oldsql?'<div class="warn">雲端資料庫尚未更新，暫時無法發布。請到 Supabase 的 SQL Editor 重新執行最新的 schema.sql。</div>':''}<p class="dim">水溫圖與鋒面圖通過自動品管後直接發布。適合度圖須由專家核可，漁船才看得到。</p>
<div class="row">${SP.map(s=>B('spec',s+(S.rules[s].stop?'（停發）':drafts().includes(s)?'（待核可）':''),s,s===S.spec?'go':'')).join('')}</div>
<div class="two">${inp('r_lo','適溫下限 °C',r.lo,'number','step="0.5" min="10" max="30"')}${inp('r_hi','適溫上限 °C',r.hi,'number','step="0.5" min="10" max="30"')}</div>
${rg('r_wf','鋒面因子比重',r.wf,0,100,5,'%')}${rg('r_km','鋒面影響距離',r.km,5,60,5,' km')}
<div class="two">${inp('r_cl','葉綠素下限 mg/m³',r.cl,'number','step="0.05" min="0.02" max="10"')}${inp('r_ch','葉綠素上限 mg/m³',r.ch,'number','step="0.05" min="0.02" max="20"')}</div>${rg('r_wc','水色因子比重',r.wc,0,100,5,'%')}
<div class="fig"><button data-a="noop"><b>${Math.round(z.area).toLocaleString('en-US')}</b>適合度 0.7 以上海域（km²）</button><button data-a="noop"><b>${(z.area/z.sea*100).toFixed(1)}%</b>占圖面海域</button></div>
<div class="note">適溫與葉綠素範圍為示範值，正式上線前須由專家以漁獲資料校正。生效中的禁漁區已自動扣除。</div>
<p>狀態：${r.stop?'<span class="tag w">已停止發布</span>':dirty?`<span class="tag w">${r.pub?'參數已修改，待核可':'待核可'}</span>`:'<span class="tag g">已發布</span>'}</p>
<div class="row">${B('pub','核可並發布','','go',dirty&&!r.stop?'':'disabled')}${r.pub&&dirty?B('undo','還原為已發布版本'):''}${B('stop',r.stop?'恢復發布':'停止發布此魚種','','no',window.PILOT&&!r.pub?'disabled':'')}</div>`},
map(){const pubs=SP.filter(s=>S.rules[s].pub&&!S.rules[s].stop);if(U.base==='suit'&&!pubs.includes(S.spec)&&pubs.length)S.spec=pubs[0];return`<h2>地圖分析</h2>
<div class="row">${B('tool','點選查值','val',U.tool==='val'?'go':'')}${B('tool','剖面與測距','prof',U.tool==='prof'?'go':'')}${B('four','四視窗','',U.four?'go':'')}</div>
<p id="read">${readout()}</p>
${sel('base','底圖',[['sst','水溫（無缺漏）'],['obs','水溫（僅實際觀測）'],['chl','海洋水色（葉綠素）'],...(CU?[['cur','海流流速']]:[]),...(pubs.length?[['suit','漁場適合度']]:[])],U.base)}
${U.base==='suit'?sel('sp','魚種',pubs,S.spec):U.base==='chl'||U.base==='cur'?'':`<div class="two">${inp('lo','色階下限 °C',U.lo,'number')}${inp('hi','色階上限 °C',U.hi,'number')}</div>`}
${flowPanel()}${sel('iso','等溫線間距',[[0,'不顯示'],[1,'1°C'],[.5,'0.5°C']],U.iso)}${ck('front','顯示鋒面（Cayula-Cornillon 法）',U.front)}
${['suit','chl','cur'].includes(U.base)?'':ck('enh','強化顯示指定水溫範圍',U.enh)+(U.enh?`<div class="two">${inp('ea','由 °C',U.ea,'number','step="0.5"')}${inp('eb','至 °C',U.eb,'number','step="0.5"')}</div>`:'')}`},
mon(){if(!canSee())return`<h2>漁船監控</h2><p>系統管理者平時看不到個別船位。只有維運必要時才能開啟，每次開啟都會留下稽核紀錄。</p>${B('peek','因維運需要檢視','','go')}`;
 let f=fleet(U.back);if(U.inview&&AM){const a=AM.ll(0,AM.H),b=AM.ll(AM.W,0);f=f.filter(s=>s.lon>a[0]&&s.lon<b[0]&&s.lat>a[1]&&s.lat<b[1])}const s=U.sel&&f.find(x=>x.id===U.sel);return`<h2>漁船監控</h2>${ck('inview','只列出目前地圖範圍內的漁船',U.inview)}
<table><tr><th>漁船</th><th>漁法</th><th>最後回報</th></tr>${f.map(v=>`<tr class="${v.id===U.sel?'sel':''}"><td>${B('sel',esc(v.name),v.id)}</td><td>${v.gear}</td><td>${md(v.t)}<br>${vtag(v)}</td></tr>`).join('')}</table>
${s?`<div class="note"><b>${esc(s.name)}</b>（${esc(s.no)}）<br>${pos([s.lon,s.lat])}<br>航向 ${Math.round(s.hdg)}°，航速 ${(s.spd||0).toFixed(1)} 節，水溫 ${(sstAt(s.lon,s.lat)??NaN).toFixed(1)}°C${CU?'<br>'+flowTxt(curAt(s.lon,s.lat,flowAt('tide',S.now-U.back*H)))+'（含潮流）':''}${s.src==='file'?'<br>船位來自匯入檔，不是即時定位':''}${s.fish?'<br>研判作業中':''}</div>`:'<p class="dim">點選漁船可查看船位與航跡。</p>'}
${rg('back','航跡回放：',U.back,0,24,.5,' 小時前')}<div class="row">${B('play',U.play?'停止播放':'播放最近 24 小時')}${B('toves','新增或停用漁船')}${s?B('to','傳訊息給此船',s.id):''}</div>`},
cat(){if(S.role==='pub'){const g=grid();return`<h2>漁獲彙整統計</h2><p>地圖以 0.5° 網格彙整漁獲量。同一格少於 3 艘船時不顯示，避免推知個別漁船的作業位置。</p><div class="fig"><button data-a="noop"><b>${g.cells.length}</b>格可公開</button><button data-a="noop"><b>${g.hid}</b>格因船數不足隱藏</button></div><h3>各魚種單位努力漁獲量</h3>${bars(cpue(S.hauls),x=>x[1].toFixed(0)+' kg/時')}<small>模擬資料。</small>`}
 const res=S.role==='res',hs=shown().sort((a,b)=>(b.st==='wait')-(a.st==='wait')||b.t-a.t),c=cpue(hs),w=waiting().length;return`<h2>${res?'去識別漁獲資料':w?`${w} 筆漁獲回報待審`:'漁獲回報已全數審核'}</h2>${res?'<p class="dim">船名以代碼取代，位置只到 0.5° 網格。</p>':''}
<div class="row">${sel('gear','漁法',['全部',...GEAR],U.gear)}${B('csv','複製 CSV')}</div><div><h3>各魚種單位努力漁獲量</h3>${c.length?bars(c,x=>x[1].toFixed(0)+' kg/時'):'<p class="dim">此漁法沒有已核資料。</p>'}<small>只計已審核資料。</small></div>
<div>${hs.slice(0,30).map(h=>{const fl=flag(h);return`<div class="item"><div class="row"><b>${res?code(h.vid):esc(V(h.vid).name)}</b><span class="dim">${md(h.t)}，${h.gear}，${h.hours} 小時</span>${h.st==='wait'?'<span class="tag w">待審</span>':h.st==='back'?'<span class="tag">已退回</span>':'<span class="tag g">已核</span>'}${res?'':fl.map(x=>`<span class="tag w">${x}</span>`).join('')}</div><span>${Object.entries(h.it).map(([s,k])=>esc(s)+' '+kg(k)).join('、')}</span>${res?'':`<div class="row">${h.st==='wait'?B('ok','核可',h.id,'go')+B('back','退回漁船',h.id,'no'):''}${B('hs','在地圖上查看',h.id)}</div>`}</div>`}).join('')}</div>`},
zone(){const z=S.F.z,n=U.dr?.length;return`<h2>區域管理</h2>${U.dr?`<div class="note">在地圖上依序點選邊界點，已點 ${n} 點，至少需要 3 點。</div>${inp('z_name','名稱',z.name)}<div class="two">${sel('z_type','類別',['禁漁區','射擊區','警戒區'],z.type)}<span></span>${inp('z_from','生效日',z.from,'date')}${inp('z_to','截止日',z.to,'date')}</div><div class="row">${B('zsave','儲存並派送到船','','go',n>=3?'':'disabled')}${B('zundo','退回一點','','',n?'':'disabled')}${B('zcancel','取消')}</div>`:B('znew','繪製新管制區','','go')}
<div>${S.zones.map(z=>`<div class="item"><div class="row"><b>${esc(z.name)}</b><span class="tag">${z.type}</span>${z.to<S.now?'<span class="tag">已截止</span>':live(z)?'<span class="tag w">生效中</span>':'<span class="tag">尚未生效</span>'}</div><small>${ymd(z.from)} 至 ${ymd(z.to)}</small><div class="row">${B('zgo','在地圖上查看',z.id)}${B('zdel',U.ask===z.id?'確定撤銷？':'撤銷',z.id,'no')}</div></div>`).join('')}</div>
${S.ship.vid?`<p>${S.ship.zv===S.zv?`<span class="tag g">${esc(myV().name)}已收到最新版</span>`:`<span class="tag w">${esc(myV().name)}尚未收到，連線後自動補送</span>`}</p>`:''}<small>管制區均為示範，並非現行公告範圍。</small>`},
brief(){if(!S.brief.text)S.brief.text=autoBrief();return`<h2>漁海況速報</h2><p class="dim">草稿由當日圖資自動計算產生，修訂後發布給所有漁船。</p><label for="b_text">速報內容<textarea id="b_text" data-i="b_text" rows="13">${esc(S.brief.text)}</textarea></label><div class="row">${B('bpub','發布速報','','go')}${B('bauto','重新產生草稿')}</div>${S.brief.pub?`<p><span class="tag g">已發布</span> ${md(S.brief.pub)}</p>`:''}`},
msg(){const m=S.F.m;return`<h2>訊息中心</h2>${window.PILOT&&U.oldmsg?'<div class="warn">雲端資料庫尚未更新，暫時無法收發訊息。請到 Supabase 的 SQL Editor 重新執行最新的 schema.sql。</div>':''}<div class="two">${sel('m_to','收件對象',[['all','全體漁船'],...onV().map(v=>[v.id,v.name])],m.to)}${sel('m_pri','等級',['一般','緊急'],m.pri)}</div><label for="m_text">訊息<textarea id="m_text" data-i="m_text" rows="3" maxlength="1000">${esc(m.text)}</textarea></label>${B('send',U.ask==='send'?`確定發送緊急訊息給${m.to==='all'?'全體漁船':esc(V(m.to)?.name||'')}？`:'發送訊息','','go')}${window.PILOT?'<small>漁船連線時約 30 秒內收到，離線的漁船恢復連線後補收。緊急訊息會在漁船端持續警示，直到船上確認。</small>':''}
<div>${S.msgs.slice().reverse().map(x=>{const n=x.n??(x.to==='all'?onV().length:1);return`<div class="item"><div class="row"><b>${x.to==='all'?'全體漁船':esc(V(x.to)?.name||x.name||'')}</b>${x.pri==='緊急'?'<span class="tag w">緊急</span>':''}<small>${md(x.t)}</small></div><span style="white-space:pre-line">${esc(x.text)}</span><small>送達 ${Object.keys(x.got).length} / ${n}，已讀 ${Object.keys(x.read).length} / ${n}${x.un?.length?`，尚未讀取：${x.un.slice(0,10).map(esc).join('、')}${x.un.length>10?'等':''}`:''}</small></div>`}).join('')||'<p class="dim">近 30 天沒有訊息。</p>'}</div>`},
log(){return`<h2>稽核紀錄</h2><p class="dim">檢視個別船位、發布圖資與修改管制區都會留下紀錄。</p><table><tr><th>時間</th><th>使用者</th><th>動作</th></tr>${S.log.map(l=>`<tr><td>${md(l.t)}</td><td>${esc(l.who)}</td><td>${esc(l.what)}</td></tr>`).join('')}</table>`}};
const code=id=>{const i=VES.findIndex(v=>v.id===id),l=S.ves.filter(v=>!VES.some(q=>q.id===v.id)).reverse(),k=i<0?6+l.findIndex(v=>v.id===id):i;return'船'+('甲乙丙丁戊己庚辛壬癸'[k]||k+1)};
function readout(){if(U.tool==='prof'){const l=U.ln;return l.length===2?`距離 <b>${nm(...l).toFixed(1)} 浬</b>，方向 <b>${Math.round(brg(...l))}°</b>。剖面圖在地圖下方。`:l.length?'再點選終點。':'在地圖上點選起點與終點。'}
  if(!U.pt)return'在地圖上點選任一位置，查看水溫、海流與鋒面距離。';const[a,b]=U.pt,t=sstAt(a,b);if(t===null)return pos(U.pt)+'<br>此處為陸地或圖外。';const x=Math.round(lonX(a)),y=Math.round(latY(b)),d=DIST[Math.min(SY-1,y>>2)*SX+Math.min(SX-1,x>>2)];
  return`${pos(U.pt)}<br>水溫 <b>${t.toFixed(1)}°C</b>${OBS[y*NX+x]<254?`（近三日實測 ${(2+OBS[y*NX+x]/8).toFixed(1)}°C）`:'（近三日無實測）'}，葉綠素 <b>${(chlAt(a,b)??NaN).toFixed(2)} mg/m³</b>，距鋒面約 <b>${d} km</b>${CU&&U.cur?'<br>'+flowTxt(curAt(a,b,flowSel()))+(flowSel()?`（${flowName(flowSel())}）`:''):''}`}
function autoBrief(){const reg=(n,w,s,e,t)=>{let a=0,c=0,lo=99,hi=0;for(let y=Math.round(latY(t));y<latY(s);y+=3)for(let x=Math.round(lonX(w));x<lonX(e);x+=3){const v=SST[y*NX+x];if(v===255)continue;const q=2+v/8;a+=q;c++;lo=Math.min(lo,q);hi=Math.max(hi,q)}let h=0,k=0,f=0;for(let y=latY(t)/4|0;y<latY(s)/4;y++)for(let x=lonX(w)/4|0;x<lonX(e)/4;x++){const v=CHL[y*SX+x];if(v!==255){h+=v/70-2;k++}}for(let y=latY(t)|0;y<latY(s);y++)for(let x=lonX(w)|0;x<lonX(e);x++)f+=FRONT[y*NX+x];R.push([n,10**(h/k),f]);return`${n}：平均 ${(a/c).toFixed(1)}°C，範圍 ${lo.toFixed(1)} 至 ${hi.toFixed(1)}°C。`},R=[];
  const pubs=SP.filter(s=>S.rules[s].pub&&!S.rules[s].stop);return`【臺灣周邊漁海況速報】\n\n一、水溫（${mdd(M.sst)}）\n${reg('臺灣海峽北部',119.8,24.7,121,25.8)}\n${reg('臺灣海峽南部',118,22.2,120,23.3)}\n${reg('東部海域',121.8,22.5,123,24.5)}\n\n二、葉綠素（${M.chl0===M.chl1?'':mdd(M.chl0)+' 至 '}${mdd(M.chl1)}）\n${R.map(r=>`${r[0]}：${r[1].toFixed(2)} mg/m³`).join('\n')}\n\n三、鋒面\n${R.filter(r=>r[2]>20).map(r=>r[0]).join('、')||'本期各海域未'}偵測到${R.some(r=>r[2]>20)?'鋒面，位置請見鋒面圖':'明顯鋒面'}。雲量多的海域，鋒面位置較不確定。\n\n四、漁場適合度\n${pubs.map(s=>{const z=suit(S.rules[s].pub,bans(S.zones));return`${s}：適合度 0.7 以上海域約 ${Math.round(z.area/100)*100} 平方公里。`}).join('\n')||'目前沒有已核可的適合度圖。'}${wxBrief()}${flowBrief()}`}

function drawAdmin(){const[,pg]=ROLE[S.role];if(!pg.includes(S.page))S.page=pg[0];if(AM){const h=['mon','wx','cat','zone'].includes(S.page)?TW:FULL;if(AM.home!==h){AM.home=h;if(!AM.t)AM.fit()}}const n={prod:drafts().length,cat:waiting().length};
  put($('nav'),pg.map(p=>`<button data-a="page" data-v="${p}" class="${p===S.page?'on':''}">${p==='cat'&&S.role==='pub'?'漁獲統計':PAGES[p]}${S.role==='ana'&&n[p]?`<i>${n[p]}</i>`:''}</button>`).join('')+`<label for="role">身分<select id="role" data-i="role">${opt(Object.entries(ROLE).map(([k,r])=>[k,r[0]]),S.role)}</select></label>`);
  $('work').className=['brief','msg','log','ves'].includes(S.page)?'wide':'';put($('pan'),PG[S.page]());
  const four=S.page==='map'&&U.four;let f=$('four');if(four&&!f){f=document.createElement('div');f.id='four';$('amap').append(f);
    F4=[{base:'sst',iso:0,front:false},{base:'sst',iso:0,front:true,enh:true},{base:'obs',iso:0,front:false},{base:'suit',iso:0,front:true}].map((o,i)=>{const d=document.createElement('div');d.className='map';f.append(d);
      const m=new SeaMap(d,()=>{const L=layers(o);L.line=U.pt?[U.pt]:[];if(o.enh)L.enh=[U.ea,U.eb];if(L.base==='suit'&&!S.rules[S.spec].pub)L.base='sst';L.cap=`<b>${['水溫',`鋒面與 ${U.ea} 至 ${U.eb}°C 水帶`,'僅實際觀測',L.base==='suit'?S.spec+'適合度':'適合度尚未發布'][i]}</b>`;return L},p=>{U.pt=p;U.tool='val';all()});
      if(i)d.querySelector('.zoom').remove();m.onview=()=>F4.forEach(q=>{if(q!==m){q.c=m.c;q.a=m.a;q.k=m.k;q.draw()}});return m})}
  else if(!four&&f){F4.forEach(m=>m.ro.disconnect());F4=[];f.remove()}
  const pr=$('prof');pr.hidden=!(S.page==='map'&&U.tool==='prof'&&U.ln.length===2);if(!pr.hidden)put(pr,profile(...U.ln,sstAt));AM?.draw();F4.forEach(m=>m.draw())}

// ---- 漁船端 ----
const box=(c,r)=>[c[0]-r/2,c[1]-r/2,c[0]+r/2,c[1]+r/2];
function shipVal(lon,lat){const p=S.ship.pack;if(!p)return null;const b=box(p.c,p.range);return lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3]?null:sstAt(lon,lat,p.step)}
function shipLayers(){const s=S.ship,p=s.pack,z=mz(s.zones||[]),sp=p&&p.rules[U.ssp];const L={base:!p?'none':U.sb==='suit'?(sp?'suit':'sst'):U.sb==='cur'&&!shipFlow()?'sst':U.sb,cur:p&&(U.scur||U.sb==='cur')?shipFlow():null,curX:p?.cur&&U.scur&&!shipFlow(),lo:10,hi:28,step:p?.step,clip:p?box(p.c,p.range):null,iso:p?U.siso:0,front:p&&U.sfront,enh:s.tw.on&&U.sb==='sst'?[s.tw.lo,s.tw.hi]:null,rule:sp,ban:bans(s.zones||[]),sp:U.ssp,zones:z,spots:s.spots,tracks:[s.track],ships:window.PILOT&&!s.fix?[]:[{...s,me:1,blink:Math.floor(Date.now()/500)%2}],hauls:s.q.map(h=>({...h})),line:s.dest?[[s.lon,s.lat],s.dest]:U.spt?[U.spt]:[]};
  L.cap=p?capFor(L,`<div>圖資 ${md(p.t)}，${KM[p.step]}，範圍 ${p.range}°</div>`):'尚無圖資，請先下載';L.capH=105;return L}
function suitMax(){const p=S.ship.pack,r=p?.rules[U.ssp];if(!r)return 1;const f=suit(r,bans(S.ship.zones||[])).f,b=box(p.c,p.range);let m=0;for(let y=Math.max(0,latY(b[3])>>2);y<Math.min(SY,latY(b[1])>>2);y++)for(let x=Math.max(0,lonX(b[0])>>2);x<Math.min(SX,lonX(b[2])>>2);x++)m=Math.max(m,f[y*SX+x]);return m}
const shipMsgs=()=>window.PILOT?S.ship.inbox:S.msgs.filter(m=>S.ship.msgs.includes(m.id)),unread=()=>shipMsgs().filter(m=>window.PILOT?!m.read:!m.read[S.ship.vid]);
function shipRead(a=unread()){for(const m of a)if(window.PILOT){m.read=true;S.ship.rd.push(m.id)}else m.read[S.ship.vid]=S.now}
const SH={
layer(){const s=S.ship,sps=Object.keys(s.pack?.rules||{});if(sps.length&&!sps.includes(U.ssp))U.ssp=sps[0];return`<div class="big two">${B('sb','水溫','sst',U.sb==='sst'?'on':'')}${B('sb','海洋水色','chl',U.sb==='chl'?'on':'')}${B('sb','漁場適合度','suit',U.sb==='suit'?'on':'',sps.length?'':'disabled')}${CU?B('sb','海流流速','cur',U.sb==='cur'?'on':'',s.pack?.cur?'':'disabled'):''}</div>${U.sb==='suit'?sel('ssp','魚種',sps,U.ssp)+'<small>適合度為推論結果，僅供參考。</small>'+(suitMax()<.1?`<div class="note">圖資範圍內目前沒有適合${esc(U.ssp)}的海域，圖面會是淺色。可改選其他魚種，或擴大圖資範圍。</div>`:''):''}${sps.length?'':'<small>漁場適合度：岸端尚未核可任何魚種。管理端在「圖資審核」核可後，會自動顯示。</small>'}${CU?s.pack?.cur?ck('scur','海流箭頭（含潮流）',U.scur)+rg('sch','海流時間：',U.sch,0,24,3,' 小時後'):'<small>目前圖資不含海流，請到「下載圖資」勾選海流後下載。</small>':''}${ck('sfront','鋒面',U.sfront)}${sel('siso','等溫線',[[0,'不顯示'],[1,'每 1°C'],[.5,'每 0.5°C']],U.siso)}
${ck('tw_on','標示並警示指定水溫',s.tw.on)}${s.tw.on?`<div class="two">${inp('tw_lo','由 °C',s.tw.lo,'number','step="0.5"')}${inp('tw_hi','至 °C',s.tw.hi,'number','step="0.5"')}</div>`:''}${ck('night','夜間模式',s.night)}${ck('snd','警示音',s.snd)}`},
haul(){const c=S.F.c,s=S.ship,t=shipVal(s.lon,s.lat);return`<small>時間與船位自動帶入：${md(S.now)}，${pos([s.lon,s.lat])}${t===null?'':`，水溫 ${t.toFixed(1)}°C`}</small><div class="big sp3">${SP.concat('其他').map(x=>B('csp',x+(c.it[x]?`<br><small style="color:inherit">${Math.round(c.it[x])} kg</small>`:''),x,c.cur===x?'on':'')).join('')}</div>
<div class="row">${Object.keys(UNIT).map(u=>B('cu',u+(u==='箱'?'（20 kg）':''),u,c.unit===u?'go':'')).join('')}</div>
<div class="kg">${B('cs','−',-1,'','aria-label="減少"'+(c.cur?'':' disabled'))}<input id="c_amt" data-i="c_amt" type="number" inputmode="decimal" min="0" value="${c.amt||''}" placeholder="${c.cur?'重量':'先選魚種'}" aria-label="重量（${c.unit}）" ${c.cur?'':'disabled'}>${B('cs','＋',1,'','aria-label="增加"'+(c.cur?'':' disabled'))}</div>
${rg('c_hours','作業時數',c.hours,.5,12,.5,' 小時')}<div class="big">${B('csave','儲存此網次','','go','style="width:100%"')}</div><small>可填多個魚種再儲存。斷線時先存在平板，連線後自動上傳。</small>
${s.q.length?`<div><h3>待上傳 ${s.q.length} 筆</h3>${s.q.map(h=>`<div class="item"><span>${md(h.t)}，${Object.entries(h.it).map(([a,k])=>esc(a)+' '+kg(k)).join('、')}</span><div>${B('qdel','刪除',h.id,'no')}</div></div>`).join('')}</div>`:''}`},
mine(){const s=S.ship,c=cpue(s.mine);return`<h3>自訂漁場</h3><div>${s.spots.map(p=>`<div class="item"><b>${esc(p.name)}</b><small>${nm([s.lon,s.lat],[p.lon,p.lat]).toFixed(1)} 浬，方向 ${Math.round(brg([s.lon,s.lat],[p.lon,p.lat]))}°</small><div class="row">${B('goto','航向此點',p.id,'go')}${B('sdel','刪除',p.id,'no')}</div></div>`).join('')||'<p class="dim">在海圖上點選位置，可加入我的漁場。</p>'}</div><small>自訂漁場只存在這台平板，不會上傳。</small><h3>本船單位努力漁獲量</h3>${bars(c,x=>x[1].toFixed(0)+' kg/時')}<h3>最近回報</h3><div>${s.mine.slice().sort((a,b)=>b.t-a.t).slice(0,6).map(h=>`<div class="item"><span>${md(h.t)}，${Object.entries(h.it).map(([a,k])=>esc(a)+' '+kg(k)).join('、')}</span><small>${{wait:'岸端審核中',ok:'已核可',back:'已退回，請確認後重新填報',bad:'岸端拒收，請重新填報',q:'待上傳'}[h.st]}</small></div>`).join('')}</div>`},
down(){const s=S.ship,d=s.dl,k=U.pk?.kb;return`${s.pack?`<p>目前圖資：${KM[s.pack.step]}，範圍 ${s.pack.range}°，${md(s.pack.t)} 下載${s.pack.ver<S.ver&&s.net!=='off'?' <span class="tag w">岸端有新版</span>':''}</p>`:''}<h3>範圍（以船位為中心）</h3><div class="two big">${[3,5].map(r=>B('srange',r+'° × '+r+'°',r,s.range===r?'on':'')).join('')}</div>${CU?ck('s_wc','含未來 24 小時海流',s.wc!==false):''}<h3>解析度</h3><div class="big" style="display:grid;gap:8px">${[4,8].map(r=>B('sstep',`${KM[r]}<br><small style="color:inherit">${k?`${k[r].toFixed(1)} KB，窄頻衛星約 ${Math.round(k[r]*8/2.4)} 秒`:'計算中'}</small>`,r,s.step===r?'on':'')).join('')}</div>
${d?`<div class="note"><progress max="${d.n}" value="${d.got}"></progress>${s.net==='off'?`連線中斷，已保留 ${d.got} / ${d.n} 塊，恢復連線後續傳。`:`下載中，${d.got} / ${d.n} 塊`}</div>`:`<div class="big">${B('dl',s.net==='off'?'離線中，無法下載':s.net==='sat'?`確認以衛星下載${k?'（'+k[s.step].toFixed(1)+' KB）':''}`:'下載圖資','','go',s.net==='off'?'disabled':'')}</div>`}<small>檔案含水溫與水色${s.wc!==false&&CU?'及海流':''}，大小為實際壓縮結果。本月衛星用量 ${s.used.toFixed(1)} / ${s.cap} KB。</small>`},
msg(){return shipMsgs().slice().reverse().map(m=>`<div class="item"><div class="row"><b>水試所</b>${m.pri==='緊急'?'<span class="tag w">緊急</span>':''}<small>${md(m.t)}</small></div><span style="white-space:pre-line">${esc(m.text)}</span></div>`).join('')||'<p class="dim">沒有訊息。</p>'},
sea:wxShip,own:ownPage};
const DOCK={layer:'圖層',haul:'填報漁獲',mine:'我的漁場',down:'下載圖資',msg:'訊息',sea:'氣象海象',own:'本船'};
let bar;
function drawShip(){const s=S.ship;$('scr').classList.toggle('night',s.night);if(!$('act')){const d=document.createElement('div');d.id='act';$('scr').append(d)}$('act').hidden=!!s.vid;if(!s.vid)put($('act'),`<div>${actPage()}</div>`);if(!s.vid&&$('a_code').value!==(U.ac||''))$('a_code').value=U.ac||'';
  if(!bar){$('sbar').innerHTML='<b id="s_pos"></b><span id="s_go"></span><span id="s_t"></span><span class="sp"></span><span id="s_q"></span><div class="seg" id="s_net">'+[['4g','4G'],['sat','衛星'],['off','離線']].map(n=>B('net',n[1],n[0])).join('')+'</div>';bar=1}
  const t=shipVal(s.lon,s.lat);$('s_pos').textContent=window.PILOT&&!s.fix?'尚未定位':pos([s.lon,s.lat]);$('s_go').textContent=(s.gps!=='sim'?`${{real:'GPS',file:'匯入航跡'}[s.gps]}，航速 ${(s.spd||0).toFixed(1)} 節`:s.go?`航向 ${Math.round(s.hdg)}° ${s.mode==='拖網'?3:9} 節`:window.PILOT?'':'停船')+(t===null||window.PILOT&&!s.fix?'':`，水溫 ${t.toFixed(1)}°C`);$('s_t').textContent=md(S.now);
  $('s_q').textContent=s.net==='off'?`待傳 ${s.q.length} 筆漁獲、${s.tq.length} 個船位`:'已同步';for(const b of $('s_net').children)b.className=b.dataset.v===s.net?'on':'';
  put($('dock'),Object.entries(DOCK).map(([k,n])=>`<button data-a="sheet" data-v="${k}" class="${U.sheet===k?'on':''}">${n}${k==='msg'&&unread().length?`<i>${unread().length}</i>`:k==='haul'&&s.q.length?`<i>${s.q.length}</i>`:k==='down'&&s.pack?.ver<S.ver&&s.net!=='off'?'<i>新</i>':''}</button>`).join(''));
  $('smid').className=U.sheet?'open':'';$('sheet').hidden=!U.sheet;if(U.sheet)put($('sheet'),`<header><h2>${DOCK[U.sheet]}</h2>${B('sheet','關閉',U.sheet)}</header>`+SH[U.sheet]());
  const p=U.spt,pp=$('pop');pp.hidden=!p&&!s.dest;
  if(p){const v=shipVal(...p),me=[s.lon,s.lat];put(pp,`<div class="row" style="justify-content:space-between"><b>${v===null?isLand(...p)?'陸地':'圖資範圍外':v.toFixed(1)+'°C'}</b>${B('sx','關閉')}</div><span>${pos(p)}${v===null?'':'，葉綠素 '+(chlAt(...p)??NaN).toFixed(2)+' mg/m³'}${v!==null&&shipFlow()?'<br>'+flowTxt(curAt(...p,shipFlow())):''}</span><span>距本船 ${nm(me,p).toFixed(1)} 浬，方向 ${Math.round(brg(me,p))}°</span>${U.sprof?profile(me,p,shipVal):''}<div class="row">${B('head','航向此點','','go',isLand(...p)?'disabled':'')}${B('spot','存為漁場')}${B('sprof','剖面')}</div>`)}
  else if(s.dest)put(pp,`<span>目標 ${nm([s.lon,s.lat],s.dest).toFixed(1)} 浬，方向 ${Math.round(brg([s.lon,s.lat],s.dest))}°</span>${s.gps!=='sim'?B('nodest','取消目標'):`<div class="row">${B('run',s.go?'停船':'繼續航行','','go')}${B('mode',s.mode==='拖網'?'起網，恢復航行':'開始拖網（3 節）')}</div><small>航行時間以 600 倍速模擬。</small>`}`);
  const a=alarm(),el=$('alert');el.hidden=!a||U.mute===a.k;if(a){el.className=a.near?'near':'';put(el,`<span>${esc(a.s)}</span>${B('mute','知道了',a.k)}`)}SM?.draw()}
function alarm(){const s=S.ship;if(!s.vid)return null;const p=[s.lon,s.lat],zs=(s.zones||[]).filter(z=>live(z));for(const z of zs)if(inPoly(p,z.pts))return{k:'in'+z.id,s:`已進入${z.name}（${z.type}），請立即離開`,hot:1};
  const um=unread().find(m=>m.pri==='緊急');if(um)return{k:'msg'+um.id,s:'緊急訊息：'+um.text,hot:1};
  for(const z of zs){const d=polyNm(p,z.pts);if(d<4)return{k:'nr'+z.id,s:`接近${z.name}（${z.type}），距離 ${d.toFixed(1)} 浬`,near:1}}
  if(s.tw.on){const t=shipVal(...p);if(t!==null&&t>=s.tw.lo&&t<=s.tw.hi)return{k:'tw',s:`水溫 ${t.toFixed(1)}°C，進入設定範圍`,near:1}}return null}
let AC;function beep(f){if(!S.ship.snd||!AC||S.view==='admin')return;try{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=.08;o.connect(g).connect(AC.destination);o.start();o.stop(AC.currentTime+.18)}catch(e){}}

async function packBytes(c,r,st){const b=box(c,r),x0=Math.max(0,Math.round(lonX(b[0]))),x1=Math.min(NX,Math.round(lonX(b[2]))),y0=Math.max(0,Math.round(latY(b[3]))),y1=Math.min(NY,Math.round(latY(b[1]))),o=[];for(let y=y0;y<y1;y+=st){let p=0;for(let x=x0;x<x1;x+=st){const v=SST[y*NX+x],q=v===255?-1:100+v;o.push(q-p);p=q}}
  const q=[];for(let y=y0>>2;y<y1>>2;y++){let p=0;for(let x=x0>>2;x<x1>>2;x++){const v=CHL[y*SX+x];q.push(v-p);p=v}}const s=new Blob([new Int16Array(o),new Int16Array(q),new Int16Array(CU&&S.ship.wc!==false?flowPack(b):[])]).stream().pipeThrough(new CompressionStream('deflate'));return(await new Response(s).arrayBuffer()).byteLength/1000}
async function sizes(){const s=S.ship,c=[s.lon,s.lat],k=s.range+'|'+(s.wc!==false)+'|'+c.map(v=>v.toFixed(1));if(U.pk?.key===k)return;U.pk={key:k,kb:U.pk?.kb};const kb={};for(const r of[4,8])kb[r]=await packBytes(c,s.range,r);if(U.pk.key===k){U.pk={key:k,kb};drawShip()}}
async function startDl(auto){const s=S.ship;if(s.dl||s.net==='off')return;const c=[s.lon,s.lat],step=s.step;s.dl={n:1,got:0};const kb=await packBytes(c,s.range,step);if(s.net==='sat'&&s.used+kb>s.cap){s.dl=null;toast('已達本月衛星流量上限，未下載。');return}
  s.dl={c,range:s.range,step,kb,cur:!!CU&&s.wc!==false,n:Math.max(4,Math.ceil(kb)),got:0,auto,ver:S.ver,rules:window.PILOT?{...s.rules}:Object.fromEntries(SP.filter(x=>S.rules[x].pub&&!S.rules[x].stop).map(x=>[x,S.rules[x].pub]))};drawShip()}
function sync(){if(window.PILOT)return pilotSync();const s=S.ship;if(s.net==='off'||!s.vid)return;const me=s.vid,own=V(me);if(!own||own.st!=='on'||own.dev!==s.dev){release(true);toast('這台平板已被岸端停用');all();return}let ch=0;if(CW&&s.wx!==CW.issue){s.wx=CW.issue;if(s.net==='sat')s.used+=2}
  if(s.zv!==S.zv){const first=!s.zones;s.zones=JSON.parse(JSON.stringify(S.zones));s.zv=S.zv;if(s.net==='sat')s.used+=.6;if(!first)toast('漁船端已收到管制區更新');ch=1}
  for(const m of S.msgs)if((m.to==='all'||m.to===me)&&!m.got[me]){m.got[me]=S.now;s.msgs.push(m.id);if(s.net==='sat')s.used+=.3;toast('漁船端收到新訊息');beep(660);ch=1}
  if(s.q.length){const n=s.q.length;for(const h of s.q){if(!S.hauls.some(x=>x.id===h.id))S.hauls.push({...h,st:'wait'});const m=s.mine.find(x=>x.id===h.id);if(m)m.st='wait'}s.q=[];if(s.net==='sat')s.used+=.2*n;toast(`${n} 筆漁獲已上傳岸端`);ch=1}
  const R=S.srvs[me];if(s.tq.length){R.track.push(...s.tq);R.track=R.track.slice(-600);if(s.gps!=='sim'){const l=s.tq[s.tq.length-1];Object.assign(R,{lon:l.lon,lat:l.lat,hdg:l.hdg,spd:l.spd,t:l.t})}if(s.net==='sat')s.used+=.03*s.tq.length;s.tq=[]}
  if(s.gps==='sim')Object.assign(R,{lon:s.lon,lat:s.lat,hdg:s.hdg,spd:s.go?s.mode==='拖網'?3:9:0,t:S.now});
  for(const m of s.mine){const h=S.hauls.find(x=>x.id===m.id);if(h&&h.st!==m.st){m.st=h.st;ch=1}}
  if(s.net==='4g'&&!s.dl&&(!s.pack||s.pack.ver<S.ver||flowOld(s)||nm([s.lon,s.lat],s.pack.c)>s.pack.range*15))startDl(true);if(ch)drawAdmin()}

let n=0,down=false,prev='';
function tick(){n++;const s=S.ship;if(window.PILOT)S.now=Date.now();else S.now+=500;if(s.gps==='real')gpsTick();
  if(s.go&&s.dest){const me=[s.lon,s.lat],d=nm(me,s.dest),v=s.mode==='拖網'?3:9;S.now+=3e5;const go=Math.min(d,v*300/3600);s.hdg=brg(me,s.dest);const b=rad(s.hdg),q=[s.lon+go*Math.sin(b)/60/Math.cos(rad(s.lat)),s.lat+go*Math.cos(b)/60];
    if(isLand(...q)){s.go=false;toast('前方為陸地，已停船。')}else{s.lon=q[0];s.lat=q[1];if(d-go<.05){s.go=false;s.dest=null;toast('已抵達目標點')}
      const l=s.track[s.track.length-1];if(!l||S.now-l.t>=6e5||!s.go){const p={lon:s.lon,lat:s.lat,t:S.now,hdg:s.hdg,spd:v,fish:s.mode==='拖網'};s.track.push(p);s.track=s.track.slice(-600);s.tq.push(p)}}}
  if(s.dl&&s.net!=='off'&&s.dl.c){const d=s.dl;d.got=Math.min(d.n,d.got+Math.ceil(d.n/(s.net==='4g'?3:14)));if(d.got>=d.n){s.pack={c:d.c,range:d.range,step:d.step,ver:d.ver,cur:d.cur,rules:d.rules,t:S.now};if(s.net==='sat')s.used+=d.kb;s.dl=null;if(!d.auto)toast('圖資下載完成')}}
  sync();const a=alarm();if((a?.k||'')!==prev){prev=a?.k||'';U.mute=''}if(a?.hot&&U.mute!==a.k&&n%2)beep(880);else if(a&&U.mute!==a.k&&n%6===0)beep(520);
  if(U.play){U.back=Math.max(0,U.back-.5);if(!U.back)U.play=false}
  const ae=document.activeElement,typing=e=>e.contains(ae)&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName);
  if(!down){if(S.view!=='admin'){if(U.sheet==='down')sizes();if(!typing($('sheet')))drawShip();else SM.draw()}
    if(S.view!=='ship'&&['over','mon','msg','zone','ves'].includes(S.page)&&!typing($('pan')))drawAdmin()}
  if(n%4===0)save()}
const all=()=>{document.body.className='v-'+S.view;for(const b of $('views').children)b.className=b.dataset.v===S.view?'on':'';drawAdmin();drawShip()};

// ---- 動作 ----
const by=id=>S.hauls.find(h=>h.id===id),uid=p=>p+Date.now().toString(36)+Math.floor(Math.random()*1e3);
const post=(to,pri,text)=>{const m={id:uid('m'),to,pri,text,t:S.now,got:{},read:{}};for(const v of onV())if(v.p&&!v.off&&(to==='all'||to===v.id))m.got[v.id]=S.now;S.msgs.push(m)};
function addAmt(){const c=S.F.c;if(c.cur){if(c.amt>0)c.it[c.cur]=c.amt*UNIT[c.unit];else delete c.it[c.cur]}}
const A={...VA,nodest(){S.ship.dest=null},noop(){},view(v){S.view=v;try{history.replaceState(null,'','#'+v)}catch(e){}},reset(v,b){if(b.dataset.ok){try{localStorage.removeItem(KEY)}catch(e){}gpsStop();S={...fresh(),view:S.view};migrate();U.sel=U.pt=U.spt=U.dr=U.hs=null;U.ln=[];U.sheet='';U.pk=null;b.textContent='重設';delete b.dataset.ok;AM.fit();toast('已恢復初始狀態')}else{b.dataset.ok=1;b.textContent='確定重設？';setTimeout(()=>{b.textContent='重設';delete b.dataset.ok},3000)}},
page(p){S.page=p;U.dr=null;U.peek=false;U.play=false;U.back=0;U.ask='';$('pan').scrollTop=0},spec(s){S.spec=s},
pub(){const r=S.rules[S.spec];r.pub=pick(r);S.ver++;S.verT=S.now;log(`核可並發布${S.spec}適合度圖`);toast(`${S.spec}適合度圖已發布`)},undo(){const r=S.rules[S.spec];Object.assign(r,r.pub)},
ob(id){U.ob=U.ob===id?null:id;const o=CW.obs.find(x=>x.id===U.ob);if(o){AM.t=1;AM.c=o.lon;AM.a=o.lat;AM.draw()}$('pan').scrollTop=0},
stop(){const r=S.rules[S.spec];r.stop=!r.stop;S.ver++;log(`${r.stop?'停止':'恢復'}發布${S.spec}適合度圖`)},
tool(t){U.tool=t;U.ln=[];U.pt=null;U.four=t==='prof'?false:U.four},four(){U.four=!U.four;U.tool='val'},
peek(){U.peek=true;log('因維運需要檢視個別船位')},sel(id){U.sel=U.sel===id?null:id;const f=fleet(U.back).find(x=>x.id===id);if(U.sel&&f){AM.t=1;AM.c=f.lon;AM.a=f.lat;AM.draw()}},
play(){U.play=!U.play;if(U.play&&!U.back)U.back=24},to(id){S.F.m.to=id;S.page='msg'},
ok(id){by(id).st='ok';log(`核可${V(by(id).vid).name}漁獲回報`)},back(id){const h=by(id);h.st='back';post(h.vid,'一般',`${md(h.t)} 的漁獲回報已退回，請確認重量與位置後重新填報。`);log(`退回${V(h.vid).name}漁獲回報`)},
hs(id){U.hs=id;const h=by(id);AM.t=1;AM.c=h.lon;AM.a=h.lat;AM.draw()},
async csv(){const r=S.role==='res',t='漁船,時間,經度,緯度,漁法,時數,魚種,公斤,狀態\n'+shown().flatMap(h=>Object.entries(h.it).map(([s,k])=>[r?code(h.vid):V(h.vid).name,ymd(h.t)+(r?'':' '+hm(h.t)),h.lon.toFixed(r?2:4),h.lat.toFixed(r?2:4),h.gear,h.hours,s,Math.round(k),{ok:'已核',wait:'待審',back:'退回'}[h.st]].join())).join('\n');try{await navigator.clipboard.writeText(t);toast('CSV 已複製，可貼到 Excel')}catch(e){toast('瀏覽器不允許複製，請改用其他瀏覽器')}},
znew(){U.dr=[]},zundo(){U.dr.pop()},zcancel(){U.dr=null},zsave(){const z=S.F.z,a=day0(z.from),b=day0(z.to)+DAY-1;if(!z.name.trim())return toast('請填寫名稱');if(!(b>a))return toast('截止日須晚於生效日');S.zones.push({id:uid('z'),name:z.name.trim(),type:z.type,from:a,to:b,pts:U.dr});S.zv++;log(`新增${z.type}「${z.name.trim()}」`);U.dr=null;z.name='';if(S.ship.net==='off')toast('已儲存。漁船端離線，連線後補送。')},
zgo(id){const p=S.zones.find(z=>z.id===id).pts,x=p.map(q=>q[0]),y=p.map(q=>q[1]);AM.t=1;AM.fit([Math.min(...x)-.5,Math.min(...y)-.5,Math.max(...x)+.5,Math.max(...y)+.5])},zdel(id){if(U.ask!==id){U.ask=id;return}const z=S.zones.find(q=>q.id===id);S.zones=S.zones.filter(q=>q!==z);S.zv++;U.ask='';log(`撤銷${z.type}「${z.name}」`)},
bauto(){S.brief.text=autoBrief()},bpub(){post('all','一般',S.brief.text);S.brief.pub=S.now;log('發布漁海況速報');toast('速報已發布')},
send(){const m=S.F.m;if(!m.text.trim())return toast('請先輸入訊息');post(m.to,m.pri,m.text.trim());log(`發送訊息給${m.to==='all'?'全體漁船':V(m.to).name}`);m.text='';toast('訊息已發送')},
net(v){S.ship.net=v;if(v==='off')toast('已斷線。看圖、填報、航跡與警示仍可使用。')},sheet(k){U.ask='';U.sheet=U.sheet===k?'':k;if(U.sheet==='msg')shipRead();if(U.sheet==='down')sizes();$('sheet').scrollTop=0},
sb(v){U.sb=v},srange(v){S.ship.range=+v;U.pk=null;sizes()},sstep(v){S.ship.step=+v},dl(){startDl(false)},
csp(x){addAmt();const c=S.F.c;c.cur=x;c.amt=c.it[x]?+(c.it[x]/UNIT[c.unit]).toFixed(1):0},cu(u){const c=S.F.c;addAmt();c.unit=u;if(c.cur&&c.it[c.cur])c.amt=+(c.it[c.cur]/UNIT[u]).toFixed(1)},cs(v){const c=S.F.c;c.amt=Math.max(0,+c.amt+v*(c.unit==='箱'?1:10));addAmt()},
csave(){addAmt();const c=S.F.c,s=S.ship;if(!sum(c.it))return toast('請選魚種並填重量');if(window.PILOT&&!s.fix)return toast('尚未取得船位，請先到「本船」開始定位');const h={id:crypto.randomUUID(),vid:s.vid,t:S.now,lon:s.lon,lat:s.lat,gear:myV().gear,hours:+c.hours,sst:shipVal(s.lon,s.lat),it:c.it,st:'q'};s.q.push(h);s.mine.push({...h});S.F.c={it:{},cur:'',amt:0,unit:c.unit,hours:2};toast(s.net==='off'?'已存在平板，連線後上傳':'已儲存，上傳中')},
qdel(id){const s=S.ship;s.q=s.q.filter(h=>h.id!==id);s.mine=s.mine.filter(h=>h.id!==id)},
sx(){U.spt=null;U.sprof=false},sprof(){U.sprof=!U.sprof},head(){S.ship.dest=U.spt;S.ship.go=S.ship.gps==='sim';U.spt=null;U.sprof=false},run(){S.ship.go=!S.ship.go},mode(){S.ship.mode=S.ship.mode==='拖網'?'航行':'拖網';S.ship.go=true},
spot(){S.ship.spots.push({id:uid('s'),name:'漁場 '+(S.ship.spots.length+1),lon:U.spt[0],lat:U.spt[1]});U.spt=null;toast('已存入我的漁場')},goto(id){const p=S.ship.spots.find(q=>q.id===id);S.ship.dest=[p.lon,p.lat];S.ship.go=S.ship.gps==='sim';U.sheet=''},sdel(id){S.ship.spots=S.ship.spots.filter(q=>q.id!==id)},mute(k){U.mute=k;if(k.startsWith('msg'))shipRead(unread().filter(m=>'msg'+m.id===k))}};
const num=(v,d)=>v===''||isNaN(v)?d:+v,I={cur(v){U.cur=v==='0'?0:v;if(!U.cur&&U.base==='cur')U.base='sst'},cd(v){U.cd=+v},ch(v){U.ch=+v},scur(v){U.scur=v},sch(v){U.sch=+v;SM.draw()},s_wc(v){S.ship.wc=v;U.pk=null;sizes()},role(v){S.role=v;U.peek=false;U.hs=U.sel=null},base(v){U.base=v;if(v==='cur'&&!U.cur)U.cur='day'},sp(v){S.spec=v},lo(v){U.lo=Math.min(num(v,10),U.hi-1)},hi(v){U.hi=Math.max(num(v,28),U.lo+1)},iso(v){U.iso=+v},front(v){U.front=v},enh(v){U.enh=v},ea(v){U.ea=num(v,20)},eb(v){U.eb=num(v,22)},
r_lo(v){const r=S.rules[S.spec];r.lo=Math.min(num(v,r.lo),r.hi)},r_hi(v){const r=S.rules[S.spec];r.hi=Math.max(num(v,r.hi),r.lo)},r_wf(v){S.rules[S.spec].wf=+v},r_wc(v){S.rules[S.spec].wc=+v},r_cl(v){const r=S.rules[S.spec];r.cl=Math.max(.02,Math.min(num(v,r.cl),r.ch))},r_ch(v){const r=S.rules[S.spec];r.ch=Math.max(num(v,r.ch),r.cl)},r_km(v){S.rules[S.spec].km=+v},gear(v){U.gear=v},inview(v){U.inview=v},back(v){U.back=+v;U.play=false},
siso(v){U.siso=+v},sfront(v){U.sfront=v},ssp(v){U.ssp=v},aa(v){U.aa=v},wa(v){U.wa=v},wp(v){U.wp=v},tw_on(v){S.ship.tw.on=v},tw_lo(v){S.ship.tw.lo=num(v,20)},tw_hi(v){S.ship.tw.hi=num(v,23)},night(v){S.ship.night=v},snd(v){S.ship.snd=v},c_amt(v){S.F.c.amt=num(v,0);addAmt()},c_hours(v){S.F.c.hours=+v}};
const T={v_name:v=>S.F.v.name=v,v_no:v=>S.F.v.no=v,v_gear:v=>S.F.v.gear=v,a_code:v=>U.ac=v,g_iv:v=>S.ship.iv=+v,z_name:v=>S.F.z.name=v,z_type:v=>S.F.z.type=v,z_from:v=>S.F.z.from=v,z_to:v=>S.F.z.to=v,m_to:v=>Object.assign(S.F.m,{to:v,id:''}),m_pri:v=>Object.assign(S.F.m,{pri:v,id:''}),m_text:v=>Object.assign(S.F.m,{text:v,id:''}),b_text:v=>S.brief.text=v,c_amt:v=>{S.F.c.amt=num(v,0);addAmt()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;if(!AC&&window.AudioContext)try{AC=new AudioContext()}catch(x){}A[b.dataset.a]?.(b.dataset.v,b);all();save()});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.i;if(!k)return;if(T[k])T[k](t.value);if(t.type==='range'){$(k+'_o').textContent=t.value+t.dataset.u;I[k](t.value);AM.draw()}});
document.addEventListener('change',e=>{const t=e.target,k=t.dataset.i;if(!k)return;if(I[k]){I[k](t.type==='checkbox'?t.checked:t.value);if(document.activeElement===t&&t.tagName==='INPUT'&&t.type==='number')t.closest('#pan,#sheet')._h='';all()}save()});
addEventListener('pointerdown',()=>down=true,true);for(const k of['pointerup','pointercancel'])addEventListener(k,()=>setTimeout(()=>down=false,60),true);
addEventListener('pagehide',()=>S&&save());
addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(['admin','ship','both'].includes(v)){S.view=v;all()}});

(async()=>{try{await loadGrid();await loadCur()}catch(e){$('main').innerHTML='<p style="padding:24px">這個瀏覽器無法讀取圖資，請改用新版 Chrome、Edge 或 Safari。</p>';return}
  if(window.PILOT){pilotState();pilotStart()}else{try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}if(!S?.ship)S=fresh();migrate()}const v=location.hash.slice(1);if(['admin','ship','both'].includes(v))S.view=v;if(S.view==='both'&&innerWidth<1200)S.view='admin';
  AM=new SeaMap($('amap'),adminLayers,p=>{if(S.page==='map'){if(U.tool==='prof'){if(U.ln.length===2)U.ln=[];U.ln.push(p)}else U.pt=p}
    else if(S.page==='zone'&&U.dr)U.dr.push(p);else if(['mon','over'].includes(S.page)&&canSee()){const f=fleet(S.page==='mon'?U.back:0).map(s=>[Math.hypot(...AM.xy(s.lon,s.lat).map((v,i)=>v-AM.xy(...p)[i])),s.id]).sort((a,b)=>a[0]-b[0])[0];if(f[0]<28){U.sel=f[1];S.page='mon'}}
    else if(S.page==='wx'&&CW){const f=CW.obs.map(s=>[Math.hypot(...AM.xy(s.lon,s.lat).map((v,i)=>v-AM.xy(...p)[i])),s.id]).sort((a,b)=>a[0]-b[0])[0];if(f&&f[0]<24)U.ob=f[1]}
    else if(S.page==='cat'&&S.role==='ana'){const f=shown().map(s=>[Math.hypot(...AM.xy(s.lon,s.lat).map((v,i)=>v-AM.xy(...p)[i])),s.id]).sort((a,b)=>a[0]-b[0])[0];if(f&&f[0]<20)U.hs=f[1]}all()});
  SM=new SeaMap($('smap'),shipLayers,p=>{U.spt=p;drawShip()});const fit=SM.fit.bind(SM);SM.ship=1;$('smap').querySelectorAll('.zoom button')[3].remove();SM.fit=b=>fit(b||box([S.ship.lon-.35,S.ship.lat+.4],2.6));
  sync();all();if(S.ship.gps==='real')gpsStart();setInterval(tick,500)})();
