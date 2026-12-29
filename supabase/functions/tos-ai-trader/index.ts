// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
/* Trading Operating System: shared $100,000 AI paper account. Runs every minute (pg_cron). Same engine as the browser bot.
   v3: market-shock filter (BTC leads), anti-chase filter, rolling per-coin gate,
   drawdown-adaptive risk, entry-context logging for learning, daily lessons (post-mortem). Paper money only. */
const Brain=(()=>{
  const FEE=0.0005,SLIP=0.0002,KZ=[[7,10],[12,15]];
  const ema=(v,p)=>{const k=2/(p+1),o=new Array(v.length);let e=v[0];for(let i=0;i<v.length;i++){e=i?v[i]*k+e*(1-k):v[0];o[i]=e;}return o;};
  const sma=(v,p)=>{const o=new Array(v.length);let s=0;for(let i=0;i<v.length;i++){s+=v[i];if(i>=p)s-=v[i-p];o[i]=s/Math.min(i+1,p);}return o;};
  function rsi(c,p){const n=c.length,o=new Array(n).fill(50);if(n<=p)return o;let g=0,l=0;for(let i=1;i<=p;i++){const d=c[i]-c[i-1];d>0?g+=d:l-=d;}g/=p;l/=p;o[p]=l===0?100:100-100/(1+g/l);
    for(let i=p+1;i<n;i++){const d=c[i]-c[i-1];g=(g*(p-1)+(d>0?d:0))/p;l=(l*(p-1)+(d<0?-d:0))/p;o[i]=l===0?100:100-100/(1+g/l);}return o;}
  function atr(h,l,c,p){const n=c.length,o=new Array(n).fill(0),tr=[h[0]-l[0]];for(let i=1;i<n;i++)tr.push(Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1])));
    let a=0;for(let i=0;i<n;i++){if(i<p){a+=tr[i];o[i]=a/(i+1);}else{if(i===p)a=a/p;a=(a*(p-1)+tr[i])/p;o[i]=a;}}return o;}
  function adxCalc(h,l,c,p){const n=c.length,adx=new Array(n).fill(0),pdi=new Array(n).fill(0),mdi=new Array(n).fill(0),dx=new Array(n).fill(0);let t=0,pp=0,mm=0,av=0;
    for(let i=1;i<n;i++){const up=h[i]-h[i-1],dn=l[i-1]-l[i],pd=up>dn&&up>0?up:0,md=dn>up&&dn>0?dn:0,tr=Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));
      if(i<=p){t+=tr;pp+=pd;mm+=md;}else{t=t-t/p+tr;pp=pp-pp/p+pd;mm=mm-mm/p+md;}
      if(i>=p){const a=t?100*pp/t:0,b=t?100*mm/t:0;pdi[i]=a;mdi[i]=b;dx[i]=a+b?100*Math.abs(a-b)/(a+b):0;
        if(i===2*p-1){let s=0;for(let j=p;j<=2*p-1;j++)s+=dx[j];av=s/p;adx[i]=av;}else if(i>2*p-1){av=(av*(p-1)+dx[i])/p;adx[i]=av;}}}
    return{adx,pdi,mdi};}
  function bollinger(c,p,k){const n=c.length,u=[],m=[],d=[],w=[];for(let i=0;i<n;i++){const a=Math.max(0,i-p+1);let s=0;for(let j=a;j<=i;j++)s+=c[j];const mu=s/(i-a+1);let q=0;for(let j=a;j<=i;j++)q+=(c[j]-mu)**2;const sd=Math.sqrt(q/(i-a+1));m.push(mu);u.push(mu+k*sd);d.push(mu-k*sd);w.push(mu?2*k*sd/mu:0);}return{u,m,d,w};}
  const pct=(a,i,w)=>{let n=0,k=0;for(let j=Math.max(0,i-w+1);j<=i;j++){n++;if(a[j]<=a[i])k++;}return n?k/n:.5;};
  const hi=(a,i,n)=>{let m=-Infinity;for(let j=Math.max(0,i-n);j<i;j++)if(a[j]>m)m=a[j];return m;};
  const lo=(a,i,n)=>{let m=Infinity;for(let j=Math.max(0,i-n);j<i;j++)if(a[j]<m)m=a[j];return m;};
  function prepare(cd){const n=cd.length,P={n,t:cd.map(k=>k.t),o:cd.map(k=>k.o),h:cd.map(k=>k.h),l:cd.map(k=>k.l),c:cd.map(k=>k.c),v:cd.map(k=>k.v),tb:cd.map(k=>k.tb||0)};
    const c=P.c;P.e9=ema(c,9);P.e20=ema(c,20);P.e21=ema(c,21);P.e50=ema(c,50);P.e55=ema(c,55);P.e200=ema(c,200);P.s5=sma(c,5);P.s200=sma(c,200);
    P.rsi=rsi(c,14);P.rsi2=rsi(c,2);P.atr=atr(P.h,P.l,c,14);P.atrp=P.atr.map((a,i)=>a/(c[i]||1));
    const A=adxCalc(P.h,P.l,c,14);P.adx=A.adx;P.pdi=A.pdi;P.mdi=A.mdi;const B=bollinger(c,20,2);P.bbU=B.u;P.bbM=B.m;P.bbL=B.d;P.bbw=B.w;
    P.mh=(()=>{const e12=ema(c,12),e26=ema(c,26),mm=e12.map((x,i)=>x-e26[i]),sg=ema(mm,9);return mm.map((x,i)=>x-sg[i]);})();
    P.vs=sma(P.v,20);const K=3;P.K=K;P.swH=new Array(n).fill(false);P.swL=new Array(n).fill(false);
    for(let j=K;j<n-K;j++){let a=true,b=true;for(let q=1;q<=K;q++){if(P.h[j]<=P.h[j-q]||P.h[j]<P.h[j+q])a=false;if(P.l[j]>=P.l[j-q]||P.l[j]>P.l[j+q])b=false;}P.swH[j]=a;P.swL[j]=b;}
    return P;}
  function struct(P,i){const K=P.K,sh=[],sl=[];for(let j=i-K;j>=Math.max(0,i-220)&&(sh.length<2||sl.length<2);j--){if(P.swH[j]&&sh.length<2)sh.push({v:P.h[j],i:j});if(P.swL[j]&&sl.length<2)sl.push({v:P.l[j],i:j});}
    const S={sh1:sh[0],sh2:sh[1],sl1:sl[0],sl2:sl[1],trend:0,bos:0,choch:0};if(sh.length<2||sl.length<2)return S;
    S.trend=sh[0].v>sh[1].v&&sl[0].v>sl[1].v?1:sh[0].v<sh[1].v&&sl[0].v<sl[1].v?-1:0;const c=P.c;
    if(c[i]>sh[0].v&&c[i-1]<=sh[0].v){if(sh[0].v>sh[1].v)S.bos=1;else S.choch=1;}
    if(c[i]<sl[0].v&&c[i-1]>=sl[0].v){if(sl[0].v<sl[1].v)S.bos=-1;else S.choch=-1;}
    S.eq=(sh[0].v+sl[0].v)/2;S.zone=c[i]<S.eq?'discount':'premium';return S;}
  function fvgs(P,i,lb){const o=[];for(let j=i;j>=Math.max(2,i-lb);j--){
      if(P.l[j]>P.h[j-2]){let ok=true;for(let q=j+1;q<=i;q++)if(P.l[q]<=P.h[j-2]){ok=false;break;}if(ok)o.push({side:1,bot:P.h[j-2],top:P.l[j],i:j});}
      if(P.h[j]<P.l[j-2]){let ok=true;for(let q=j+1;q<=i;q++)if(P.h[q]>=P.l[j-2]){ok=false;break;}if(ok)o.push({side:-1,bot:P.h[j],top:P.l[j-2],i:j});}}return o;}
  function orderBlocks(P,i,lb){const o=[];for(let j=i-1;j>=Math.max(6,i-lb);j--){const body=P.c[j]-P.o[j],a=P.atr[j];
      if(body>=1.3*a){for(let q=j-1;q>=j-5&&q>=0;q--)if(P.c[q]<P.o[q]){let ok=true;for(let r=j+1;r<=i;r++)if(P.c[r]<P.l[q]){ok=false;break;}if(ok)o.push({side:1,bot:P.l[q],top:P.h[q],i:q});break;}}
      else if(-body>=1.3*a){for(let q=j-1;q>=j-5&&q>=0;q--)if(P.c[q]>P.o[q]){let ok=true;for(let r=j+1;r<=i;r++)if(P.c[r]>P.h[q]){ok=false;break;}if(ok)o.push({side:-1,bot:P.l[q],top:P.h[q],i:q});break;}}}
    return o;}
  function sweep(P,i,S){let r=0,lvl=0,bar=-1;if(S.sl1)for(let b=i;b>=i-2;b--)if(P.l[b]<S.sl1.v&&P.c[b]>S.sl1.v&&b>S.sl1.i){r=1;lvl=P.l[b];bar=b;break;}
    if(!r&&S.sh1)for(let b=i;b>=i-2;b--)if(P.h[b]>S.sh1.v&&P.c[b]<S.sh1.v&&b>S.sh1.i){r=-1;lvl=P.h[b];bar=b;break;}return{dir:r,level:lvl,bar};}
  function candle(P,i){const o=P.o[i],c=P.c[i],h=P.h[i],l=P.l[i],po=P.o[i-1],pc=P.c[i-1],rg=h-l||1e-9,bd=Math.abs(c-o);
    if(c>o&&pc<po&&c>=po&&o<=pc)return 1;if(c<o&&pc>po&&c<=po&&o>=pc)return -1;
    if(Math.min(o,c)-l>=2*bd&&(Math.min(o,c)-l)/rg>=.6&&c>l+rg*.5)return 1;if(h-Math.max(o,c)>=2*bd&&(h-Math.max(o,c))/rg>=.6&&c<h-rg*.5)return -1;return 0;}
  function regime(P,i){const a=P.adx[i],bwp=pct(P.bbw,i,120),ap=pct(P.atrp,i,120);let type=a>=25?'TREND':a>=18?'WEAK TREND':'RANGE';if(bwp<=.15)type='SQUEEZE';
    return{type,vol:ap>.97?'EXTREME':ap>.85?'HIGH':ap<.12?'LOW':'NORMAL',adx:a,bwp,ap};}
  const killzone=t=>{const h=new Date(t).getUTCHours();return KZ.some(([a,b])=>h>=a&&h<b);};
  const mk=(side,c,sl,tp,concepts,note)=>({side,sl,tp,concepts,note});
  const ST=[
   {id:'turtle',name:'Turtle Breakout',trader:'Richard Dennis',type:'breakout',p0:.38,minRR:1.8,
    run(P,i){const c=P.c[i],a=P.atr[i],hh=hi(P.h,i,20),ll=lo(P.l,i,20),cn=['Donchian 20 breakout','Trend following','ATR (2N) stop'];
      if(c>hh&&P.c[i-1]<=hh&&c>P.e50[i]&&P.adx[i]>=18)return mk(1,c,c-2*a,c+4*a,cn,'Closed above the 20-bar high');
      if(c<ll&&P.c[i-1]>=ll&&c<P.e50[i]&&P.adx[i]>=18)return mk(-1,c,c+2*a,c-4*a,cn,'Closed below the 20-bar low');return null;}},
   {id:'seykota',name:'Trend Rider',trader:'Ed Seykota',type:'trend',p0:.40,minRR:1.8,
    run(P,i){const c=P.c[i],a=P.atr[i],cn=['EMA 21/55 trend','Pullback to dynamic support/resistance','ADX trend strength'];if(P.adx[i]<20)return null;
      const l4=lo(P.l,i+1,4),h4=hi(P.h,i+1,4);
      if(P.e21[i]>P.e55[i]&&c>P.e55[i]&&l4<=P.e21[i]+.2*a&&c>P.e21[i]&&c>P.o[i]){const sl=Math.min(l4-.2*a,c-1.2*a);return mk(1,c,sl,c+(c-sl)*2.2,cn,'Pullback to EMA21 resumed up');}
      if(P.e21[i]<P.e55[i]&&c<P.e55[i]&&h4>=P.e21[i]-.2*a&&c<P.e21[i]&&c<P.o[i]){const sl=Math.max(h4+.2*a,c+1.2*a);return mk(-1,c,sl,c-(sl-c)*2.2,cn,'Pullback to EMA21 resumed down');}return null;}},
   {id:'raschke',name:'Holy Grail Pullback',trader:'Linda Raschke',type:'trend',p0:.41,minRR:2,
    run(P,i){const c=P.c[i],a=P.atr[i],cn=['ADX>28 strong trend','20 EMA pullback','Momentum continuation'];if(P.adx[i]<28||P.adx[i]<=P.adx[i-3])return null;
      if(P.pdi[i]>P.mdi[i]&&P.e20[i]>P.e20[i-3]&&P.l[i]<=P.e20[i]&&c>P.e20[i]){const sl=Math.min(P.l[i],P.l[i-1])-.25*a;return mk(1,c,sl,c+(c-sl)*2.5,cn,'Touched EMA20 in a strong uptrend and closed back above');}
      if(P.mdi[i]>P.pdi[i]&&P.e20[i]<P.e20[i-3]&&P.h[i]>=P.e20[i]&&c<P.e20[i]){const sl=Math.max(P.h[i],P.h[i-1])+.25*a;return mk(-1,c,sl,c-(sl-c)*2.5,cn,'Touched EMA20 in a strong downtrend and closed back below');}return null;}},
   {id:'williams',name:'Volatility Breakout',trader:'Larry Williams',type:'breakout',p0:.38,minRR:1.8,
    run(P,i){const c=P.c[i],o=P.o[i],a=P.atr[i],rg=P.h[i-1]-P.l[i-1],cn=['Volatility expansion','Range breakout','Volume confirmation'],vok=P.v[i]>1.1*P.vs[i];if(!vok||!rg)return null;
      if(P.h[i]>=o+.7*rg&&c>o+.5*rg&&c>P.e50[i])return mk(1,c,c-1.5*a,c+3.2*a,cn,'Range expansion above open + 0.7×range');
      if(P.l[i]<=o-.7*rg&&c<o-.5*rg&&c<P.e50[i])return mk(-1,c,c+1.5*a,c-3.2*a,cn,'Range expansion below open − 0.7×range');return null;}},
   {id:'connors',name:'RSI-2 Mean Reversion',trader:'Larry Connors',type:'meanrev',p0:.56,minRR:1,
    run(P,i){const c=P.c[i],a=P.atr[i],cn=['RSI(2) extreme','Mean reversion','200 SMA trend filter'];
      if(c>P.s200[i]&&P.rsi2[i]<8&&c<P.s5[i])return mk(1,c,c-1.6*a,c+1.6*a,cn,'Oversold pullback inside an uptrend');
      if(c<P.s200[i]&&P.rsi2[i]>92&&c>P.s5[i])return mk(-1,c,c+1.6*a,c-1.6*a,cn,'Overbought bounce inside a downtrend');return null;}},
   {id:'ict_sweep',name:'Liquidity Sweep + MSS',trader:'ICT / Michael Huddleston',type:'smc',p0:.45,minRR:1.8,
    run(P,i,X){const c=P.c[i],a=P.atr[i],S=X.S,sw=X.sw,cn=['Liquidity sweep','Market structure shift','Premium/Discount','Fair value gap'];if(!sw.dir||!S.eq)return null;
      if(sw.dir===1&&c>P.h[sw.bar]&&c>P.o[i]&&c<S.eq){const sl=sw.level-.2*a,tp=Math.max(S.sh1?S.sh1.v:0,c+(c-sl)*2);return mk(1,c,sl,tp,cn,'Sell-side liquidity swept, price reclaimed the range from discount');}
      if(sw.dir===-1&&c<P.l[sw.bar]&&c<P.o[i]&&c>S.eq){const sl=sw.level+.2*a,tp=Math.min(S.sl1?S.sl1.v:1e18,c-(sl-c)*2);return mk(-1,c,sl,tp,cn,'Buy-side liquidity swept, price rejected from premium');}return null;}},
   {id:'ob_retest',name:'Order Block Retest',trader:'Smart Money Concepts',type:'smc',p0:.42,minRR:1.8,
    run(P,i,X){const c=P.c[i],a=P.atr[i],cn=['Order block','Displacement','Structure','Premium/Discount'];
      for(const ob of X.obs){if(ob.side===1&&P.l[i]<=ob.top&&c>ob.bot&&c>P.o[i]&&(X.S.trend>=0)&&(!X.S.eq||c<X.S.eq*1.002)){const sl=ob.bot-.2*a;if(c-sl<.6*a)continue;return mk(1,c,sl,Math.max(X.S.sh1?X.S.sh1.v:0,c+(c-sl)*2.2),cn,'Retest of a bullish order block');}
        if(ob.side===-1&&P.h[i]>=ob.bot&&c<ob.top&&c<P.o[i]&&(X.S.trend<=0)&&(!X.S.eq||c>X.S.eq*.998)){const sl=ob.top+.2*a;if(sl-c<.6*a)continue;return mk(-1,c,sl,Math.min(X.S.sl1?X.S.sl1.v:1e18,c-(sl-c)*2.2),cn,'Retest of a bearish order block');}}return null;}},
   {id:'squeeze',name:'Squeeze Breakout',trader:'John Bollinger',type:'breakout',p0:.40,minRR:2,
    run(P,i){const c=P.c[i],a=P.atr[i],cn=['Bollinger squeeze','Volatility expansion','Volume spike'];let sq=false;for(let j=i-6;j<i;j++)if(pct(P.bbw,j,120)<=.2){sq=true;break;}if(!sq||P.v[i]<1.3*P.vs[i])return null;
      if(c>P.bbU[i]&&c>P.o[i]){const sl=Math.min(P.bbM[i],c-1.2*a);return mk(1,c,sl,c+(c-sl)*2.2,cn,'Closed above the upper band after a squeeze');}
      if(c<P.bbL[i]&&c<P.o[i]){const sl=Math.max(P.bbM[i],c+1.2*a);return mk(-1,c,sl,c-(sl-c)*2.2,cn,'Closed below the lower band after a squeeze');}return null;}},
   {id:'vcp',name:'VCP / Box Breakout',trader:'Mark Minervini / Nicolas Darvas',type:'breakout',p0:.40,minRR:2,
    run(P,i){const c=P.c[i],a=P.atr[i],bh=hi(P.h,i,15),bl=lo(P.l,i,15),cn=['Volatility contraction','Darvas box','Volume breakout'];if(bh-bl>4.5*a||P.atr[i-1]>P.atr[i-15]*1.05)return null;if(P.v[i]<1.4*P.vs[i])return null;
      if(c>bh&&c>P.e50[i]&&P.e50[i]>P.e200[i]){const sl=Math.max(bl,c-2.2*a);return mk(1,c,Math.min(sl,c-1.1*a),c+(c-Math.min(sl,c-1.1*a))*2.5,cn,'Breakout from a tight box on volume');}
      if(c<bl&&c<P.e50[i]&&P.e50[i]<P.e200[i]){const sl=Math.min(bh,c+2.2*a);return mk(-1,c,Math.max(sl,c+1.1*a),c-(Math.max(sl,c+1.1*a)-c)*2.5,cn,'Breakdown from a tight box on volume');}return null;}},
   {id:'ptj200',name:'200-EMA Momentum',trader:'Paul Tudor Jones',type:'trend',p0:.39,minRR:1.8,
    run(P,i){const c=P.c[i],a=P.atr[i],cn=['200 EMA trend rule','RSI momentum cross','MACD confirmation'];let up=false,dn=false;for(let j=i-5;j<i;j++){if(P.rsi[j]<50)up=true;if(P.rsi[j]>50)dn=true;}
      if(c>P.e200[i]&&P.e50[i]>P.e200[i]&&P.rsi[i]>55&&up&&P.mh[i]>0&&P.mh[i]>P.mh[i-1]&&c>P.e50[i])return mk(1,c,c-1.8*a,c+3.6*a,cn,'RSI crossed above 55 above the 200 EMA');
      if(c<P.e200[i]&&P.e50[i]<P.e200[i]&&P.rsi[i]<45&&dn&&P.mh[i]<0&&P.mh[i]<P.mh[i-1]&&c<P.e50[i])return mk(-1,c,c+1.8*a,c-3.6*a,cn,'RSI crossed below 45 below the 200 EMA');return null;}}
  ];
  const BY=Object.fromEntries(ST.map(s=>[s.id,s]));
  const STYLES={conservative:{score:6,cats:4,ev:.25},balanced:{score:5,cats:3,ev:.12},active:{score:4,cats:3,ev:.05}};
  function htfBiasArr(P){return P.c.map((c,i)=>P.e50[i]>P.e200[i]&&c>P.e50[i]?1:P.e50[i]<P.e200[i]&&c<P.e50[i]?-1:0);}
  function pEst(id,stats){const s=BY[id];let w=s.p0*10,n=10;const bt=stats&&stats.bt&&stats.bt[id],lv=stats&&stats.live&&stats.live[id];if(bt&&bt.n){w+=bt.w;n+=bt.n;}if(lv&&lv.n){w+=lv.w*2;n+=lv.n*2;}return w/n;}
  function decide(P,i,H,cfg,stats){
    const out={i,t:P.t[i],px:P.c[i],cands:[],best:null,note:''},c=P.c[i],a=P.atr[i],R=regime(P,i),sty=STYLES[cfg.style]||STYLES.balanced;out.regime=R;
    if(i<210){out.note='not enough history';return out;}
    if(R.vol==='EXTREME'){out.note='extreme volatility, standing aside';return out;}
    if(a/c<.0012){out.note='volatility too low to beat fees';return out;}
    const S=struct(P,i),X={S,sw:sweep(P,i,S),obs:orderBlocks(P,i,40),fv:fvgs(P,i,30),pa:candle(P,i)};out.S=S;
    for(const st of ST){if(cfg.off&&cfg.off.indexOf(st.id)>=0)continue;let s=null;try{s=st.run(P,i,X);}catch(e){s=null;}if(!s)continue;
      const side=s.side,d=Math.abs(c-s.sl),rg=Math.abs(s.tp-c),rr=d>0?rg/d:0,why=[];let ok=true;
      if(!(side>0?s.sl<c&&s.tp>c:s.sl>c&&s.tp<c)){continue;}
      if(rr<st.minRR){ok=false;why.push('reward/risk '+rr.toFixed(2)+' is below '+st.minRR);}
      if(rg/c<.0045){ok=false;why.push('target is too close to cover fees');}
      if(d/c>.05){ok=false;why.push('stop is too wide');}
      const hs=H.b1+H.b4;
      if(st.type!=='meanrev'){if(hs*side<1||H.b4*side<0){ok=false;why.push('higher timeframes (1H/4H) do not support this direction');}
        if(st.type!=='smc'&&st.id!=='squeeze'&&R.type==='RANGE'){ok=false;why.push('market is ranging (ADX '+R.adx.toFixed(0)+')');}}
      else{if(H.b4*side<0&&P.adx[i]>25){ok=false;why.push('fighting a strong higher-timeframe trend');}if(R.adx>30){ok=false;why.push('trend too strong for mean reversion');}}
      let sc=0;const cat={},pts=[];const add=(k,n,txt)=>{sc+=n;cat[k]=1;pts.push(txt);};
      if(hs*side>=1)add('htf',Math.abs(hs)>=2?2:1,Math.abs(hs)>=2?'1H and 4H trend agree':'higher timeframe agrees');
      if(S.trend===side||S.bos===side||S.choch===side)add('structure',1,S.bos===side?'break of structure':S.choch===side?'change of character':'market structure '+(side>0?'HH/HL':'LH/LL'));
      const mom=st.type==='meanrev'?(side>0?P.rsi[i]<40:P.rsi[i]>60):(P.mh[i]*side>0&&(side>0?P.rsi[i]>50&&P.rsi[i]<76:P.rsi[i]<50&&P.rsi[i]>24));if(mom)add('momentum',1,'momentum (RSI/MACD) agrees');
      let tbr=0,vs=0;for(let j=i-2;j<=i;j++){tbr+=P.tb[j];vs+=P.v[j];}const fr=vs?tbr/vs:.5;if((side>0?fr>.53:fr<.47)&&P.v[i]>=P.vs[i])add('flow',1,'order flow / taker volume '+(side>0?'buying':'selling'));
      const zoneHit=X.fv.some(f=>f.side===side&&P.l[i]<=f.top&&P.h[i]>=f.bot)||X.obs.some(o=>o.side===side&&P.l[i]<=o.top&&P.h[i]>=o.bot);
      if(X.sw.dir===side||zoneHit||(S.eq&&(side>0?c<S.eq:c>S.eq)&&st.type==='smc'))add('liquidity',1,X.sw.dir===side?'liquidity sweep':zoneHit?'in a fair value gap / order block':'discount/premium zone');
      if(killzone(P.t[i]))add('session',1,'London/New York kill zone');
      if(X.pa===side){sc+=0;pts.push('candlestick trigger');}
      const res=side>0?S.sh1&&S.sh1.v>c&&S.sh1.v-c<.8*a:S.sl1&&S.sl1.v<c&&c-S.sl1.v<.8*a;if(res){sc-=1;why.push('opposing swing level right in front of price');}
      const ncat=Object.keys(cat).length,p=pEst(st.id,stats),cost=(2*FEE+2*SLIP)*c/d,ev=p*rr-(1-p)-cost;
      if(sc<sty.score){ok=false;why.push('confluence '+sc+' < '+sty.score);}
      if(ncat<sty.cats){ok=false;why.push('only '+ncat+' independent confirmations');}
      if(ev<sty.ev){ok=false;why.push('expected value '+ev.toFixed(2)+'R is below '+sty.ev+'R');}
      out.cands.push({id:st.id,name:st.name,trader:st.trader,type:st.type,side,entry:c,sl:s.sl,tp:s.tp,rr,score:sc,cats:ncat,p,ev,cost,concepts:s.concepts.concat(pts),note:s.note,ok,why});}
    const good=out.cands.filter(x=>x.ok).sort((x,y)=>y.ev-x.ev);
    if(good.length){const b=Object.assign({},good[0]);const same=good.slice(1).filter(x=>x.side===b.side);if(same.length){b.score+=1;b.also=same.map(x=>x.name);b.concepts=b.concepts.concat(['Multi-strategy consensus']);}out.best=b;}
    return out;}
  return{STRATS:ST,BY,STYLES,prepare,decide,htfBiasArr,FEE,SLIP};
})();

