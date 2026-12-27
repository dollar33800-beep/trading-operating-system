/* RUOXI LEARN: teaching mode. Real-candle analysis (swings, zones, trend, patterns, FVG, order blocks, liquidity, indicators),
   chart annotations drawn on the site's own chart, curriculum, quizzes and student progress. All numbers come from the candles
   already loaded in the chart (Binance); nothing is invented. The AI (ruoxi-teach) explains and picks tools from fixed lists. */
(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TC=()=>window.__tosChart,AP=()=>window.__rxAPI,BD=()=>window.__rxBoard;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* ================= analysis (pure functions of candles) ================= */
const ema=(a,n)=>{if(!a.length)return[];const k=2/(n+1);let e=a[0];const o=[e];for(let i=1;i<a.length;i++){e=a[i]*k+e*(1-k);o.push(e);}return o;};
function rsi(cl,n){n=n||14;if(cl.length<n+2)return null;let g=0,l=0;for(let i=1;i<=n;i++){const d=cl[i]-cl[i-1];d>=0?g+=d:l-=d;}g/=n;l/=n;for(let i=n+1;i<cl.length;i++){const d=cl[i]-cl[i-1];g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n;}return l===0?100:100-100/(1+g/l);}
function atr(c,n){n=n||14;if(c.length<n+2)return null;let a=0;for(let i=1;i<=n;i++)a+=Math.max(c[i].h-c[i].l,Math.abs(c[i].h-c[i-1].c),Math.abs(c[i].l-c[i-1].c));a/=n;for(let i=n+1;i<c.length;i++){const tr=Math.max(c[i].h-c[i].l,Math.abs(c[i].h-c[i-1].c),Math.abs(c[i].l-c[i-1].c));a=(a*(n-1)+tr)/n;}return a;}
function macd(cl){if(cl.length<40)return null;const f=ema(cl,12),s=ema(cl,26),m=f.map((v,i)=>v-s[i]),sg=ema(m,9),n=cl.length-1;return{m:m[n],s:sg[n],h:m[n]-sg[n],hp:m[n-1]-sg[n-1]};}
function pivots(c,k){const H=[],L=[];for(let i=k;i<c.length-k;i++){let h=true,l=true;for(let j=1;j<=k;j++){if(c[i].h<=c[i-j].h||c[i].h<c[i+j].h)h=false;if(c[i].l>=c[i-j].l||c[i].l>c[i+j].l)l=false;}if(h)H.push({i,p:c[i].h,t:c[i].t});if(l)L.push({i,p:c[i].l,t:c[i].t});}return{H,L};}
function analyze(c0,ivMs){
  const c=c0.slice(-400),n=c.length;if(n<40)return null;const cl=c.map(x=>x.c),A=atr(c)||((c[n-1].h-c[n-1].l)||1),last=c[n-1],px=last.c;
  const k=n>150?4:3,pv=pivots(c,k),H=pv.H,L=pv.L,tol=Math.max(A*.5,px*.0012);
  /* zones: cluster all pivots by price */
  const pts=[...H,...L].sort((a,b)=>a.p-b.p),cls=[];for(const p of pts){const g=cls[cls.length-1];if(g&&p.p-g.max<=tol){g.pts.push(p);g.max=p.p;}else cls.push({pts:[p],min:p.p,max:p.p});}
  const zones=cls.filter(g=>g.pts.length>=2).map(g=>{const lo=Math.min(...g.pts.map(x=>x.p)),hi=Math.max(...g.pts.map(x=>x.p));const rec=Math.max(...g.pts.map(x=>x.i));return{lo:lo-tol*.15,hi:hi+tol*.15,touches:g.pts.length,rec,mid:(lo+hi)/2};});
  const sup=zones.filter(z=>z.hi<px).sort((a,b)=>b.hi-a.hi).slice(0,2),res=zones.filter(z=>z.lo>px).sort((a,b)=>a.lo-b.lo).slice(0,2);
  /* trend */
  const h1=H[H.length-1],h2=H[H.length-2],l1=L[L.length-1],l2=L[L.length-2];let trend='range';
  if(h1&&h2&&l1&&l2){const hh=h1.p>h2.p,hl=l1.p>l2.p;if(hh&&hl)trend='up';else if(!hh&&!hl)trend='down';}
  /* structure labels */
  const sw=[...H.map(x=>({...x,ty:'H'})),...L.map(x=>({...x,ty:'L'}))].sort((a,b)=>a.i-b.i),lab=[];let pH=null,pL=null;
  for(const s of sw){if(s.ty==='H'){if(pH)lab.push({...s,lb:s.p>pH.p?'HH':'LH'});pH=s;}else{if(pL)lab.push({...s,lb:s.p>pL.p?'HL':'LL'});pL=s;}}
  /* BOS / CHoCH: last close beyond the last opposite swing */
  let brk=null;if(h1&&last.c>h1.p&&h1.i<n-1)brk={dir:'up',lvl:h1,name:trend==='down'?'CHoCH':'BOS'};else if(l1&&last.c<l1.p&&l1.i<n-1)brk={dir:'down',lvl:l1,name:trend==='up'?'CHoCH':'BOS'};
  /* trendline through last two swings of the trend */
  let tl=null;if(trend==='up'&&l1&&l2)tl={a:l2,b:l1,kind:'up'};else if(trend==='down'&&h1&&h2)tl={a:h2,b:h1,kind:'down'};
  if(tl){const sl=(tl.b.p-tl.a.p)/(tl.b.i-tl.a.i);let t=0,br=false;for(let i=tl.a.i;i<n;i++){const y=tl.a.p+sl*(i-tl.a.i);if(tl.kind==='up'){if(Math.abs(c[i].l-y)<=tol*.6)t++;if(c[i].c<y-tol*.3&&i>tl.b.i)br=true;}else{if(Math.abs(c[i].h-y)<=tol*.6)t++;if(c[i].c>y+tol*.3&&i>tl.b.i)br=true;}}tl.touches=t;tl.broken=br;tl.slope=sl;}
  /* fib on the latest swing */
  let fib=null;{const e=[h1,l1].filter(Boolean).sort((a,b)=>b.i-a.i)[0];if(e){const opp=(e===h1?L:H).filter(x=>x.i<e.i).slice(-1)[0];if(opp&&Math.abs(e.p-opp.p)>A*2){const up=e===h1;fib={a:opp,b:e,up,lv:[.236,.382,.5,.618,.786].map(r=>({r,p:up?e.p-r*(e.p-opp.p):e.p+r*(opp.p-e.p)}))};}}}
  /* candle patterns (last 40) */
  const pat=[];const body=x=>Math.abs(x.c-x.o),rg=x=>x.h-x.l||1e-9,up=x=>x.c>x.o,dn=x=>x.c<x.o,uw=x=>x.h-Math.max(x.o,x.c),lw=x=>Math.min(x.o,x.c)-x.l;
  const add=(i,name,dir,note)=>pat.push({i,name,dir,note});
  for(let i=Math.max(6,n-40);i<n;i++){const x=c[i],p=c[i-1],pp=c[i-2],ctxDown=c[i-1].c<c[i-5].c,ctxUp=c[i-1].c>c[i-5].c;
    if(rg(x)>A*.5&&body(x)<=rg(x)*.1)add(i,'Doji','neutral','indecision');
    if(body(x)>0&&lw(x)>=2*body(x)&&uw(x)<=rg(x)*.15&&rg(x)>A*.6){if(ctxDown)add(i,'Hammer','bull','possible bullish reversal after a fall');else if(ctxUp)add(i,'Hanging Man','bear','possible bearish warning after a rise');}
    if(body(x)>0&&uw(x)>=2*body(x)&&lw(x)<=rg(x)*.15&&rg(x)>A*.6){if(ctxUp)add(i,'Shooting Star','bear','possible bearish reversal after a rise');else if(ctxDown)add(i,'Inverted Hammer','bull','possible bullish sign after a fall');}
    if(dn(p)&&up(x)&&x.o<=p.c&&x.c>=p.o&&body(x)>body(p))add(i,'Bullish Engulfing','bull','buyers took over');
    if(up(p)&&dn(x)&&x.o>=p.c&&x.c<=p.o&&body(x)>body(p))add(i,'Bearish Engulfing','bear','sellers took over');
    if(body(x)>=rg(x)*.92&&rg(x)>=A)add(i,'Marubozu '+(up(x)?'(bull)':'(bear)'),up(x)?'bull':'bear','strong one-sided candle');
    if(x.h<=p.h&&x.l>=p.l)add(i,'Inside Bar','neutral','compression');else if(x.h>p.h&&x.l<p.l)add(i,'Outside Bar','neutral','expansion');
    if(dn(pp)&&body(pp)>=rg(pp)*.6&&body(p)<body(pp)*.35&&up(x)&&x.c>(pp.o+pp.c)/2)add(i,'Morning Star','bull','possible bullish reversal');
    if(up(pp)&&body(pp)>=rg(pp)*.6&&body(p)<body(pp)*.35&&dn(x)&&x.c<(pp.o+pp.c)/2)add(i,'Evening Star','bear','possible bearish reversal');
    if(dn(p)&&up(x)&&x.o<p.c&&x.c>(p.o+p.c)/2&&x.c<p.o)add(i,'Piercing Pattern','bull','buyers fought back');
    if(up(p)&&dn(x)&&x.o>p.c&&x.c<(p.o+p.c)/2&&x.c>p.o)add(i,'Dark Cloud Cover','bear','sellers fought back');
    if(up(x)&&up(p)&&up(pp)&&x.c>p.c&&p.c>pp.c&&x.o>p.o&&p.o>pp.o&&x.o<p.c&&p.o<pp.c&&body(x)>rg(x)*.5&&body(p)>rg(p)*.5&&body(pp)>rg(pp)*.5)add(i,'Three White Soldiers','bull','steady buying');
    if(dn(x)&&dn(p)&&dn(pp)&&x.c<p.c&&p.c<pp.c&&x.o<p.o&&p.o<pp.o&&x.o>p.c&&p.o>pp.c&&body(x)>rg(x)*.5&&body(p)>rg(p)*.5&&body(pp)>rg(pp)*.5)add(i,'Three Black Crows','bear','steady selling');
    if(Math.abs(x.h-p.h)<=A*.05&&up(p)&&dn(x))add(i,'Tweezer Top','bear','equal highs');if(Math.abs(x.l-p.l)<=A*.05&&dn(p)&&up(x))add(i,'Tweezer Bottom','bull','equal lows');}
  /* chart patterns from swings */
  const cp=[];if(H.length>=2){const a=H[H.length-2],b=H[H.length-1];const mid=L.filter(x=>x.i>a.i&&x.i<b.i).sort((x,y)=>x.p-y.p)[0];if(mid&&Math.abs(a.p-b.p)<=A*.6&&a.p-mid.p>=A*1.5)cp.push({name:'Double Top (possible)',a,b,neck:mid.p,dir:'bear'});}
  if(L.length>=2){const a=L[L.length-2],b=L[L.length-1];const mid=H.filter(x=>x.i>a.i&&x.i<b.i).sort((x,y)=>y.p-x.p)[0];if(mid&&Math.abs(a.p-b.p)<=A*.6&&mid.p-a.p>=A*1.5)cp.push({name:'Double Bottom (possible)',a,b,neck:mid.p,dir:'bull'});}
  if(H.length>=3){const [a,b,d]=H.slice(-3);if(b.p>a.p&&b.p>d.p&&Math.abs(a.p-d.p)<=A*.8&&b.p-Math.max(a.p,d.p)>=A*1.2)cp.push({name:'Head and Shoulders (possible)',a,b,d,dir:'bear'});}
  if(L.length>=3){const [a,b,d]=L.slice(-3);if(b.p<a.p&&b.p<d.p&&Math.abs(a.p-d.p)<=A*.8&&Math.min(a.p,d.p)-b.p>=A*1.2)cp.push({name:'Inverse Head and Shoulders (possible)',a,b,d,dir:'bull'});}
  /* FVG (unfilled) */
  const fvg=[];for(let i=2;i<n;i++){const a=c[i-2],z=c[i];if(a.h<z.l&&z.l-a.h>=A*.3){let f=false;for(let j=i+1;j<n;j++)if(c[j].l<=a.h){f=true;break;}if(!f)fvg.push({i,lo:a.h,hi:z.l,dir:'bull',t:c[i-1].t});}else if(a.l>z.h&&a.l-z.h>=A*.3){let f=false;for(let j=i+1;j<n;j++)if(c[j].h>=a.l){f=true;break;}if(!f)fvg.push({i,lo:z.h,hi:a.l,dir:'bear',t:c[i-1].t});}}
  /* order blocks */
  const avgB=c.slice(-100).reduce((s,x)=>s+Math.abs(x.c-x.o),0)/Math.min(100,n),ob=[];
  for(let i=n-2;i>=Math.max(2,n-150)&&ob.length<4;i--){const x=c[i],p=c[i-1];if(up(x)&&body(x)>=avgB*1.8&&dn(p)){let ok=true;for(let j=i+1;j<n;j++)if(c[j].c<p.l){ok=false;break;}if(ok&&!ob.some(o=>o.dir==='bull'))ob.push({i:i-1,lo:p.l,hi:p.h,dir:'bull',t:p.t});}
    if(dn(x)&&body(x)>=avgB*1.8&&up(p)){let ok=true;for(let j=i+1;j<n;j++)if(c[j].c>p.h){ok=false;break;}if(ok&&!ob.some(o=>o.dir==='bear'))ob.push({i:i-1,lo:p.l,hi:p.h,dir:'bear',t:p.t});}}
  /* liquidity: equal highs/lows + sweeps */
  const eq=[];const rH=H.slice(-8),rL=L.slice(-8);for(let a=0;a<rH.length;a++)for(let b=a+1;b<rH.length;b++)if(Math.abs(rH[a].p-rH[b].p)<=A*.15&&!eq.some(e=>e.ty==='H'&&Math.abs(e.p-rH[a].p)<A*.2))eq.push({ty:'H',p:(rH[a].p+rH[b].p)/2,t0:rH[a].t});
  for(let a=0;a<rL.length;a++)for(let b=a+1;b<rL.length;b++)if(Math.abs(rL[a].p-rL[b].p)<=A*.15&&!eq.some(e=>e.ty==='L'&&Math.abs(e.p-rL[a].p)<A*.2))eq.push({ty:'L',p:(rL[a].p+rL[b].p)/2,t0:rL[a].t});
  const sweeps=[];for(const s of H.slice(-8)){for(let j=s.i+3;j<n;j++){if(c[j].h>s.p){if(c[j].c<s.p&&j>=n-60)sweeps.push({i:j,p:s.p,ty:'H',t:c[j].t});break;}}}
  for(const s of L.slice(-8)){for(let j=s.i+3;j<n;j++){if(c[j].l<s.p){if(c[j].c>s.p&&j>=n-60)sweeps.push({i:j,p:s.p,ty:'L',t:c[j].t});break;}}}
  /* previous day / week highs and lows (only when candles are shorter than a day) */
  let pdl=null;if(ivMs<864e5){const day=t=>Math.floor(t/864e5),wk=t=>Math.floor((t/864e5+3)/7);const cd=day(last.t),cw=wk(last.t);const pd=c.filter(x=>day(x.t)===cd-1),pw=c.filter(x=>wk(x.t)===cw-1);pdl={};if(pd.length>3){pdl.pdh=Math.max(...pd.map(x=>x.h));pdl.pdl=Math.min(...pd.map(x=>x.l));}if(pw.length>10&&ivMs<=144e5){pdl.pwh=Math.max(...pw.map(x=>x.h));pdl.pwl=Math.min(...pw.map(x=>x.l));}}
  const e=(m)=>{const a=ema(cl,m);return cl.length>=m?a[a.length-1]:null;};
  const ind={ema9:e(9),ema20:e(20),ema50:e(50),ema100:e(100),ema200:e(200),rsi:rsi(cl),macd:macd(cl),atr:A};
  return{c,n,px,A,tol,H,L,zones,sup,res,trend,lab,brk,tl,fib,pat,cp,fvg,ob,eq,sweeps,pdl,ind,last};}
/* ================= annotations on the real chart ================= */
const ANN=[];let nid=1;const GN={sr:'Support / Resistance',trend:'Trend',fib:'Fibonacci',structure:'Structure',patterns:'Patterns',fvg:'FVG',ob:'Order blocks',liquidity:'Liquidity',user:'My drawings'};
const COL={sup:'#25e8a8',res:'#ff6b6b',trend:'#4ea3ff',fib:'#f5a524',st:'#a78bfa',fvgb:'#2ee6ff',fvgr:'#ff9a3d',ob:'#ff8a3a',liq:'#ff5fb0',pat:'#ffe066',user:'#ffffff'};
const fp=p=>p==null?'—':(Math.abs(p)>=1000?p.toFixed(1):Math.abs(p)>=10?p.toFixed(2):Math.abs(p)>=1?p.toFixed(3):p.toFixed(5));
function tOfIdx(c,idx,iv){const n=c.length;if(idx<=0)return c[0].t+idx*iv;if(idx>=n-1)return c[n-1].t+(idx-(n-1))*iv;const f=Math.floor(idx);return c[f].t+(c[f+1].t-c[f].t)*(idx-f);}
function idxOfT(c,t,iv){const n=c.length;if(t>=c[n-1].t)return n-1+(t-c[n-1].t)/iv;if(t<=c[0].t)return(t-c[0].t)/iv;let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;c[m].t<=t?lo=m:hi=m;}return lo+(t-c[lo].t)/Math.max(1,c[hi].t-c[lo].t);}
function ov(ctx,g){const ch=TC().chart,c=ch.c,iv=ch.intervalMs,n=c.length;if(!n||!ANN.length)return;const X=t=>g.xOf(idxOfT(c,t,iv));ctx.save();ctx.beginPath();ctx.rect(0,0,g.pw,g.cB+4);ctx.clip();ctx.font='600 11px system-ui,sans-serif';ctx.textBaseline='middle';
  for(const a of ANN){if(!a.on)continue;ctx.strokeStyle=ctx.fillStyle=a.col;ctx.lineWidth=a.w||1.6;ctx.setLineDash(a.dash||[]);
    if(a.k==='hline'){const y=g.yP(a.p);ctx.beginPath();ctx.moveTo(a.t0?X(a.t0):0,y);ctx.lineTo(g.pw,y);ctx.stroke();if(a.lb){ctx.setLineDash([]);ctx.textAlign='left';ctx.fillText(a.lb,6,y-8);}}
    else if(a.k==='zone'){const y1=g.yP(a.hi),y2=g.yP(a.lo),x0=a.t0?Math.max(0,X(a.t0)):0;ctx.globalAlpha=.16;ctx.fillRect(x0,y1,g.pw-x0,y2-y1);ctx.globalAlpha=.85;ctx.setLineDash([5,4]);ctx.strokeRect(x0,y1,g.pw-x0,Math.max(1,y2-y1));ctx.globalAlpha=1;ctx.setLineDash([]);if(a.lb){ctx.textAlign='left';ctx.fillText(a.lb,x0+6,y1+10);}}
    else if(a.k==='rect'){const x1=X(a.t0),x2=X(a.t1),y1=g.yP(a.hi),y2=g.yP(a.lo);ctx.globalAlpha=.14;ctx.fillRect(Math.min(x1,x2),y1,Math.abs(x2-x1),y2-y1);ctx.globalAlpha=.9;ctx.strokeRect(Math.min(x1,x2),y1,Math.abs(x2-x1),y2-y1);ctx.globalAlpha=1;if(a.lb){ctx.textAlign='left';ctx.fillText(a.lb,Math.min(x1,x2)+4,y1+10);}}
    else if(a.k==='tline'){const x1=X(a.t0),y1=g.yP(a.p0),x2=X(a.t1),y2=g.yP(a.p1);const dx=x2-x1||1,sl=(y2-y1)/dx,xe=a.ext===false?x2:g.pw;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(xe,y2+(xe-x2)*sl);ctx.stroke();if(a.lb){ctx.textAlign='left';ctx.fillText(a.lb,x2+6,y2-10);}}
    else if(a.k==='seg'){ctx.beginPath();ctx.moveTo(X(a.t0),g.yP(a.p0));ctx.lineTo(X(a.t1),g.yP(a.p1));ctx.stroke();if(a.lb){ctx.textAlign='center';ctx.fillText(a.lb,(X(a.t0)+X(a.t1))/2,(g.yP(a.p0)+g.yP(a.p1))/2-9);}}
    else if(a.k==='fib'){const x0=X(a.t0);for(const l of a.lv){const y=g.yP(l.p);ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(g.pw,y);ctx.stroke();ctx.textAlign='right';ctx.fillText((l.r*100).toFixed(1)+'%  '+fp(l.p),g.pw-4,y-7);}ctx.globalAlpha=1;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(X(a.t0),g.yP(a.p0));ctx.lineTo(X(a.t1),g.yP(a.p1));ctx.stroke();}
    else if(a.k==='mark'){const x=X(a.t),y=g.yP(a.p);ctx.setLineDash([]);ctx.beginPath();const d=a.dir==='up'?-1:1;ctx.moveTo(x,y+d*-18*-1*-1);ctx.moveTo(x,y-d*6);ctx.lineTo(x-6,y-d*16);ctx.lineTo(x+6,y-d*16);ctx.closePath();ctx.fill();if(a.lb){ctx.textAlign='center';ctx.fillText(a.lb,x,y-d*26);}}
    else if(a.k==='text'){ctx.setLineDash([]);ctx.textAlign='center';ctx.fillText(a.lb,X(a.t),g.yP(a.p));}
    else if(a.k==='dot'){ctx.setLineDash([]);ctx.beginPath();ctx.arc(X(a.t),g.yP(a.p),3.5,0,7);ctx.fill();if(a.lb){ctx.textAlign='center';ctx.fillText(a.lb,X(a.t),g.yP(a.p)+(a.dn?14:-12));}}}
  ctx.restore();}
