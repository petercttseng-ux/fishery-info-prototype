// 漁船管理（岸端）、平板綁定與 GPS 船位（漁船端）。原型為單機模擬，正式系統的啟用碼與綁定須由伺服器驗證。
const NAMEOK=/^[\p{L}\p{N}][\p{L}\p{N} \-（）()]{0,19}$/u,AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789',CODEDAYS=7;
const rand=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(v=>AB[v%AB.length]).join(''),newCode=()=>rand(4)+'-'+rand(4);
const myV=()=>window.PILOT?S.ship.me:V(S.ship.vid),onV=()=>S.ves.filter(v=>v.st==='on');
// 舊版存檔補上新欄位
function migrate(){S.ves||=VES.map(v=>({...v,st:'on',dev:'DEMO'+v.id[1],bt:S.now}));S.srvs||={v1:S.srv};delete S.srv;S.F.v||={id:'',name:'',no:'',gear:'拖網'};const s=S.ship;if(s.vid===undefined){s.vid='v1';s.dev='DEMO1'}s.gps||='sim';s.iv||=10;S.now=Math.max(S.now,Date.now())}

// ---- 管理端 ----
function vesPage(){const f=S.F.v,n=S.ves.filter(v=>v.st==='new').length;return`<h2>漁船管理</h2><p>${onV().length} 艘使用中${n?`，${n} 艘等待平板綁定`:''}</p>
${U.vf?`<div class="note"><div class="two">${inp('v_name','船名',f.name,'text','maxlength="20" autocomplete="off"')}${inp('v_no','漁船統一編號',f.no,'text','maxlength="20" autocomplete="off"')}${sel('v_gear','漁法',GEAR,f.gear)}</div><div class="row" style="margin-top:10px">${B('vsave',f.id?'儲存':'建檔並產生啟用碼','','go')}${B('vcancel','取消')}</div><small>${window.PILOT?'試辦期間請只用測試船名與測試編號。':'原型的資料只存在這個瀏覽器，請勿輸入真實個資。'}</small></div>`:`<div>${B('vnew','新增漁船','','go')}</div>`}
<div>${S.ves.map(v=>`<div class="item"><div class="row"><b>${esc(v.name)}</b><span class="dim">${esc(v.no)}，${esc(v.gear)}</span>${v.st==='on'?'<span class="tag g">使用中</span>':v.st==='new'?'<span class="tag w">待綁定</span>':'<span class="tag">已停用</span>'}</div>
${v.st==='on'?`<small>已綁定平板 ${esc(v.dev)}，${md(v.bt)}</small>`:''}
${v.code?v.exp>S.now?`<div class="row"><span>啟用碼</span><b style="font-size:22px;letter-spacing:.06em">${v.code}</b>${B('vcopy','複製',v.code)}<small>有效至 ${md(v.exp)}，使用一次後失效</small></div>`:'<p><span class="tag w">啟用碼已過期，請重新產生</span></p>':window.PILOT&&v.exp?`<small>啟用碼已發出，有效至 ${md(v.exp)}。若未抄下，請重新產生。</small>`:''}
<div class="row">${B('vcode',v.code?'重新產生啟用碼':v.st==='on'?'換平板':'產生啟用碼',v.id)}${B('vedit','修改資料',v.id)}${v.st==='on'?B('voff',U.ask===v.id?'確定停用？':'停用平板',v.id,'no'):''}${!v.bt&&v.st!=='on'?B('vdel',U.ask===v.id?'確定刪除？':'刪除',v.id,'no'):''}</div></div>`).join('')}</div>
<div class="note"><b>試用綁定</b><br>到漁船端開啟「本船」，按「解除綁定」，再輸入上面的啟用碼。</div><small>停用後，平板下次連線時會登出並清除本船資料。</small>`}
function issue(v){v.code=newCode();v.exp=S.now+CODEDAYS*DAY;if(v.st==='off')v.st='new'}