/* ================= shared account engine ================= */
const SYMS=['BTCUSDT','ETHUSDT','PAXGUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT'];
const MAJ=['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT'];
const FEE=0.0005,SLIP=0.0002,START=100000,TFMS=900000,BMAX=5,STYLE='balanced',RISK=.01,NOTIONAL=.35;
const RK={dayLoss:.03,streak:3,pause:72e5,dd:.10,maxDay:12};
/* v3 learning/safety parameters */
const SHOCK={h1:.015,m15:.009};            /* BTC move that blocks entries against it */
const CHASE={ext:2.4,rng:2.6};             /* max distance from EMA21 / signal-candle range, in ATR */
const SYMGATE={days:7,minN:5,maxWr:.25};   /* rolling per-coin gate */
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api-gcp.binance.com'];
const jget=async(path:string)=>{let last:any;for(const h of HOSTS){try{const r=await fetch(h+path);if(r.ok)return await r.json();last=r.status;}catch(e){last=String(e);}}throw new Error('binance '+path+' '+last);};
const mkc=(k:any)=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5],tb:+k[9]});
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const utcDay=(t:number)=>Math.floor(t/864e5);
const fresh=(now:number)=>({start:START,cash:START,realized:0,nid:1,evn:0,started:now,pos:[],trades:[],dec:[],strat:{},stats:{n:0,w:0,gp:0,gl:0,pnl:0},ev:[],curve:[],rk:{day:utcDay(now),d0:START,sk:0,pause:0,peak:START,today:0,why:''},last:{},lastRun:0,analysis:{},px:{},cool:{},eq:START,style:STYLE,risk:RISK,lessons:[],avoid:{}});
async function load(now:number){const{data,error}=await sb.from('tos_ai_state').select('id,data,updated_at').in('id',[1,2]);if(error)throw error;const a=data?.find((r:any)=>r.id===1),b=data?.find((r:any)=>r.id===2);
  if(!a)return{S:fresh(now),ver:null};return{S:{...a.data,...(b?b.data:{trades:[],dec:[],strat:{}})},ver:a.updated_at};}