function hook(){const t=TC();if(t&&t.chart&&!t.chart.ov){t.chart.ov=ov;}return !!t;}
function put(group,items){for(let i=ANN.length-1;i>=0;i--)if(ANN[i].g===group&&group!=='user')ANN.splice(i,1);for(const it of items)ANN.push({id:nid++,g:group,on:true,col:COL.user,...it});sync();}
function remove(group){for(let i=ANN.length-1;i>=0;i--)if(ANN[i].g===group)ANN.splice(i,1);sync();}
function sync(){const t=TC();if(t)t.dirty();paintTray();}
function build(kind,A){const c=A.c,L=c[A.n-1],t1=L.t,items=[];const iv=TC().chart.intervalMs;
  if(kind==='sr'){for(const z of A.sup)items.push({k:'zone',lo:z.lo,hi:z.hi,col:COL.sup,lb:'Support ('+z.touches+' touches)',t0:c[Math.max(0,z.rec-30)].t});for(const z of A.res)items.push({k:'zone',lo:z.lo,hi:z.hi,col:COL.res,lb:'Resistance ('+z.touches+' touches)',t0:c[Math.max(0,z.rec-30)].t});
    if(A.pdl){const m={pdh:'Prev day high',pdl:'Prev day low',pwh:'Prev week high',pwl:'Prev week low'};for(const k in A.pdl)items.push({k:'hline',p:A.pdl[k],col:'#8fa3c8',dash:[3,5],w:1,lb:m[k]});}}
  if(kind==='trend'&&A.tl){const a=A.tl;items.push({k:'tline',t0:a.a.t,p0:a.a.p,t1:a.b.t,p1:a.b.p,col:COL.trend,w:2,lb:(a.kind==='up'?'Uptrend line':'Downtrend line')+' ('+a.touches+' touches'+(a.broken?', broken':'')+')'});items.push({k:'dot',t:a.a.t,p:a.a.p,col:COL.trend,dn:a.kind==='up'},{k:'dot',t:a.b.t,p:a.b.p,col:COL.trend,dn:a.kind==='up'});}
  if(kind==='fib'&&A.fib){const f=A.fib;items.push({k:'fib',t0:f.a.t,p0:f.a.p,t1:f.b.t,p1:f.b.p,lv:f.lv,col:COL.fib,dash:[4,4],w:1.2});}
  if(kind==='structure'){for(const s of A.lab.slice(-6))items.push({k:'dot',t:s.t,p:s.p,col:COL.st,lb:s.lb,dn:s.ty==='L'});if(A.brk){const b=A.brk;items.push({k:'seg',t0:b.lvl.t,p0:b.lvl.p,t1:t1,p1:b.lvl.p,col:COL.st,dash:[6,4],w:1.5,lb:b.name});}}
  if(kind==='patterns'){const seen=new Set();for(const p of A.pat.slice(-8)){const k=p.i+p.name;if(seen.has(k))continue;seen.add(k);const x=c[p.i];items.push({k:'mark',t:x.t,p:p.dir==='bear'?x.h:x.l,dir:p.dir==='bear'?'down':'up',col:p.dir==='bull'?COL.sup:p.dir==='bear'?COL.res:COL.pat,lb:p.name});}
    for(const p of A.cp){if(p.a&&p.b&&p.neck!=null)items.push({k:'seg',t0:p.a.t,p0:p.a.p,t1:p.b.t,p1:p.b.p,col:COL.pat,w:2,lb:p.name},{k:'hline',p:p.neck,t0:p.a.t,col:COL.pat,dash:[5,4],w:1,lb:'Neckline'});else if(p.a&&p.b&&p.d)items.push({k:'seg',t0:p.a.t,p0:p.a.p,t1:p.b.t,p1:p.b.p,col:COL.pat,w:2},{k:'seg',t0:p.b.t,p0:p.b.p,t1:p.d.t,p1:p.d.p,col:COL.pat,w:2,lb:p.name});}}
  if(kind==='fvg')for(const f of A.fvg.slice(-4))items.push({k:'rect',t0:f.t,t1:t1+iv*8,lo:f.lo,hi:f.hi,col:f.dir==='bull'?COL.fvgb:COL.fvgr,lb:'FVG '+(f.dir==='bull'?'bull':'bear')});
  if(kind==='ob')for(const o of A.ob)items.push({k:'rect',t0:o.t,t1:t1+iv*8,lo:o.lo,hi:o.hi,col:COL.ob,lb:(o.dir==='bull'?'Bullish':'Bearish')+' order block'});
  if(kind==='liquidity'){for(const e of A.eq)items.push({k:'hline',p:e.p,t0:e.t0,col:COL.liq,dash:[2,4],w:1.2,lb:e.ty==='H'?'Equal highs (buy-side liquidity)':'Equal lows (sell-side liquidity)'});for(const s of A.sweeps)items.push({k:'mark',t:s.t,p:s.p,dir:s.ty==='H'?'down':'up',col:COL.liq,lb:'Sweep'});}
  return items;}
