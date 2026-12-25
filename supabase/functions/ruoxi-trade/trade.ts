// @ts-nocheck
/* Pure trade-control logic for Ruoxi: command parsing, dry-run planning, state mutations, thesis review.
   No network, no database: index.ts feeds it prices and state, so the same code can be tested offline. */
export const SYMS=['BTCUSDT','ETHUSDT','PAXGUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT'];
export const FEE=0.0005,SLIP=0.0002,TFMS=900000,BMAX=5,NOTIONAL=.35,MAXRISK=.02;
const RK={streak:3,pause:72e5};
const ALIAS:[RegExp,string][]=[[/\b(btc|bitcoin)\b/i,'BTCUSDT'],[/\b(eth|ethereum|ether)\b/i,'ETHUSDT'],[/\b(sol|solana)\b/i,'SOLUSDT'],[/\b(bnb)\b/i,'BNBUSDT'],[/\b(xrp|ripple)\b/i,'XRPUSDT'],[/\b(doge|dogecoin)\b/i,'DOGEUSDT'],[/\b(ada|cardano)\b/i,'ADAUSDT'],[/\b(avax|avalanche)\b/i,'AVAXUSDT'],[/\b(chainlink|link)\b/i,'LINKUSDT'],[/\b(gold|xau|paxg|sona)\b/i,'PAXGUSDT']];
export const symbolsIn=(q:string)=>{const o:string[]=[];for(const[r,s] of ALIAS)if(r.test(q)&&!o.includes(s))o.push(s);for(const m of q.toUpperCase().match(/\b[A-Z]{2,6}USDT\b/g)||[])if(SYMS.includes(m)&&!o.includes(m))o.push(m);return o;};
export const base=(s:string)=>s.replace('USDT','');
export const fp=(x:number)=>{if(x==null||!isFinite(x))return '-';const a=Math.abs(x);return x.toLocaleString('en-US',{maximumFractionDigits:a>=1000?1:a>=10?2:a>=1?3:5});};
const f2=(x:number)=>(x>=0?'+':'-')+Math.abs(x).toFixed(2);
const un=(u:string)=>!u?'':/^(%|percent|pct)$/i.test(u)?'%':u.toLowerCase();
const nm=(s:string)=>{const m=s.replace(/,/g,'').match(/-?\d+(\.\d+)?/);return m?+m[0]:NaN;};

/* ---------------- account helpers (same maths as the cloud bot) ---------------- */
export function equity(S:any){let eq=S.cash;for(const p of S.pos){const px=S.px[p.sym]||p.entry;eq+=(S.mg?0:p.entry*p.qty)+(px-p.entry)*p.qty*p.side;}return eq;}
function pushEv(S:any,e:any){e.n=++S.evn;e.ts=Date.now();S.ev=S.ev||[];S.ev.unshift(e);if(S.ev.length>10)S.ev.pop();}
export function closePos(S:any,p:any,price:number,reason:string,ts:number){
  price=price*(1-p.side*SLIP);
  const gross=(price-p.entry)*p.qty*p.side,fx=price*p.qty*FEE,net=gross-p.fee-fx,total=net+(p.pnlAcc||0),R=p.risk?total/p.risk:null;
  S.cash+=(S.mg?0:p.entry*p.qty)+gross-fx;S.realized+=net;
  const t={id:S.nid++,ts,sym:p.sym,side:p.side,qty:p.qty0,entry:p.entry,exit:price,pnl:total,fee:p.fee+fx+(p.feeAcc||0),reason,opened:p.opened,closed:ts,sid:p.sid,strategy:p.strategy,trader:p.trader,concepts:p.concepts,why:p.why,also:p.also,score:p.score,rr:p.rr,p:p.p,ev:p.ev,R,regime:p.regime,partial:!!p.partial,tf:'15m'};
  S.trades.unshift(t);if(S.trades.length>200)S.trades.pop();S._j=1;
  const st=S.stats;st.n++;if(total>0){st.w++;st.gp+=total;}else st.gl+=-total;st.pnl+=total;
  const s=S.strat[p.sid]||(S.strat[p.sid]={n:0,w:0,pnl:0,rs:0,gp:0,gl:0});s.n++;if(total>0){s.w++;s.gp+=total;}else s.gl+=-total;s.pnl+=total;if(R!=null)s.rs+=R;
  if(total>0)S.rk.sk=0;else if(++S.rk.sk>=RK.streak){S.rk.pause=ts+RK.pause;S.rk.sk=0;}
  S.pos=S.pos.filter((x:any)=>x.id!==p.id);S.cool=S.cool||{};S.cool[p.sym]=ts+(total>0?1:3)*TFMS;
  pushEv(S,{k:'close',sym:p.sym,side:p.side,strategy:p.strategy,pnl:total,R,reason});return t;}
