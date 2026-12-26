// 圖資解碼、分析計算與海圖元件（管理端與漁船端共用）
const G=window.GRID,NX=G.nx,NY=G.ny,DX=(G.e-G.w)/(NX-1),DY=(G.n-G.s)/(NY-1),NOW0=Date.now();
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const SX=NX>>2,SY=NY>>2,M=G.meta;let SST,OBS,CHL,FRONT,DIST,FSEG=[];
async function inflate(b64){
  const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
const undiff=(a,w)=>{for(let i=0;i<a.length;i++)if(i%w)a[i]=(a[i]+a[i-1])&255;return a};
const bits=u=>{const o=new Uint8Array(NX*NY);for(let i=0;i<o.length;i++)o[i]=u[i>>3]>>(7-(i&7))&1;return o};
async function loadGrid(){
  const[a,b,c,d,e]=await Promise.all([G.sst,G.obs,G.front,G.dist,G.chl].map(inflate));
  SST=undiff(a,NX);OBS=undiff(b,NX);CHL=undiff(e,SX);FRONT=bits(c);DIST=d;
  for(let y=0;y<NY-1;y++)for(let x=1;x<NX-1;x++){const i=y*NX+x;if(!FRONT[i])continue;
    const r=FRONT[i+1],n=FRONT[i+NX];if(r)FSEG.push([x,y,x+1,y]);if(n)FSEG.push([x,y,x,y+1]);
    if(FRONT[i+NX+1]&&!r&&!n)FSEG.push([x,y,x+1,y+1]);if(FRONT[i+NX-1]&&!n&&!FRONT[i-1])FSEG.push([x,y,x-1,y+1])}
}
const lonX=l=>(l-G.w)/DX,latY=l=>(G.n-l)/DY;
function sstAt(lon,lat,step=1){const x=Math.round(lonX(lon)/step)*step,y=Math.round(latY(lat)/step)*step;if(x<0||y<0||x>=NX||y>=NY)return null;const v=SST[y*NX+x];return v===255?null:2+v/8}
const chlAt=(lon,lat)=>{const x=Math.round(lonX(lon)/4),y=Math.round(latY(lat)/4);if(x<0||y<0||x>=SX||y>=SY)return null;const v=CHL[y*SX+x];return v===255?null:10**(v/70-2)};
const isLand=(lon,lat)=>{const x=Math.round(lonX(lon)),y=Math.round(latY(lat));return x>=0&&y>=0&&x<NX&&y<NY&&SST[y*NX+x]===255};
const rad=d=>d*Math.PI/180;
function nm(a,b){const p=rad(b[1]-a[1]),l=rad(b[0]-a[0]),h=Math.sin(p/2)**2+Math.cos(rad(a[1]))*Math.cos(rad(b[1]))*Math.sin(l/2)**2;return 6880.1*Math.asin(Math.sqrt(h))}
function brg(a,b){const l=rad(b[0]-a[0]),y=Math.sin(l)*Math.cos(rad(b[1])),x=Math.cos(rad(a[1]))*Math.sin(rad(b[1]))-Math.sin(rad(a[1]))*Math.cos(rad(b[1]))*Math.cos(l);return(Math.atan2(y,x)*180/Math.PI+360)%360}
function inPoly(p,q){let r=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r}return r}
function polyNm(p,q){const k=Math.cos(rad(p[1]));let m=1e9;for(let i=0,j=q.length-1;i<q.length;j=i++){const ax=(q[j][0]-p[0])*k,ay=q[j][1]-p[1],bx=(q[i][0]-p[0])*k,by=q[i][1]-p[1],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/((dx*dx+dy*dy)||1)));m=Math.min(m,Math.hypot(ax+t*dx,ay+t*dy)*60)}return m}
const dm=(v,p,n)=>{let t=Math.round(Math.abs(v)*600);return Math.floor(t/600)+'°'+(t%600/10).toFixed(1).padStart(4,'0')+"'"+(v>=0?p:n)},pos=p=>dm(p[1],'N','S')+' '+dm(p[0],'E','W');