// ---- 漁船端：綁定 ----
function actPage(){return`<h2>綁定漁船</h2><p>${U.rev?'這台平板已被岸端停用。如需繼續使用，請向水試所索取新的啟用碼。':'請輸入水試所提供的啟用碼。綁定後不必每次登入。'}</p><label for="a_code">啟用碼<input id="a_code" data-i="a_code" placeholder="例如 ${window.PILOT?'ABCDE-23456':'ABCD-2345'}" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font-size:24px;text-align:center;letter-spacing:.08em"></label>${U.aerr?`<div class="warn" role="alert">${esc(U.aerr)}</div>`:''}<div class="big">${B('bind','綁定這台平板','','go','style="width:100%"')}</div><small>啟用碼由管理端「漁船管理」產生，首次綁定須連線。</small>`}
function release(revoked){const s=S.ship;gpsStop();Object.assign(s,{vid:null,token:'',me:null,dev:'',go:false,dest:null,gps:'sim',fix:null,track:[],tq:[],q:[],mine:[],msgs:[],zones:window.PILOT?[]:null,zv:0,spots:[],dl:null});U.rev=revoked;U.sheet='';U.spt=null;U.ac=U.aerr=''}
const fails=[];
function bind(){const s=S.ship;U.aerr='';if(s.net==='off'){U.aerr='目前離線，請先連線再綁定。';return}const now=Date.now();while(fails.length&&now-fails[0]>6e4)fails.shift();if(fails.length>=5){U.aerr='輸入錯誤次數過多，請一分鐘後再試。';return}
  const c=(U.ac||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^(.{4})/,'$1-'),v=c.length===9&&S.ves.find(x=>x.code===c);
  if(!v){fails.push(now);U.aerr='啟用碼不正確，請重新確認。';return}if(v.exp<S.now){U.aerr='啟用碼已過期，請向水試所索取新碼。';return}
  delete v.p;delete v.off;Object.assign(v,{st:'on',code:'',dev:rand(6),bt:S.now});Object.assign(s,{vid:v.id,dev:v.dev,mine:S.hauls.filter(h=>h.vid===v.id).map(h=>({...h})),msgs:S.msgs.filter(m=>m.got[v.id]).map(m=>m.id)});
  S.srvs[v.id]={lon:s.lon,lat:s.lat,hdg:s.hdg,spd:0,t:S.now,track:S.srvs[v.id]?.track||[]};S.log.unshift({t:S.now,who:'漁船端',what:`${v.name}完成平板綁定（${v.dev}）`});U.rev=false;U.ac='';U.sheet='own';toast(`已綁定${v.name}`)}

// ---- 漁船端：GPS ----
let watch=null,polling=0;
const gpsStop=()=>{if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;polling=0};
const ivMs=()=>(S.ship.net==='sat'?Math.max(60,S.ship.iv):S.ship.iv)*6e4;
function rec(force){const s=S.ship,l=s.track[s.track.length-1];if(!force&&l&&S.now-l.t<ivMs()-2000)return;const p={id:crypto.randomUUID(),src:'gps',lon:s.lon,lat:s.lat,t:S.now,hdg:s.hdg,spd:s.spd||0,acc:Math.round(s.fix.acc),fish:false};s.track.push(p);s.track=s.track.slice(-600);s.tq.push(p)}
function onFix(g){const s=S.ship,c=g.coords;if(!s.vid||s.gps!=='real')return;polling=0;const first=!s.fix,a=[s.lon,s.lat],b=[c.longitude,c.latitude];S.now=Date.now();
  s.hdg=c.heading!==null&&!isNaN(c.heading)?c.heading:!first&&nm(a,b)>.03?brg(a,b):s.hdg;s.spd=(c.speed||0)*1.94384;s.lon=b[0];s.lat=b[1];s.fix={acc:c.accuracy,t:S.now};U.gerr='';if(first&&SM){SM.t=1;SM.c=b[0];SM.a=b[1]}rec();drawShip()}