async function save(S:any,ver:any){const{trades,dec,strat,...core}=S;const ts=new Date().toISOString();
  if(ver){const{data,error}=await sb.from('tos_ai_state').update({data:core,updated_at:ts}).eq('id',1).eq('updated_at',ver).select('id');if(error)throw error;if(!data||!data.length)return false;}
  else{const{error}=await sb.from('tos_ai_state').insert({id:1,data:core,updated_at:ts});if(error)throw error;}
  const{error:e2}=await sb.from('tos_ai_state').upsert({id:2,data:{trades,dec,strat},updated_at:ts});if(e2)throw e2;return true;}
function logDec(S:any,o:any){o.ts=Date.now();S.dec.unshift(o);if(S.dec.length>300)S.dec.pop();}
function pushEv(S:any,e:any){e.n=++S.evn;e.ts=Date.now();S.ev.unshift(e);if(S.ev.length>10)S.ev.pop();}
const avoid=(S:any,k:string)=>{S.avoid=S.avoid||{};S.avoid[k]=(S.avoid[k]||0)+1;};
/* filter evidence: every candidate trade (allowed or rejected) is stored so the tos-filter-eval function can later simulate what would have happened */
let SIGS:any[]=[];
const sigRow=(sym:string,P:any,ix:number,b:any,decision:string,filter:string,rg:string,cx:any)=>({bar_t:P.t[ix],sym,side:b.side,strategy:b.id,decision,filter,entry:b.entry,sl:b.sl,tp:b.tp,rr:+(+b.rr).toFixed(3),regime:String(rg||'').split(' / ')[0],session:sessOf(P.t[ix]),ctx:cx});
function equity(S:any){let eq=S.cash;for(const p of S.pos){const px=S.px[p.sym]||p.entry;eq+=p.entry*p.qty+(px-p.entry)*p.qty*p.side;}return eq;}
function closePos(S:any,p:any,price:number,reason:string,ts:number,slip:boolean){
  if(slip)price=price*(1-p.side*SLIP);
  const gross=(price-p.entry)*p.qty*p.side,fx=price*p.qty*FEE,net=gross-p.fee-fx,total=net+(p.pnlAcc||0),R=p.risk?total/p.risk:null;
  S.cash+=p.entry*p.qty+gross-fx;S.realized+=net;
  const t={id:S.nid++,ts,sym:p.sym,side:p.side,qty:p.qty0,entry:p.entry,exit:price,pnl:total,fee:p.fee+fx+(p.feeAcc||0),reason:p.partial?reason+' (after 50% booked at 1R)':reason,opened:p.opened,closed:ts,sid:p.sid,strategy:p.strategy,trader:p.trader,concepts:p.concepts,why:p.why,also:p.also,score:p.score,rr:p.rr,p:p.p,ev:p.ev,R,regime:p.regime,partial:!!p.partial,ctx:p.ctx};
  S.trades.unshift(t);if(S.trades.length>200)S.trades.pop();
  const st=S.stats;st.n++;if(total>0){st.w++;st.gp+=total;}else st.gl+=-total;st.pnl+=total;
  const s=S.strat[p.sid]||(S.strat[p.sid]={n:0,w:0,pnl:0,rs:0,gp:0,gl:0});s.n++;if(total>0){s.w++;s.gp+=total;}else s.gl+=-total;s.pnl+=total;if(R!=null)s.rs+=R;
  if(total>0)S.rk.sk=0;else if(++S.rk.sk>=RK.streak){S.rk.pause=ts+RK.pause;S.rk.sk=0;}
  S.pos=S.pos.filter((x:any)=>x.id!==p.id);S.cool[p.sym]=ts+(total>0?1:3)*TFMS;
  pushEv(S,{k:'close',sym:p.sym,side:p.side,strategy:p.strategy,pnl:total,R,reason});}
