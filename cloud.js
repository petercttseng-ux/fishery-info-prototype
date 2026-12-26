// 試辦版（pilot.html）：改由 Supabase 收發漁船、船位與漁獲。index.html 不載入這個檔案。
window.PILOT=true;document.documentElement.classList.add('pilot');
const CFG=window.CLOUD_CFG||{},READY=/^https?:\/\/\S+$/.test(CFG.url||'')&&!!CFG.key&&!/^sb_secret_/.test(CFG.key);
const MSG={BAD_CODE:'啟用碼不正確，請重新確認。',EXPIRED:'啟用碼已過期，請向水試所索取新碼。',REVOKED:'這台平板已被停用。',NOT_STAFF:'這個帳號沒有管理權限。',DUPLICATE:'這個漁船統一編號已經建檔',IN_USE:'這艘船已綁定過平板，只能停用，不能刪除',NO_TARGET:'沒有可收件的漁船，請先完成平板綁定。',BAD_MSG:'訊息內容須為 1 至 1000 字。',BAD_RULE:'適合度參數不正確，請檢查上下限。',NET:'連線失敗，請檢查網路後再試。'};
const why=e=>MSG[e.message]||(/Could not find the function/.test(e.message)?'雲端資料庫尚未更新，請到 Supabase 重新執行 schema.sql。':'')||'雲端服務回應錯誤：'+e.message;
let SES=null;try{SES=JSON.parse(sessionStorage.getItem('fishery-staff'))}catch(e){}
const setSes=s=>{SES=s;try{s?sessionStorage.setItem('fishery-staff',JSON.stringify(s)):sessionStorage.removeItem('fishery-staff')}catch(e){}};
async function api(path,body,bearer){let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);
  try{r=await fetch(CFG.url.replace(/\/+$/,'')+path,{method:'POST',signal:c.signal,cache:'no-store',headers:{apikey:CFG.key,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:CFG.key.startsWith('eyJ')?{Authorization:'Bearer '+CFG.key}:{})},body:JSON.stringify(body)});const x=await r.text(),j=x?JSON.parse(x):null;
    if(!r.ok){const e=Error(j?.message||j?.msg||j?.error_description||String(r.status));e.status=r.status;throw e}return j}
  catch(e){if(e.status)throw e;throw Error('NET')}finally{clearTimeout(t)}}
async function token(kind,body){const j=await api('/auth/v1/token?grant_type='+kind,body);setSes({a:j.access_token,r:j.refresh_token,x:Date.now()+j.expires_in*1000,e:j.user?.email||SES?.e||''})}
let refreshing=null;const refresh=()=>refreshing||=token('refresh_token',{refresh_token:SES.r}).finally(()=>refreshing=null);
async function staff(fn,body={}){if(!SES)throw Error('請先登入');try{if(SES.x-Date.now()<60000)await refresh();
    try{return await api('/rest/v1/rpc/'+fn,body,SES.a)}catch(e){if(e.status!==401)throw e;await refresh();return await api('/rest/v1/rpc/'+fn,body,SES.a)}}
  catch(e){if(e.status===401||e.message==='NOT_STAFF'||/refresh token/i.test(e.message))signOut(why(e));throw e}}

// ---- 狀態：管理端資料只留在記憶體，不寫入瀏覽器 ----
function pilotState(){let o=null;try{o=JSON.parse(localStorage.getItem(KEY))}catch(e){}const f=fresh();Object.assign(f,{ves:[],srvs:{},hauls:[],zones:[],msgs:[],log:[],role:'ana',page:'over'});for(const s of SP)Object.assign(f.rules[s],{stop:false,pub:null});
  Object.assign(f.ship,{vid:null,me:null,token:'',dev:'',gps:'sim',iv:10,mine:[],msgs:[],zones:[],spots:[],inbox:[],rd:[],mv:0,sent:0,ok:0});if(o?.ship){Object.assign(f.ship,o.ship,{fix:null,dl:null,go:false});f.view=o.view||f.view}
  f.F.v={id:'',name:'',no:'',gear:'拖網'};ROLE.ana=['管理人員',['over','ves','mon','cat','prod','msg','map','wx','log']];S=f}