function onErr(e){polling=0;if(S.ship.gps!=='real')return;U.gerr=e.code===1?window.PILOT?'未允許定位。請在瀏覽器的網站設定允許使用位置，再按「開始定位」。':'這個網頁不能使用定位，或您未允許定位。claude.ai 上的原型一律會被擋下，請改在電腦開啟專案資料夾的「原型\\index.html」，或匯入航跡檔。':'目前收不到定位訊號，系統會繼續嘗試。';if(e.code===1){gpsStop();S.ship.gps='sim'}drawShip()}
const GO={enableHighAccuracy:true,timeout:30000,maximumAge:15000};
function gpsStart(){gpsStop();if(window.PILOT)wake.on();if(!navigator.geolocation)return onErr({code:1});watch=navigator.geolocation.watchPosition(onFix,onErr,GO)}
function gpsTick(){const s=S.ship,l=s.track[s.track.length-1];S.now=Date.now();if(watch!==null&&s.fix&&l&&s.gps==='real'&&S.now-l.t>=ivMs()&&(!polling||S.now-polling>35000)){polling=S.now;navigator.geolocation.getCurrentPosition(onFix,onErr,GO)}}
function setSrc(v){const s=S.ship;gpsStop();Object.assign(s,{gps:v,go:false,dest:null,fix:null,track:[],tq:window.PILOT?s.tq:[],spd:0});if(!window.PILOT)S.srvs[s.vid].track=[];U.gerr='';if(v==='sim'&&!window.PILOT){s.lon=120.12;s.lat=22.52;s.hdg=270}if(v==='real')gpsStart()}
// 航跡檔：GPX 或 NMEA 0183（RMC）
function parseTrack(txt){const o=[],ok=p=>Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&(p.lat||p.lon);
  if(/<gpx/i.test(txt)){const d=new DOMParser().parseFromString(txt,'text/xml');for(const e of d.getElementsByTagNameNS('*','trkpt')){const t=Date.parse(e.getElementsByTagNameNS('*','time')[0]?.textContent);o.push({lon:parseFloat(e.getAttribute('lon')),lat:parseFloat(e.getAttribute('lat')),t})}}
  else for(const l of txt.split(/\r?\n/)){const m=l.match(/\$(..RMC,[^*]*)(?:\*([0-9A-F]{2}))?/i);if(!m)continue;if(m[2]&&[...m[1]].reduce((a,c)=>a^c.charCodeAt(0),0)!==parseInt(m[2],16))continue;const f=m[1].split(',');if(f[2]!=='A')continue;
    const g=(v,h)=>{const n=parseFloat(v),d=Math.floor(n/100);return(d+(n-d*100)/60)*(/[SW]/.test(h)?-1:1)},T=f[1],D=f[9];o.push({lat:g(f[3],f[4]),lon:g(f[5],f[6]),spd:parseFloat(f[7])||0,t:Date.UTC(2000+ +D.slice(4,6),D.slice(2,4)-1,+D.slice(0,2),+T.slice(0,2),+T.slice(2,4),+T.slice(4,6))})}
  const q=o.filter(p=>ok(p)&&!isNaN(p.lat+p.lon));if(q.some(p=>isNaN(p.t)))q.forEach((p,i)=>p.t=i*6e4);q.sort((a,b)=>a.t-b.t);return q}
async function loadTrack(file){try{if(file.size>2e7)throw Error('檔案超過 20 MB，請分段匯入。');const a=parseTrack(await file.text());if(!a.length)throw Error('檔案中找不到船位。請使用 GPX 或 NMEA 0183（含 RMC 語句）檔案。');
    const k=Math.ceil(a.length/400),q=a.filter((p,i)=>i%k===0||i===a.length-1),s=S.ship;setSrc('file');const sh=S.now-a[a.length-1].t;
    q.forEach((p,i)=>{const b=q[i-1],h=b?(p.t-b.t)/H:0,d=b?nm([b.lon,b.lat],[p.lon,p.lat]):0;p.hdg=b&&d>.005?brg([b.lon,b.lat],[p.lon,p.lat]):b?b.hdg:0;p.spd??=h>0?d/h:0;p.fish=false;p.id=crypto.randomUUID();p.src='file'});for(const p of q)p.t+=sh;
    const e=q[q.length-1];Object.assign(s,{lon:e.lon,lat:e.lat,hdg:e.hdg,spd:e.spd,track:q,tq:window.PILOT?s.tq.concat(q):q.slice(),fix:{acc:0,t:e.t}});s.src={n:a.length,k:q.length};SM.t=1;SM.c=e.lon;SM.a=e.lat;U.gerr='';toast(`已匯入 ${a.length} 個船位`)}catch(e){U.gerr=e.message}all();save()}