function partial(S:any,p:any,price:number){const h=p.qty/2,gross=(price-p.entry)*h*p.side,fx=price*h*FEE,fe=p.fee/2,net=gross-fe-fx;
  S.cash+=p.entry*h+gross-fx;S.realized+=net;p.pnlAcc=(p.pnlAcc||0)+net;p.feeAcc=(p.feeAcc||0)+fe+fx;p.qty-=h;p.fee-=fe;p.partial=true;p.peak=price;p.sl=p.entry+p.side*p.entry*2*FEE;
  pushEv(S,{k:'partial',sym:p.sym,side:p.side,strategy:p.strategy,pnl:net});}
function manageCandle(S:any,p:any,c:any){const sd=p.side,ts=c.t+60000;
  if(p.sl&&(sd>0?c.l<=p.sl:c.h>=p.sl)){closePos(S,p,p.sl,p.partial?'TRAILING / BREAK-EVEN STOP':'STOP LOSS',ts,true);return true;}
  if(p.tp&&(sd>0?c.h>=p.tp:c.l<=p.tp)){closePos(S,p,p.tp,'TAKE PROFIT',ts,false);return true;}
  if(!p.partial&&(sd>0?c.h>=p.entry+p.r0:c.l<=p.entry-p.r0))partial(S,p,p.entry+sd*p.r0);
  if(p.partial){p.peak=sd>0?Math.max(p.peak,c.h):Math.min(p.peak,c.l);const tr=p.peak-sd*1.5*p.atr0;p.sl=sd>0?Math.max(p.sl,tr):Math.min(p.sl,tr);}
  else if(c.t-p.opened>48*TFMS&&Math.abs(c.c-p.entry)<.3*p.r0){closePos(S,p,c.c,'TIME EXIT (setup expired)',ts,true);return true;}
  return false;}