const KINDS=['sr','trend','fib','structure','patterns','fvg','ob','liquidity'];
function curA(){hook();const t=TC();if(!t||!t.chart||!t.chart.c.length)return null;return analyze(t.chart.c,t.chart.intervalMs);}
function annotate(kind){const A=curA();if(!A)return{ok:false,msg:'Chart par abhi candle data loaded nahi hai.'};
  if(kind==='clear'){for(const k of KINDS)remove(k);return{ok:true,msg:'Ruoxi ki saari drawing hata di.'};}
  const items=build(kind,A);if(!items.length)return{ok:true,empty:true,msg:({sr:'Is chart par abhi koi clear zone nahi mila (do ya zyada touches wala).',trend:'Abhi clear trendline nahi banti, market range me hai.',fib:'Abhi koi clear swing nahi mila jis par Fibonacci lagaya ja sake.',structure:'Structure points abhi kam hain.',patterns:'Pichhle candles me koi pattern nahi mila.',fvg:'Abhi koi unfilled FVG nahi hai.',ob:'Abhi koi clear order block nahi mila.',liquidity:'Abhi equal highs/lows ya sweep nahi dikha.'})[kind]||'Kuch nahi mila.'};
  put(kind,items.map(x=>({...x})));return{ok:true,n:items.length};}
/* ---- data block for the AI (real measured numbers only) ---- */
function dataBlock(){const t=TC();if(!t||!t.chart||!t.chart.c.length)return'';const ch=t.chart,A=analyze(ch.c,ch.intervalMs);if(!A)return'Chart has too few candles to analyse.';const I=A.ind,z=a=>a.map(x=>fp(x.lo)+'-'+fp(x.hi)+' ('+x.touches+' touches)').join(', ')||'none';
  const lag=Date.now()-A.last.t-ch.intervalMs,live=(t.wsOk()&&lag<ch.intervalMs*2+15000)?'LIVE (Binance stream, newest candle is current)':lag<ch.intervalMs*3+60000?'RECENT (Binance REST, newest candle is about '+Math.max(0,Math.round(lag/60000))+' min old)':'HISTORICAL / DELAYED (newest candle is '+Math.round(lag/60000)+' min old; the live stream is not confirmed)';
  const lines=[`Instrument ${t.sym()} on Binance spot, timeframe ${t.tf()}, ${ch.c.length} candles loaded. Data status: ${live}.`,`Last close ${fp(A.px)}; ATR14 ${fp(I.atr)}.`,`Trend by swings: ${A.trend}.${A.H.length>1?' Last swing highs '+fp(A.H[A.H.length-2].p)+' then '+fp(A.H[A.H.length-1].p)+'.':''}${A.L.length>1?' Last swing lows '+fp(A.L[A.L.length-2].p)+' then '+fp(A.L[A.L.length-1].p)+'.':''}`,`Support zones below price: ${z(A.sup)}. Resistance zones above: ${z(A.res)}.`];
  if(A.brk)lines.push(`Latest structure break: ${A.brk.name} ${A.brk.dir}, price closed beyond swing at ${fp(A.brk.lvl.p)}.`);
  if(A.tl)lines.push(`Trendline (${A.tl.kind}) through two swings, ${A.tl.touches} touches, ${A.tl.broken?'price has closed through it':'not broken'}.`);
  if(A.fib)lines.push(`Fib retracement of latest ${A.fib.up?'up':'down'} swing ${fp(A.fib.a.p)} to ${fp(A.fib.b.p)}: `+A.fib.lv.map(l=>(l.r*100).toFixed(1)+'%='+fp(l.p)).join(', ')+'.');
  const ind=[];for(const k of['ema9','ema20','ema50','ema100','ema200'])if(I[k]!=null)ind.push(k.toUpperCase()+' '+fp(I[k]));if(I.rsi!=null)ind.push('RSI14 '+I.rsi.toFixed(1));if(I.macd)ind.push('MACD hist '+I.macd.h.toFixed(4)+(I.macd.h>I.macd.hp?' rising':' falling'));if(ind.length)lines.push('Indicators: '+ind.join(', ')+'.');
  if(A.pat.length)lines.push('Recent candle patterns (candles ago): '+A.pat.slice(-6).map(p=>p.name+' ('+(A.n-1-p.i)+')').join(', ')+'.');if(A.cp.length)lines.push('Swing patterns: '+A.cp.map(p=>p.name).join(', ')+'.');
  if(A.fvg.length)lines.push(A.fvg.length+' unfilled FVG(s), latest '+A.fvg[A.fvg.length-1].dir+' '+fp(A.fvg[A.fvg.length-1].lo)+'-'+fp(A.fvg[A.fvg.length-1].hi)+'.');if(A.ob.length)lines.push('Order blocks: '+A.ob.map(o=>o.dir+' '+fp(o.lo)+'-'+fp(o.hi)).join(', ')+'.');
  if(A.eq.length)lines.push('Equal highs/lows: '+A.eq.map(e=>(e.ty==='H'?'EQH ':'EQL ')+fp(e.p)).join(', ')+'.');if(A.sweeps.length)lines.push('Recent liquidity sweeps: '+A.sweeps.length+'.');
  return lines.join('\n');}
