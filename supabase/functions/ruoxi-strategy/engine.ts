// @ts-nocheck
import { Brain } from "./brain.ts";
export const SYMS=['BTCUSDT','ETHUSDT','PAXGUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT'];
export const FEE=0.0005,SLIP=0.0002,TFMS=900000;
export const REGIMES=['TREND','WEAK TREND','RANGE','SQUEEZE'],SESSIONS=['asia','london','newyork','late'];
export const num=(x:any,d=2)=>typeof x==='number'&&isFinite(x)?+x.toFixed(d):null;
export const sessOf=(t:number)=>{const h=new Date(t).getUTCHours();return h<7?'asia':h<13?'london':h<21?'newyork':'late';};
export const regOf=(s:string)=>String(s||'').split(' / ')[0];
export const SESSION_LABEL:any={asia:'Asia 00-07 UTC',london:'London 07-13 UTC',newyork:'New York 13-21 UTC',late:'Late 21-24 UTC'};

/* ---------- human-readable catalogue (written from the engine source) ---------- */
export const DOCS:any={
 turtle:{entry:'Close breaks the 20-bar high (long) or low (short), price on the right side of EMA50, ADX at least 18.',sl:'2 x ATR from entry',tp:'4 x ATR from entry (2R)'},
 seykota:{entry:'EMA21/EMA55 trend with ADX at least 20; price pulls back to EMA21 (within 0.2 ATR over the last 4 bars) and resumes with a candle in trend direction.',sl:'Beyond the pullback extreme (at least 1.2 ATR)',tp:'2.2R'},
 raschke:{entry:'ADX above 28 and rising, DI and EMA20 slope agree; bar touches EMA20 and closes back on the trend side.',sl:'Beyond the last 2 bars extreme by 0.25 ATR',tp:'2.5R'},
 williams:{entry:'Volume above 1.1x average; bar breaks open +/- 0.7 x previous range and closes beyond 0.5 x range, on the right side of EMA50.',sl:'1.5 x ATR',tp:'3.2 x ATR'},
 connors:{entry:'RSI(2) below 8 (long) or above 92 (short) while price is on the trend side of SMA200 and below/above SMA5.',sl:'1.6 x ATR',tp:'1.6 x ATR (1R, mean reversion)'},
 ict_sweep:{entry:'Liquidity sweep of a swing low/high within 2 bars, reclaim, from the discount (long) or premium (short) half of the range.',sl:'Beyond the sweep extreme by 0.2 ATR',tp:'Larger of the opposite swing and 2R'},
 ob_retest:{entry:'Price retests an unmitigated order block after a displacement candle, with structure not against it.',sl:'Beyond the order block by 0.2 ATR',tp:'Larger of the opposite swing and 2.2R'},
 squeeze:{entry:'Bollinger width in its lowest 20% within the last 6 bars, volume at least 1.3x average, candle closes outside the band.',sl:'Nearer of Bollinger mid-band and 1.2 ATR',tp:'2.2R'},
 vcp:{entry:'Tight 15-bar box (at most 4.5 ATR) with contracting ATR, volume at least 1.4x average, breakout aligned with EMA50/EMA200.',sl:'Box opposite edge, between 1.1 and 2.2 ATR',tp:'2.5R'},
 ptj200:{entry:'Price and EMA50 on the same side of EMA200, RSI crosses 55 (long) or 45 (short), MACD histogram expanding.',sl:'1.8 x ATR',tp:'3.6 x ATR (2R)'}};
export const COMMON={timeframe:'15m signals, 1H and 4H trend filter',markets:SYMS,exits:'50% booked at 1R, then break-even stop plus 1.5 x ATR trailing; time exit after 12h if price has not moved 0.3R',gates:'1H/4H bias, regime filter, confluence score and independent-confirmation count (depend on style), expected value, fee coverage, risk limits (1% risk/trade, 3% daily loss, 3-loss pause, max 5 positions)'};