async function managePositions(S:any,now:number){
  await Promise.all(S.pos.slice().map(async(p:any)=>{
    const from=Math.max(Math.ceil(p.opened/60000)*60000,Math.floor((p.chk||p.opened)/60000)*60000,Math.floor((now-16*36e5)/60000)*60000);
    let ks:any[]=[];try{ks=(await jget(`/api/v3/klines?symbol=${p.sym}&interval=1m&startTime=${from}&limit=1000`)).map(mkc);}catch(e){return;}
    for(const c of ks){if(!S.pos.includes(p))return;if(manageCandle(S,p,c))return;}
    p.chk=now;
    const px=S.px[p.sym];if(px&&S.pos.includes(p)){if(p.sl&&(p.side>0?px<=p.sl:px>=p.sl))closePos(S,p,p.sl,p.partial?'TRAILING / BREAK-EVEN STOP':'STOP LOSS',now,true);else if(p.tp&&(p.side>0?px>=p.tp:px<=p.tp))closePos(S,p,p.tp,'TAKE PROFIT',now,false);}
  }));}
/* ---- v3: learning from the account's own closed trades ---- */
/* rolling per-coin gate: pauses a coin whose last 7 days are clearly bad; recovers by itself as old trades age out */
function symGate(S:any,sym:string,now:number){const tr=(S.trades||[]).filter((t:any)=>t.sym===sym&&t.closed>now-SYMGATE.days*864e5);if(tr.length<SYMGATE.minN)return null;
  const w=tr.filter((t:any)=>t.pnl>0).length,net=tr.reduce((a:number,t:any)=>a+t.pnl,0);if(w/tr.length<=SYMGATE.maxWr&&net<0)return `${sym} paused: only ${w} of ${tr.length} trades won in the last ${SYMGATE.days} days`;return null;}
