// @ts-nocheck
/* EXACT COPY of the Brain block in tos-ai-trader/index.ts (strategies + indicators). Kept identical on purpose so the backtest uses the live rules.
   tests/brain_sync.mjs fails if the two copies differ. */
export const Brain=(()=>{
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