/* ---------- overrides (the only thing a strategy version may change) ---------- */
export function validateOvr(o:any){
  const out:any={};if(!o||typeof o!=='object'||Array.isArray(o))return{err:'overrides must be an object'};
  const allowed=['minRR','minScore','minEV','regimes_off','sessions_only','syms_off','disabled'];
  for(const k of Object.keys(o))if(!allowed.includes(k))return{err:'unknown override: '+k};
  if(o.minRR!=null){const v=+o.minRR;if(!(v>=1&&v<=5))return{err:'minRR must be 1-5'};out.minRR=v;}
  if(o.minScore!=null){const v=+o.minScore;if(!(v>=0&&v<=10))return{err:'minScore must be 0-10'};out.minScore=v;}
  if(o.minEV!=null){const v=+o.minEV;if(!(v>=0&&v<=1))return{err:'minEV must be 0-1'};out.minEV=v;}
  if(o.regimes_off!=null){if(!Array.isArray(o.regimes_off)||o.regimes_off.some((x:any)=>!REGIMES.includes(x)))return{err:'bad regimes_off'};if(o.regimes_off.length>=REGIMES.length)return{err:'cannot switch off every regime'};if(o.regimes_off.length)out.regimes_off=o.regimes_off;}
  if(o.sessions_only!=null){if(!Array.isArray(o.sessions_only)||o.sessions_only.some((x:any)=>!SESSIONS.includes(x)))return{err:'bad sessions_only'};if(!o.sessions_only.length)return{err:'sessions_only cannot be empty'};if(o.sessions_only.length<SESSIONS.length)out.sessions_only=o.sessions_only;}
  if(o.syms_off!=null){if(!Array.isArray(o.syms_off)||o.syms_off.some((x:any)=>!SYMS.includes(x)))return{err:'bad syms_off'};if(o.syms_off.length>=SYMS.length)return{err:'cannot switch off every symbol'};if(o.syms_off.length)out.syms_off=o.syms_off;}
  if(o.disabled)out.disabled=true;
  return{clean:out};}
export function blocks(o:any,f:any){if(!o)return null;
  if(o.disabled)return 'strategy disabled by approved version';
  if(o.syms_off&&o.syms_off.includes(f.sym))return f.sym+' switched off';
  if(o.regimes_off&&o.regimes_off.includes(f.regime))return 'regime '+f.regime+' switched off';
  if(o.sessions_only&&!o.sessions_only.includes(f.session))return 'outside allowed sessions';
  if(o.minRR&&f.rr<o.minRR)return 'reward/risk below '+o.minRR;
  if(o.minScore&&f.score<o.minScore)return 'confluence below '+o.minScore;
  if(o.minEV&&f.ev<o.minEV)return 'expected value below '+o.minEV;
  return null;}
/* picks the engine's best candidate after applying overrides (same selection rule as Brain.decide) */
export function pickBest(d:any,ovr:any,sym:string){
  if(!ovr||!Object.keys(ovr).length)return d.best;
  const f0={sym,regime:d.regime?d.regime.type:'',session:sessOf(d.t)};
  const good=d.cands.filter((c:any)=>c.ok&&!blocks(ovr[c.id],{...f0,rr:c.rr,score:c.score,ev:c.ev})).sort((x:any,y:any)=>y.ev-x.ev);
  if(!good.length)return null;const b=Object.assign({},good[0]);const same=good.slice(1).filter((x:any)=>x.side===b.side);
  if(same.length){b.score+=1;b.also=same.map((x:any)=>x.name);b.concepts=b.concepts.concat(['Multi-strategy consensus']);}return b;}