/* position size shrinks after a bad day, a losing streak or a drawdown; never grows above the base risk */
function riskMult(S:any){const rk=S.rk,eq=equity(S);let m=1;if(eq<rk.d0*(1-.01))m*=.5;if(rk.sk>=2)m*=.6;if(eq<rk.peak*.95)m*=.7;return Math.max(.3,m);}
function riskCheck(S:any,sym:string,side:number,now:number){const rk=S.rk,eq=equity(S);
  if(eq>rk.peak)rk.peak=eq;if(eq<rk.peak*(1-RK.dd)){rk.pause=Math.max(rk.pause,now+24*36e5);rk.peak=eq;}
  if(eq<rk.d0*(1-RK.dayLoss))return 'Daily loss limit ('+RK.dayLoss*100+'%) reached, no new trades until tomorrow (UTC)';
  if(now<rk.pause)return 'Risk pause is active after a losing streak or a deep drawdown';
  if(rk.today>=RK.maxDay)return 'Daily trade limit reached ('+RK.maxDay+')';
  if(S.pos.length>=BMAX)return 'Maximum open positions ('+BMAX+') reached';
  if(now<(S.cool[sym]||0))return 'Cooling down after the last trade on this coin';
  const sg=symGate(S,sym,now);if(sg){avoid(S,'weak_coin');return sg;}
  if(sym!=='PAXGUSDT'&&S.pos.filter((p:any)=>p.side===side&&p.sym!=='PAXGUSDT').length>=3)return 'Correlation limit: 3 crypto trades already open in the same direction';
  if(MAJ.includes(sym)&&S.pos.filter((p:any)=>p.side===side&&MAJ.includes(p.sym)).length>=2)return 'Correlation limit: 2 major coins already open in the same direction';
  return null;}