const pilotSave=()=>{try{localStorage.setItem(KEY,JSON.stringify({ship:{...S.ship,dl:null},view:S.view}))}catch(e){}};

// ---- 漁船端上傳 ----
let shipBusy=false,wait1=0,fail=0,one=false;
const wake={l:null,async on(){try{if(!this.l&&navigator.wakeLock)(this.l=await navigator.wakeLock.request('screen')).addEventListener('release',()=>this.l=null)}catch(e){}}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S?.ship.gps==='real')wake.on()});
addEventListener('online',()=>wait1=0);
async function pilotShip(){const s=S.ship,tk=s.token,now=Date.now();if(!READY||!s.vid||shipBusy||now<wait1||!(s.tq.length||s.q.length||now-(s.ok||0)>30000||s.rd.length&&s.net!=='off'))return;
  shipBusy=true;const P=s.tq.slice(0,one?1:200),Q=one&&P.length?[]:s.q.slice(0,one?1:50);
  try{const r=await api('/rest/v1/rpc/fis_report',{p_token:tk,p_positions:P.map(p=>({id:p.id,t:p.t,lon:p.lon,lat:p.lat,spd:p.spd,hdg:p.hdg,acc:p.acc??null,src:p.src})),p_hauls:Q.map(h=>({id:h.id,t:h.t,lon:h.lon,lat:h.lat,gear:h.gear,hours:h.hours,sst:h.sst,it:h.it}))});
    if(s.token!==tk)return;const a=new Set(P.map(p=>p.id)),b=new Set(Q.map(h=>h.id));s.tq=s.tq.filter(p=>!a.has(p.id));s.q=s.q.filter(h=>!b.has(h.id));s.sent+=P.length;s.ok=Date.now();s.net='4g';fail=0;one=false;s.me={name:r.name,no:r.no,gear:r.gear};
    if(r.rules&&JSON.stringify(r.rules)!==JSON.stringify(s.rules)){s.rules=r.rules;if(s.pack)s.pack.rules={...r.rules};drawShip()}
    if(r.msgv&&r.msgv!==s.mv||s.rd.length)try{const rd=s.rd.slice(0,200),m=await api('/rest/v1/rpc/fis_inbox',{p_token:tk,p_read:rd});if(s.token!==tk)return;const old=new Set(s.inbox.map(x=>x.id));s.rd=s.rd.filter(x=>!rd.includes(x));s.inbox=m.map(x=>({...x,read:x.read||s.rd.includes(x.id)}));s.mv=r.msgv;
      if(m.some(x=>!old.has(x.id)&&!x.read)){toast('收到水試所訊息');beep(660);if(U.sheet==='msg'&&S.view!=='admin')shipRead()}drawShip()}catch(e){if(e.message==='REVOKED'||!e.status)throw e;wait1=Date.now()+30000}
    for(const h of s.mine)h.st=r.hauls[h.id]||h.st;if(Q.length)toast(`${Q.length} 筆漁獲已上傳岸端`);if(s.tq.length||s.q.length)wait1=0}
  catch(e){if(s.token!==tk)return;if(e.message==='REVOKED'){release(true);toast('這台平板已被岸端停用');all();return}
    if(e.status===400){if(one){if(P.length)s.tq=s.tq.slice(1);else{const h=s.q.shift();const m=s.mine.find(x=>x.id===h.id);if(m)m.st='bad';toast('有一筆漁獲被岸端拒收，請重新填報')}}one=!one||s.tq.length+s.q.length>0;wait1=now+500}
    else{s.net='off';fail++;wait1=now+Math.min(60000,5000*2**Math.min(fail-1,4))}}
  finally{shipBusy=false;pilotSave()}}