/* ---- check the student's own drawings against the real candles ---- */
function checkDrawings(){const t=TC(),mine=ANN.filter(a=>a.g==='user');if(!mine.length)return'Abhi tumne chart par koi drawing nahi banayi. Pehle H-line, Trend ya Zone tool se draw karo, phir main check karungi.';
  const A=curA();if(!A)return'Chart data nahi mila.';const c=A.c,iv=t.chart.intervalMs,out=[];
  for(const a of mine){if(a.k==='hline'||a.k==='zone'){const lo=a.k==='hline'?a.p:a.lo,hi=a.k==='hline'?a.p:a.hi,mid=(lo+hi)/2,tl=Math.max(A.tol,(hi-lo)/2);let touch=0,rev=0;for(let i=0;i<A.n-1;i++){const x=c[i];if(x.l-tl<=hi&&x.h+tl>=lo&&!(x.l>hi&&x.h>hi)&&!(x.h<lo)){touch++;const nx=c[i+1];if((x.c>mid&&nx.c>x.c)||(x.c<mid&&nx.c<x.c))rev++;}}
      const near=A.zones.slice().sort((p,q)=>Math.abs(p.mid-mid)-Math.abs(q.mid-mid))[0],d=near?Math.abs(near.mid-mid)/A.px*100:null;
      out.push(`${a.k==='hline'?'Line':'Zone'} ${fp(mid)}: price ne ${touch} candles me is area ko chhua. ${touch>=3?'Ye area kaafi baar test hua hai, to wazandar lagta hai.':touch>=1?'Sirf kam baar test hua, level kamzor ho sakta hai.':'Yahan history me price ne is level ko chhua hi nahi, ye shayad sahi jagah nahi.'}${near&&d!=null?(d<0.3?` Mera measured zone ${fp(near.lo)}-${fp(near.hi)} bhi lagbhag yahin hai, achha.`:` Mera nearest measured zone ${fp(near.lo)}-${fp(near.hi)} hai, tumhari line usse ${d.toFixed(2)}% door hai.`):''}`);}
    else if(a.k==='tline'){const s=(a.p1-a.p0)/((idxOfT(c,a.t1,iv)-idxOfT(c,a.t0,iv))||1);let touch=0,broke=0;const i0=Math.max(0,Math.floor(idxOfT(c,a.t0,iv)));for(let i=i0;i<A.n;i++){const y=a.p0+s*(i-idxOfT(c,a.t0,iv));if(Math.abs(c[i].l-y)<=A.tol*.6||Math.abs(c[i].h-y)<=A.tol*.6)touch++;if((s>0&&c[i].c<y-A.tol*.3)||(s<0&&c[i].c>y+A.tol*.3))broke++;}
      out.push(`Trendline: price ne ise ${touch} baar chhua aur ${broke} candles ne ise galat side par close kiya. ${broke>3?'Ye line toot chuki hai, ya galat jagah lagi hai.':touch>=3?'Teen ya zyada touches, line mazboot hai.':'Do touches kaafi kam hain, ise abhi confirm nahi mana ja sakta.'} Trendline hamesha swing highs ya lows par lagti hai, candle bodies par nahi.`);}}
  return out.join('\n')+'\nYaad rakho, ye education hai aur level guaranteed nahi hota.';}
/* ---- drawing tools on the chart ---- */
let tool=null,drag=null,layer=null;
function toP(e){const ch=TC().chart,tr=ch.tr,r=ch.cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(!tr||x>tr.pw)return null;const idx=tr.right-(tr.pw-x-tr.sp/2)/tr.sp;return{t:tOfIdx(ch.c,idx,ch.intervalMs),p:tr.pmax-(y-tr.padT)/(tr.cB-tr.padT)*(tr.pmax-tr.pmin)};}
function setTool(k){tool=tool===k?null:k;if(!layer){const h=$('#host');if(!h)return;layer=document.createElement('div');layer.style.cssText='position:absolute;left:0;top:0;right:84px;bottom:0;z-index:6;touch-action:none;cursor:crosshair';h.appendChild(layer);
    layer.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const q=toP(e);if(!q)return;layer.setPointerCapture(e.pointerId);if(tool==='hline'){ANN.push({id:nid++,g:'user',on:true,k:'hline',p:q.p,col:COL.user,lb:fp(q.p),w:1.6});sync();return;}if(tool==='text'){const s=prompt('Label:');if(s){ANN.push({id:nid++,g:'user',on:true,k:'text',t:q.t,p:q.p,col:COL.user,lb:s});sync();}return;}drag={a:q,b:q};});
    layer.addEventListener('pointermove',e=>{if(!drag)return;e.preventDefault();const q=toP(e);if(q)drag.b=q;prev();});
    layer.addEventListener('pointerup',e=>{if(!drag)return;const{a,b}=drag;drag=null;remove('prev');if(Math.abs(a.p-b.p)<1e-12&&a.t===b.t)return;let it;if(tool==='tline')it={k:'tline',t0:a.t,p0:a.p,t1:b.t,p1:b.p,col:COL.user,w:1.8};else if(tool==='zone')it={k:'zone',lo:Math.min(a.p,b.p),hi:Math.max(a.p,b.p),t0:Math.min(a.t,b.t),col:COL.user,lb:'My zone'};else if(tool==='rect')it={k:'rect',t0:Math.min(a.t,b.t),t1:Math.max(a.t,b.t),lo:Math.min(a.p,b.p),hi:Math.max(a.p,b.p),col:COL.user};else if(tool==='arrow')it={k:'seg',t0:a.t,p0:a.p,t1:b.t,p1:b.p,col:COL.user,w:2};if(it){ANN.push({id:nid++,g:'user',on:true,...it});sync();}});}
  layer.style.display=tool?'block':'none';paintTray();}
function prev(){remove('prev');const{a,b}=drag;let it=null;if(tool==='tline'||tool==='arrow')it={k:'seg',t0:a.t,p0:a.p,t1:b.t,p1:b.p,col:'#ffffff88',w:1.5};else it={k:'rect',t0:Math.min(a.t,b.t),t1:Math.max(a.t,b.t),lo:Math.min(a.p,b.p),hi:Math.max(a.p,b.p),col:'#ffffff88'};ANN.push({id:nid++,g:'prev',on:true,...it});sync();}
/* tray on the chart */
const CSS=`#rxTray{position:absolute;left:6px;bottom:6px;z-index:7;display:flex;flex-direction:column;gap:4px;align-items:flex-start;width:calc(100% - 96px);font:600 11px system-ui,sans-serif}
#rxTray .row{display:flex;flex-wrap:nowrap;gap:4px;overflow-x:auto;max-width:100%;scrollbar-width:none}#rxTray .row::-webkit-scrollbar{display:none}#rxTray button,#rxTray .pl{white-space:nowrap;flex:none}#rxTray button,#rxTray .pl{border:1px solid rgba(160,170,200,.4);background:rgba(18,22,34,.82);color:#e8ecf8;border-radius:999px;padding:5px 9px;font:inherit;backdrop-filter:blur(6px)}
#rxTray button.on{background:#6a5cff;border-color:#6a5cff}#rxTray .pl{display:flex;gap:6px;align-items:center}#rxTray .pl b{cursor:pointer;opacity:.8}#rxTray .pl.off{opacity:.5}
#rxLearn{position:fixed;inset:0;z-index:2147481000;background:var(--bg,#0b0f1a);color:var(--fg,#e8ecf8);display:none;flex-direction:column;font:500 14px/1.45 system-ui,-apple-system,sans-serif}
body.light #rxLearn{background:#f6f7fb;color:#1b2233}#rxLearn.on{display:flex}
#rxLearn .hd{display:flex;gap:8px;align-items:center;padding:12px 14px;border-bottom:1px solid rgba(140,150,180,.25)}#rxLearn .hd b{font-size:16px}
#rxLearn button{font:inherit;border:1px solid rgba(140,150,180,.4);background:rgba(140,150,180,.14);color:inherit;border-radius:12px;padding:8px 12px;min-height:38px}#rxLearn button.pri{background:#6a5cff;border-color:#6a5cff;color:#fff}#rxLearn button.on{background:#6a5cff;color:#fff;border-color:#6a5cff}
#rxLearn .lqt,#rxLearn .lqv{display:flex;gap:6px;padding:8px 14px;overflow:auto}#rxLearn .bd{flex:1;overflow:auto;padding:10px 14px 90px}
#rxLearn .mod{border:1px solid rgba(140,150,180,.28);border-radius:14px;margin:8px 0;overflow:hidden}#rxLearn .mod>div:first-child{padding:11px 13px;font-weight:700;display:flex;justify-content:space-between;cursor:pointer;background:rgba(140,150,180,.1)}
#rxLearn .ls{padding:9px 13px;border-top:1px solid rgba(140,150,180,.18);display:flex;gap:8px;align-items:center;cursor:pointer}#rxLearn .ls small{opacity:.7;margin-left:auto}
#rxLearn .stg{display:flex;gap:4px;overflow:auto;padding:4px 0 10px}#rxLearn .stg span{white-space:nowrap;font-size:12px;padding:4px 9px;border-radius:999px;background:rgba(140,150,180,.16)}#rxLearn .stg span.on{background:#6a5cff;color:#fff}#rxLearn .stg span.dn{background:rgba(52,201,143,.3)}
#rxLearn .box{background:rgba(140,150,180,.12);border-radius:14px;padding:12px 14px;margin:8px 0;white-space:pre-wrap}#rxLearn .q{margin:10px 0}#rxLearn .opt{display:block;width:100%;text-align:left;margin:6px 0}#rxLearn .opt.ok{background:#1e9e6a;color:#fff}#rxLearn .opt.bad{background:#d24b52;color:#fff}
#rxLearn .in{position:fixed;left:0;right:0;bottom:0;display:flex;gap:6px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:inherit;border-top:1px solid rgba(140,150,180,.25)}#rxLearn .in input{flex:1;min-width:0;border-radius:12px;border:1px solid rgba(140,150,180,.4);background:rgba(140,150,180,.1);color:inherit;padding:10px;font:inherit}
#rxLearn .pill{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2;display:none}#rxBack{position:fixed;left:10px;right:10px;bottom:12px;z-index:2147481500;background:#1d2236;color:#fff;border-radius:16px;padding:10px 12px;display:none;gap:10px;align-items:center;box-shadow:0 10px 40px rgba(0,0,0,.45);font:600 13px system-ui}#rxBack span{flex:1;max-height:4.2em;overflow:auto}#rxBack button{background:#6a5cff;color:#fff;border:0;border-radius:10px;padding:8px 12px;font:inherit}`;
function trayInit(){if($('#rxTray')||!$('#host'))return;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const t=document.createElement('div');t.id='rxTray';$('#host').appendChild(t);
  t.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,v=b.dataset.v;e.stopPropagation();
    if(a==='open'){trayOpen=!trayOpen;paintTray();}else if(a==='ann'){const r=annotate(v);if(r.empty)toastMsg(r.msg);}else if(a==='tool')setTool(v);else if(a==='tg'){ANN.filter(x=>x.g===v).forEach(x=>x.on=!x.on);sync();}else if(a==='rm'){remove(v);}
    else if(a==='undo'){for(let i=ANN.length-1;i>=0;i--)if(ANN[i].g==='user'){ANN.splice(i,1);break;}sync();}else if(a==='check'){const s=checkDrawings();toastMsg(s,9000);AP()&&AP().note&&AP().note('Meri drawing check karo',s);}else if(a==='learn')open();});
  ['pointerdown','click'].forEach(ev=>t.addEventListener(ev,e=>e.stopPropagation()));paintTray();}