// 漁場適合度（規則法）：水溫梯形隸屬度，乘上鋒面距離與水色的加權；生效中的禁漁區歸零
const sfCache=new Map();
function suit(rule,zones){
  const key=JSON.stringify([rule,zones.map(z=>z.pts)]);if(sfCache.has(key))return sfCache.get(key);
  const o=new Float32Array(SX*SY);let area=0,sea=0;
  for(let y=0;y<SY;y++)for(let x=0;x<SX;x++){const v=SST[y*4*NX+x*4],i=y*SX+x;if(v===255){o[i]=-1;continue}
    const t=2+v/8,d=t<rule.lo?rule.lo-t:t>rule.hi?t-rule.hi:0,a=Math.max(0,1-d/1.5),f=Math.exp(-DIST[i]/rule.km),w=rule.wf/100,wc=Math.min(rule.wc/100,1-w),c0=CHL[i]===255?0:CHL[i]/70-2,lc=Math.log10(rule.cl),hc=Math.log10(rule.ch),h=Math.max(0,1-Math.max(lc-c0,c0-hc,0)/.4);
    let s=a*(1-w-wc+w*f+wc*h);const p=[G.w+x*4*DX,G.n-y*4*DY];if(zones.some(z=>inPoly(p,z.pts)))s=0;o[i]=s;
    const c=Math.cos(rad(p[1]))*4*DX*111.3*4*DY*110.9;sea+=c;if(s>=.7)area+=c}
  const r={f:o,area,sea};if(sfCache.size>30)sfCache.clear();sfCache.set(key,r);return r}

const RAMP=[[34,57,138],[52,124,186],[122,197,200],[238,229,163],[242,164,88],[196,58,44]],SR=[[236,243,244],[150,205,200],[40,140,135],[5,72,82]],VR=[[240,244,250],[150,196,222],[96,130,200],[120,60,160],[170,20,90]],CR=[[38,34,98],[30,92,150],[40,160,150],[160,205,90],[250,230,90]];
const ramp=(R,t)=>{t=Math.max(0,Math.min(.9999,t))*(R.length-1);const i=t|0,f=t-i;return R[i].map((c,k)=>c+(R[i+1][k]-c)*f)};
const css=R=>'linear-gradient(90deg,'+R.map(c=>`rgb(${c})`).join()+')';
const rc=new Map(),stp=L=>L.base==='suit'||L.base==='chl'||L.base==='cur'?4:L.step||1;
function raster(L){
  const st=stp(L),key=JSON.stringify([L.base,L.lo,L.hi,st,L.enh,L.base==='cur'&&L.cur&&[L.cur.m,L.cur.i],L.base==='suit'&&[L.rule,L.ban.map(z=>z.pts)]]);
  if(rc.has(key))return rc.get(key);
  const w=Math.ceil(NX/st),h=Math.ceil(NY/st),c=document.createElement('canvas');c.width=w;c.height=h;const x2=c.getContext('2d'),im=x2.createImageData(w,h),d=im.data,S=L.base==='suit'&&suit(L.rule,L.ban).f;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*st*NX+x*st,j=(y*w+x)*4,v=(L.base==='obs'?OBS:SST)[i];let q;
    if(S){const s=S[y*w+x];if(s<0)continue;q=ramp(SR,s)}
    else if(L.base==='cur'){if(SST[i]===255)continue;const r=curAt(G.w+x*st*DX,G.n-y*st*DY,L.cur);if(!r)continue;q=ramp(VR,r.kn/4)}
    else if(L.base==='chl'){const h=CHL[y*w+x];if(h===255)continue;q=ramp(CR,(h/70-2+1.3)/2.3)}
    else{if(v>=254)continue;const t=2+v/8;q=ramp(RAMP,(t-L.lo)/(L.hi-L.lo));if(L.enh&&(t<L.enh[0]||t>L.enh[1])){const g=(q[0]+q[1]+q[2])/3*.25+185;q=[g,g,g]}}
    d[j]=q[0];d[j+1]=q[1];d[j+2]=q[2];d[j+3]=255}
  x2.putImageData(im,0,0);if(rc.size>24)rc.clear();rc.set(key,c);return c}