export const unreal=(p:any,px:number)=>(px-p.entry)*p.qty*p.side+(p.pnlAcc||0);
const tag=(p:any)=>base(p.sym)+' '+(p.side>0?'LONG':'SHORT');

/* ---------------- thesis review (HOLD / REVIEW / EXIT CANDIDATE) ---------------- */
export function trendState(P:any,H:any,side:number){
  const i=P.n-1,c=P.c[i],K=P.K,sh:number[]=[],sl:number[]=[];
  for(let j=i-K;j>=Math.max(0,i-220)&&(sh.length<2||sl.length<2);j--){if(P.swH[j]&&sh.length<2)sh.push(P.h[j]);if(P.swL[j]&&sl.length<2)sl.push(P.l[j]);}
  const st=sh.length>1&&sl.length>1?(sh[0]>sh[1]&&sl[0]>sl[1]?1:sh[0]<sh[1]&&sl[0]<sl[1]?-1:0):0;
  const checks=[
    ['4H trend',H.b4*side<0,H.b4*side>0],['1H trend',H.b1*side<0,H.b1*side>0],
    ['15m market structure',st*side<0,st*side>0],['price vs 50 EMA',(c-P.e50[i])*side<0,(c-P.e50[i])*side>0],
    ['momentum (MACD)',P.mh[i]*side<0,P.mh[i]*side>0]];
  const against=checks.filter(x=>x[1]).map(x=>x[0]),agrees=checks.filter(x=>x[2]).map(x=>x[0]);
  return{against:against.length,total:checks.length,why:against,agrees,adx:P.adx[i],px:c};}
export function verdict(ts:any){return ts.against>=3?'EXIT CANDIDATE':ts.against===2?'REVIEW':'HOLD';}