let trayOpen=false;
function toastMsg(s,ms){let b=$('#rxToast');if(!b){b=document.createElement('div');b.id='rxToast';b.style.cssText='position:fixed;left:12px;right:12px;bottom:90px;z-index:2147481800;background:#1d2236;color:#fff;border-radius:14px;padding:12px 14px;font:500 13px/1.4 system-ui;white-space:pre-wrap;box-shadow:0 10px 40px rgba(0,0,0,.45);display:none';document.body.appendChild(b);b.onclick=()=>{b.style.display='none';};}b.textContent=s;b.style.display='block';clearTimeout(b._t);b._t=setTimeout(()=>{b.style.display='none';},ms||5000);}
function paintTray(){const t=$('#rxTray');if(!t)return;const gs=[...new Set(ANN.filter(a=>a.g!=='prev').map(a=>a.g))];
  t.innerHTML=`<div class="row"><button data-a="open" class="${trayOpen?'on':''}">Teach tools</button><button data-a="learn">Teaching mode</button></div>`+(trayOpen?`<div class="row">${KINDS.map(k=>`<button data-a="ann" data-v="${k}">${GN[k]}</button>`).join('')}<button data-a="ann" data-v="clear">Clear Ruoxi</button></div><div class="row">${[['hline','H-line'],['tline','Trendline'],['zone','Zone'],['rect','Box'],['arrow','Arrow'],['text','Label']].map(([k,n])=>`<button data-a="tool" data-v="${k}" class="${tool===k?'on':''}">${n}</button>`).join('')}<button data-a="undo">Undo mine</button><button data-a="check">Check my drawing</button></div>`:'')
   +(gs.length?`<div class="row">${gs.map(g=>{const on=ANN.some(a=>a.g===g&&a.on);return`<span class="pl ${on?'':'off'}"><span data-a="tg" data-v="${g}" style="cursor:pointer">${on?'●':'○'} ${GN[g]||g}</span><b data-a="rm" data-v="${g}" aria-label="Remove">✕</b></span>`;}).join('')}</div>`:'');}
