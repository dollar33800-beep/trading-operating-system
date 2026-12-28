/* RUOXI CHART ANALYST: reads the REAL candles of the Market terminal chart and draws support / resistance zones,
   liquidity pools, fair value gaps, order blocks, trendline, fibonacci and indicators on it. Prices come only from the candles on screen. */
(function(){
'use strict';
const SYMS={btc:'BTCUSDT',bitcoin:'BTCUSDT',eth:'ETHUSDT',ethereum:'ETHUSDT',sol:'SOLUSDT',solana:'SOLUSDT',bnb:'BNBUSDT',xrp:'XRPUSDT',ripple:'XRPUSDT',doge:'DOGEUSDT',dogecoin:'DOGEUSDT',ada:'ADAUSDT',cardano:'ADAUSDT',avax:'AVAXUSDT',avalanche:'AVAXUSDT',link:'LINKUSDT',chainlink:'LINKUSDT',gold:'PAXGUSDT',paxg:'PAXGUSDT'};
const COL={sup:'#22c58b',res:'#f0545b',liq:'#f5b942',fvg:'#4fa3ff',ob:'#b07bff',fib:'#e879f9',tr:'#ffffff'};
const IND=[['supertrend','st'],['super trend','st'],['bollinger','bb'],['bol band','bb'],['\\bbb\\b','bb'],['keltner','kc'],['donchian','don'],['ichimoku','ichi'],['parabolic','sar'],['\\bsar\\b','sar'],['pivot','piv'],['vwap','vwap'],['macd','macd'],['\\brsi\\b','rsi'],['stochastic','stoch'],['\\bstoch','stoch'],['\\bcci\\b','cci'],['\\batr\\b','atr'],['\\badx\\b','adx'],['williams','wpr'],['\\bmfi\\b','mfi'],['\\bobv\\b','obv'],['\\broc\\b','roc'],['momentum','mom'],['volume','vol'],['\\bwma\\b','wma20'],['\\bsma\\s*200','sma200'],['\\bsma\\s*50','sma50'],['\\bsma\\b','sma20'],['\\bema\\s*200','ema200'],['\\bema\\s*50','ema50'],['\\bema\\s*21','ema21'],['\\bema\\s*9\\b','ema9'],['\\bema\\b|moving average|\\bma\\b','ema50,ema200']];
const DV=[['सब कुछ|सबकुछ','sab kuch'],['लिक्विडिटी|लिक्विडीटी|लिक्वीडिटी','liquidity'],['सपोर्ट','support'],['रेजिस्टेंस|रेसिस्टेंस|रेजिस्टेन्स|रेसिस्टेन्स|रेसिस्टैंस|रेजिस्टैंस','resistance'],['जोन|ज़ोन|जॉन|ज़ॉन','zone'],['मार्क|मारा|मारो|मारा करो','mark'],['चार्ट|चार्ट्स','chart'],['ओपन|खोलो|खोल दो|खोल','open'],['इंडिकेटर|इंडीकेटर','indicator'],['ऑर्डर ब्लॉक|ऑर्डर ब्लोक|आर्डर ब्लॉक','order block'],['फेयर वैल्यू गैप|एफवीजी','fvg'],['फिबोनाची|फिबो','fib'],['ट्रेंडलाइन|ट्रेंड लाइन','trendline'],['आरएसआई|आर एस आई','rsi'],['मैकडी|मैक्ड|एमएसीडी','macd'],['ईएमए','ema'],['वॉल्यूम|वोल्यूम','volume'],['बोलिंगर','bollinger'],['सुपरट्रेंड','supertrend'],['वीवैप','vwap'],['लगाओ|लगा दो|लगा दे|लगाना|लगाइए','lagao'],['बनाओ|बना दो|बना दे','banao'],['दिखाओ|दिखा दो|दिखा दे','dikhao'],['हटाओ|हटा दो|हटा दे|हटाइए','hatao'],['करो|कर दो|कर दे','karo'],['सिखाओ|सिखा दो|सिखाइए','sikhao'],['समझाओ|समझा दो','samjhao'],['पढ़ाओ|पढाओ','padhao'],['क्या होता है|क्या है','kya hota hai'],['अनालिसिस|एनालिसिस|विश्लेषण','analysis'],['बिटकॉइन','btc'],['एथेरियम|ईथर','eth'],['सोलाना','sol']];
const nz=t=>{let x=String(t||'');if(/[\u0900-\u097F]/.test(x))DV.forEach(([a,b])=>{x=x.replace(new RegExp(a,'g'),' '+b+' ');});return x;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const api=()=>window.__tm&&window.__tm.api;

/* ---------------- analysis (pure) ---------------- */
function atr(c,p){p=p||14;let s=0,n=0;for(let i=Math.max(1,c.length-p);i<c.length;i++){s+=Math.max(c[i].h-c[i].l,Math.abs(c[i].h-c[i-1].c),Math.abs(c[i].l-c[i-1].c));n++;}return n?s/n:0;}
function pivots(c,k){const H=[],L=[];for(let i=k;i<c.length-k;i++){let h=true,l=true;for(let j=1;j<=k;j++){if(!(c[i].h>c[i-j].h&&c[i].h>=c[i+j].h))h=false;if(!(c[i].l<c[i-j].l&&c[i].l<=c[i+j].l))l=false;}if(h)H.push({i,p:c[i].h});if(l)L.push({i,p:c[i].l});}return{H,L};}
function analyse(c0){const c=c0.slice(-320),n=c.length;if(n<40)return null;
  const A=atr(c),last=c[n-1],px=last.c,pv=pivots(c,3),all=pv.H.map(x=>({...x,t:'h'})).concat(pv.L.map(x=>({...x,t:'l'}))).sort((a,b)=>a.i-b.i);
  const o={atr:A,price:px,n,zones:[],liq:[],fvg:[],ob:[],trend:null,fib:null,struct:null};
  /* support / resistance zones = clusters of swing points */
  const used=new Array(all.length).fill(false),cl=[];
  for(let a=0;a<all.length;a++){if(used[a])continue;const g=[all[a]];used[a]=true;for(let b=a+1;b<all.length;b++){if(used[b])continue;const m=g.reduce((s,x)=>s+x.p,0)/g.length;if(Math.abs(all[b].p-m)<=A*0.7){g.push(all[b]);used[b]=true;}}
    if(g.length>=2||g[0].i>n-40){const lo=Math.min(...g.map(x=>x.p)),hi=Math.max(...g.map(x=>x.p)),mid=(lo+hi)/2,w=Math.max(hi-lo,A*0.35);cl.push({lo:mid-w/2-A*0.05,hi:mid+w/2+A*0.05,touches:g.length,last:Math.max(...g.map(x=>x.i)),first:Math.min(...g.map(x=>x.i))});}}
  cl.forEach(z=>{z.side=(z.lo+z.hi)/2<px?'sup':'res';z.score=z.touches*2+(z.last/n)*3;});
  const pick=side=>cl.filter(z=>z.side===side&&!(px>=z.lo&&px<=z.hi)).sort((a,b)=>Math.abs((a.lo+a.hi)/2-px)-Math.abs((b.lo+b.hi)/2-px)).slice(0,6).sort((a,b)=>b.score-a.score).slice(0,3);
  o.zones=pick('sup').slice(0,2).concat(pick('res').slice(0,2));
  /* liquidity: equal highs / equal lows (stops rest above / below them) */
  const eq=(P,side)=>{const done=new Set();for(let a=0;a<P.length;a++){if(done.has(a))continue;const g=[P[a]];for(let b=a+1;b<P.length;b++)if(!done.has(b)&&Math.abs(P[b].p-P[a].p)<=A*0.25){g.push(P[b]);done.add(b);}
      if(g.length>=2){const p=side==='bsl'?Math.max(...g.map(x=>x.p)):Math.min(...g.map(x=>x.p)),i0=Math.min(...g.map(x=>x.i)),i1=Math.max(...g.map(x=>x.i));let swept=false;for(let i=i1+1;i<n;i++){if(side==='bsl'?(c[i].h>p&&c[i].c<p):(c[i].l<p&&c[i].c>p)){swept=true;break;}}
        let taken=false;for(let i=i1+1;i<n;i++){if(side==='bsl'?c[i].c>p:c[i].c<p){taken=true;break;}}
        if(!taken||swept)o.liq.push({side,p,i0,i1,count:g.length,swept});}}};
  eq(pv.H,'bsl');eq(pv.L,'ssl');
  o.liq=o.liq.sort((a,b)=>b.i1-a.i1).slice(0,4);
  /* fair value gaps (still open) */
  for(let i=2;i<n;i++){const a=c[i-2],b=c[i];let f=null;if(b.l>a.h&&b.l-a.h>=A*0.3)f={dir:'bull',lo:a.h,hi:b.l,i:i-1};else if(b.h<a.l&&a.l-b.h>=A*0.3)f={dir:'bear',lo:b.h,hi:a.l,i:i-1};
    if(!f)continue;let filled=false;for(let j=i+1;j<n;j++){if(f.dir==='bull'?c[j].l<=f.lo:c[j].h>=f.hi){filled=true;break;}}if(!filled)o.fvg.push(f);}
  o.fvg=o.fvg.slice(-4);
  /* order blocks: last opposite candle before a strong displacement, not yet mitigated */
  for(let i=3;i<n-1;i++){const d=c[i],body=Math.abs(d.c-d.o);if(body<A*1.4)continue;const up=d.c>d.o;
    for(let j=i-1;j>=Math.max(0,i-4);j--){const k=c[j];if(up?k.c<k.o:k.c>k.o){let mit=false;for(let m=i+1;m<n;m++){if(up?c[m].l<=(k.o+k.c)/2:c[m].h>=(k.o+k.c)/2){mit=true;break;}}
        if(!mit)o.ob.push({dir:up?'bull':'bear',lo:Math.min(k.o,k.c,k.l),hi:Math.max(k.h,k.o,k.c),i:j});break;}}}
  o.ob=o.ob.filter((x,k,a)=>a.findIndex(y=>y.i===x.i)===k).slice(-3);
  /* market structure from the last swing points */
  const hs=pv.H.slice(-3),ls=pv.L.slice(-3);
  if(hs.length>=2&&ls.length>=2){const hh=hs[hs.length-1].p>hs[hs.length-2].p,hl=ls[ls.length-1].p>ls[ls.length-2].p;
    o.struct=hh&&hl?'up':(!hh&&!hl)?'down':'mixed';
    o.trend=o.struct==='up'?{a:ls[ls.length-2],b:ls[ls.length-1],dir:'up'}:o.struct==='down'?{a:hs[hs.length-2],b:hs[hs.length-1],dir:'down'}:null;}
  /* fibonacci on the biggest recent swing */
  const seg=c.slice(-140);let hi=-1,lo=-1;seg.forEach((x,i)=>{if(hi<0||x.h>seg[hi].h)hi=i;if(lo<0||x.l<seg[lo].l)lo=i;});const off=n-seg.length;
  if(hi!==lo&&(seg[hi].h-seg[lo].l)>A*4)o.fib={hi:{i:off+hi,p:seg[hi].h},lo:{i:off+lo,p:seg[lo].l},up:lo<hi};
  return o;}

/* ---------------- drawings ---------------- */
const f=p=>p>=1000?p.toFixed(1):p>=10?p.toFixed(2):p>=1?p.toFixed(3):p.toFixed(5);
function shapes(a,cs,ms,want){const seg=cs.slice(-110),vlo=Math.min(...seg.map(x=>x.l)),vhi=Math.max(...seg.map(x=>x.h)),pad=(vhi-vlo)*.08,inV=(lo,hi)=>hi>=vlo-pad&&lo<=vhi+pad;const t=i=>cs[Math.max(0,Math.min(cs.length-1,i))].t,tEnd=cs[cs.length-1].t+ms*14,out=[];const t0=cs[Math.max(0,cs.length-110)].t;
  if(want.zone)a.zones.filter(z=>inV(z.lo,z.hi)).forEach(z=>out.push({type:'rect',col:COL[z.side],label:(z.side==='sup'?'SUPPORT ':'RESISTANCE ')+f(z.lo)+'–'+f(z.hi)+' ('+z.touches+'x)',pts:[{t:Math.max(t(z.first),t0),p:z.hi},{t:tEnd,p:z.lo}]}));
  if(want.liq)a.liq.filter(l=>inV(l.p,l.p)).forEach(l=>out.push({type:'hline',col:COL.liq,label:(l.side==='bsl'?'BUY-SIDE LIQUIDITY ':'SELL-SIDE LIQUIDITY ')+(l.swept?'(swept) ':'')+'x'+l.count,pts:[{t:t(l.i1),p:l.p}]}));
  if(want.fvg)a.fvg.filter(g=>inV(g.lo,g.hi)).slice(-2).forEach(g=>out.push({type:'rect',col:COL.fvg,label:'FVG '+(g.dir==='bull'?'bullish':'bearish'),pts:[{t:t(g.i-1),p:g.hi},{t:tEnd,p:g.lo}]}));
  if(want.ob)a.ob.filter(g=>inV(g.lo,g.hi)).slice(-2).forEach(g=>out.push({type:'rect',col:COL.ob,label:(g.dir==='bull'?'BULLISH':'BEARISH')+' ORDER BLOCK',pts:[{t:t(g.i),p:g.hi},{t:tEnd,p:g.lo}]}));
  if(want.trend&&a.trend){const x=a.trend,dx=x.b.i-x.a.i,sl=dx?(x.b.p-x.a.p)/dx:0,end=cs.length-1+8;out.push({type:'trend',col:COL.tr,label:x.dir==='up'?'Uptrend line':'Downtrend line',pts:[{t:t(x.a.i),p:x.a.p},{t:cs[cs.length-1].t+ms*8,p:x.b.p+sl*(end-x.b.i)}]});}
  if(want.fib&&a.fib){const z=a.fib;out.push({type:'fib',col:COL.fib,pts:z.up?[{t:t(z.hi.i),p:z.hi.p},{t:t(z.lo.i),p:z.lo.p}]:[{t:t(z.lo.i),p:z.lo.p},{t:t(z.hi.i),p:z.hi.p}]});}
  return out;}
function summary(a,sym,tf,want){const L=[],near=(arr,side)=>arr.filter(z=>z.side===side).sort((x,y)=>Math.abs((x.lo+x.hi)/2-a.price)-Math.abs((y.lo+y.hi)/2-a.price))[0];
  L.push(sym.replace('USDT','')+' '+tf+': abhi price '+f(a.price)+'.');
  if(a.struct)L.push('Structure: '+(a.struct==='up'?'uptrend (higher highs + higher lows)':a.struct==='down'?'downtrend (lower highs + lower lows)':'mixed / range, trend saaf nahi')+'.');
  if(want.zone){const s=near(a.zones,'sup'),r=near(a.zones,'res');if(s)L.push('Nearest support zone '+f(s.lo)+'–'+f(s.hi)+' ('+s.touches+' baar react kiya).');if(r)L.push('Nearest resistance zone '+f(r.lo)+'–'+f(r.hi)+' ('+r.touches+' baar react kiya).');if(!s&&!r)L.push('Is window me koi saaf S/R zone nahi mila.');}
  if(want.liq){const b=a.liq.filter(x=>x.side==='bsl'),s=a.liq.filter(x=>x.side==='ssl');if(b.length)L.push('Upar buy-side liquidity (equal highs) '+f(b[0].p)+(b[0].swept?' — sweep ho chuki.':'.'));if(s.length)L.push('Neeche sell-side liquidity (equal lows) '+f(s[0].p)+(s[0].swept?' — sweep ho chuki.':'.'));if(!a.liq.length)L.push('Saaf equal highs/lows liquidity pool nahi dikha.');}
  if(want.fvg&&a.fvg.length)L.push(a.fvg.length+' open FVG marked.');if(want.ob&&a.ob.length)L.push(a.ob.length+' unmitigated order block marked.');
  return L.join(' ');}

/* ---------------- control ---------------- */
async function ready(sym,tf){const T=api();if(!T)return false;
  if(!T.isOpen()){const m=window.__tosChart;T.open(sym||(m&&m.sym&&m.sym())||'BTCUSDT',tf||(m&&m.tf&&m.tf())||'15m');}
  else if(sym||tf)T.view(sym,tf);
  for(let i=0;i<60;i++){await sleep(250);const s=T.state();if(s.open&&!s.loading&&s.n>40&&(!sym||s.sym===sym)&&(!tf||s.tf===tf))return true;}
  return T.state().n>40;}
function parse(text){const t=nz(text).toLowerCase();let sym=null;for(const k in SYMS)if(new RegExp('\\b'+k+'\\b').test(t)){sym=SYMS[k];break;}
  const m=t.match(/\b(1m|5m|15m|30m|1h|4h|1d)\b/)||t.match(/\b(1|5|15|30)\s*(?:min|minute)/)||t.match(/\b(1|4)\s*(?:hour|ghante)/)||t.match(/\bdaily\b|\b1 day\b/);
  let tf=null;if(m){tf=m[0].replace(/\s+/g,'');if(/^\d+$/.test(tf)||/min|hour|ghante/.test(tf)){const num=m[1];tf=/hour|ghante/.test(m[0])?num+'h':num+'m';}if(/daily|day/.test(tf))tf='1d';}
  const all=/sab\s*(kuch|cheez|ek saath)|everything|full analysis|poora analysis|complete analysis|all (zones|levels)|saari|sabhi|sare|sab mark/.test(t);
  const want={zone:/support|resist|zone|level|supply|demand|s\/r|\bsr\b/.test(t),liq:/liquid|sweep|stop hunt|equal (high|low)|bsl|ssl/.test(t),fvg:/\bfvg\b|fair value|imbalance|gap/.test(t),ob:/order block|\bob\b/.test(t),trend:/trend ?line|trend/.test(t),fib:/fib/.test(t)};
  if(all||!Object.values(want).some(Boolean)){Object.keys(want).forEach(k=>{want[k]=true;});}
  const ind=[],rm=[];const off=/hata|remove|band karo|off\b|delete|clear|saaf|nikal/.test(t)&&!/zone|support|resist|liquid|drawing|mark/.test(t);
  let rest=t;IND.forEach(([re,id])=>{const R=new RegExp(re);if(R.test(rest)){id.split(',').forEach(x=>{if(!ind.includes(x))ind.push(x);});rest=rest.replace(R,' ');}});
  return{sym,tf,want,all,ind,off,hasInd:ind.length>0||/indicator/.test(t)};}
async function run(text){text=nz(text);const P=parse(text),T=api();
  if(!T)return{say:'Market terminal abhi load nahi hua. Market page kholo, phir bolo.'};
  const t=String(text).toLowerCase();
  if(/(drawing|zone|mark|level|line).*(hata|delete|clear|saaf|remove)|(hata|delete|clear|saaf|remove).*(drawing|zone|mark|level|line)/.test(t)&&!P.ind.length){if(!await ready(P.sym,P.tf))return{say:'Chart load nahi hua.'};const n=T.clearAuto();return{say:n?'Maine jo zones aur lines lagayi thi wo hata di ('+n+'). Aapki apni drawings waisi hi hain.':'Hatane ke liye meri banayi koi drawing nahi mili.'};}
  if(!await ready(P.sym,P.tf))return{say:'Chart ke candles load nahi hue. Internet check karke dobara bolo.'};
  const st=T.state(),parts=[];
  if(P.hasInd&&P.ind.length){if(P.off){T.ind([],P.ind);parts.push(P.ind.map(x=>T.names()[x]||x).join(', ')+' hata diya.');}else{const have=T.inds();T.ind(P.ind,[]);parts.push(P.ind.map(x=>T.names()[x]||x).join(', ')+' chart par laga diya.');}}
  else if(P.hasInd&&!P.ind.length)parts.push('Kaun sa indicator? RSI, MACD, EMA, VWAP, Bollinger, Supertrend, Volume, ATR, ADX, Ichimoku... bolo.');
  const drawAsk=/support|resist|zone|level|liquid|sweep|fvg|fair value|imbalance|order block|trend|fib|mark|draw|analysis|analyse|analyze|sab|everything|banao|bana do|dikha/.test(t);
  if(drawAsk&&!(P.hasInd&&P.ind.length&&!/zone|support|resist|liquid|fvg|order block|fib|mark|analysis|sab|everything|banao/.test(t))){
    const cs=T.candles(),a=analyse(cs);if(!a)return{say:'Analysis ke liye candles kam hain.'};
    T.clearAuto();const sh=shapes(a,cs,T.ms(),P.want);T.add(sh);
    if(P.all&&!P.ind.length)T.ind(['ema50','ema200','vol'],[]);
    parts.unshift(summary(a,st.sym,st.tf,P.want));parts.push('Ye sab chart par lag gaya hai. Ye candles ke hisab se nikla analysis hai, trade signal ya guarantee nahi.');}
  return{say:parts.join(' ')||'Chart khol diya. '+st.sym.replace('USDT','')+' '+st.tf+'. Bolo to zones, liquidity ya indicator laga du.'};}

/* which messages belong to the chart analyst (action words, not lessons or questions) */
function intent(text){const t=nz(text).toLowerCase().trim();if(!t||t.length>240)return false;
  if(/sikha|padha|samjha|teach|learn|kya (hota|hai|hoti)|what is|explain|study|lesson|class|quiz|kaise (kaam|bante|banta)|meaning/.test(t))return false;
  const act=/\bopen\b|kholo|lagao|laga do|laga de|lagana|banao|bana do|bana de|mark|draw|dikhao|dikha do|dikha de|show|hatao|hata do|hata de|remove|add|on karo|chalu|plot|nikalo|nikal do|analy[sz]e|analysis/.test(t);
  const thing=/\bchart\b.*\bopen\b|\bopen\b.*\bchart\b|support|resist|zone|liquid|fvg|fair value|imbalance|order block|fib|trend ?line|indicator|\brsi\b|macd|\bema\b|\bsma\b|vwap|bollinger|supertrend|stochastic|ichimoku|\batr\b|\badx\b|\bobv\b|volume|\bcci\b|pivot|sab (kuch|cheez)|everything|drawing/.test(t);
  const clr=/(drawing|zone|mark|line).*(hata|delete|clear|saaf)|(hata|delete|clear|saaf).*(drawing|zone|mark)/.test(t);
  return (act&&thing)||clr;}
window.__rxChart={intent,run,analyse,parse,shapes,summary};
})();
