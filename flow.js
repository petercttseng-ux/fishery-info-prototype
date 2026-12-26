// 海流：資料由 cur.js 提供（Copernicus Marine 分析與預報），兩端共用。day 為日平均（不含潮流），tide 為含潮流與波浪漂流的瞬時值
const CU=window.CUR||null,CF={},KN=1.9438,FD=['北','北北東','東北','東北東','東','東南東','東南','南南東','南','南南西','西南','西南西','西','西北西','西北','北北西'];
async function loadCur(){if(CU)try{for(const k of['day','tide'])CF[k]=new Int8Array(undiff(await inflate(CU[k].b),CU.nx).buffer)}catch(e){}}
const fT=(m,i)=>CU[m].t[i]*1000;
// 找出時間 t 對應的時段；超出資料範圍傳回 null
function flowAt(m,t){if(!CF[m])return null;const n=CU[m].t.length;let b=-1;for(let i=0;i<n;i++)if(m==='day'?fT(m,i)<=t&&t<fT(m,i)+864e5:b<0||Math.abs(fT(m,i)-t)<Math.abs(fT(m,b)-t))b=i;
  return b<0||m==='tide'&&Math.abs(fT(m,b)-t)>91*6e4?null:{m,i:b,t:fT(m,b)}}
// 內插某點流速（節）與流向（度，水流去的方向）
function curAt(lon,lat,c){if(!c)return null;const x=(lon-CU.w)/CU.d,y=(CU.n-lat)/CU.d,x0=Math.floor(x),y0=Math.floor(y),nx=CU.nx,ny=CU.ny;if(x<0||y<0||x>nx-1||y>ny-1)return null;
  const a=CF[c.m],o=c.i*2*nx*ny;let u=0,v=0,w=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++){const k=Math.min(ny-1,y0+j)*nx+Math.min(nx-1,x0+i),f=(i?x-x0:1-x+x0)*(j?y-y0:1-y+y0);if(f<=0||a[o+k]===-128)continue;u+=f*a[o+k];v+=f*a[o+nx*ny+k];w+=f}
  if(w<.5)return null;const q=CU.q*KN/w;u*=q;v*=q;return{kn:Math.hypot(u,v),dir:(Math.atan2(u,v)*180/Math.PI+360)%360}}
const flowTxt=r=>!r?'無海流資料':r.kn<.1?'海流微弱':`海流 <b>${r.kn.toFixed(1)} 節</b>，流向${FD[Math.round(r.dir/22.5)%16]}`;
const flowName=c=>c.m==='day'?`日平均，${md(c.t).split(' ')[0]}`:`含潮流，${md(c.t)}`;
function flowDraw(M,g,c){const st=[1/12,1/6,.25,.5,1,2].find(s=>s*M.k*.914>=36)||2,sp=st*M.k*.914,A=M.ll(0,0),B=M.ll(M.W,M.H),P=[];
  for(let a=Math.ceil(B[1]/st)*st;a<=A[1];a+=st)for(let l=Math.ceil(A[0]/st)*st;l<=B[0];l+=st){if(isLand(l,a))continue;const r=curAt(l,a,c);if(!r||r.kn<.1)continue;const n=Math.min(sp*1.05,7+r.kn*12)/2,s=Math.sin(rad(r.dir)),q=-Math.cos(rad(r.dir)),[x,y]=M.xy(l,a),h=Math.min(7,3+n*.35);P.push([x-s*n,y-q*n,x+s*n,y+q*n,s,q,h])}
  for(const[k,w]of[['#ffffffd0',4],['#1b1464',1.7]]){g.strokeStyle=k;g.lineWidth=w;g.beginPath();for(const[x,y,X,Y,s,q,h]of P){g.moveTo(x,y);g.lineTo(X,Y);g.moveTo(X-(s*.85-q*.55)*h,Y-(q*.85+s*.55)*h);g.lineTo(X,Y);g.lineTo(X-(s*.85+q*.55)*h,Y-(q*.85-s*.55)*h)}g.stroke()}}