// ---- 管理端即時同步 ----
let MV='',sending=false,since=0,adminBusy=false,next=0,lastOk=0;const POS=new Map,HAUL=new Map,CODES={};
function signOut(msg){setSes(null);since=0;MV='';POS.clear();HAUL.clear();for(const k in CODES)delete CODES[k];if(S)Object.assign(S,{ves:[],srvs:{},hauls:[],log:[],msgs:[]});if($('login')){$('l_err').textContent=msg||'';$('login').hidden=false}}
async function pilotAdmin(force){if(!READY||!SES||adminBusy||(!force&&(Date.now()<next||S.view==='ship'||document.hidden)))return;adminBusy=true;next=Date.now()+5000;const me=SES;
  try{const r=await staff('fis_sync',{p_since:since});if(!SES||SES.e!==me.e)return;const first=!since;since=r.now;U.oldsql=!r.rules;U.oldmsg=r.msgv===undefined;
    if(!U.oldmsg&&r.msgv!==MV){const m=await staff('fis_messages');if(!SES||SES.e!==me.e)return;MV=r.msgv;S.msgs=m.map(x=>({...x,n:x.r.length,got:Object.fromEntries(x.r.filter(q=>q.got).map(q=>[q.name,q.got])),read:Object.fromEntries(x.r.filter(q=>q.read).map(q=>[q.name,q.read])),un:x.r.filter(q=>!q.read).map(q=>q.name)}))}if(r.rules)for(const s of SP){const p=r.rules[s],q=S.rules[s];if(first&&p)Object.assign(q,p);q.pub=p?pick(p):null}lastOk=Date.now();let n=0;
    for(const p of r.positions)POS.set(p.id,p);for(const[k,p]of POS)if(p.t<Date.now()-25*H)POS.delete(k);for(const h of r.hauls){if(!HAUL.has(h.id))n++;HAUL.set(h.id,h)}
    const T={};for(const p of POS.values())(T[p.vid]||=[]).push(p);S.srvs={};
    S.ves=r.vessels.map(v=>{if(!v.exp)delete CODES[v.id];if(v.last)S.srvs[v.id]={...v.last,track:(T[v.id]||[]).sort((a,b)=>a.t-b.t)};return{id:v.id,name:v.name,no:v.no,gear:v.gear,st:v.st,dev:v.dev,bt:v.bt,exp:v.exp,code:CODES[v.id]||''}});
    S.hauls=[...HAUL.values()].filter(h=>S.ves.some(v=>v.id===h.vid));S.log=r.log;if(n&&!first)toast(`收到 ${n} 筆漁獲回報`);
    const a=document.activeElement;if(!down&&!($('pan').contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)))drawAdmin()}
  catch(e){}finally{adminBusy=false}}
function pilotSync(){const s=S.ship;if(s.vid){if(CW)s.wx=CW.issue;pilotShip();if(!s.dl&&s.net!=='off'&&(!s.pack||flowOld(s)||nm([s.lon,s.lat],s.pack.c)>s.pack.range*15))startDl(true)}pilotAdmin();
  $('login').hidden=!!SES;$('cst').textContent=!READY?'尚未連接雲端':S.view==='ship'||!SES?'':lastOk?Date.now()-lastOk<20000?`即時更新中，${hm(lastOk)}`:`連線中斷，最後更新 ${hm(lastOk)}`:'連線中';$('out').hidden=!SES}
