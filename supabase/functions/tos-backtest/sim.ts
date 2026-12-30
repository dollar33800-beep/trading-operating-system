// @ts-nocheck
/* Backtest engine (pure functions, no network, no database, no access to live trading state).
   Re-implements the Trader v4 account rules from supabase/functions/tos-ai-trader/index.ts on closed 15m candles.
   Known differences from live are listed in docs/BACKTEST_LAB.md (15m bar ordering is conservative, no 1m path, no optimizer overrides,
   strategy win-probability uses the prior only, no live-stat blending). */
export const TFMS=900000,FEE=0.0005,SLIP=0.0002,START=100000,BMAX=5,RISK=.01,NOTIONAL=.35;
export const RK={dayLoss:.03,streak:3,pause:72e5,dd:.10,maxDay:12};
export const SHOCK={h1:.015,m15:.009},CHASE={ext:2.4,rng:2.6},SYMGATE={days:7,minN:5,maxWr:.25};
export const MAJ=['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT'];
export const STYLES={conservative:{score:6,cats:4,ev:.25},balanced:{score:5,cats:3,ev:.12},active:{score:4,cats:3,ev:.05}};
export const DEFAULT_CFG={style:'balanced',chase:true,shock:true,gate:true,adapt:true,only:null};
const utcDay=(t:number)=>Math.floor(t/864e5);

/* ---------- data preparation ---------- */
/* candles: {sym:[{t,o,h,l,c}]} sorted; sigs: {sym:[sig]} where sig={t,id,type,sd,e,sl,tp,rr,sc,ca,ev,p,rg,a,x,rn} (structurally valid candidates, any style) */
export function prep(candles:any,sigs:any,syms:string[]){
  const cm:any={},sg:any={},set=new Set<number>();
  for(const s of syms){cm[s]=new Map();for(const c of candles[s]||[]){cm[s].set(c.t,c);set.add(c.t);}
    sg[s]=new Map();for(const x of sigs[s]||[]){let a=sg[s].get(x.t);if(!a){a=[];sg[s].set(x.t,a);}a.push(x);}}
  return{syms,cm,sg,tl:Array.from(set).sort((a,b)=>a-b)};}

/* ---------- account engine (port of v4) ---------- */
function equity(S:any){let eq=S.cash;for(const p of S.pos){const px=S.px[p.sym]||p.entry;eq+=p.entry*p.qty+(px-p.entry)*p.qty*p.side;}return eq;}
function closePos(S:any,p:any,price:number,reason:string,ts:number,slip:boolean,forced=false){
  if(slip)price=price*(1-p.side*SLIP);
  const gross=(price-p.entry)*p.qty*p.side,fx=price*p.qty*FEE,net=gross-p.fee-fx,total=net+(p.pnlAcc||0),R=p.risk?total/p.risk:null;
  S.cash+=p.entry*p.qty+gross-fx;
  S.trades.push({sym:p.sym,side:p.side,strategy:p.sid,regime:p.regime,session:p.session,opened:p.opened,closed:ts,entry:p.entry,exit:price,pnl:total,R,fee:p.fee+fx+(p.feeAcc||0),reason:p.partial?reason+' (after 50% booked at 1R)':reason,partial:!!p.partial,forced,ctx:p.ctx});
  if(total>0)S.rk.sk=0;else if(++S.rk.sk>=RK.streak){S.rk.pause=ts+RK.pause;S.rk.sk=0;}
  S.pos=S.pos.filter((x:any)=>x!==p);S.cool[p.sym]=ts+(total>0?1:3)*TFMS;}
function partial(S:any,p:any,price:number){const h=p.qty/2,gross=(price-p.entry)*h*p.side,fx=price*h*FEE,fe=p.fee/2,net=gross-fe-fx;
  S.cash+=p.entry*h+gross-fx;p.pnlAcc=(p.pnlAcc||0)+net;p.feeAcc=(p.feeAcc||0)+fe+fx;p.qty-=h;p.fee-=fe;p.partial=true;p.peak=price;p.sl=p.entry+p.side*p.entry*2*FEE;}