/* ---------- metrics ---------- */
export const exitKind=(r:string)=>/STOP LOSS/.test(r)?'stop':/TAKE PROFIT/.test(r)?'target':/TRAILING/.test(r)?'trailing/break-even':/TIME EXIT/.test(r)?'time':/USER/.test(r)?'manual':'other';
export function metrics(tr:any[],start=100000){
  const t=tr.slice().sort((a,b)=>(a.closed||a.ts||0)-(b.closed||b.ts||0));const n=t.length;
  const win=t.filter(x=>x.pnl>0),los=t.filter(x=>x.pnl<=0),sum=(a:any[],k='pnl')=>a.reduce((s,x)=>s+(x[k]||0),0);
  let eq=0,peak=0,dd=0,run=0,maxRun=0;for(const x of t){eq+=x.pnl||0;peak=Math.max(peak,eq);dd=Math.max(dd,peak-eq);if(x.pnl>0)run=0;else{run++;maxRun=Math.max(maxRun,run);}}
  let cur=0;for(let i=t.length-1;i>=0;i--){if(t[i].pnl>0)break;cur++;}
  const gp=sum(win),gl=-sum(los),hold=t.filter(x=>x.opened&&x.closed).map(x=>(x.closed-x.opened)/36e5);
  const rs=t.map(x=>x.R).filter((x:any)=>typeof x==='number');
  const grp=(k:(x:any)=>string)=>{const m:any={};for(const x of t){const g=k(x)||'?';const o=m[g]||(m[g]={n:0,w:0,pnl:0,gp:0,gl:0});o.n++;if(x.pnl>0){o.w++;o.gp+=x.pnl;}else o.gl-=x.pnl;o.pnl+=x.pnl||0;}
    return Object.entries(m).map(([key,o]:any)=>({key,n:o.n,wr:num(100*o.w/o.n,1),pnl:num(o.pnl),pf:o.gl?num(o.gp/o.gl):null})).sort((a,b)=>b.pnl-a.pnl);};
  const ex:any={};for(const x of t){const k=exitKind(x.reason||x.exit_reason||'');ex[k]=ex[k]||{n:0,pnl:0};ex[k].n++;ex[k].pnl+=x.pnl||0;}
  return{n,wins:win.length,losses:los.length,win_rate:n?num(100*win.length/n,1):null,net_pnl:num(sum(t)),gross_profit:num(gp),gross_loss:num(gl),profit_factor:gl?num(gp/gl):(gp?null:0),
    avg_win:win.length?num(gp/win.length):null,avg_loss:los.length?num(-gl/los.length):null,expectancy_R:rs.length?num(rs.reduce((a,b)=>a+b,0)/rs.length,3):null,
    max_drawdown:num(dd),max_drawdown_pct_of_start:num(100*dd/start,2),max_consecutive_losses:maxRun,current_loss_streak:cur,avg_hold_hours:hold.length?num(hold.reduce((a,b)=>a+b,0)/hold.length,1):null,
    fees:num(sum(t,'fee')),fees_pct_of_gross_profit:gp?num(100*sum(t,'fee')/gp,1):null,exits:Object.fromEntries(Object.entries(ex).map(([k,o]:any)=>[k,{n:o.n,pnl:num(o.pnl)}])),
    by_session:grp(x=>SESSION_LABEL[sessOf(x.opened||x.closed)]),by_regime:grp(x=>regOf(x.regime)),by_symbol:grp(x=>x.sym),by_side:grp(x=>x.side>0?'long':'short')};}
export const feat=(t:any)=>({sym:t.sym,regime:regOf(t.regime),session:sessOf(t.opened||t.closed),rr:t.rr||0,score:t.score||0,ev:t.ev||0});
export function counterfactual(tr:any[],ovr:any){
  const kept:any[]=[],blocked:any[]=[];for(const t of tr)(blocks(ovr,feat(t))?blocked:kept).push(t);
  const m=metrics(kept),b=metrics(blocked),a=metrics(tr);
  return{trades:tr.length,blocked_trades:blocked.length,blocked_net:b.net_pnl,kept_trades:kept.length,kept_net:m.net_pnl,kept_win_rate:m.win_rate,kept_profit_factor:m.profit_factor,baseline_net:a.net_pnl,baseline_profit_factor:a.profit_factor,baseline_win_rate:a.win_rate,improvement:num((m.net_pnl||0)-(a.net_pnl||0))};}