/* ---------------- step engine (used for the dry run and for the real execution) ---------------- */
const need=(S:any,ids:number[])=>S.pos.filter((p:any)=>ids.includes(p.id));
export function applyStep(S:any,step:any,px:any,now:number,o:any={}){
  const out:any[]=[];let ok=false;const fail=(m:string)=>({ok:false,lines:[{ok:false,text:m}]});
  if(step.t==='close'){const ps=need(S,step.ids);if(!ps.length)return fail('Those positions are already closed.');
    for(const p of ps){const t=closePos(S,p,px[p.sym]||p.entry,'CLOSED BY YOU (via Ruoxi)',now);out.push({ok:true,text:`Closed ${tag(p)} at ${fp(t.exit)}: ${f2(t.pnl)} USDT (${t.R!=null?(t.R>=0?'+':'')+t.R.toFixed(2)+'R':'-'})`});}return{ok:true,lines:out};}
  if(step.t==='open'){
    if(o.kill)return fail('Emergency stop is ON, so no new trades can be opened right now.');
    const sym=step.sym,mid=px[sym];if(!mid)return fail('No live price for '+sym+'.');
    if(S.pos.some((p:any)=>p.sym===sym))return fail('You already have an open '+base(sym)+' position. Modify or close it first.');
    const MX=o.max||BMAX;if(S.pos.length>=MX)return fail('Maximum open positions ('+MX+') reached.');
    const side=step.side,e=mid*(1+side*SLIP),a=o.atr&&o.atr[sym]||0;
    let sl=NaN,tp=NaN;
    if(step.sl){sl=step.sl.u==='%'?e*(1-side*step.sl.v/100):step.sl.u==='atr'?e-side*step.sl.v*a:step.sl.v;}else if(a)sl=e-side*1.5*a;else return fail('Could not compute a default stop loss (no volatility data). Please give an SL.');
    if(!(side>0?sl<e:sl>e))return fail('Stop loss must be '+(side>0?'below':'above')+' the entry for a '+(side>0?'long':'short')+'.');
    const sd=Math.abs(e-sl);if(sd/e<.0015)return fail('Stop loss is too close to the entry (under 0.15%). It would be hit by normal noise.');if(sd/e>.25)return fail('Stop loss is more than 25% away. Please use a tighter one.');
    if(step.tp){tp=step.tp.u==='%'?e*(1+side*step.tp.v/100):step.tp.u==='r'?e+side*step.tp.v*sd:step.tp.v;}else tp=e+side*2*sd;
    if(!(side>0?tp>e:tp<e))return fail('Take profit must be '+(side>0?'above':'below')+' the entry.');
    const eq=equity(S),risk=Math.min(MAXRISK,Math.max(.0025,step.risk?step.risk/100:(o.risk||.01)));
    let qty=eq*risk/sd,size=qty*e;const hf=S.mg?(S.cash-S.pos.reduce((a:number,q:any)=>a+q.entry*q.qty/20,0))*20/(1+FEE)*.999:S.cash/(1+FEE)*.999,cap=Math.min(eq*NOTIONAL,hf);
    if(step.size>0||step.qty>0){/* size chosen by the user: only limited by free cash */
      size=step.size>0?step.size:step.qty*e;qty=size/e;if(size>hf)return fail('That size is too large for your free balance (max about '+fp(Math.max(0,hf))+' USDT).');}
    else if(size>cap){size=cap;qty=size/e;}
    if(size<10)return fail('Not enough free cash for a position (need at least 10 USDT).');
    const fee=size*FEE;S.cash-=(S.mg?0:size)+fee;const rr=Math.abs(tp-e)/sd;
    const p={id:S.nid++,sym,side,qty,qty0:qty,entry:e,sl,tp,fee,opened:now,chk:now,sid:'manual',strategy:'Manual (Ruoxi)',trader:'You',concepts:['Opened on your confirmed request via Ruoxi'],why:'Manual order via Ruoxi',also:[],score:0,rr:+rr.toFixed(2),p:0,ev:0,r0:sd,atr0:a||sd/1.5,risk:qty*sd,partial:false,peak:e,pnlAcc:0,feeAcc:0,regime:'manual',manual:true,noPartial:true};
    S.pos.push(p);S.rk.today=(S.rk.today||0)+1;S.px[sym]=mid;pushEv(S,{k:'open',sym,side,strategy:p.strategy,trader:'You',why:p.why});
    return{ok:true,lines:[{ok:true,text:`Opened ${tag(p)} at ${fp(e)}  ·  SL ${fp(sl)}  ·  TP ${fp(tp)}  ·  size ${fp(size)} USDT  ·  risk ${(qty*sd/eq*100).toFixed(2)}% (${fp(qty*sd)} USDT)  ·  R:R ${rr.toFixed(2)}`}],pos:p};}
  const ps=need(S,step.ids||[]);if(!ps.length)return fail('That position is no longer open.');
  const eq=equity(S);
  for(const p of ps){const cur=px[p.sym]||p.entry,sd=p.side;
    if(step.t==='sl'){let v=NaN;
      if(step.mode==='be'){v=p.entry+sd*p.entry*2*FEE;if(!(sd>0?cur>v*1.0015:cur<v*0.9985)){out.push({ok:false,text:`${tag(p)}: breakeven stop not set. Price (${fp(cur)}) has not moved far enough beyond the entry (${fp(p.entry)}); it would trigger immediately.`});continue;}}
      else if(step.mode==='pct')v=cur*(1-sd*step.v/100);else if(step.mode==='atr')v=cur-sd*step.v*(p.atr0||0);else v=step.v;
      if(!isFinite(v)||v<=0){out.push({ok:false,text:`${tag(p)}: invalid stop loss.`});continue;}
      if(!(sd>0?v<cur:v>cur)){out.push({ok:false,text:`${tag(p)}: stop ${fp(v)} is on the wrong side of the current price ${fp(cur)} (it would close the trade instantly). Use Close instead if that is what you want.`});continue;}
      if(Math.abs(cur-v)/cur<.0015){out.push({ok:false,text:`${tag(p)}: stop ${fp(v)} is within 0.15% of the current price. Too tight, it would trigger on noise.`});continue;}
      if(Math.abs(cur-v)/cur>.25){out.push({ok:false,text:`${tag(p)}: stop ${fp(v)} is more than 25% away from price. Probably a typo, not changed.`});continue;}
      const nr=Math.abs(cur-v)*p.qty;if(nr>.05*eq){out.push({ok:false,text:`${tag(p)}: that stop would risk ${fp(nr)} USDT, above the 5% account limit. Not changed.`});continue;}
      const old=p.sl;p.sl=v;if(p.trail&&(sd>0?v<old:v>old))p.trail=null;out.push({ok:true,text:`${tag(p)}: stop loss ${old?fp(old)+' → ':''}${fp(v)}${(old&&(sd>0?v>old:v<old))?' (tighter)':old?' (wider, more risk)':''}`});ok=true;}
    else if(step.t==='tp'){let v=NaN;if(step.mode==='pct')v=cur*(1+sd*step.v/100);else if(step.mode==='r'){const R=Math.abs(p.entry-(p.sl||p.entry))||p.r0;v=p.entry+sd*step.v*R;}else v=step.v;
      if(!isFinite(v)||v<=0){out.push({ok:false,text:`${tag(p)}: invalid take profit.`});continue;}
      if(!(sd>0?v>cur:v<cur)){out.push({ok:false,text:`${tag(p)}: target ${fp(v)} is already behind the current price ${fp(cur)}. Not changed.`});continue;}
      const old=p.tp;p.tp=v;out.push({ok:true,text:`${tag(p)}: take profit ${old?fp(old)+' → ':''}${fp(v)}`});ok=true;}
    else if(step.t==='trail'){const dist=step.pct?cur*step.pct/100:step.atr*(p.atr0||0);
      if(!(dist>0)){out.push({ok:false,text:`${tag(p)}: trailing distance unknown.`});continue;}if(dist/cur<.0015){out.push({ok:false,text:`${tag(p)}: trailing distance under 0.15% is too tight.`});continue;}
      p.trail=step.pct?{pct:step.pct/100}:{atr:step.atr};p.peak=sd>0?Math.max(p.peak||cur,cur):Math.min(p.peak||cur,cur);p.noPartial=true;
      const tr=p.peak-sd*dist;let moved='';if(sd>0?tr>(p.sl||-1e18):tr<(p.sl||1e18)){if(sd>0?tr<cur:tr>cur){p.sl=tr;moved=` Stop moved to ${fp(tr)} now.`;}}
      out.push({ok:true,text:`${tag(p)}: trailing stop ON, follows price at ${step.pct?step.pct+'%':step.atr+'×ATR'} (${fp(dist)}).${moved}`});ok=true;}
    else if(step.t==='guard'){if(step.on){p.guard={on:true,since:now,hits:0,bar:0};out.push({ok:true,text:`${tag(p)}: Ruoxi is now watching this trade. If the trend turns against it on two consecutive 15m checks, it will be closed.`});}else{delete p.guard;out.push({ok:true,text:`${tag(p)}: watching switched off.`});}ok=true;}
  }
  return{ok,lines:out};}