/* One closed 15m candle. Conservative ordering inside the bar: stop first; target after the 1R partial; a break-even stop created by the partial
   only counts inside the same bar when the bar opened above it (a round trip was possible). */
function manageBar(S:any,p:any,c:any){const sd=p.side,ts=c.t+TFMS;
  if(p.sl&&(sd>0?c.l<=p.sl:c.h>=p.sl)){closePos(S,p,p.sl,p.partial?'TRAILING / BREAK-EVEN STOP':'STOP LOSS',ts,true);return;}
  const r1=p.entry+sd*p.r0,reach1=sd>0?c.h>=r1:c.l<=r1,hitTP=p.tp&&(sd>0?c.h>=p.tp:c.l<=p.tp);
  if(!p.partial&&(reach1||hitTP)){partial(S,p,r1);
    if(sd>0?(c.l<=p.sl&&c.o>p.sl):(c.h>=p.sl&&c.o<p.sl)){closePos(S,p,p.sl,'TRAILING / BREAK-EVEN STOP',ts,true);return;}}
  if(hitTP){closePos(S,p,p.tp,'TAKE PROFIT',ts,false);return;}
  if(p.partial){p.peak=sd>0?Math.max(p.peak,c.h):Math.min(p.peak,c.l);const tr=p.peak-sd*1.5*p.atr0;p.sl=sd>0?Math.max(p.sl,tr):Math.min(p.sl,tr);}
  else if(c.t-p.opened>48*TFMS&&Math.abs(c.c-p.entry)<.3*p.r0){closePos(S,p,c.c,'TIME EXIT (setup expired)',ts,true);}}
function symGate(S:any,sym:string,now:number){const tr=S.trades.filter((t:any)=>t.sym===sym&&t.closed>now-SYMGATE.days*864e5);if(tr.length<SYMGATE.minN)return false;
  const w=tr.filter((t:any)=>t.pnl>0).length,net=tr.reduce((a:number,t:any)=>a+t.pnl,0);return w/tr.length<=SYMGATE.maxWr&&net<0;}
function riskMult(S:any,cfg:any){if(!cfg.adapt)return 1;const rk=S.rk,eq=equity(S);let m=1;if(eq<rk.d0*(1-.01))m*=.5;if(rk.sk>=2)m*=.6;if(eq<rk.peak*.95)m*=.7;return Math.max(.3,m);}
function riskCheck(S:any,cfg:any,sym:string,side:number,now:number){const rk=S.rk,eq=equity(S);
  if(eq>rk.peak)rk.peak=eq;if(eq<rk.peak*(1-RK.dd)){rk.pause=Math.max(rk.pause,now+24*36e5);rk.peak=eq;}
  if(eq<rk.d0*(1-RK.dayLoss))return'daily_loss';
  if(now<rk.pause)return'risk_pause';
  if(rk.today>=RK.maxDay)return'max_per_day';
  if(S.pos.length>=BMAX)return'max_positions';
  if(now<(S.cool[sym]||0))return'cooldown';
  if(cfg.gate&&symGate(S,sym,now))return'coin_gate';
  if(sym!=='PAXGUSDT'&&S.pos.filter((p:any)=>p.side===side&&p.sym!=='PAXGUSDT').length>=3)return'corr_crypto';
  if(MAJ.includes(sym)&&S.pos.filter((p:any)=>p.side===side&&MAJ.includes(p.sym)).length>=2)return'corr_major';
  return null;}