function openPos(S:any,sym:string,c:any,a:number,rg:string,now:number,cx:any){const side=c.side,mid=S.px[sym];if(!mid)return false;const px=mid*(1+side*SLIP),base={sym,side,st:c.name,sc:c.score,rg};
  if(Math.abs(px-c.entry)>.5*a||(side>0?px>=c.tp||px<=c.sl:px<=c.tp||px>=c.sl)){logDec(S,{...base,v:'S',r:['Price already ran away from the setup, skipped']});return false;}
  const sd=Math.abs(px-c.sl),rr=Math.abs(c.tp-px)/sd;if(rr<Math.max(1.4,c.rr*.8)){logDec(S,{...base,v:'S',r:['Reward/risk after the live entry price is only '+rr.toFixed(2)+', skipped']});return false;}
  const rm=riskMult(S);const eq=equity(S);let qty=eq*RISK*rm/sd,size=qty*px;const cap=Math.min(eq*NOTIONAL,S.cash/(1+FEE)*.999);if(size>cap){size=cap;qty=size/px;}
  if(size<10){logDec(S,{...base,v:'S',r:['Not enough free cash for a position']});return false;}
  const fee=size*FEE;S.cash-=size+fee;
  const p={id:S.nid++,sym,side,qty,qty0:qty,entry:px,sl:c.sl,tp:c.tp,fee,opened:now,chk:now,sid:c.id,strategy:c.name,trader:c.trader,concepts:c.concepts,why:c.note,also:c.also||[],score:c.score,rr:+rr.toFixed(2),p:+c.p.toFixed(3),ev:+c.ev.toFixed(2),r0:sd,atr0:a,risk:qty*sd,partial:false,peak:px,pnlAcc:0,feeAcc:0,regime:rg,ctx:{...(cx||{}),rm:+rm.toFixed(2)}};
  S.pos.push(p);S.rk.today++;
  logDec(S,{...base,v:'T',r:[c.note].concat(c.also&&c.also.length?['Also agreed: '+c.also.join(', ')]:[]).concat(rm<1?['Position size reduced to '+Math.round(rm*100)+'% after recent losses']:[]),p:p.p,ev:p.ev,rr:p.rr});
  pushEv(S,{k:'open',sym,side,strategy:c.name,trader:c.trader,why:c.note});return true;}
/* admin-approved strategy versions (tighten-only filters). Empty by default = engine unchanged. */
let OVR:any={};
const sessOf=(t:number)=>{const h=new Date(t).getUTCHours();return h<7?'asia':h<13?'london':h<21?'newyork':'late';};
function ovBlocks(o:any,f:any){if(!o)return null;if(o.disabled)return 1;if(o.syms_off&&o.syms_off.includes(f.sym))return 1;if(o.regimes_off&&o.regimes_off.includes(f.regime))return 1;if(o.sessions_only&&!o.sessions_only.includes(f.session))return 1;if(o.minRR&&f.rr<o.minRR)return 1;if(o.minScore&&f.score<o.minScore)return 1;if(o.minEV&&f.ev<o.minEV)return 1;return null;}
function applyOvr(d:any,sym:string){if(!OVR||!Object.keys(OVR).length||!d.cands)return;
  const f0={sym,regime:d.regime?d.regime.type:'',session:sessOf(d.t)};
  const good=d.cands.filter((c:any)=>c.ok&&!ovBlocks(OVR[c.id],{...f0,rr:c.rr,score:c.score,ev:c.ev})).sort((x:any,y:any)=>y.ev-x.ev);
  for(const c of d.cands)if(c.ok&&ovBlocks(OVR[c.id],{...f0,rr:c.rr,score:c.score,ev:c.ev})){c.ok=false;c.why=(c.why||[]).concat(['blocked by approved strategy version']);}
  if(!good.length){d.best=null;return;}
  const b=Object.assign({},good[0]);const same=good.slice(1).filter((x:any)=>x.side===b.side);
  if(same.length){b.score+=1;b.also=same.map((x:any)=>x.name);b.concepts=b.concepts.concat(['Multi-strategy consensus']);}d.best=b;}
/* real-time market context: BTC leads the crypto market. A sharp BTC move in the last hour blocks new trades against it. */
async function mktCtx(now:number){try{const k=(await jget('/api/v3/klines?symbol=BTCUSDT&interval=15m&limit=12')).map(mkc).filter((x:any)=>x.t+TFMS<=now);if(k.length<6)return null;
  const l=k[k.length-1],b=k[k.length-4],ch15=(l.c-l.o)/l.o,ch1h=(l.c-b.o)/b.o;
  const shock=Math.abs(ch1h)>=SHOCK.h1?Math.sign(ch1h):Math.abs(ch15)>=SHOCK.m15?Math.sign(ch15):0;return{ch15,ch1h,shock};}catch(e){return null;}}