/* ---------- diagnosis ---------- */
export function analyze(sid:string,tr:any[]){
  const M=metrics(tr),findings:any[]=[],proposals:any[]=[];const n=tr.length,MIN=8;
  const F=(sev:string,title:string,detail:string,evidence:any,conf:string)=>findings.push({severity:sev,title,detail,evidence,confidence:conf});
  if(n<MIN)F('info','Sample too small','Only '+n+' closed trades are available for this strategy. Conclusions below are low-confidence and a proposal should wait for more data.',{trades:n},'low');
  const conf=n>=30?'high':n>=MIN?'medium':'low';
  const under=n>=MIN&&((M.profit_factor!=null&&M.profit_factor<1)||(M.expectancy_R!=null&&M.expectancy_R<0));
  if(under)F('warning','Underperforming','Profit factor '+M.profit_factor+', win rate '+M.win_rate+'%, expectancy '+M.expectancy_R+'R over '+n+' trades.',{profit_factor:M.profit_factor,win_rate:M.win_rate,expectancy_R:M.expectancy_R},conf);
  else if(n>=MIN)F('ok','Profitable so far','Profit factor '+M.profit_factor+', win rate '+M.win_rate+'%, net '+M.net_pnl+'.',{profit_factor:M.profit_factor,net:M.net_pnl},conf);
  const lossGroups=(label:string,arr:any[],kind:string)=>{for(const g of arr){if(g.n>=4&&g.pnl<0&&g.wr<=35){F('warning','Losses concentrate in '+label+': '+g.key,g.n+' trades, win rate '+g.wr+'%, net '+g.pnl+'.',{group:g.key,trades:g.n,win_rate:g.wr,net:g.pnl},conf);}}};
  lossGroups('session',M.by_session,'session');lossGroups('regime',M.by_regime,'regime');lossGroups('symbol',M.by_symbol,'symbol');lossGroups('side',M.by_side,'side');
  const ex=M.exits,tm=ex.time,st=ex.stop;
  if(tm&&n>=MIN&&tm.n/n>0.25&&tm.pnl<0)F('warning','Many time exits lose money','Time exits are '+Math.round(100*tm.n/n)+'% of trades with net '+tm.pnl+'. Possible explanation: entries are not getting follow-through before the 12h limit. This is a hypothesis, not a confirmed cause.',{time_exits:tm.n,net:tm.pnl},conf);
  const quick=tr.filter(x=>/STOP LOSS/.test(x.reason||'')&&x.opened&&x.closed&&(x.closed-x.opened)<36e5);
  if(n>=MIN&&quick.length/n>0.3)F('warning','Stops are hit within an hour often',Math.round(100*quick.length/n)+'% of trades were stopped out in under 1h. Possible explanations: entry too early in the move, stop too tight for current volatility, or news spikes.',{quick_stops:quick.length},conf);
  const gaveBack=tr.filter(x=>/after 50%/.test(x.reason||'')&&x.pnl<=0);
  if(n>=MIN&&gaveBack.length>=3)F('info','Winners turning into small losses/break-even',gaveBack.length+' trades booked 50% at 1R but finished at or below zero (costs/trailing). Exits may be giving profit back; hypothesis only.',{count:gaveBack.length},conf);
  if(M.fees_pct_of_gross_profit!=null&&M.fees_pct_of_gross_profit>35&&n>=MIN)F('warning','Transaction costs are heavy','Fees are '+M.fees_pct_of_gross_profit+'% of gross profit ('+M.fees+').',{fees:M.fees,pct:M.fees_pct_of_gross_profit},conf);
  if(n>=12){const a=tr.slice().sort((x,y)=>(x.closed||0)-(y.closed||0)),h=Math.floor(a.length/2),m1=metrics(a.slice(0,h)),m2=metrics(a.slice(h));
    if(m1.win_rate!=null&&m2.win_rate!=null&&m1.win_rate-m2.win_rate>=15)F('warning','Recent performance is worse than earlier','Win rate fell from '+m1.win_rate+'% (older half) to '+m2.win_rate+'% (recent half). Market conditions may have changed; not proven.',{older:m1.win_rate,recent:m2.win_rate},conf);}
  const wins=tr.filter(x=>x.pnl>0),los=tr.filter(x=>x.pnl<=0),avg=(a:any[],k:string)=>a.length?a.reduce((s,x)=>s+(x[k]||0),0)/a.length:null;
  if(wins.length>=3&&los.length>=3){const ws=avg(wins,'score'),ls=avg(los,'score');if(ws!=null&&ls!=null&&ws-ls>=0.6)F('info','Winners had higher confluence scores','Average score of winners '+num(ws,1)+' vs losers '+num(ls,1)+'. Entry filters may be too loose.',{winners:num(ws,1),losers:num(ls,1)},conf);}
  /* proposals: tightening rules only, each tested against the historical trades they would have filtered */
  const add=(title:string,why:string,o:any)=>{const v=validateOvr(o);if(v.err)return;const cf=counterfactual(tr,v.clean);
    if(cf.blocked_trades>=3&&cf.blocked_trades<=0.5*tr.length&&(cf.blocked_net||0)<0)proposals.push({title,why,overrides:v.clean,counterfactual:cf,warning:'In-sample estimate on '+n+' trades: the real effect can be smaller. Backtest and forward test before approval.'});};
  if(n>=MIN){
    const badS=M.by_session.filter((g:any)=>g.n>=3&&g.pnl<0).map((g:any)=>Object.keys(SESSION_LABEL).find(k=>SESSION_LABEL[k]===g.key)),goodS=SESSIONS.filter(s=>!badS.includes(s));
    if(badS.length&&goodS.length)add('Trade only '+goodS.map(s=>SESSION_LABEL[s]).join(', '),'Entries in '+badS.map(s=>SESSION_LABEL[s]).join(', ')+' lost money.',{sessions_only:goodS});
    const badR=M.by_regime.filter((g:any)=>g.n>=3&&g.pnl<0).map((g:any)=>g.key).filter((k:string)=>REGIMES.includes(k));if(badR.length&&badR.length<REGIMES.length)add('Skip regime: '+badR.join(', '),'Losing regime(s) for this strategy.',{regimes_off:badR});
    const badY=M.by_symbol.filter((g:any)=>g.n>=3&&g.pnl<0&&g.wr<=34).map((g:any)=>g.key);if(badY.length&&badY.length<SYMS.length)add('Skip symbols: '+badY.join(', '),'Repeated losses on these symbols.',{syms_off:badY});
    const scores=[...new Set(tr.map(x=>x.score).filter((x:any)=>typeof x==='number'))].sort((a:any,b:any)=>a-b);for(const s of scores.slice(1)){const b=tr.filter(x=>x.score<s);if(b.length>=3&&b.reduce((q,x)=>q+x.pnl,0)<0){add('Require confluence score of at least '+s,'Trades with lower scores lost money.',{minScore:s});break;}}
    for(const r of [2,2.2,2.5]){const b=tr.filter(x=>x.rr<r);if(b.length>=3&&b.reduce((q,x)=>q+x.pnl,0)<0){add('Require reward/risk of at least '+r,'Trades with smaller reward/risk lost money after costs.',{minRR:r});break;}}
    if(n>=12&&M.profit_factor!=null&&M.profit_factor<0.8&&(M.expectancy_R||0)<0)proposals.push({title:'Disable this strategy',why:'Profit factor '+M.profit_factor+' and negative expectancy over '+n+' trades.',overrides:{disabled:true},counterfactual:{trades:n,blocked_trades:n,blocked_net:M.net_pnl,baseline_net:M.net_pnl,improvement:num(-(M.net_pnl||0))},warning:'Stops all new entries from this strategy until rolled back.'});}
  return{metrics:M,findings,proposals:proposals.slice(0,5),sample:n};}