function openPos(S:any,cfg:any,sym:string,c:any,now:number,mid:number,session:string){const side=c.sd,px=mid*(1+side*SLIP),a=c.a;
  if(Math.abs(px-c.e)>.5*a||(side>0?px>=c.tp||px<=c.sl:px<=c.tp||px>=c.sl))return'late_entry';
  const sd=Math.abs(px-c.sl),rr=Math.abs(c.tp-px)/sd;if(rr<Math.max(1.4,c.rr*.8))return'late_entry';
  const rm=riskMult(S,cfg),eq=equity(S);let qty=eq*(cfg.risk||RISK)*rm/sd,size=qty*px;const cap=Math.min(eq*NOTIONAL,S.cash/(1+FEE)*.999);if(size>cap){size=cap;qty=size/px;}
  if(size<10)return'no_cash';
  const fee=size*FEE;S.cash-=size+fee;
  S.pos.push({sym,side,qty,qty0:qty,entry:px,sl:c.sl,tp:c.tp,fee,opened:now,sid:c.id,r0:sd,atr0:a,risk:qty*sd,partial:false,peak:px,pnlAcc:0,feeAcc:0,regime:c.rg,session,ctx:{ext:c.x,rng:c.rn,rm:+rm.toFixed(2)}});
  S.rk.today++;return null;}
const sessOf=(t:number)=>{const h=new Date(t).getUTCHours();return h<7?'asia':h<13?'london':h<21?'newyork':'late';};

/* pick the live-style "best" candidate for a bar under a style / strategy filter */
export function bestOf(cands:any[],cfg:any){const sty=STYLES[cfg.style]||STYLES.balanced;let b=null;
  for(const x of cands){if(cfg.only&&cfg.only.indexOf(x.id)<0)continue;if(x.sc<sty.score||x.ca<sty.cats||x.ev<sty.ev)continue;if(!b||x.ev>b.ev)b=x;}return b;}

/* Simulate [ws,we) (bar open times). Fresh account, no open positions at the start. */
export function simulate(D:any,cfgIn:any,ws:number,we:number){
  const cfg={...DEFAULT_CFG,...cfgIn},S:any={cash:START,pos:[],trades:[],px:{},cool:{},rk:{day:utcDay(ws),d0:START,sk:0,pause:0,peak:START,today:0}};
  const skips:any={},bump=(k:string)=>{skips[k]=(skips[k]||0)+1;},eqs:number[]=[],ets:number[]=[];
  const tl=D.tl;let lo=0,hi=tl.length;while(lo<hi){const m=(lo+hi)>>1;if(tl[m]<ws)lo=m+1;else hi=m;}
  let lastT=0;
  for(let k=lo;k<tl.length&&tl[k]<we;k++){const T=tl[k],ct=T+TFMS;lastT=T;
    for(const s of D.syms){const c=D.cm[s].get(T);if(c)S.px[s]=c.c;}
    if(S.rk.day!==utcDay(ct)){S.rk.day=utcDay(ct);S.rk.d0=equity(S);S.rk.today=0;}
    for(const p of S.pos.slice()){const c=D.cm[p.sym].get(T);if(c&&T>=p.opened)manageBar(S,p,c);}
    /* BTC shock context from the last closed BTC candles */
    let shock=0;if(cfg.shock){const b0=D.cm.BTCUSDT&&D.cm.BTCUSDT.get(T),b3=D.cm.BTCUSDT&&D.cm.BTCUSDT.get(T-3*TFMS);
      if(b0&&b3){const c15=(b0.c-b0.o)/b0.o,c1h=(b0.c-b3.o)/b3.o;shock=Math.abs(c1h)>=SHOCK.h1?Math.sign(c1h):Math.abs(c15)>=SHOCK.m15?Math.sign(c15):0;}}
    for(const sym of D.syms){const cands=D.sg[sym].get(T);if(!cands)continue;if(S.pos.some((x:any)=>x.sym===sym))continue;
      const b=bestOf(cands,cfg);if(!b)continue;
      if(cfg.chase&&b.type!=='meanrev'&&(b.x>CHASE.ext||b.rn>CHASE.rng)){bump('anti_chase');continue;}
      if(cfg.shock&&shock&&sym!=='PAXGUSDT'&&b.sd===-shock){bump('btc_shock');continue;}
      const rc=riskCheck(S,cfg,sym,b.sd,ct);if(rc){bump(rc);continue;}
      const mid=S.px[sym];if(!mid)continue;
      const r=openPos(S,cfg,sym,b,ct,mid,sessOf(T));if(r)bump(r);}
    ets.push(ct);eqs.push(equity(S));}
  let forced=0;if(S.pos.length){const ct=lastT+TFMS;for(const p of S.pos.slice()){closePos(S,p,S.px[p.sym]||p.entry,'WINDOW END (forced close)',ct,true,true);forced++;}
    if(eqs.length)eqs[eqs.length-1]=equity(S);}
  return{trades:S.trades,ets,eqs,skips,forced,bars:eqs.length,final:eqs.length?eqs[eqs.length-1]:START};}