const act=async f=>{try{await f();await pilotAdmin(true)}catch(e){toast(why(e))}all()};
const PA={toves(){S.page='ves'},send(){const m=S.F.m,t=m.text.trim();if(!t)return toast('請先輸入訊息');if(sending)return;const to=m.to,v=S.ves.find(x=>x.id===to);if(to!=='all'&&v?.st!=='on')return toast('這艘船目前沒有綁定平板，請重新選擇收件對象');if(m.pri==='緊急'&&U.ask!=='send'){U.ask='send';return}U.ask='';sending=true;m.id||=crypto.randomUUID();act(async()=>{try{const n=await staff('fis_msg_send',{p_id:m.id,p_vessel:to==='all'?null:to,p_pri:m.pri,p_text:t});m.id='';m.text='';m.pri='一般';$('pan')._h='';toast(`訊息已發送給 ${n} 艘漁船`)}finally{sending=false}})},reset(){},
  vsave(){const f=S.F.v,name=f.name.trim(),no=f.no.trim().toUpperCase();if(!NAMEOK.test(name))return toast('請填寫船名，只能用文字、數字、空格、連字號與括號');if(!NAMEOK.test(no))return toast('請填寫漁船統一編號');
    act(async()=>{const c=await staff('fis_vessel_save',{p_id:f.id||null,p_name:name,p_no:no,p_gear:f.gear});U.vf=false;while(adminBusy)await new Promise(r=>setTimeout(r,50));await pilotAdmin(true);if(c){const v=S.ves.find(x=>x.no===no);if(v)CODES[v.id]=c;toast(`${name}已建檔`)}})},
  vcode(id){act(async()=>{CODES[id]=await staff('fis_vessel_code',{p_id:id})})},
  voff(id){if(U.ask!==id){U.ask=id;return}U.ask='';act(async()=>{await staff('fis_vessel_off',{p_id:id});toast('已停用，平板下次連線時登出')})},
  vdel(id){if(U.ask!==id){U.ask=id;return}U.ask='';act(()=>staff('fis_vessel_del',{p_id:id}))},
  ok(id){act(()=>staff('fis_haul_review',{p_id:id,p_status:'ok'}))},back(id){act(()=>staff('fis_haul_review',{p_id:id,p_status:'back'}))},
  pub(){const s=S.spec;act(async()=>{await staff('fis_rule_save',{p_species:s,p_rule:pick(S.rules[s])});toast(`${s}適合度圖已發布，漁船約 1 分鐘內收到`)})},stop(){const s=S.spec;act(async()=>{await staff('fis_rule_save',{p_species:s,p_rule:null});toast(`${s}適合度圖已停止發布`)})},
  bind(){pilotBind()},signout(){signOut('')},
  unbind(){const s=S.ship;if(U.ask!=='ub'){U.ask='ub';return}U.ask='';if(s.q.length||s.tq.length)return toast('還有資料未上傳，請連線並等待上傳完成');act(async()=>{await api('/rest/v1/rpc/fis_release',{p_token:s.token});release(false)})}};
async function pilotBind(){U.aerr='';if(!READY){U.aerr='系統尚未連接雲端，暫時無法綁定。';return}
  try{const r=await api('/rest/v1/rpc/fis_enroll',{p_code:U.ac||''}),s=S.ship;Object.assign(s,{vid:r.id,token:r.token,me:{name:r.name,no:r.no,gear:r.gear},dev:'',sent:0,ok:0,net:'4g'});U.rev=false;U.ac='';U.sheet='own';toast(`已綁定${r.name}`);setSrc('real')}catch(e){U.aerr=why(e)}all();save()}
function pilotStart(){Object.assign(A,PA);const base=PG.over;PG.over=()=>{const f=fleet(),w=waiting().length,on=f.filter(x=>!x.off).length,k=S.hauls.filter(h=>h.t>=day0(ymd(S.now))).reduce((a,h)=>a+sum(h.it),0);return base().replace(/<div class="fig">[\s\S]*?<\/div>/,`<div class="fig">${B('page',`<b>${on} / ${S.ves.length}</b>漁船連線`,'mon')}${B('page',`<b>${w}</b>漁獲回報待審`,'cat')}${B('page',`<b>${kg(k)}</b>今日漁獲回報`,'cat')}${B('page',`<b>${S.ves.filter(v=>v.st==='new').length}</b>漁船待綁定`,'ves')}</div>`)};
  $('admin').style.position='relative';$('admin').insertAdjacentHTML('beforeend',`<div id="login"><form><h2>管理端登入</h2>${READY?'':'<div class="warn">尚未設定雲端連線。請依說明填寫 config.js。</div>'}<label for="l_mail">電子郵件<input id="l_mail" type="email" autocomplete="username" required></label><label for="l_pw">密碼<input id="l_pw" type="password" autocomplete="current-password" required></label><div id="l_err" role="alert" style="color:var(--mag)"></div><button class="go" ${READY?'':'disabled'}>登入</button><small>帳號由系統管理者建立。漁船請改用上方的「漁船端」。</small></form></div>`);
  $('login').querySelector('form').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('l_err').textContent='';try{await token('password',{email:$('l_mail').value.trim(),password:$('l_pw').value});$('l_pw').value='';since=0;MV='';await pilotAdmin(true)}catch(x){$('l_err').textContent=x.status===400?'帳號或密碼不正確。':why(x)}b.disabled=false;all()};
  if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})}