/* ================= student progress ================= */
const PK='rxLearnProg';let P={level:'beginner',done:{},understood:[],revise:[],quizzes:[],mistakes:{},history:[]},loaded=false,saveT=0;
function loadLocal(){try{const x=JSON.parse(localStorage.getItem(PK)||'null');if(x)P={...P,...x};}catch(e){}}
async function loadCloud(){if(loaded)return;loaded=true;loadLocal();try{const cl=window.__cloud,u=cl&&cl.user&&cl.user();if(!u)return;const{data}=await cl.sb().from('learn_progress').select('data').eq('user_id',u.id).maybeSingle();if(data&&data.data&&Object.keys(data.data).length){const d=data.data;P={...P,...d,done:{...P.done,...(d.done||{})}};}}catch(e){}}
function savePrg(){try{localStorage.setItem(PK,JSON.stringify(P));}catch(e){}clearTimeout(saveT);saveT=setTimeout(async()=>{try{const cl=window.__cloud,u=cl&&cl.user&&cl.user();if(!u)return;await cl.sb().from('learn_progress').upsert({user_id:u.id,data:P,updated_at:new Date().toISOString()});}catch(e){}},1500);}
const hist=(w)=>{P.history.unshift({t:Date.now(),w});P.history=P.history.slice(0,40);};
function mark(topic,ok){topic=String(topic||'').slice(0,60);if(!topic)return;if(ok===true){if(!P.understood.includes(topic))P.understood.push(topic);P.revise=P.revise.filter(x=>x!==topic);}else if(ok===false){if(!P.revise.includes(topic))P.revise.push(topic);P.mistakes[topic]=(P.mistakes[topic]||0)+1;}P.understood=P.understood.slice(-80);P.revise=P.revise.slice(-40);savePrg();}
const prgText=()=>{const nd=Object.keys(P.done).length,tot=MODS.reduce((s,m)=>s+m.l.length,0),q=P.quizzes.slice(0,5);return`level ${P.level}; ${nd}/${tot} lessons done; understood: ${P.understood.slice(-6).join(', ')||'none yet'}; needs revision: ${P.revise.slice(-5).join(', ')||'none'}; recent quiz: ${q.map(x=>x.topic+' '+x.s+'/'+x.n).join(', ')||'none'}`;};
/* ================= curriculum ================= */
const MODS=[
{id:'A',t:'Market fundamentals',l:[['How financial markets work'],['Buyers, sellers, supply and demand'],['Liquidity'],['Market orders and limit orders'],['Bid, ask and spread'],['Volume and volatility'],['Trading sessions'],['Market structure basics','market_structure','structure'],['Bullish and bearish markets','bull_bear_candle']]},
{id:'B',t:'Candlestick analysis',l:[['Open, High, Low, Close','candle_anatomy'],['Bullish and bearish candles','bull_bear_candle','patterns'],['Doji','doji','patterns'],['Hammer and Inverted Hammer','hammer','patterns'],['Shooting Star and Hanging Man','shooting_star','patterns'],['Bullish and Bearish Engulfing','engulfing','patterns'],['Morning Star and Evening Star','morning_star','patterns'],['Piercing Pattern and Dark Cloud Cover','','patterns'],['Three White Soldiers and Three Black Crows','','patterns'],['Inside Bar and Outside Bar','','patterns'],['Marubozu','','patterns'],['Tweezer Top and Bottom','','patterns']]},
{id:'C',t:'Support and resistance',l:[['Horizontal support and resistance','support_resistance','sr'],['Zones and multiple-touch levels','support_resistance','sr'],['Previous day and week high and low','','sr'],['Role reversal, breakouts and retests','breakout_retest','sr'],['Fake breakouts and rejection candles','breakout_retest','sr'],['Strong and weak levels','','sr']]},
{id:'D',t:'Trendlines',l:[['Uptrend and downtrend lines','trendline','trend'],['Placing a trendline on swing points','trendline','trend'],['Trendline breakouts and retests','trendline','trend'],['False breaks','','trend'],['Channels','','trend']]},
{id:'E',t:'Chart patterns',l:[['Head and Shoulders, Inverse','head_shoulders','patterns'],['Double Top and Double Bottom','double_top','patterns'],['Triple Top and Bottom','','patterns'],['Triangles','triangle'],['Bull Flag and Bear Flag','bull_flag'],['Rising and Falling Wedge'],['Rectangle'],['Cup and Handle'],['Rounding Bottom and Top']]},
{id:'F',t:'Indicators',l:[['RSI'],['MACD'],['Moving averages and EMA 9, 20, 50, 100, 200'],['Bollinger Bands'],['VWAP'],['ATR'],['Fibonacci Retracement','fibonacci','fib'],['Fibonacci Extension','fibonacci','fib'],['Volume Profile'],['Stochastic RSI'],['ADX'],['Supertrend']]},
{id:'G',t:'ICT / Smart Money',l:[['BOS, CHoCH and MSS','market_structure','structure'],['Order Blocks','order_block','ob'],['Fair Value Gaps','fvg','fvg'],['Liquidity sweeps','liquidity_sweep','liquidity'],['Buy-side and sell-side liquidity, equal highs and lows','liquidity_sweep','liquidity'],['Premium and Discount','','fib'],['Inducement and displacement']]},
{id:'H',t:'Risk management',l:[['Stop Loss and Take Profit','risk_reward'],['Risk-to-Reward ratio','risk_reward'],['Position sizing'],['Leverage and margin'],['Drawdown and maximum risk'],['Trading psychology: overtrading and revenge trading'],['Trading journal']]}];
for(const m of MODS)m.l=m.l.map((x,i)=>({id:m.id+(i+1),t:x[0],board:x[1]||'',chart:x[2]||'',mod:m.id}));
const allL=()=>MODS.flatMap(m=>m.l);const lessonById=id=>allL().find(l=>l.id===id);
const LEVELS=['beginner','intermediate','advanced','professional'];
/* ================= AI calls ================= */
let log=[];const post=async b=>{const r=await AP().fn('ruoxi-teach',b);const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Teacher unavailable');return j;};
async function teach(msg,lesson){const j=await post({mode:'teach',message:msg,level:P.level,history:log.slice(-6),data:dataBlock(),progress:prgText(),lesson:lesson||''});log.push({role:'user',content:msg},{role:'assistant',content:j.say});log=log.slice(-12);return j;}
/* ================= tools executed from the AI answer ================= */
const SYMA=[[/btc|bitcoin|बिटकॉइन/i,'BTCUSDT'],[/eth|ethereum|इथेरियम/i,'ETHUSDT'],[/gold|xau|paxg|सोना|गोल्ड/i,'PAXGUSDT'],[/sol(ana)?\b/i,'SOLUSDT'],[/bnb/i,'BNBUSDT'],[/xrp/i,'XRPUSDT'],[/doge/i,'DOGEUSDT'],[/ada|cardano/i,'ADAUSDT'],[/avax/i,'AVAXUSDT'],[/link/i,'LINKUSDT']];
const NOSYM=/(eur\s*usd|gbp\s*usd|usd\s*jpy|nifty|bank\s*nifty|sensex|forex)/i,NOTF=/(\b6\s*(h|hour|ghanta)|\b12\s*(h|hour|ghanta)|\b1\s*w\b|weekly|week|हफ्त)/i;
const TFM=[[/\b1\s*m\b|1 min|one minute|1 मिनट/i,'1m'],[/\b3\s*m\b|3 min/i,'3m'],[/\b5\s*m\b|5 min|5 मिनट/i,'5m'],[/\b15\s*m\b|15 min|15 मिनट/i,'15m'],[/\b30\s*m\b|30 min/i,'30m'],[/\b1\s*h\b|1 hour|hourly|1 घंटा/i,'1h'],[/\b4\s*h\b|4 hour/i,'4h'],[/\b1\s*d\b|daily|1 day|दैनिक/i,'1d']];
async function goChart(){try{window.__setPage&&window.__setPage('market');}catch(e){}await sleep(500);const h=$('#host');if(h)h.scrollIntoView({behavior:'smooth',block:'center'});trayInit();hook();await sleep(300);return !!h;}
async function setMarket(text){const t=TC();if(!t)return'';let note='';if(NOSYM.test(text))note+='EURUSD, GBPUSD, USDJPY aur NIFTY ka data is website ke data source (Binance) me nahi hai, isliye main unhe nahi dikha sakti. Available: BTC, ETH, Gold (PAXG token), SOL, BNB, XRP, DOGE, ADA, AVAX, LINK. ';
  if(NOTF.test(text))note+='6h, 12h aur 1 week timeframe abhi chart me nahi hain. Available: 1m, 3m, 5m, 15m, 30m, 1h, 4h, 1d. ';
  const s=SYMA.find(([r])=>r.test(text));const f=TFM.find(([r])=>r.test(text));let ch=false;
  if(s&&s[1]!==t.sym()){t.setSym(s[1]);ch=true;}if(f&&f[1]!==t.tf()){t.setTf(f[1]);ch=true;}
  if(ch){await sleep(500);for(let i=0;i<24;i++){const ov=$('#loadov');if(!ov||ov.style.display==='none'||!ov.offsetParent)break;await sleep(250);}await sleep(400);}
  if(/gold|xau|सोना|गोल्ड/i.test(text)&&s)note+='Gold ke liye PAXG token (1 token = 1 oz gold) ka chart dikha rahi hu, ye XAUUSD ka exact spot price nahi hai. ';
  return note;}
const BOARDG=[[/candle|कैंडल/i,'candle_anatomy'],[/doji/i,'doji'],[/hammer/i,'hammer'],[/shooting|hanging/i,'shooting_star'],[/engulf/i,'engulfing'],[/morning|evening/i,'morning_star'],[/support|resist|सपोर्ट|रेज/i,'support_resistance'],[/breakout|retest/i,'breakout_retest'],[/trend/i,'trendline'],[/structure|bos|choch|mss/i,'market_structure'],[/order ?block/i,'order_block'],[/fvg|fair value|gap/i,'fvg'],[/liquidity|sweep|stop hunt/i,'liquidity_sweep'],[/fib/i,'fibonacci'],[/double (top|bottom)/i,'double_top'],[/head and shoulder|h&s/i,'head_shoulders'],[/flag/i,'bull_flag'],[/triangle|wedge/i,'triangle'],[/risk|reward|stop loss|take profit|position/i,'risk_reward']];
const guessBoard=s=>{const m=BOARDG.find(([r])=>r.test(s));return m?m[1]:null;};
const CHARTG=[[/support|resist|level|सपोर्ट/i,'sr'],[/trend/i,'trend'],[/fib/i,'fib'],[/structure|bos|choch|mss/i,'structure'],[/pattern|candle|doji|hammer|engulf|star/i,'patterns'],[/fvg|fair value|gap/i,'fvg'],[/order ?block/i,'ob'],[/liquidity|sweep|equal/i,'liquidity']];
const guessChart=s=>{const m=CHARTG.find(([r])=>r.test(s));return m?m[1]:null;};
function voiceSpeak(){const v=window.__rxVoice;if(v&&v.sayText&&v.state&&v.state()!=='off')return t=>v.sayText(t);return null;}
async function showBoard(topic){if(!BD()||!BD().has(topic))return false;const sp=voiceSpeak();BD().setOnClose(()=>{});if(panel&&panel.classList.contains('on'))panel.classList.remove('on');BD().play(topic,{speak:sp});return true;}
let pendingOffer=null,lastTopic='',active=0;
async function runTools(res,userText){const out=[];
  if(res.chart&&res.chart.length){const note=await setMarket(userText);await goChart();if(note)out.push(note);for(const k of res.chart){const r=annotate(k);if(r.empty)out.push(r.msg);await sleep(350);}back('Ruoxi ne chart par draw kar diya. Neeche Teach tools se hide ya remove kar sakte ho.');}
  return out.join(' ');}
function back(msg){let b=$('#rxBack');if(!b){b=document.createElement('div');b.id='rxBack';b.innerHTML='<span></span><button id="rxBk1">Back to lesson</button><button id="rxBk2" style="background:#444">Hide</button>';document.body.appendChild(b);$('#rxBk1').onclick=()=>{b.style.display='none';open();};$('#rxBk2').onclick=()=>{b.style.display='none';};}b.firstChild.textContent=msg;b.style.display='flex';clearTimeout(b._t);b._t=setTimeout(()=>{b.style.display='none';},9000);}
/* ================= chat/voice entry ================= */
const TEACHTERM=/(support|resistance|candle|candlestick|doji|hammer|engulf|shooting star|morning star|evening star|trendline|trend line|breakout|retest|fibonacci|\bfib\b|order ?block|\bfvg\b|fair value|liquidity|sweep|\bbos\b|choch|\bmss\b|\brsi\b|macd|\bema\b|moving average|bollinger|vwap|\batr\b|stop ?loss|take ?profit|risk ?(to ?)?reward|position siz|market structure|head and shoulder|double top|double bottom|bull flag|bear flag|triangle|wedge|chart pattern|indicator|supply and demand|spread|leverage|margin|drawdown|inducement|displacement|premium|discount|सपोर्ट|रेज़िस्टेंस|रेजिस्टेंस|कैंडल|ट्रेंडलाइन|फिबोनाची|लिक्विडिटी)/i;
const TEACHASK=/(samjh|samajh|sikh|sikha|explain|kya hai|kya hota|what is|what are|teach|batao|bata do|dikhao|dikha|draw|bana|show me|how (does|do)|kaise|why|kyun|kyu|समझ|सिख|क्या है|क्या होता|बताओ|दिखाओ|कैसे|क्यों)/i;
const TEACHSTRONG=/(\bteach me\b|teaching mode|sikhao|sikhna|sikha do|trading sikh|lesson|whiteboard|blackboard|white board|black board|\bboard\b.*\b(par|pe|on)\b|drawing (bana|banao)|chart (analysis|samjh|explain)|is chart|my chart|mera chart|chart par|chart pe|सिखाओ|ट्रेडिंग सिख|ब्लैकबोर्ड|व्हाइटबोर्ड)/i;
const CONFUSED=/(samajh nahi|samjh nahi|samaj nahi|nahi samjha|nahi samajh|confus|i (still )?don'?t understand|not clear|clear nahi|समझ नहीं|समझ में नहीं|फिर से|dobara|again explain)/i;
const SHOT=/(screenshot|chart image|photo)/i;
function intent(t){t=String(t||'');if(/\b(buy|sell)\b.*\b(btc|eth|sol|bnb|xrp|doge|ada|avax|link)\b|\b(open|close)\b.*\b(long|short)\b|trade (kholo|open|karo|kar do)/i.test(t)&&!/(what is|kya hai|explain|samjh)/i.test(t))return false;
  if(Date.now()-active<600000&&(CONFUSED.test(t)||pendingOffer))return true;
  return TEACHSTRONG.test(t)||(TEACHTERM.test(t)&&TEACHASK.test(t))||/\b(my|mere|mera)\b.*\bdrawing\b|drawing.*check/i.test(t);}
const YES=/^\s*(haan|han|ha|haa|yes|yeah|yep|ok|okay|sure|bilkul|zaroor|theek hai|thik hai|kar do|banao|bana do|ji|हाँ|हां|जी|ठीक है|बना दो|बनाओ)\b/i,NO=/^\s*(nahi|nahin|no|nope|na|mat|नहीं|नही)\b/i;
async function handle(text){active=Date.now();await loadCloud();text=String(text||'').trim();
  if(/(drawing|draw).*(check|dekho|dekh)|check.*drawing|mere?a? drawing/i.test(text)){await goChart();trayInit();return{say:checkDrawings()};}
  if(pendingOffer&&YES.test(text)){const o=pendingOffer;pendingOffer=null;const ok=await showBoard(o.board);return{say:ok?'Chalo, board khol rahi hu. Main ek ek step draw karke samjhati hu.':'Is topic ka ready board abhi nahi hai, main shabdon me samjhati hu.'};}
  if(pendingOffer&&NO.test(text)){pendingOffer=null;return{say:'Theek hai. Ya to apna sawal pucho, ya bolo "chart par dikhao" to main real chart par dikhaungi.'};}
  if(/(teaching mode|lesson|curriculum|course|sikhao$|trading sikh|सिखाओ|ट्रेडिंग सिख)/i.test(text)&&!TEACHTERM.test(text)){open();return{say:'Teaching mode khol diya. Apna level chuno aur koi lesson shuru karo. Ya sawal pucho, main sab ek ek karke samjhaungi.'};}
  if(/(blackboard|whiteboard|white board|black board|ब्लैकबोर्ड|व्हाइटबोर्ड)/i.test(text)&&!guessBoard(text)){BD().open();return{say:'Board khol diya. Isme tum khud draw kar sakte ho. Kisi concept ka diagram chahiye to bolo, jaise "support resistance board par samjhao".'};}
  const wantChart=/(chart|market).*(par|pe|on|me|mein)|(dikhao|draw|mark|show).*(chart|support|resist|trend|fib|level)|is chart|my chart|mera chart/i.test(text);
  const wantBoard=/(board|blackboard|whiteboard|drawing bana|draw karke|ब्लैकबोर्ड|व्हाइटबोर्ड)/i.test(text);
  let res;try{res=await teach(text,lastTopic);}catch(e){return{say:'Abhi teacher AI busy hai ('+(e.message||'error')+'). Thodi der baad try karo.'};}
  if(res.topic)lastTopic=res.topic;if(res.understood===true)mark(res.topic||lastTopic,true);else if(res.understood===false||CONFUSED.test(text))mark(res.topic||lastTopic,false);hist('asked: '+text.slice(0,60));savePrg();
  const bd=res.board||((wantBoard||CONFUSED.test(text)&&false)?guessBoard(text+' '+lastTopic):null);
  let say=res.say;const ch=(res.chart&&res.chart.length)?res.chart:(wantChart?[guessChart(text+' '+lastTopic)||'sr']:[]);
  const after=async()=>{let n='';if(ch.length){const t=await runTools({chart:ch},text);if(t)n=t;if(n)toastMsg(n,9000);}if(bd||wantBoard&&guessBoard(text+' '+lastTopic)){await showBoard(bd||guessBoard(text+' '+lastTopic));}else if(res.quiz){openQuiz(lastTopic);}};
  if((res.offer_board||CONFUSED.test(text))&&!bd&&!wantBoard){const g=guessBoard(text+' '+lastTopic);if(g){pendingOffer={board:g};if(!/drawing|board/i.test(say))say+=' Kya main tumhe ek drawing bana kar samjhaun?';}}
  return{say,after:(bd||ch.length||res.quiz||wantBoard)?()=>whenQuiet().then(after):null};}
async function whenQuiet(){const v=window.__rxVoice;if(!v||!v.state||v.state()==='off'){await sleep(300);return;}for(let i=0;i<12&&v.state()!=='speaking';i++)await sleep(250);for(let i=0;i<240&&v.state()==='speaking';i++)await sleep(250);}
/* ================= Teaching mode panel ================= */
let panel,view='lessons',cur=null,stageI=0,askLog=[],quizState=null,openMod='A';
const STAGES=['Introduction','Simple explanation','Visual demo','Real chart example','Practice','Your question','Knowledge test','Feedback','Next lesson'];
function open(){hook();trayInit();loadCloud().then(()=>{if(panel&&panel.classList.contains('on'))paintPanel();});if(!panel){const st=document.createElement('style');if(!$('#rxTray')){st.textContent=CSS;document.head.appendChild(st);}
    panel=document.createElement('div');panel.id='rxLearn';document.body.appendChild(panel);
    panel.addEventListener('click',onPanel);panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='lqIn'){e.preventDefault();askSend();}});panel.addEventListener('change',onFile);}
  panel.classList.add('on');paintPanel();}