// 管理端：U.cur 為 0、day、tide；U.cd 日期；U.ch 幾小時後
const flowSel=()=>!CU||!U.cur?null:U.cur==='day'?flowAt('day',U.cd&&CU.day.t.includes(U.cd)?U.cd*1000:S.now):flowAt('tide',S.now+U.ch*36e5);
const flowEnd=(m='tide')=>fT(m,CU[m].t.length-1)+(m==='day'?864e5:0);
function flowPanel(){if(!CU)return'';const d=CU.day.t.filter(t=>t*1000+2*864e5>S.now);return`${sel('cur','海流箭頭',[[0,'不顯示'],['day','日平均（不含潮流）'],['tide','含潮流，每 3 小時']],U.cur)}${U.cur==='day'&&d.length?sel('cd','海流日期',d.map(t=>[t,md(t*1000).split(' ')[0]+(t*1000<=S.now&&S.now<t*1000+864e5?'（今日）':'')]),U.cd||d.find(t=>t*1000+864e5>S.now)):''}${U.cur==='tide'?rg('ch','海流時間：',U.ch,0,72,3,' 小時後'):''}${U.cur&&!flowSel()?'<p><span class="tag w">此時段沒有海流資料，請更新或改選時間</span></p>':''}`}
// 漁船端：圖資須含海流，且只能看下載後 24 小時內的時段
function shipFlow(h=U.sch){const p=S.ship.pack;if(!CU||!p?.cur)return null;const c=flowAt('tide',S.now+h*36e5);return c&&c.t<=p.t+25.5*36e5?c:null}
const flowOld=s=>!!CU&&(s.pack.cur===undefined||s.pack.cur&&S.now-s.pack.t>6*36e5);
function flowPack(b){const c=flowAt('tide',S.now);if(!c)return[];const o=[],n=CU.nx,z=n*CU.ny,a=CF.tide,x0=Math.max(0,Math.round((b[0]-CU.w)/CU.d)),x1=Math.min(n-1,Math.round((b[2]-CU.w)/CU.d)),y0=Math.max(0,Math.round((CU.n-b[3])/CU.d)),y1=Math.min(CU.ny-1,Math.round((CU.n-b[1])/CU.d));
  for(let k=c.i*2;k<Math.min(CU.tide.t.length,c.i+9)*2;k++)for(let y=y0;y<=y1;y++){let p=0;for(let x=x0;x<=x1;x++){const v=a[k*z+y*n+x];o.push(v-p);p=v}}return o}
function flowShip(){const s=S.ship;if(!CU)return'';const r=[];for(let h=0;h<=24;h+=3){const c=shipFlow(h);if(c)r.push([c.t,curAt(s.lon,s.lat,c)])}
  return`<div><h3>本船位置海流</h3>${r.some(q=>q[1])?`<table><tr><th>時間</th><th>流速</th><th>流向</th></tr>${r.map(([t,q])=>`<tr><td>${md(t)}</td><td>${q?q.kn.toFixed(1)+' 節':'無資料'}</td><td>${q&&q.kn>=.1?FD[Math.round(q.dir/22.5)%16]:''}</td></tr>`).join('')}</table>`:'<p class="dim">沒有可用的海流預報，請下載含海流的圖資。</p>'}<small>模式預報，含潮流。近岸與港口附近誤差較大，流向為水流去的方向。</small></div>`}
function flowBrief(){const c=CU&&flowAt('day',S.now);if(!c)return'';return`\n\n六、海流（日平均 ${flowName(c).slice(4)}，不含潮流）\n${[['臺灣海峽北部',119.8,24.7,121,25.8],['臺灣海峽南部',118,22.2,120,23.3],['東部海域',121.8,22.5,123,24.5]].map(([n,w,s,e,t])=>{let m={kn:0},a=0,k=0;for(let y=s;y<=t;y+=.1)for(let x=w;x<=e;x+=.1){if(isLand(x,y))continue;const r=curAt(x,y,c);if(!r)continue;a+=r.kn;k++;if(r.kn>m.kn)m=r}return k?`${n}：平均 ${(a/k).toFixed(1)} 節，最大 ${m.kn.toFixed(1)} 節，流向${FD[Math.round(m.dir/22.5)%16]}。`:`${n}：無資料。`}).join('\n')}`}