async function scan(S:any,now:number,MC:any){
  const want=Math.floor(now/TFMS)*TFMS-TFMS;
  const live:any={};for(const id in S.strat)live[id]={n:S.strat[id].n,w:S.strat[id].w};
  const todo=SYMS.filter(s=>S.last[s]!==want);
  await Promise.all(todo.map(async(sym:string)=>{
    try{
      let a=(await jget(`/api/v3/klines?symbol=${sym}&interval=15m&limit=1000`)).map(mkc);if(a.length&&a[a.length-1].t+TFMS>now)a=a.slice(0,-1);if(a.length<300)return;
      const t=a[a.length-1].t,first=S.last[sym]===undefined;if(t<=(S.last[sym]||0))return;S.last[sym]=t;
      let c1=(await jget(`/api/v3/klines?symbol=${sym}&interval=1h&limit=1000`)).map(mkc),c4=(await jget(`/api/v3/klines?symbol=${sym}&interval=4h&limit=1000`)).map(mkc);
      if(c1.length&&c1[c1.length-1].t+36e5>now)c1=c1.slice(0,-1);if(c4.length&&c4[c4.length-1].t+144e5>now)c4=c4.slice(0,-1);if(c1.length<260||c4.length<260)return;
      const P=Brain.prepare(a),p1=Brain.prepare(c1),p4=Brain.prepare(c4),H={b1:Brain.htfBiasArr(p1)[p1.n-1],b4:Brain.htfBiasArr(p4)[p4.n-1]};
      const d=(()=>{const x=Brain.decide(P,P.n-1,H,{style:STYLE,off:[]},{bt:{},live});applyOvr(x,sym);return x;})(),rg=d.regime?d.regime.type+' / '+d.regime.vol+' vol':'';
      const near=d.cands.slice().sort((x:any,y:any)=>y.ev-x.ev)[0];
      S.analysis[sym]={ts:now,rg,b1:H.b1,b4:H.b4,sup:d.S&&d.S.sl1?d.S.sl1.v:null,res:d.S&&d.S.sh1?d.S.sh1.v:null,eq:d.S&&d.S.eq?d.S.eq:null,note:d.best?d.best.name+' '+(d.best.side>0?'BUY':'SELL')+' setup':near?near.name+': '+(near.why[0]||'waiting'):(d.note||'no setup yet')};
      if(first||now-(t+TFMS)>6e5)return;
      if(S.pos.some((x:any)=>x.sym===sym))return;
      if(d.best){const b=d.best,ix=P.n-1,A=P.atr[ix],ext=Math.abs(P.c[ix]-P.e21[ix])/A,rng=(P.h[ix]-P.l[ix])/A;
        const cx={ext:+ext.toFixed(2),rng:+rng.toFixed(2),rsi:Math.round(P.rsi[ix]),adx:Math.round(P.adx[ix]),hr:new Date(P.t[ix]).getUTCHours(),btc1h:MC?+(MC.ch1h*100).toFixed(2):null};
        const base={sym,v:'S',side:b.side,st:b.name,sc:b.score,rg};
        if(b.type!=='meanrev'&&(ext>CHASE.ext||rng>CHASE.rng)){avoid(S,'chasing');SIGS.push(sigRow(sym,P,ix,b,'rejected','anti_chase',rg,cx));logDec(S,{...base,r:['Overextended entry skipped (price is '+ext.toFixed(1)+' ATR from EMA21, signal candle '+rng.toFixed(1)+' ATR). Chasing is the main cause of instant stop-outs.']});return;}
        if(MC&&MC.shock&&sym!=='PAXGUSDT'&&b.side===-MC.shock){avoid(S,'btc_shock');SIGS.push(sigRow(sym,P,ix,b,'rejected','btc_shock',rg,cx));logDec(S,{...base,r:['BTC moved '+(MC.ch1h*100).toFixed(2)+'% in the last hour against this trade, waiting for the market to settle']});return;}
        const rc=riskCheck(S,sym,b.side,now);if(rc){SIGS.push(sigRow(sym,P,ix,b,'rejected',/ paused:/.test(rc)?'coin_gate':'risk_limits',rg,cx));logDec(S,{...base,r:[rc]});return;}
        const opened=openPos(S,sym,b,A,rg,now,cx);SIGS.push(sigRow(sym,P,ix,b,opened?'allowed':'rejected',opened?'none':'late_entry',rg,cx));return;}
      if(near)logDec(S,{sym,v:'S',side:near.side,st:near.name,sc:near.score,rg,r:near.why.slice(0,3)});else if(d.note)logDec(S,{sym,v:'S',rg,r:[d.note]});
    }catch(e){}
  }));}
/* daily lesson: plain, measured facts about the last 24h of closed trades, plus what the filters did */
function lesson(S:any,now:number){const tr=(S.trades||[]).filter((t:any)=>t.closed>=now-864e5);if(!tr.length&&!Object.keys(S.avoid||{}).length)return null;
  const w=tr.filter((t:any)=>t.pnl>0),ls=tr.filter((t:any)=>t.pnl<=0),net=tr.reduce((a:number,t:any)=>a+t.pnl,0);
  const fast=ls.filter((t:any)=>/STOP LOSS/.test(t.reason||'')&&t.opened&&t.closed-t.opened<36e5);
  const by:any={};for(const t of tr){const o=by[t.sym]||(by[t.sym]={n:0,w:0,pnl:0});o.n++;if(t.pnl>0)o.w++;o.pnl+=t.pnl;}
  const worst=Object.entries(by).sort((x:any,y:any)=>x[1].pnl-y[1].pnl)[0];const notes:string[]=[];
  if(ls.length&&fast.length)notes.push(`${fast.length} of ${ls.length} losses were stopped out within an hour (entries that were wrong straight away).`);
  if(worst&&(worst[1] as any).pnl<0)notes.push(`Weakest coin: ${worst[0]} (${(worst[1] as any).w}/${(worst[1] as any).n} wins, ${(worst[1] as any).pnl.toFixed(0)}).`);
  const tgt=tr.filter((t:any)=>/TAKE PROFIT|TRAILING/.test(t.reason||'')&&t.pnl>0).length;if(tr.length)notes.push(`${tgt} of ${tr.length} trades reached the 1R booking stage; the rest were full stop-losses or time exits.`);
  const av=S.avoid||{},tot=Object.values(av).reduce((a:number,b:any)=>a+b,0);
  if(tot)notes.push(`Filters skipped ${tot} setups: ${Object.entries(av).map(([k,v])=>k.replace('_',' ')+' '+v).join(', ')}.`);
  return{ts:now,day:new Date(now-36e5).toISOString().slice(0,10),n:tr.length,w:w.length,net:+net.toFixed(2),fast:fast.length,notes};}
Deno.serve(async()=>{
  const now=Date.now(),json=(o:any,c=200)=>new Response(JSON.stringify(o),{status:c,headers:{'content-type':'application/json'}});
  try{
    SIGS=[];const{S,ver}=await load(now);
    if(now-S.lastRun<25000)return json({skipped:true});
    try{const{data:ov}=await sb.rpc('strategy_active_overrides');OVR=ov&&typeof ov==='object'?ov:{};}catch(_){OVR={};}
    const prices=await jget('/api/v3/ticker/price?symbols='+encodeURIComponent(JSON.stringify(SYMS)));for(const x of prices)S.px[x.symbol]=+x.price;
    const rk=S.rk;if(rk.day!==utcDay(now)){try{const L=lesson(S,now);if(L){S.lessons=[L,...(S.lessons||[])].slice(0,14);}}catch(_){}S.avoid={};rk.day=utcDay(now);rk.d0=equity(S);rk.today=0;}
    await managePositions(S,now);
    const MC=await mktCtx(now);S.mkt=MC?{ts:now,ch15:+(MC.ch15*100).toFixed(2),ch1h:+(MC.ch1h*100).toFixed(2),shock:MC.shock}:S.mkt;
    await scan(S,now,MC);
    S.eq=equity(S);S.lastRun=now;S.err=null;
    if(!S.curve.length||now-S.curve[S.curve.length-1][0]>=6e5){S.curve.push([now,Math.round(S.eq*100)/100]);if(S.curve.length>300)S.curve.shift();}
    const ok=await save(S,ver);
    if(ok&&SIGS.length){try{await sb.from('filter_signals').upsert(SIGS,{onConflict:'sym,bar_t,strategy,decision,filter',ignoreDuplicates:true});}catch(_){}}
    return json({ok,eq:S.eq,pos:S.pos.length,trades:S.stats.n});
  }catch(e){return json({error:String(e)},500);}
});