/* ---------------- command parsing ---------------- */
const RX={
  kill:/(kill ?switch|emergency (stop|halt)|halt (all )?trading|sab(hi)? trading (band|stop)|trading (band|stop) kar)/i,
  close:/\b(close|exit|square ?off|squareoff|band|bund|kaat|kat|nikal|liquidate|cut)\b/i,
  open:/\b(open|buy|sell|long|short|enter|khol|kholo|lena|lelo|place|naya)\b/i,
  nounOpen:/\bopen\s+(trades?|positions?|orders?)\b|\bmy open\b|\bcurrent open\b/i,
  guard:/\b(watch|monitor|guard|nazar|nazr|najar|dhyan|dhyaan|track|dekhte|dekhna|dekh)\b/i,
  guardIf:/\b(agar|if|jab|when|jaise hi|as soon as)\b[^.?!]{0,60}\b(trend|market|setup|structure|direction)\b[^.?!]{0,40}\b(badl|chang|revers|flip|palat|turn|break|invalid|against|ulta)/i,
  unwatch:/(stop (watching|monitor)|unwatch|nazar hata|watch (off|band)|guard (off|band))/i,
  now:/\b(abhi|now|immediately|turant|right now)\b/i,
  review:/\b(hold or (exit|close|sell)|should i (hold|exit|close|keep)|review (my )?(trade|position)|trade (valid|thesis|setup)|setup (valid|still)|thesis|exit candidate|rakhu ya|hold karu|nikal du|kya karu)\b/i,
  trail:/trail(?:ing)?(?:[ -]?(?:stop|sl))?(?:\s*(?:of|at|to|=|:|by|@))?\s*(\d+(?:\.\d+)?)?\s*(%|percent|pct|atr|x)?/i,
  be:/(break[ -]?even|\bbe\b|cost to cost|entry (par|pe|price)|no[ -]?loss)/i,
  sl:/(?:\bsl\b|stop[ -]?loss|\bstop\b)\s*(?:to|at|=|:|@|ko|par|pe|lagao|laga do)?\s*\$?(\d[\d,]*(?:\.\d+)?)\s*(%|percent|pct|atr)?/i,
  tp:/(?:\btp\b|take[ -]?profit|\btarget\b)\s*(?:to|at|=|:|@|ko|par|pe)?\s*\$?(\d[\d,]*(?:\.\d+)?)\s*(%|percent|pct|r)?/i,
  size:/(\d[\d,]*(?:\.\d+)?)\s*(?:usdt|usd|dollars?|dollar|\$)|\$\s*(\d[\d,]*(?:\.\d+)?)|\b(?:size|amount)\s*(?:of|=|:)?\s*(\d[\d,]*(?:\.\d+)?)/i,
  qty:/\b(?:qty|quantity|lots?)\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i,
  risk:/\brisk\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)\s*%/i,
  all:/\b(all|sab|saari|saare|sabhi|every|everything)\b/i,
  losing:/\b(losing|loss|losses|loser|losers|ghate|nuksan|red|negative)\b/i,
  winning:/\b(winning|profit|profitable|winner|winners|munafa|green|positive)\b/i,
  last:/\b(last|latest|recent|newest|aakhri)\b/i,
  buy:/\b(buy|long|bullish|upar|up)\b/i,sell:/\b(sell|short|bearish|niche|down)\b/i};