function closePanel(){panel&&panel.classList.remove('on');}
function onFile(e){const f=e.target.files&&e.target.files[0];if(e.target.id==='lqFile'&&f)shot(f);}
function paintPanel(){if(!panel)return;const nd=Object.keys(P.done).length,tot=allL().length;
  panel.innerHTML=`<div class="hd"><b>Teaching mode</b><small style="opacity:.7">${nd}/${tot} lessons</small><span style="flex:1"></span><button data-p="board">Board</button><button data-p="x">Close</button></div>
  <div class="lqv">${LEVELS.map(l=>`<button data-lv="${l}" class="${P.level===l?'on':''}">${l[0].toUpperCase()+l.slice(1)}</button>`).join('')}</div>
  <div class="lqt">${[['lessons','Lessons'],['ask','Ask Ruoxi'],['progress','My progress']].map(([k,n])=>`<button data-v="${k}" class="${view===k?'on':''}">${n}</button>`).join('')}</div><div class="bd" id="lqBd"></div>${view==='ask'?`<div class="in"><input id="lqIn" placeholder="Sawal likho ya chart ke baare me pucho" autocomplete="off"><button data-p="send" class="pri">Send</button></div>`:''}`;
  const bd=$('#lqBd',panel);if(view==='lessons')bd.innerHTML=cur?lessonHTML():lessonsHTML();else if(view==='ask')bd.innerHTML=askHTML();else bd.innerHTML=progHTML();}
const firstOpen=()=>{for(const m of MODS)for(const l of m.l)if(!P.done[l.id])return m.id;return'H';};
function lessonsHTML(){const fo=firstOpen();return`<div class="box">Ruoxi ek AI teacher hai, insaan nahi. Ye sab education hai, financial advice nahi. Koi bhi pattern ya indicator guaranteed nahi hota.</div>`+MODS.map(m=>{const nd=m.l.filter(l=>P.done[l.id]).length,o=openMod===m.id;return`<div class="mod"><div data-mod="${m.id}"><span>${m.id}. ${m.t}</span><span>${nd}/${m.l.length} ${o?'▾':'▸'}</span></div>${o?m.l.map(l=>{const d=P.done[l.id],rv=P.revise.includes(l.t);return`<div class="ls" data-ls="${l.id}"><span>${d?'✓':'○'}</span><span>${E(l.t)}</span><small>${rv?'revise':d?d.s+'/'+d.n:(l.board||l.chart?'board / chart':'')}</small></div>`;}).join(''):''}</div>`;}).join('');}
function lessonHTML(){const l=cur,box=cur._box||'';return`<button data-p="list">‹ All lessons</button><h3 style="margin:10px 0 4px">${E(l.t)}</h3><div class="stg">${STAGES.map((s,i)=>`<span class="${i===stageI?'on':i<stageI?'dn':''}">${i+1}. ${s}</span>`).join('')}</div><div class="box" id="lqBox">${E(box)||'…'}</div><div id="lqAct">${actHTML()}</div>`;}
function actHTML(){const l=cur;if(!l)return'';if(quizState)return quizHTML();const b=[];
  if(stageI===2&&l.board)b.push('<button data-p="board" data-b="'+l.board+'" class="pri">Board par dikhao</button>');if(stageI===3&&l.chart)b.push('<button data-p="chart" data-k="'+l.chart+'" class="pri">Real chart par dikhao</button>');
  if(stageI===5)b.push('<input id="lqQ" placeholder="Koi sawal? (khali chhod sakte ho)" style="width:100%;margin:6px 0;border-radius:12px;border:1px solid rgba(140,150,180,.4);background:rgba(140,150,180,.1);color:inherit;padding:10px;font:inherit"><button data-p="qask">Ruoxi se pucho</button>');
  if(stageI===6)b.push('<button data-p="quiz" class="pri">Quiz shuru karo</button>');
  if(stageI<8)b.push('<button data-p="next" class="pri">Aage ›</button>');else b.push('<button data-p="nextl" class="pri">Next lesson ›</button>');
  b.push('<button data-p="conf">Samajh nahi aaya</button>');return b.join(' ');}
async function stage(){const l=cur;if(!l)return;const box=()=>$('#lqBox',panel);const set=t=>{cur._box=t;const b=box();if(b)b.textContent=t;};const act=()=>{const a=$('#lqAct',panel);if(a)a.innerHTML=actHTML();};
  const sh=()=>{const s=$('.stg',panel);if(s)s.innerHTML=STAGES.map((x,i)=>`<span class="${i===stageI?'on':i<stageI?'dn':''}">${i+1}. ${x}</span>`).join('');};sh();
  const ask=async(m)=>{set('Ruoxi soch rahi hai…');try{const j=await teach(m,l.t);set(j.say);if(j.understood!=null)mark(l.t,j.understood);return j;}catch(e){set('Teacher abhi busy hai: '+(e.message||'error')+'. "Aage" dabake dobara try karo.');return null;}};
  if(stageI===0)await ask(`Start the lesson "${l.t}" (module ${l.mod}). Only the introduction: why this topic matters and what we will learn, 3 to 4 sentences. Do not explain the concept yet. End with a very short warm-up question.`);
  else if(stageI===1)await ask(`Now give the simple explanation of "${l.t}" for a ${P.level} student, in plain words with one practical market example. If it has patterns or signals, say how it looks, how it forms, what it indicates, what confirmation is needed and when it can fail. End with one question.`);
  else if(stageI===2)set(l.board?'Ab main isko diagram se dikhati hu. Neeche "Board par dikhao" dabao. Ruoxi ek ek step draw karke bolegi.':'Is topic ka ready diagram abhi nahi hai. Ye concept hum shabdon aur chart ke example se samjhenge. "Aage" dabao.');
  else if(stageI===3){if(l.chart)set('Ab real chart par dekhte hain. "Real chart par dikhao" dabao. Main current chart ke asli candles se measure karke draw karungi.');else await ask(`Give a real-chart example for "${l.t}" using ONLY the DATA block (real measured numbers). If DATA has nothing relevant, say honestly that the current chart has no clear example and describe what to look for. End with one question.`);}
  else if(stageI===4)await ask(`Give ONE short practical exercise on "${l.t}" the student can do now on a chart (what to look for, what to mark). Do not give the answer. End by asking them to tell you what they found.`);
  else if(stageI===5)set('Koi sawal ho to yahan pucho. Ya seedha "Aage" dabao, phir knowledge test hoga.');
  else if(stageI===6)set('Ab 3 sawal ka chhota quiz. Ready ho?');
  else if(stageI===7){const q=P.quizzes.find(x=>x.lesson===l.id);const s=q?q.s/q.n:null;set(s==null?'Quiz abhi nahi diya. Ek baar quiz karo to main feedback de sakungi.':s>=.67?`Bahut accha! ${q.s}/${q.n} sahi. Tumne ye concept achhe se samjha. Yaad rakho ki real market me koi bhi pattern fail ho sakta hai.`:`${q.s}/${q.n} sahi. Koi baat nahi, ye topic ek baar aur dekhte hain. "Samajh nahi aaya" dabao ya board par dobara dekho. Galtiyan seekhne ka hissa hain.`);if(q){if(q.s/q.n>=.67){P.done[l.id]={s:q.s,n:q.n,t:Date.now()};mark(l.t,true);}else mark(l.t,false);hist('lesson '+l.t+' '+q.s+'/'+q.n);savePrg();}}
  else if(stageI===8){const nx=nextLesson(l);set(nx?`Agla lesson: ${nx.t}. Taiyar ho to "Next lesson" dabao.`:'Tumne saare lessons dekh liye. Revision list "My progress" me hai.');}
  act();}