/* ---------- backtest (15m bars, same Brain signal code; costs and slippage as the live engine) ---------- */
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api-gcp.binance.com'];
async function jget(path:string){let last:any;for(const h of HOSTS){try{const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);const r=await fetch(h+path,{signal:c.signal});clearTimeout(t);if(r.ok)return await r.json();last=r.status;}catch(e){last=String(e);}}throw new Error('binance '+path+' '+last);}
const mkc=(k:any)=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5],tb:+k[9]});
export async function candles(sym:string,iv:string,want:number,end:number){const ms=iv==='15m'?TFMS:iv==='1h'?36e5:144e5;let out:any[]=[],e=end;
  while(out.length<want){const k=(await jget(`/api/v3/klines?symbol=${sym}&interval=${iv}&endTime=${e}&limit=1000`)).map(mkc);if(!k.length)break;out=k.concat(out);e=k[0].t-1;if(k.length<1000)break;}
  return out.filter(c=>c.t+ms<=end+1).slice(-want);}
export const BT_BARS=2300;
function openSim(c:any,P:any,i:number,sym:string,regime:string){const side=c.side,px=P.c[i]*(1+side*SLIP),a=P.atr[i];
  if(Math.abs(px-c.entry)>.5*a||(side>0?px>=c.tp||px<=c.sl:px<=c.tp||px>=c.sl))return null;
  const sd=Math.abs(px-c.sl),rr=Math.abs(c.tp-px)/sd;if(rr<Math.max(1.4,c.rr*.8))return null;
  const EQ=100000;let qty=EQ*.01/sd,size=qty*px;if(size>EQ*.35){size=EQ*.35;qty=size/px;}if(size<10)return null;
  return{sym,side,qty,qty0:qty,entry:px,sl:c.sl,tp:c.tp,fee:size*FEE,openT:P.t[i]+TFMS,sid:c.id,regime,score:c.score,rr:+rr.toFixed(2),ev:+c.ev.toFixed(2),r0:sd,atr0:a,risk:qty*sd,partial:false,peak:px,pnlAcc:0,feeAcc:0};}