/* ---------- statistics ---------- */
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0),mean=(a:number[])=>a.length?sum(a)/a.length:0;
const sdev=(a:number[])=>{if(a.length<2)return 0;const m=mean(a);return Math.sqrt(sum(a.map(x=>(x-m)*(x-m)))/(a.length-1));};
const r2=(x:any,d=2)=>x==null||!isFinite(x)?null:+(+x).toFixed(d);
export function metrics(res:any,minN=30){
  const T=res.trades,n=T.length,w=T.filter((t:any)=>t.pnl>0),l=T.filter((t:any)=>t.pnl<=0),gp=sum(w.map((t:any)=>t.pnl)),gl=-sum(l.map((t:any)=>t.pnl));
  const Rs=T.filter((t:any)=>t.R!=null).map((t:any)=>t.R),er=mean(Rs),se=Rs.length>1?sdev(Rs)/Math.sqrt(Rs.length):null;
  let peak=START,mdd=0,mddUsd=0;for(const e of res.eqs){if(e>peak)peak=e;const d=(peak-e)/peak;if(d>mdd){mdd=d;mddUsd=peak-e;}}
  /* daily returns from UTC day-end equity */
  const dayEq:any={};for(let i=0;i<res.ets.length;i++)dayEq[utcDay(res.ets[i]-1)]=res.eqs[i];
  const ds=Object.keys(dayEq).map(Number).sort((a,b)=>a-b);let prev=START;const dr:number[]=[];for(const d of ds){dr.push(dayEq[d]/prev-1);prev=dayEq[d];}
  const m=mean(dr),sd=sdev(dr),dd=Math.sqrt(mean(dr.map(x=>x<0?x*x:0)));
  const net=res.final-START;let mc=0,cur=0;for(const t of T.slice().sort((a:any,b:any)=>a.closed-b.closed)){if(t.pnl<=0){cur++;if(cur>mc)mc=cur;}else cur=0;}
  const grp=(f:(t:any)=>string)=>{const g:any={};for(const t of T){const k=f(t)||'?';(g[k]=g[k]||[]).push(t);}
    return Object.entries(g).map(([key,a]:any)=>({key,n:a.length,win_rate_pct:r2(100*a.filter((t:any)=>t.pnl>0).length/a.length,1),avg_r:r2(mean(a.filter((t:any)=>t.R!=null).map((t:any)=>t.R)),3),net:r2(sum(a.map((t:any)=>t.pnl)),0),low_sample:a.length<minN})).sort((x:any,y:any)=>y.n-x.n);};
  const month=(t:any)=>new Date(t.closed-1).toISOString().slice(0,7);
  return{n,wins:w.length,win_rate_pct:n?r2(100*w.length/n,1):null,profit_factor:gl>0?r2(gp/gl,2):null,expectancy_r:n?r2(er,3):null,
    expectancy_ci95:se==null?null:[r2(er-1.96*se,3),r2(er+1.96*se,3)],avg_win_r:r2(mean(w.filter((t:any)=>t.R!=null).map((t:any)=>t.R)),3),avg_loss_r:r2(mean(l.filter((t:any)=>t.R!=null).map((t:any)=>t.R)),3),
    net_pnl:r2(net,0),net_pct:r2(100*net/START,2),max_drawdown_pct:r2(100*mdd,2),max_drawdown_usd:r2(mddUsd,0),
    sharpe:dr.length>=10&&sd>0?r2(m/sd*Math.sqrt(365),2):null,sortino:dr.length>=10&&dd>0?r2(m/dd*Math.sqrt(365),2):null,
    recovery_factor:mddUsd>0?r2(net/mddUsd,2):null,max_consec_losses:mc,avg_hold_h:n?r2(mean(T.map((t:any)=>(t.closed-t.opened)/36e5)),1):null,
    fees:r2(sum(T.map((t:any)=>t.fee)),0),forced_closes:res.forced,days:dr.length,low_sample:n<minN,
    significant:se!=null&&n>=minN?(er-1.96*se>0||er+1.96*se<0):false,
    by_regime:grp((t:any)=>String(t.regime||'').split(' / ')[0]),by_strategy:grp((t:any)=>t.strategy),by_symbol:grp((t:any)=>t.sym),by_month:grp(month).sort((a:any,b:any)=>a.key<b.key?-1:1),
    filter_skips:res.skips};}