function nextLesson(l){const a=allL();const i=a.findIndex(x=>x.id===l.id);return a.slice(i+1).find(x=>!P.done[x.id])||null;}
function startLesson(id,force){const l=lessonById(id);if(!l)return;const lvIdx=LEVELS.indexOf(P.level);const fo=firstOpen();const idx=m=>MODS.findIndex(x=>x.id===m);
  if(!force&&P.level==='beginner'&&idx(l.mod)>idx(fo)+0&&!P.done[l.id]&&idx(l.mod)>=2&&idx(fo)<idx(l.mod)){if(!confirm('Ye lesson aage ka hai. Beginner ke liye pehle basics (Module '+fo+') karna better hai. Phir bhi seedha ye lesson karna hai?'))return;}
  cur=l;stageI=0;quizState=null;view='lessons';cur._box='';paintPanel();stage();hist('opened '+l.t);}
async function openQuiz(topic){if(!cur){cur={id:'free',t:topic||lastTopic||'Trading basics',board:'',chart:'',mod:'-'};}open();view='lessons';quizState={loading:true};paintPanel();try{const j=await post({mode:'quiz',topic:cur.t,level:P.level,n:3});quizState={qs:j.questions,i:0,s:0,a:null};}catch(e){quizState=null;toastMsg('Quiz nahi ban paya: '+(e.message||'error'));}paintPanel();}
function quizHTML(){const q=quizState;if(q.loading)return'<div class="box">Quiz ban rahi hai…</div>';if(q.done)return`<div class="box">Score: ${q.s}/${q.qs.length}</div><button data-p="qend" class="pri">Feedback dekho</button>`;const x=q.qs[q.i];return`<div class="q"><b>Q${q.i+1}/${q.qs.length}. ${E(x.q)}</b>${x.options.map((o,i)=>`<button class="opt ${q.a!=null?(i===x.answer?'ok':i===q.a?'bad':''):''}" data-p="opt" data-i="${i}" ${q.a!=null?'disabled':''}>${E(o)}</button>`).join('')}${q.a!=null?`<div class="box">${q.a===x.answer?'Sahi!':'Galat.'} ${E(x.why||'')}</div><button data-p="qn" class="pri">${q.i+1<q.qs.length?'Next question':'Finish'}</button>`:''}</div>`;}
function askHTML(){return`<div class="box">Kuch bhi pucho: "support kya hota hai", "is chart par support resistance dikhao", "mera drawing check karo". Chart upload bhi kar sakte ho.</div><div style="margin:8px 0"><label class="pri" style="display:inline-block;padding:9px 14px;border-radius:12px;background:#6a5cff;color:#fff;cursor:pointer">Chart screenshot upload<input type="file" id="lqFile" accept="image/*" hidden></label> <button data-p="chartgo">Chart kholo</button></div>`+askLog.map(m=>`<div class="box" style="${m.r==='u'?'background:rgba(106,92,255,.18)':''}">${E(m.t)}</div>`).join('');}
function progHTML(){const nd=Object.keys(P.done).length,tot=allL().length;const q=P.quizzes.slice(0,8);const avg=P.quizzes.length?Math.round(P.quizzes.reduce((s,x)=>s+x.s/x.n,0)/P.quizzes.length*100):null;const mk=Object.entries(P.mistakes).sort((a,b)=>b[1]-a[1]).slice(0,5);
  return`<div class="box">Level: <b>${P.level}</b>\nCompleted lessons: <b>${nd}/${tot}</b>\nQuiz average: <b>${avg==null?'—':avg+'%'}</b></div><div class="box"><b>Topics understood</b>\n${P.understood.slice(-12).map(E).join(', ')||'abhi koi nahi'}</div><div class="box"><b>Needs revision</b>\n${P.revise.map(E).join(', ')||'koi nahi'}</div><div class="box"><b>Common mistakes</b>\n${mk.map(([t,n])=>E(t)+' ('+n+')').join('\n')||'abhi koi nahi'}</div><div class="box"><b>Recent quizzes</b>\n${q.map(x=>E(x.topic)+': '+x.s+'/'+x.n).join('\n')||'abhi koi nahi'}</div><div class="box"><b>Learning history</b>\n${P.history.slice(0,10).map(h=>new Date(h.t).toLocaleDateString()+' · '+E(h.w)).join('\n')||'—'}</div>`;}
async function askSend(){const i=$('#lqIn',panel);const t=(i.value||'').trim();if(!t)return;i.value='';askLog.push({r:'u',t});askLog.push({r:'a',t:'…'});paintPanel();const r=await handle(t);askLog[askLog.length-1].t=r.say;paintPanel();if(r.after)r.after();$('#lqBd',panel)&&($('#lqBd',panel).scrollTop=1e9);}
async function shot(f){askLog.push({r:'u',t:'[chart screenshot: '+f.name+']'},{r:'a',t:'Chart dekh rahi hu…'});paintPanel();try{const img=await shrink(f);const j=await post({mode:'image',image:img,message:'Please analyse my chart screenshot.',level:P.level});askLog[askLog.length-1].t=j.say;hist('uploaded a chart screenshot');savePrg();}catch(e){askLog[askLog.length-1].t='Screenshot padh nahi payi: '+(e.message||'error');}paintPanel();}
function shrink(f){return new Promise((res,rej)=>{const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{const s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);let q=.82,d=c.toDataURL('image/jpeg',q);while(d.length>1900000&&q>.3){q-=.12;d=c.toDataURL('image/jpeg',q);}res(d);};im.onerror=()=>rej(new Error('Image open nahi hui'));im.src=u;});}
async function onPanel(e){const b=e.target.closest('button,[data-mod],[data-ls]');if(!b)return;
  if(b.dataset.mod){openMod=openMod===b.dataset.mod?'':b.dataset.mod;paintPanel();return;}if(b.dataset.ls){startLesson(b.dataset.ls);return;}
  if(b.dataset.lv){P.level=b.dataset.lv;savePrg();paintPanel();return;}if(b.dataset.v){view=b.dataset.v;paintPanel();return;}
  const p=b.dataset.p;if(!p)return;
  if(p==='x')closePanel();else if(p==='board'&&!b.dataset.b){closePanel();BD().open();}else if(p==='board'){const sp=voiceSpeak();closePanel();BD().setOnClose(()=>open());BD().play(b.dataset.b,{speak:sp});}
  else if(p==='list'){cur=null;quizState=null;paintPanel();}else if(p==='next'){if(stageI<8){stageI++;quizState=null;paintPanel();stage();}}
  else if(p==='nextl'){const nx=nextLesson(cur);if(nx)startLesson(nx.id,true);else{cur=null;paintPanel();}}
  else if(p==='chart'){closePanel();const r=annotate(b.dataset.k);await goChart();annotate(b.dataset.k);const r2=annotate(b.dataset.k);back(r2.empty?r2.msg:'Chart par draw ho gaya. "Back to lesson" dabake aage badho.');}
  else if(p==='chartgo'){closePanel();await goChart();back('Chart par aa gaye. Teach tools se draw ya annotate karo.');}
  else if(p==='quiz'){openQuiz(cur.t);}
  else if(p==='opt'){const q=quizState,x=q.qs[q.i];q.a=+b.dataset.i;if(q.a===x.answer)q.s++;else{P.mistakes[cur.t]=(P.mistakes[cur.t]||0)+1;}paintPanel();}
  else if(p==='qn'){const q=quizState;q.a=null;q.i++;if(q.i>=q.qs.length){q.done=true;q.i=q.qs.length-1;}paintPanel();}
  else if(p==='qend'){const q=quizState;P.quizzes.unshift({topic:cur.t,lesson:cur.id,s:q.s,n:q.qs.length,t:Date.now()});P.quizzes=P.quizzes.slice(0,30);savePrg();quizState=null;stageI=7;paintPanel();stage();}
  else if(p==='conf'){mark(cur.t,false);const ok=cur.board&&BD().has(cur.board);const j=await (async()=>{try{return await teach('I did not understand this. Please explain "'+cur.t+'" again in even simpler words with a different example.',cur.t);}catch(e){return null;}})();const bx=$('#lqBox',panel);if(bx)bx.textContent=(j?j.say:'Teacher busy hai.')+(ok?'\n\nKya main tumhe ek drawing bana kar samjhaun? Stage 3 me "Board par dikhao" dabao.':'');}
  else if(p==='qask'){const t=($('#lqQ',panel).value||'').trim();if(!t)return;const bx=$('#lqBox',panel);bx.textContent='Ruoxi soch rahi hai…';try{const j=await teach(t,cur.t);bx.textContent=j.say;if(j.understood!=null)mark(cur.t,j.understood);}catch(er){bx.textContent='Busy: '+er.message;}}
  else if(p==='send')askSend();}
window.__rxLearn={intent,handle,open,annotate,analyze,dataBlock,checkDrawings,openQuiz,state:()=>P,anns:()=>ANN,MODS,hook:()=>{hook();trayInit();},isActive:()=>Date.now()-active<600000};
document.addEventListener('DOMContentLoaded',()=>{setTimeout(()=>{hook();trayInit();},1200);});
setTimeout(()=>{hook();trayInit();},2500);
})();