function ownPage(){const s=S.ship,v=myV(),r=window.PILOT?{track:{length:s.sent},t:s.ok}:S.srvs[s.vid],f=s.fix,out=s.lon<G.w||s.lon>G.e||s.lat<G.s||s.lat>G.n;return`<div><b style="font-size:20px">${esc(v.name)}</b><br><small>${esc(v.no)}，${esc(v.gear)}${s.dev?`，平板 ${esc(s.dev)}`:''}</small></div>
<h3>船位來源</h3><div class="big sp3">${(window.PILOT?[['real','開始定位'],['sim','停止']]:[['sim','模擬'],['real','真實 GPS']]).map(x=>B('gps',x[1],x[0],s.gps===x[0]?'on':'')).join('')}</div>
${U.gerr?`<div class="warn" role="alert">${esc(U.gerr)}</div>`:''}
${s.gps==='real'?f?`<p>${pos([s.lon,s.lat])}<br>精度 ±${Math.round(f.acc)} 公尺，${md(f.t)}${f.acc>200?'<br><span class="tag w">精度較差，可能是網路定位</span>':''}</p>`:U.gerr?'':'<p>定位中，請允許瀏覽器使用位置。</p>':s.gps==='file'?`<p>已匯入 ${s.src.n} 個船位${s.src.n>s.src.k?`，取 ${s.src.k} 點顯示`:''}。時間已平移，最後一點視為現在。</p>`:''}
${out?'<p><span class="tag w">目前位置在圖資範圍外</span></p>':''}
<label for="g_file">${window.PILOT?'測試用：':''}匯入航跡檔（GPX 或 NMEA 0183）<input id="g_file" type="file" accept=".gpx,.nmea,.txt,.log"></label>
${s.gps==='real'?sel('g_iv','回報間隔',[[1,'每 1 分鐘（試用）'],[10,'每 10 分鐘'],[60,'每 60 分鐘']],s.iv)+'<small>使用衛星線路時，至少間隔 60 分鐘。</small>':''}
<h3>回報狀況</h3><p>岸端已收到 ${r.track.length} 個船位${s.tq.length?`，待傳 ${s.tq.length} 個`:''}${window.PILOT&&s.net==='off'?'<br><span class="tag w">目前離線，資料已存在平板</span>':''}<br><small>${r.t?'最後連線 '+md(r.t):'尚未連線'}</small></p>
<div>${B('unbind',U.ask==='ub'?'確定解除綁定？':'解除綁定','','no')}</div><small>解除後會清除平板上的本船資料。${window.PILOT?'定位時請保持這個頁面開啟，鎖定螢幕或切換程式後可能停止回報。':'原型不會把真實位置傳出這個瀏覽器。'}</small>`}

const VA={vnew(){S.F.v={id:'',name:'',no:'',gear:'拖網'};U.vf=true},vcancel(){U.vf=false},vedit(id){const v=V(id);S.F.v={id,name:v.name,no:v.no,gear:v.gear};U.vf=true;$('pan').scrollTop=0},
vsave(){const f=S.F.v,name=f.name.trim(),no=f.no.trim().toUpperCase();if(!NAMEOK.test(name))return toast('請填寫船名，只能用文字、數字、空格、連字號與括號');if(!NAMEOK.test(no))return toast('請填寫漁船統一編號');if(S.ves.some(v=>v.no===no&&v.id!==f.id))return toast('這個漁船統一編號已經建檔');
  if(f.id){Object.assign(V(f.id),{name,no,gear:f.gear});log(`修改${name}漁船資料`)}else{const v={id:uid('v'),name,no,gear:f.gear,st:'new'};issue(v);S.ves.unshift(v);log(`新增漁船${name}並產生啟用碼`);toast(`${name}已建檔`)}U.vf=false},
vcode(id){const v=V(id);issue(v);log(`產生${v.name}啟用碼`)},async vcopy(c){try{await navigator.clipboard.writeText(c);toast('啟用碼已複製')}catch(e){toast('瀏覽器不允許複製，請手動抄錄')}},
voff(id){if(U.ask!==id){U.ask=id;return}const v=V(id);v.st='off';v.code='';U.ask='';log(`停用${v.name}的平板`);toast(S.ship.vid===id&&S.ship.net==='off'?'已停用，平板連線後生效':'已停用')},
vdel(id){if(U.ask!==id){U.ask=id;return}const v=V(id);S.ves=S.ves.filter(x=>x!==v);U.ask='';log(`刪除漁船${v.name}`)},toves(){S.role='sys';S.page='ves'},
bind(){bind()},unbind(){const s=S.ship;if(U.ask!=='ub'){U.ask='ub';return}U.ask='';if(s.net==='off')return toast('離線時不能解除綁定，請先連線');const v=myV();v.st='new';v.dev='';S.log.unshift({t:S.now,who:'漁船端',what:`${v.name}解除平板綁定`});release(false)},gps(v){setSrc(v)}};
document.addEventListener('change',e=>{if(e.target.id==='g_file'&&e.target.files[0]){const f=e.target.files[0];e.target.blur();loadTrack(f)}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='a_code'){A.bind();all();save()}});