/* equity series thinned to ~every 4 hours for charts (max drawdown is always computed on the full series) */
export function curve(res:any,every=16){const o:any[]=[];for(let i=0;i<res.eqs.length;i+=every)o.push([res.ets[i],Math.round(res.eqs[i])]);
  if(res.eqs.length&&(res.eqs.length-1)%every)o.push([res.ets[res.eqs.length-1],Math.round(res.eqs[res.eqs.length-1])]);return o;}

/* ---------- comparison: same period, same costs, same risk, same account rules ---------- */
export function compare(D:any,ws:number,we:number,stratIds:string[]){
  const rows:any[]=[],add=(key:string,label:string,cfg:any,group:string)=>{const r=simulate(D,cfg,ws,we);rows.push({key,label,group,cfg,metrics:metrics(r),curve:curve(r)});return r;};
  const def=add('v4_default','Trader v4 (as live)',DEFAULT_CFG,'engine');
  add('raw_engine','No v3/v4 filters (raw signals)',{...DEFAULT_CFG,chase:false,shock:false,gate:false,adapt:false},'engine');
  add('style_conservative','Style: conservative (v4 filters)',{...DEFAULT_CFG,style:'conservative'},'engine');
  add('style_active','Style: active (v4 filters)',{...DEFAULT_CFG,style:'active'},'engine');
  for(const id of stratIds)add('solo_'+id,'Only '+id+' (v4 filters)',{...DEFAULT_CFG,only:[id]},'strategy');
  return{rows,trades:def.trades.slice(0,600)};}

/* ---------- walk-forward ---------- */
export const GRID=(()=>{const g:any[]=[];for(const style of['conservative','balanced','active'])for(const chase of[true,false])g.push({key:style+(chase?'+chase':'-chase'),cfg:{...DEFAULT_CFG,style,chase}});return g;})();
export function folds(start:number,end:number,trainD=30,valD=10,testD=10,stepD=10){const D=864e5,f:any[]=[];
  for(let o=start;o+(trainD+valD+testD)*D<=end;o+=stepD*D)f.push({train:[o,o+trainD*D],val:[o+trainD*D,o+(trainD+valD)*D],test:[o+(trainD+valD)*D,o+(trainD+valD+testD)*D]});return f;}