export const COMMANDISH=/(close|exit|square|band kar|bund kar|kaat|liquidate|\bopen\b.*\b(long|short|buy|sell|trade)|\b(buy|sell|long|short)\b.*\b(btc|eth|sol|bnb|xrp|doge|ada|avax|link|gold|bitcoin|ethereum)|\bsl\b|stop[ -]?loss|\btp\b|take[ -]?profit|trail|break[ -]?even|nazar|najar|watch|monitor|guard|kill ?switch|emergency|should i (hold|exit|close)|hold or (exit|close)|trade (open|kar)|review (my )?(trade|position))/i;

export function parseCommand(qRaw:string,S:any,px:any,isAdmin:boolean){
  const q=String(qRaw||'').slice(0,400);const steps:any[]=[];const R=(reply:string)=>({handled:true,reply});
  if(RX.kill.test(q)){
    if(!isAdmin)return R('## 🔒 Emergency stop\nOnly an administrator can switch the emergency stop on or off.');
    const off=/\b(off|disable|release|resume|hata|hatao|band karo?\s*mat|clear|normal)\b/i.test(q)&&!/\b(on|enable|activate|lagao|start)\b/i.test(q);
    return{handled:true,steps:[{t:'kill',on:!off}],title:off?'Switch emergency stop OFF':'Switch emergency stop ON'};}
  const pos=S?S.pos:[];const syms=symbolsIn(q);
  const wantGuardOff=RX.unwatch.test(q);
  const guardIf=RX.guardIf.test(q)||(RX.guard.test(q)&&/(trend|market|setup)/i.test(q)&&/(close|exit|band|nikal)/i.test(q)&&!RX.now.test(q));
  const wantGuard=wantGuardOff?false:(RX.guard.test(q)&&!RX.review.test(q))||guardIf;
  if(RX.review.test(q)&&!wantGuard)return{handled:true,review:true,syms};
  const sideW=RX.buy.test(q)&&!RX.sell.test(q)?1:RX.sell.test(q)&&!RX.buy.test(q)?-1:0;
  const closeW=RX.close.test(q)&&!guardIf;
  const hasSLTP=RX.sl.test(q.replace(RX.trail,' ')),hasTP=RX.tp.test(q),trM=q.match(RX.trail),hasTrail=!!trM&&/trail/i.test(q),hasBE=RX.be.test(q);
  const openCue=RX.open.test(q)&&!RX.nounOpen.test(q);
  const hasPosOn=(s:string)=>pos.some((p:any)=>p.sym===s);
  /* open a new trade */
  if(!closeW&&openCue&&syms.length&&(sideW||/\b(open|naya|new|trade kar|trade open|khol)\b/i.test(q))&&!(syms.length&&hasPosOn(syms[0])&&!/\b(new|naya|open)\b/i.test(q)&&sideW&&pos.some((p:any)=>p.sym===syms[0]&&p.side!==sideW))){
    if(!sideW)return R(`## ❓ Which direction?\nTell me **long (buy)** or **short (sell)** for ${base(syms[0])}, for example: “open long ${base(syms[0])} sl 1.5% tp 3%”.`);
    if(syms.length>1)return R('## ❓ One coin at a time\nPlease name a single coin to open.');
    const st:any={t:'open',sym:syms[0],side:sideW};
    const mS=q.replace(RX.trail,' ').match(RX.sl);if(mS){const v=nm(mS[1]);st.sl=un(mS[2])==='%'?{u:'%',v}:un(mS[2])==='atr'?{u:'atr',v}:{u:'p',v};}
    const mT=q.match(RX.tp);if(mT){const v=nm(mT[1]);st.tp=un(mT[2])==='%'?{u:'%',v}:un(mT[2])==='r'?{u:'r',v}:{u:'p',v};}
    const mR=q.match(RX.risk);if(mR)st.risk=nm(mR[1]);
    const mZ=q.match(RX.size);if(mZ)st.size=nm(mZ[1]||mZ[2]||mZ[3]);else{const mQ=q.match(RX.qty);if(mQ)st.qty=nm(mQ[1]);}
    steps.push(st);
    if(hasTrail){/* trailing is applied right after opening */steps.push({t:'trail_new',sym:syms[0],...(trM&&trM[1]?(un(trM[2])==='%'?{pct:+trM[1]}:{atr:+trM[1]}):{atr:1.5})});}
    return{handled:true,steps,title:`Open ${sideW>0?'LONG':'SHORT'} ${base(syms[0])}`};}
  /* everything else needs an existing position */
  const wants=closeW||hasSLTP||hasTP||hasTrail||hasBE||wantGuard||wantGuardOff;
  if(!wants)return{handled:false};
  if(!pos.length)return R('## 📭 No open positions\nYou have no open trades right now, so there is nothing to '+(closeW?'close':'modify')+'. You can ask me to open one, for example: “open long BTC sl 1.5% tp 3%”.');
  let tg=pos.slice();let label='';const cur=(p:any)=>px[p.sym]||p.entry;
  if(syms.length){tg=pos.filter((p:any)=>syms.includes(p.sym));label=syms.map(base).join(', ');
    if(!tg.length)return R(`## 📭 No ${label} position\nYou do not have an open ${label} trade. Your open trades: ${pos.map((p:any)=>base(p.sym)+' '+(p.side>0?'LONG':'SHORT')).join(', ')}.`);}
  else if(RX.all.test(q)&&!RX.losing.test(q)&&!RX.winning.test(q)){label='all positions';}
  else if(RX.losing.test(q)){tg=pos.filter((p:any)=>unreal(p,cur(p))<0);label='losing positions';if(!tg.length)return R('## ✅ No losing trades\nNone of your open trades is currently in loss.');}
  else if(RX.winning.test(q)){tg=pos.filter((p:any)=>unreal(p,cur(p))>0);label='winning positions';if(!tg.length)return R('## ℹ️ No winning trades\nNone of your open trades is currently in profit.');}
  else if(RX.last.test(q)){tg=[pos.slice().sort((a:any,b:any)=>b.id-a.id)[0]];label='latest position';}
  else if(pos.length===1){label='your open trade';}
  else{return R('## ❓ Which trade?\nYou have '+pos.length+' open trades: '+pos.map((p:any)=>`**${base(p.sym)} ${p.side>0?'LONG':'SHORT'}**`).join(', ')+'. Tell me the coin (for example “BTC”) or say “all”, “losing” or “last”.');}
  const ids=tg.map((p:any)=>p.id);
  if(closeW){steps.push({t:'close',ids,label});}
  else{
    const sM=q.replace(RX.trail,' ').match(RX.sl);
    if(hasBE)steps.push({t:'sl',ids,mode:'be'});
    else if(sM){const v=nm(sM[1]);steps.push({t:'sl',ids,mode:un(sM[2])==='%'?'pct':un(sM[2])==='atr'?'atr':'price',v});}
    const tM=q.match(RX.tp);if(tM){const v=nm(tM[1]);steps.push({t:'tp',ids,mode:un(tM[2])==='%'?'pct':un(tM[2])==='r'?'r':'price',v});}
    if(hasTrail){steps.push({t:'trail',ids,...(trM[1]?(un(trM[2])==='%'?{pct:+trM[1]}:{atr:+trM[1]}):{atr:1.5})});}
    if(wantGuard)steps.push({t:'guard',ids,on:true});
    if(wantGuardOff)steps.push({t:'guard',ids,on:false});}
  if(closeW&&wantGuard)steps.push({t:'guard',ids,on:true});
  if(!steps.length)return{handled:false};
  return{handled:true,steps,title:steps.map((s:any)=>({close:'Close',sl:'Stop loss',tp:'Take profit',trail:'Trailing stop',guard:s.on===false?'Stop watching':'Watch trade',open:'Open'}[s.t])).filter((x:any,i:number,a:any[])=>a.indexOf(x)===i).join(' + ')+' · '+label};}