function closeSim(p:any,price:number,reason:string,ts:number,slip:boolean){if(slip)price*=1-p.side*SLIP;
  const gross=(price-p.entry)*p.qty*p.side,fx=price*p.qty*FEE,net=gross-p.fee-fx,total=net+(p.pnlAcc||0);
  return{sid:p.sid,sym:p.sym,side:p.side,entry:p.entry,exit:price,pnl:total,fee:p.fee+fx+(p.feeAcc||0),R:p.risk?total/p.risk:null,reason:p.partial?reason+' (after 50% booked at 1R)':reason,opened:p.openT,closed:ts,regime:p.regime,score:p.score,rr:p.rr,ev:p.ev};}
function stepSim(p:any,b:any){const sd=p.side,ts=b.t+TFMS;
  if(p.sl&&(sd>0?b.l<=p.sl:b.h>=p.sl))return closeSim(p,p.sl,p.partial?'TRAILING / BREAK-EVEN STOP':'STOP LOSS',ts,true);
  if(p.tp&&(sd>0?b.h>=p.tp:b.l<=p.tp))return closeSim(p,p.tp,'TAKE PROFIT',ts,false);
  if(!p.partial&&(sd>0?b.h>=p.entry+p.r0:b.l<=p.entry-p.r0)){const pr=p.entry+sd*p.r0,h=p.qty/2,gross=(pr-p.entry)*h*sd,fx=pr*h*FEE,fe=p.fee/2;p.pnlAcc=gross-fe-fx;p.feeAcc=fe+fx;p.qty-=h;p.fee-=fe;p.partial=true;p.peak=pr;p.sl=p.entry+sd*p.entry*2*FEE;}
  if(p.partial){p.peak=sd>0?Math.max(p.peak,b.h):Math.min(p.peak,b.l);const tr=p.peak-sd*1.5*p.atr0;p.sl=sd>0?Math.max(p.sl,tr):Math.min(p.sl,tr);}
  else if(b.t-p.openT>48*TFMS&&Math.abs(b.c-p.entry)<.3*p.r0)return closeSim(p,b.c,'TIME EXIT (setup expired)',ts,true);
  return null;}