const ex=(r:any)=>{const m=metrics(r);return{n:m.n,exp:m.expectancy_r,pf:m.profit_factor,net_pct:m.net_pct,dd:m.max_drawdown_pct,win:m.win_rate_pct};};
export function walkForward(D:any,start:number,end:number,opt:any={}){
  const F=folds(start,end,opt.train,opt.val,opt.test,opt.step),minTrain=opt.minTrain||15,minVal=opt.minVal||5,rows:any[]=[],pooled:any={sel:[],def:[]};
  const defKey='balanced+chase';
  for(const f of F){
    const tr=GRID.map(g=>({g,...ex(simulate(D,g.cfg,f.train[0],f.train[1]))}));
    const elig=tr.filter(x=>x.n>=minTrain&&x.exp!=null).sort((a,b)=>b.exp-a.exp).slice(0,3);
    const va=elig.map(x=>({...x,v:ex(simulate(D,x.g.cfg,f.val[0],f.val[1]))})).filter(x=>x.v.n>=minVal&&x.v.exp!=null).sort((a,b)=>b.v.exp-a.v.exp);
    const pick=va[0]||null,chosen=pick?pick.g:GRID.find(g=>g.key===defKey);
    const rs=simulate(D,chosen.cfg,f.test[0],f.test[1]),rd=simulate(D,GRID.find(g=>g.key===defKey).cfg,f.test[0],f.test[1]);
    pooled.sel.push(...rs.trades);pooled.def.push(...rd.trades);
    rows.push({train:f.train,val:f.val,test:f.test,chosen:chosen.key,fallback:!pick,train_exp:pick?pick.exp:null,val_exp:pick?pick.v.exp:null,oos:ex(rs),oos_default:ex(rd),candidates:tr.map(x=>({key:x.g.key,n:x.n,exp:x.exp}))});}
  /* pooled out-of-sample statistics are computed on the concatenated, non-overlapping test windows (trade R only; equity is per-window) */
  const pr=(T:any[])=>{const Rs=T.filter((t:any)=>t.R!=null).map((t:any)=>t.R),n=Rs.length,m=mean(Rs),se=n>1?sdev(Rs)/Math.sqrt(n):null;return{n,exp:n?r2(m,3):null,ci95:se==null?null:[r2(m-1.96*se,3),r2(m+1.96*se,3)],win_rate_pct:T.length?r2(100*T.filter((t:any)=>t.pnl>0).length/T.length,1):null,low_sample:n<30};};
  const cnt:any={};for(const r of rows)cnt[r.chosen]=(cnt[r.chosen]||0)+1;
  const withIS=rows.filter(r=>r.train_exp!=null&&r.oos.exp!=null);
  return{folds:rows,config_count:GRID.length,grid:GRID.map(g=>g.key),selection_frequency:cnt,
    pooled_oos_selected:pr(pooled.sel),pooled_oos_default:pr(pooled.def),
    stability:{distinct_choices:Object.keys(cnt).length,fold_count:rows.length,fallback_folds:rows.filter(r=>r.fallback).length,
      mean_train_exp:withIS.length?r2(mean(withIS.map(r=>r.train_exp)),3):null,mean_oos_exp:withIS.length?r2(mean(withIS.map(r=>r.oos.exp)),3):null,
      folds_oos_positive:rows.filter(r=>r.oos.exp!=null&&r.oos.exp>0).length,folds_with_trades:rows.filter(r=>r.oos.exp!=null).length}};}

/* ---------- signal generation (uses the live Brain; higher-timeframe bias only from candles already CLOSED at the 15m bar close) ---------- */
export function genSignals(Brain:any,a15:any[],c1:any[],c4:any[],startT:number,endT:number,off:string[]=[]){
  Brain.STYLES.raw={score:-99,cats:0,ev:-99};   /* only the structural checks; style thresholds are applied later by bestOf */
  const P=Brain.prepare(a15),b1=Brain.htfBiasArr(Brain.prepare(c1)),b4=Brain.htfBiasArr(Brain.prepare(c4)),out:any[]=[];let j1=-1,j4=-1;
  for(let i=0;i<P.n;i++){const ct=P.t[i]+TFMS;
    while(j1+1<c1.length&&c1[j1+1].t+36e5<=ct)j1++;while(j4+1<c4.length&&c4[j4+1].t+144e5<=ct)j4++;
    if(P.t[i]<startT||P.t[i]>=endT||j1<0||j4<0)continue;
    const d=Brain.decide(P,i,{b1:b1[j1],b4:b4[j4]},{style:'raw',off},{bt:{},live:{}});if(!d.cands)continue;
    const A=P.atr[i],x=Math.abs(P.c[i]-P.e21[i])/A,rn=(P.h[i]-P.l[i])/A,rg=d.regime?d.regime.type:'';
    for(const c of d.cands){if(!c.ok)continue;out.push({t:P.t[i],id:c.id,type:c.type,sd:c.side,e:c.entry,sl:c.sl,tp:c.tp,rr:+c.rr.toFixed(4),sc:c.score,ca:c.cats,ev:+c.ev.toFixed(4),p:+c.p.toFixed(4),rg,a:A,x:+x.toFixed(3),rn:+rn.toFixed(3)});}}
  return out;}