const isoC=new Map();
function iso(step){ // marching squares，4 格取樣
  if(isoC.has(step))return isoC.get(step);const o=[],v=(x,y)=>{let s=0,n=0;for(let b=-2;b<=2;b+=2)for(let a=-2;a<=2;a+=2){const X=x*4+a,Y=y*4+b;if(X<0||Y<0||X>=NX||Y>=NY)continue;const k=SST[Y*NX+X];if(k===255)return null;s+=k;n++}return 2+s/n/8},F=[];
  for(let y=0;y<SY;y++)for(let x=0;x<SX;x++)F.push(v(x,y));
  for(let y=0;y<SY-1;y++)for(let x=0;x<SX-1;x++){const i=y*SX+x,a=F[i],b=F[i+1],c=F[i+SX+1],d=F[i+SX];if(a===null||b===null||c===null||d===null)continue;
    for(let t=Math.ceil(Math.min(a,b,c,d)/step)*step;t<Math.max(a,b,c,d);t+=step){const p=[],e=(u,w,x0,y0,x1,y1)=>{if((u<t)!==(w<t)){const f=(t-u)/(w-u);p.push(x0+(x1-x0)*f,y0+(y1-y0)*f)}};
      e(a,b,x,y,x+1,y);e(b,c,x+1,y,x+1,y+1);e(c,d,x+1,y+1,x,y+1);e(d,a,x,y+1,x,y);
      for(let k=0;k+3<p.length;k+=4)o.push([t,p[k]*4,p[k+1]*4,p[k+2]*4,p[k+3]*4])}}
  isoC.set(step,o);return o}