/* one resumable chunk for one symbol; baseline (A) and candidate (B) share one decide() per bar */
export async function btChunk(sym:string,ovr:any,state:any,budgetMs:number){
  const t0=performance.now();
  if(!state.end){state.end=Math.floor(Date.now()/TFMS)*TFMS-1;state.a={pos:null,cool:-1,trades:[]};state.b={pos:null,cool:-1,trades:[]};state.t=0;}
  const[a15,c1,c4]=await Promise.all([candles(sym,'15m',BT_BARS,state.end),candles(sym,'1h',1000,state.end),candles(sym,'4h',1000,state.end)]);
  if(a15.length<400||c1.length<260||c4.length<260)return{done:true,state,error:'not enough candles'};
  const P=Brain.prepare(a15),p1=Brain.prepare(c1),p4=Brain.prepare(c4),B1=Brain.htfBiasArr(p1),B4=Brain.htfBiasArr(p4);
  let k1=-1,k4=-1;const H=new Array(P.n);for(let i=0;i<P.n;i++){const T=P.t[i]+TFMS;while(k1+1<p1.n&&p1.t[k1+1]+36e5<=T)k1++;while(k4+1<p4.n&&p4.t[k4+1]+144e5<=T)k4++;H[i]={b1:k1>=0?B1[k1]:0,b4:k4>=0?B4[k4]:0};}
  let i=state.t?P.t.indexOf(state.t):210;if(i<0)i=210;if(i<210)i=210;
  const cfg={style:'balanced',off:[]},stats={bt:{},live:{}},i0=i;
  for(;i<P.n;i++){
    if(i-i0>=16&&!(i&15)&&performance.now()-t0>budgetMs){state.t=P.t[i];return{done:false,state,progress:(i-210)/(P.n-210)};}
    const bar={t:P.t[i],o:P.o[i],h:P.h[i],l:P.l[i],c:P.c[i]};
    for(const k of ['a','b']){const s=state[k];if(s.pos&&P.t[i]>=s.pos.openT){const r=stepSim(s.pos,bar);if(r){s.trades.push(r);if(s.trades.length>400)s.trades.shift();s.cool=i+(r.pnl>0?1:3);s.pos=null;}}}
    const needA=!state.a.pos&&i>state.a.cool,needB=!state.b.pos&&i>state.b.cool;if(!needA&&!needB)continue;
    const d=Brain.decide(P,i,H[i],cfg,stats);if(!d.cands.length)continue;const rg=d.regime?d.regime.type+' / '+d.regime.vol+' vol':'';
    if(needA&&d.best){const p=openSim(d.best,P,i,sym,rg);if(p)state.a.pos=p;}
    if(needB){const b=pickBest(d,ovr,sym);if(b){const p=openSim(b,P,i,sym,rg);if(p)state.b.pos=p;}}}
  state.t=P.t[P.n-1]+TFMS;state.window={from:P.t[210],to:P.t[P.n-1]+TFMS,bars:P.n-210};return{done:true,state,progress:1};}
export function summarizeBacktest(rows:any[],sid:string){
  const A:any[]=[],B:any[]=[];let from=Infinity,to=0;const per:any={};
  for(const r of rows){const s=r.state||{};if(s.a)A.push(...s.a.trades);if(s.b)B.push(...s.b.trades);if(s.window){from=Math.min(from,s.window.from);to=Math.max(to,s.window.to);}per[r.symbol]={a:s.a?s.a.trades.length:0,b:s.b?s.b.trades.length:0,error:s.error||null};}
  const mA=metrics(A),mB=metrics(B),sA=metrics(A.filter(x=>x.sid===sid)),sB=metrics(B.filter(x=>x.sid===sid));
  return{window:isFinite(from)?{from:new Date(from).toISOString(),to:new Date(to).toISOString()}:null,symbols:per,
    portfolio:{original:mA,candidate:mB},strategy:{original:sA,candidate:sB},
    caveats:['15-minute bars (the live engine manages positions on 1-minute bars), so intrabar order of stop/target is approximated and stops are assumed to hit first.','Each symbol is simulated independently: portfolio risk limits, cooldown pauses and correlation limits are not applied.','Signal probabilities use the engine priors, not the live learned statistics.','Past results on about '+Math.round(BT_BARS/96)+' days of data do not predict future results.']};}
