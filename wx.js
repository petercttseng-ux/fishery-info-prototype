// 氣象海象：資料由 cwa.js 提供（中央氣象署），兩端共用
const CW=window.CWA||null,cT=s=>new Date(s+(s.length===16?':00+08:00':'')).getTime();
const DIR={N:'北',NNE:'北北東',NE:'東北',ENE:'東北東',E:'東',ESE:'東南東',SE:'東南',SSE:'南南東',S:'南',SSW:'南南西',SW:'西南',WSW:'西南西',W:'西',WNW:'西北西',NW:'西北',NNW:'北北西'};
// 各預報海域的概略中心點，只用來依船位預選海域
const AC0={'釣魚台海面':[123.5,25.8],'彭佳嶼基隆海面':[122,25.5],'宜蘭蘇澳沿海':[122,24.7],'新竹鹿港沿海':[120.5,24.5],'澎湖海面':[119.5,23.5],'鹿港東石沿海':[120.1,23.8],'東石安平沿海':[120,23.2],'安平高雄沿海':[120.1,22.8],'高雄枋寮沿海':[120.3,22.45],'枋寮恆春沿海':[120.6,22.1],'鵝鑾鼻沿海':[120.85,21.85],'成功臺東沿海':[121.4,23],'臺東大武沿海':[121.1,22.5],'綠島蘭嶼海面':[121.55,22.35],'花蓮沿海':[121.75,24],'金門海面':[118.4,24.4],'馬祖海面':[120,26.2],'黃海南部海面':[123,34],'花鳥山海面':[123.5,31],'浙江海面':[122.5,28.5],'東海北部海面':[126.5,31],'東海南部海面':[125,28],'臺灣北部海面':[121.5,26.3],'臺灣東北部海面':[124,25],'臺灣東南部海面':[123,22],'臺灣海峽北部':[120,25.2],'臺灣海峽南部':[118.5,23],'巴士海峽':[121,20.5],'廣東海面':[115,22],'東沙島海面':[116.7,20.7],'中西沙島海面':[113.5,16.5],'南沙島海面':[114,10]};
const lv=s=>/級|以下/.test(s)?s:s+'級';
const near1=(p,a,f)=>a.reduce((m,x)=>{const d=nm(p,f(x));return d<m[1]?[x,d]:m},[null,1e9]);
const areaOf=p=>near1(p,CW.fc.filter(a=>AC0[a.n]),a=>AC0[a.n])[0].n,fcOf=n=>CW.fc.find(a=>a.n===n)||CW.fc[0];
const fcNow=(a,t)=>a.d.find(q=>cT(q[1])>t),warnNow=t=>CW.warn.filter(w=>!w.to||cT(w.to)>t);
const stale=t=>t-cT(CW.issue)>12*36e5?'<p><span class="tag w">預報已超過 12 小時未更新</span></p>':'';
const wxWarn=(t,full)=>warnNow(t).map(w=>`<div class="item"><div class="row"><span class="tag w">${esc(w.n)}</span><small>${w.to?'至 '+md(cT(w.to)):''}</small></div>${full?`<span>${esc(w.s)}</span>`:''}</div>`).join('')+CW.ty.map(y=>`<div class="item"><span class="tag w">颱風 ${esc(y.n)}</span><span>中心 ${pos([y.lon,y.lat])}，近中心最大風速 ${y.ws} m/s</span></div>`).join('')||'<p class="dim">目前沒有生效中的特報或颱風消息。</p>';
const wxDays=(n,t)=>{const d=fcOf(n).d.filter(q=>cT(q[1])>t);return d.length?`<table><tr><th>日期</th><th>風</th><th>浪高</th><th>天氣</th></tr>${d.map(q=>`<tr><td>${mdd(q[0].slice(0,10))}</td><td>${esc(q[3])} ${esc(lv(q[4]))}</td><td>${esc(q[5])}</td><td>${esc(q[2])}</td></tr>`).join('')}</table>`:'<p><span class="tag w">預報已過期，請更新資料</span></p>'};
const wind=o=>o.ws===undefined?'':`${DIR[o.wd]?DIR[o.wd]+'風 ':''}${o.ws.toFixed(1)} m/s${o.wsc!==undefined?`（${o.wsc} 級）`:''}`;
const obsText=o=>[o.wh!==undefined&&`浪高 <b>${o.wh.toFixed(1)} m</b>${o.wp?`，週期 ${o.wp.toFixed(1)} 秒`:''}`,o.ws!==undefined&&`${wind(o)}${o.wg?`，陣風 ${o.wg.toFixed(1)} m/s`:''}`,o.sst!==undefined&&`海溫 <b>${o.sst.toFixed(1)}°C</b>`,o.cs!==undefined&&`海流 ${o.cs.toFixed(2)} m/s${DIR[o.cd]?'，流向'+DIR[o.cd]:''}`,o.ap!==undefined&&`氣壓 ${o.ap.toFixed(0)} hPa`].filter(Boolean).join('<br>');
function wave48(h){const v=h.filter(x=>x!==null);if(v.length<6)return'';const mx=Math.max(1,Math.ceil(Math.max(...v))),W=600,H=120,x=i=>30+i/(h.length-1)*(W-40),y=q=>H-22-q/mx*(H-36);let p='',on=0;h.forEach((q,i)=>{if(q===null){on=0;return}p+=(on?'L':'M')+x(i).toFixed(1)+' '+y(q).toFixed(1);on=1});
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="過去 48 小時浪高"><path d="M30 ${y(0)}H${W-10}M30 ${y(mx)}H${W-10}" stroke="var(--line)"/><text x="0" y="${y(0)+4}">0</text><text x="0" y="${y(mx)+4}">${mx} m</text><path d="${p}" fill="none" stroke="var(--mag)" stroke-width="2.5"/><text x="30" y="${H-4}">48 小時前</text><text x="${W-10}" y="${H-4}" text-anchor="end">最新</text></svg>`}
const wxSrc=()=>`<small>資料來源：中央氣象署。預報發布 ${md(cT(CW.issue))}，本系統取得 ${md(cT(CW.got))}。航行安全請以中央氣象署最新發布為準。</small>`;
const buoys=()=>CW.obs.filter(o=>o.wh!==undefined).sort((a,b)=>b.wh-a.wh);
function wxAdmin(){if(!CW)return'<h2>氣象海象</h2><p>尚未取得中央氣象署資料，請先執行「更新氣象.py」。</p>';const t=S.now,o=CW.obs.find(x=>x.id===U.ob),n=U.aa;
  return`<h2>氣象海象</h2>${stale(t)}<div><h3>特報與颱風</h3>${wxWarn(t,1)}</div>
${o?`<div><div class="row" style="justify-content:space-between"><h3>${esc(o.n)}</h3>${B('ob','關閉',o.id)}</div><small>${md(cT(o.t))} 觀測</small><p>${obsText(o)}</p>${wave48(o.h)}</div>`:'<p class="dim">點選地圖上的測站，查看風、浪、海溫與海流。</p>'}
<div><h3>海面天氣預報</h3>${sel('aa','海域',CW.fc.map(a=>a.n),n)}${wxDays(n,t)}</div>
<div><h3>浮標最新浪高</h3><table><tr><th>測站</th><th>浪高</th><th>風速</th><th>海溫</th></tr>${buoys().map(b=>`<tr><td>${B('ob',esc(b.n),b.id,'lnk')}</td><td>${b.wh.toFixed(1)} m</td><td>${b.ws===undefined?'無資料':b.ws.toFixed(1)+' m/s'}</td><td>${b.sst===undefined?'無資料':b.sst.toFixed(1)+'°C'}</td></tr>`).join('')}</table></div>${wxSrc()}`}
function wxShip(){const s=S.ship;if(!CW||!s.wx)return'<p>尚未收到氣象海象資料，連線後自動取得。</p>';const t=S.now,p=[s.lon,s.lat],n=U.wa||areaOf(p),[b,d]=near1(p,buoys(),o=>[o.lon,o.lat]),h=U.wp||near1(p,CW.tide,o=>[o.lon,o.lat])[0].n,td=CW.tide.find(x=>x.n===h).d.filter(q=>cT(q[0])>t).slice(0,6);
  return`${stale(t)}<div>${wxWarn(t)}</div>${sel('wa','預報海域',CW.fc.map(a=>a.n),n)}${wxDays(n,t)}
${b?`<div><h3>最近浮標：${esc(b.n)}</h3><small>距本船 ${d.toFixed(0)} 浬，${md(cT(b.t))} 觀測</small><p>${obsText(b)}</p></div>`:''}
<div><h3>漁港潮汐</h3>${sel('wp','漁港',CW.tide.map(x=>x.n),h)}<table><tr><th>時間</th><th>潮汐</th><th>潮高</th></tr>${td.map(q=>`<tr><td>${md(cT(q[0]))}</td><td>${q[1]}</td><td>${q[2]===null?'無資料':q[2]+' cm'}</td></tr>`).join('')}</table><small>潮高相對當地平均海平面。</small></div>${wxSrc()}<small>離線時顯示最後收到的資料。</small>`}
const wxBrief=()=>CW?`\n\n五、海面天氣（中央氣象署 ${md(cT(CW.issue))} 發布）\n${['臺灣海峽北部','臺灣海峽南部','臺灣東北部海面','臺灣東南部海面'].map(n=>{const q=fcNow(fcOf(n),S.now);return q?`${n}：${q[3]} ${lv(q[4])}，浪高 ${q[5]}，${q[2]}。`:`${n}：預報已過期。`}).join('\n')}`:'';