/* dry-run a list of steps on a deep copy so the user sees the exact outcome before confirming */
export function dryRun(S:any,steps:any[],px:any,now:number,o:any){
  const C=JSON.parse(JSON.stringify(S));C.px={...C.px,...px};const lines:any[]=[];let any=false,bad=false;
  const real=[];
  for(const st of steps){
    if(st.t==='trail_new'){const p=C.pos.slice().reverse().find((x:any)=>x.sym===st.sym&&x.manual);if(!p){lines.push({kind:'trail',ok:false,text:'Trailing skipped (position not opened).'});continue;}const r=applyStep(C,{t:'trail',ids:[p.id],pct:st.pct,atr:st.atr},C.px,now,o);r.lines.forEach((l:any)=>lines.push({kind:'trail',ok:l.ok,text:l.text}));continue;}
    const r=applyStep(C,st,C.px,now,o);if(r.ok)any=true;r.lines.forEach((l:any)=>{if(!l.ok)bad=true;lines.push({kind:st.t,ok:l.ok,text:l.text});});}
  return{lines,any,bad};}
export function applyAll(S:any,steps:any[],px:any,now:number,o:any){
  const lines:any[]=[];let changed=0;
  for(const st of steps){
    if(st.t==='trail_new'){const p=S.pos.slice().reverse().find((x:any)=>x.sym===st.sym&&x.manual);if(p){const r=applyStep(S,{t:'trail',ids:[p.id],pct:st.pct,atr:st.atr},px,now,o);if(r.ok)changed++;r.lines.forEach((l:any)=>lines.push({kind:'trail',ok:l.ok,text:l.text}));}continue;}
    const r=applyStep(S,st,px,now,o);if(r.ok)changed++;r.lines.forEach((l:any)=>lines.push({kind:st.t,ok:l.ok,text:l.text}));}
  return{lines,changed};}