const FULL=[112,15,130,33],TW=[118.1,21.6,122.9,26.1];
class SeaMap{
  constructor(el,get,click){this.el=el;this.get=get;this.click=click;this.c=120.4;this.a=23.9;this.k=0;
    const cv=this.cv=document.createElement('canvas');cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label','臺灣周邊海圖，可拖曳與縮放');el.prepend(cv);
    el.insertAdjacentHTML('beforeend','<div class="zoom"><button aria-label="放大">＋</button><button aria-label="縮小">−</button><button aria-label="全圖" style="font-size:14px">全圖</button><button aria-label="臺灣周邊" style="font-size:14px">臺灣</button></div><div class="cap"></div>');
    const b=el.querySelectorAll('.zoom button');b[0].onclick=()=>this.zoom(1.5);b[1].onclick=()=>this.zoom(1/1.5);b[2].onclick=()=>{if(this.ship){this.t=0;this.fit()}else{this.t=1;this.fit(FULL)}};b[3].onclick=()=>{this.t=1;this.fit(TW)};
    this.cap=el.querySelector('.cap');this.ro=new ResizeObserver(()=>{if(!this.k||!this.t)this.fit();this.draw()});this.ro.observe(el);
    const P=new Map();let mv=0,last=0;const at=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
    cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,at(e));if(P.size===1)mv=0};
    cv.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;const n=at(e);
      if(P.size===1){mv+=Math.hypot(n[0]-o[0],n[1]-o[1]);if(mv>5)this.pan(o[0]-n[0],o[1]-n[1])}
      else{const z=[...P].find(q=>q[0]!==e.pointerId)[1],f=Math.hypot(n[0]-z[0],n[1]-z[1])/(Math.hypot(o[0]-z[0],o[1]-z[1])||1);mv=99;this.zoom(f,(n[0]+z[0])/2,(n[1]+z[1])/2)}P.set(e.pointerId,n)};
    cv.onpointerup=e=>{P.delete(e.pointerId);if(mv<=5&&this.click)this.click(this.ll(...at(e)),this)};cv.onpointercancel=e=>P.delete(e.pointerId);
    cv.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY<0?1.18:1/1.18,...at(e))},{passive:false});
    cv.onkeydown=e=>{const m={ArrowLeft:[-50,0],ArrowRight:[50,0],ArrowUp:[0,-50],ArrowDown:[0,50]}[e.key];if(m){this.pan(...m);e.preventDefault()}else if(e.key==='+')this.zoom(1.4);else if(e.key==='-')this.zoom(1/1.4)}}
  get W(){return this.el.clientWidth}get H(){return this.el.clientHeight}
  xy(l,a){return[(l-this.c)*this.k*.914+this.W/2,(this.a-a)*this.k+this.H/2]}
  ll(x,y){return[this.c+(x-this.W/2)/this.k/.914,this.a-(y-this.H/2)/this.k]}
  fit(b){if(!this.W)return;b=b||this.home||FULL;this.c=(b[0]+b[2])/2;this.a=(b[1]+b[3])/2;this.k=Math.min(this.W/(b[2]-b[0])/.914,this.H/(b[3]-b[1]));this.draw()}
  pan(x,y){this.t=1;this.c+=x/this.k/.914;this.a-=y/this.k;this.lim();this.draw();this.onview?.(this)}
  zoom(f,x=this.W/2,y=this.H/2){this.t=1;const p=this.ll(x,y);this.k=Math.max(15,Math.min(1600,this.k*f));const q=this.ll(x,y);this.c+=p[0]-q[0];this.a+=p[1]-q[1];this.lim();this.draw();this.onview?.(this)}
  lim(){this.c=Math.max(G.w,Math.min(G.e,this.c));this.a=Math.max(G.s,Math.min(G.n,this.a))}
  draw(){if(this.q)return;this.q=requestAnimationFrame(()=>{this.q=0;this.paint()})}
  paint(){const W=this.W,H=this.H;if(!W||!H||!SST)return;if(!this.k)return this.fit();const r=devicePixelRatio||1,cv=this.cv,L=this.get(this);if(!L)return;
    if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=Math.round(W*r);cv.height=Math.round(H*r)}
    const g=cv.getContext('2d');g.setTransform(r,0,0,r,0,0);g.fillStyle='#dbe8ef';g.fillRect(0,0,W,H);g.lineJoin=g.lineCap='round';
    const path=(p,close)=>{g.beginPath();p.forEach((q,i)=>{const z=this.xy(...q);i?g.lineTo(...z):g.moveTo(...z)});if(close)g.closePath()};
    const text=(s,x,y,c='#14213a',f='500 13px "Noto Sans TC",sans-serif')=>{g.font=f;g.lineWidth=3.5;g.strokeStyle='#ffffffe0';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y)};
    g.save();
    if(L.clip){const[a,b]=[this.xy(L.clip[0],L.clip[3]),this.xy(L.clip[2],L.clip[1])];g.beginPath();g.rect(a[0],a[1],b[0]-a[0],b[1]-a[1]);g.clip()}
    if(L.base&&L.base!=='none'){const R=raster(L),st=stp(L),o=this.xy(G.w-DX*st/2,G.n+DY*st/2),e=this.xy(G.w-DX*st/2+R.width*st*DX,G.n+DY*st/2-R.height*st*DY);g.imageSmoothingEnabled=st<4;g.drawImage(R,o[0],o[1],e[0]-o[0],e[1]-o[1])}
    const gx=(x,y)=>this.xy(G.w+x*DX,G.n-y*DY);
    if(L.iso){const I=iso(L.iso);g.strokeStyle='#14213a90';g.lineWidth=1;g.beginPath();for(const s of I){g.moveTo(...gx(s[1],s[2]));g.lineTo(...gx(s[3],s[4]))}g.stroke();
      const used=[];for(const s of I){if(s[0]%1)continue;const p=gx(s[1],s[2]);if(p[0]<20||p[1]<20||p[0]>W-20||p[1]>H-20||used.some(u=>Math.hypot(u[0]-p[0],u[1]-p[1])<115))continue;used.push(p);text(s[0]+'°',p[0]-8,p[1]+4)}}
    if(L.front){for(const[c,w]of[['#ffffffc0',5],['#14213a',2.2]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(const s of FSEG){g.moveTo(...gx(s[0],s[1]));g.lineTo(...gx(s[2],s[3]))}g.stroke()}}
    if(L.cur)flowDraw(this,g,L.cur);
    g.restore();
    g.fillStyle='#ecdca8';g.strokeStyle='#7d6b35';g.lineWidth=1;g.beginPath();for(const p of G.land){for(let i=0;i<p.length;i+=2){const z=this.xy(p[i],p[i+1]);i?g.lineTo(...z):g.moveTo(...z)}g.closePath()}g.fill();g.stroke();
    const sp=this.k>420?.5:this.k<60?5:this.k<110?2:1,gl=()=>{g.strokeStyle='#14213a38';g.lineWidth=1};const A=this.ll(0,0),B=this.ll(W,H);
    for(let l=Math.ceil(A[0]/sp)*sp;l<B[0];l+=sp){const x=this.xy(l,0)[0];gl();g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();text(l+'°E',x+4,14,'#51607a')}
    for(let l=Math.ceil(B[1]/sp)*sp;l<A[1];l+=sp){const y=this.xy(0,l)[1];gl();g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();if(y>40&&!(L.capH&&y>H-L.capH))text(l+'°N',4,y-4,'#51607a')}
    if(L.clip){const a=this.xy(L.clip[0],L.clip[3]),b=this.xy(L.clip[2],L.clip[1]);g.setLineDash([8,6]);g.strokeStyle='#14213a';g.lineWidth=1.5;g.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);g.setLineDash([])}
    for(const c of L.cells||[]){const a=this.xy(c.x,c.y+.5),b=this.xy(c.x+.5,c.y);g.fillStyle=`rgba(18,50,92,${c.t})`;g.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);g.strokeStyle='#fff';g.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);g.fillStyle='#fff';g.font='700 13px sans-serif';g.textAlign='center';g.fillText(c.s,(a[0]+b[0])/2,(a[1]+b[1])/2+4);g.textAlign='left'}
    for(const z of L.zones||[]){path(z.pts,1);g.fillStyle=z.live?'#a8126a38':'#a8126a10';g.fill();g.strokeStyle='#a8126a';g.lineWidth=2;g.setLineDash(z.live?[]:[7,5]);g.stroke();g.setLineDash([]);if(this.k<70)continue;const c=this.xy(Math.min(...z.pts.map(p=>p[0])),Math.max(...z.pts.map(p=>p[1])));text(z.name,c[0]+2,c[1]-6,'#a8126a')}
    if(L.draw?.length){path(L.draw);g.strokeStyle='#a8126a';g.lineWidth=2.5;g.stroke();for(const p of L.draw){const z=this.xy(...p);g.fillStyle='#fff';g.beginPath();g.arc(...z,5,0,7);g.fill();g.stroke()}}
    for(const t of L.tracks||[]){if(t.length<2)continue;path(t.map(p=>[p.lon,p.lat]));g.strokeStyle='#ffffffb0';g.lineWidth=4;g.stroke();g.strokeStyle='#12325c';g.lineWidth=1.6;g.stroke();
      g.strokeStyle='#a8126a';g.lineWidth=4;g.beginPath();for(let i=1;i<t.length;i++)if(t[i].fish){g.moveTo(...this.xy(t[i-1].lon,t[i-1].lat));g.lineTo(...this.xy(t[i].lon,t[i].lat))}g.stroke()}
    for(const h of L.hauls||[]){const z=this.xy(h.lon,h.lat);g.beginPath();g.arc(...z,h.sel?10:6,0,7);g.fillStyle=h.sel?'#a8126a':'#fff';g.fill();g.strokeStyle='#14213a';g.lineWidth=1.6;g.stroke()}
    for(const s of L.spots||[]){const z=this.xy(s.lon,s.lat);g.fillStyle='#14213a';g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.moveTo(z[0],z[1]);g.lineTo(z[0]-7,z[1]-16);g.lineTo(z[0]+7,z[1]-16);g.closePath();g.fill();g.stroke();text(s.name,z[0]+10,z[1]-7)}
    if(L.line?.length){path(L.line);g.setLineDash([7,6]);g.strokeStyle='#14213a';g.lineWidth=2;g.stroke();g.setLineDash([]);for(const p of L.line){g.beginPath();g.arc(...this.xy(...p),5,0,7);g.fillStyle='#fff';g.fill();g.stroke()}}
    for(const s of L.ships||[]){const z=this.xy(s.lon,s.lat);g.save();g.translate(...z);if(s.me){g.strokeStyle='#a8126a';g.lineWidth=2.5;g.beginPath();g.arc(0,0,20,0,7);g.globalAlpha=s.blink?1:.25;g.stroke();g.globalAlpha=1}
      g.rotate(rad(s.hdg||0));g.beginPath();g.moveTo(0,-13);g.quadraticCurveTo(7,-3,6,10);g.lineTo(-6,10);g.quadraticCurveTo(-7,-3,0,-13);g.fillStyle=s.off?'#8793a5':s.me?'#a8126a':'#12325c';g.fill();g.strokeStyle='#fff';g.lineWidth=1.8;g.stroke();g.restore();if(s.name&&(this.k>=70||s.me))text(s.name,z[0]+13,z[1]+5,s.off?'#51607a':'#14213a')}
    const used=[];for(const o of L.stn||[]){const z=this.xy(o.lon,o.lat);g.beginPath();g.arc(...z,o.sel?10:o.wh===undefined?5:8,0,7);g.fillStyle=o.sel?'#a8126a':o.wh===undefined?'#8793a5':'#12325c';g.fill();g.strokeStyle='#fff';g.lineWidth=1.8;g.stroke();if(o.wh!==undefined&&this.k>=70&&(o.sel||!used.some(u=>Math.abs(u[0]-z[0])<56&&Math.abs(u[1]-z[1])<16))&&used.push(z))text(o.wh.toFixed(1)+' m',z[0]+11,z[1]+5)}
    this.cap.innerHTML=L.cap||'';this.cap.hidden=!L.cap}
}
const mdd=s=>+s.slice(5,7)+'/'+ +s.slice(8);
const chlD=M.chl0===M.chl1?'資料日期 '+mdd(M.chl1):mdd(M.chl0)+' 至 '+mdd(M.chl1)+' 合成';
function capFor(L,ex=''){const r=(c,a,b)=>`<div class="ramp" style="background:${css(c)}"></div><div class="rl"><span>${a}</span><span>${b}</span></div>`;
  return(L.base==='suit'?`<b>${esc(L.sp)}漁場適合度</b>${r(SR,'低','高')}`:L.base==='none'?'':L.base==='cur'?`<b>海流流速</b>${r(VR,'0','4 節以上')}`:L.base==='chl'?`<b>葉綠素濃度</b>${r(CR,'0.05','10 mg/m³')}<div>${chlD}</div>`:`<b>${L.base==='obs'?'水溫（僅實際觀測）':'水溫（無缺漏）'}</b>${r(RAMP,L.lo+'°C',L.hi+'°C')}<div>資料日期 ${mdd(M.sst)}</div>`)+(L.front?'<div>黑線為鋒面</div>':'')+(L.cur?`<div>箭頭為海流（${flowName(L.cur)}）</div>`:L.curX?'<div>此時段沒有海流資料</div>':'')+ex}
function profile(a,b,at){const n=80,v=[];for(let i=0;i<=n;i++)v.push(at(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n));
  const ok=v.filter(x=>x!==null),D=nm(a,b);if(!ok.length)return'<small>這條線上沒有水溫資料。</small>';const lo=Math.floor(Math.min(...ok)),hi=Math.ceil(Math.max(...ok)+.01),W=600,H=130,x=i=>36+i/n*(W-46),y=t=>H-24-(t-lo)/(hi-lo)*(H-38);
  let p='',on=0;v.forEach((t,i)=>{if(t===null){on=0;return}p+=(on?'L':'M')+x(i).toFixed(1)+' '+y(t).toFixed(1);on=1});
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="水溫剖面"><path d="M36 ${y(lo)}H${W-10}M36 ${y(hi)}H${W-10}" stroke="var(--line)"/><text x="0" y="${y(lo)+4}">${lo}°</text><text x="0" y="${y(hi)+4}">${hi}°</text><path d="${p}" fill="none" stroke="var(--mag)" stroke-width="2.5"/><text x="36" y="${H-4}">起點</text><text x="${W-10}" y="${H-4}" text-anchor="end">${D.toFixed(1)} 浬</text></svg>`}
