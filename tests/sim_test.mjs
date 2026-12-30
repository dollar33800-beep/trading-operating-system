/* Backtest engine tests. Run from repo root: node tests/sim_test.mjs  (needs npx/esbuild available) */
import {execSync} from 'child_process';import fs from 'fs';import assert from 'assert';
fs.mkdirSync('/tmp/bt',{recursive:true});
execSync('npx --yes esbuild supabase/functions/tos-backtest/sim.ts --outfile=/tmp/bt/sim.mjs --format=esm --log-level=error');
execSync('npx --yes esbuild supabase/functions/tos-backtest/brain.ts --outfile=/tmp/bt/brain.mjs --format=esm --log-level=error');
const S=await import('/tmp/bt/sim.mjs'),{Brain}=await import('/tmp/bt/brain.mjs');
const {TFMS,FEE,SLIP,START}=S;let pass=0;const ok=(c,m)=>{assert.ok(c,m);pass++;console.log('PASS',m);};
const T0=Date.UTC(2026,0,5);                        /* a Monday, UTC midnight */
const bar=(k,o,h,l,c)=>({t:T0+k*TFMS,o,h,l,c});
const sig=(k,o={})=>({t:T0+k*TFMS,id:'x',type:'trend',sd:1,e:100,sl:99,tp:102,rr:2,sc:6,ca:4,ev:.5,p:.5,rg:'TREND',a:.5,x:1,rn:1,...o});
const CFG={style:'balanced',chase:false,shock:false,gate:false,adapt:false};
const run=(cs,sg,cfg=CFG,n=cs.length)=>{const D=S.prep({AAAUSDT:cs},{AAAUSDT:sg},['AAAUSDT']);return S.simulate(D,cfg,T0,T0+n*TFMS);};
const flat=(k0,k1,p)=>{const a=[];for(let k=k0;k<=k1;k++)a.push(bar(k,p,p+.05,p-.05,p));return a;};
/* 1. full stop-loss: long at 100, sl 99; next bar low 98.9 */
{const cs=[...flat(0,0,100),bar(1,100,100.2,98.9,99.1),...flat(2,5,99.1)];const r=run(cs,[sig(0)]);
 ok(r.trades.length===1&&/STOP LOSS/.test(r.trades[0].reason),'SL: one trade, stopped');
 const px=100*(1+SLIP),sd=px-99,qty=Math.min(START*.01/sd,START*.35/px),exit=99*(1-SLIP),pnl=(exit-px)*qty-px*qty*FEE-exit*qty*FEE;
 ok(Math.abs(r.trades[0].pnl-pnl)<1e-6,'SL pnl equals hand-computed value incl. fees+slippage ('+pnl.toFixed(2)+')');
 ok(r.trades[0].R<-1&&r.trades[0].R>-1.2,'SL R is about -1R minus costs ('+r.trades[0].R.toFixed(3)+')');}
/* 2. partial at 1R then target in a later bar */
{const cs=[...flat(0,0,100),bar(1,100.1,101.2,100.05,101.1),bar(2,101.1,102.4,101,102.2),...flat(3,5,102.2)];const r=run(cs,[sig(0)]);
 const t=r.trades[0];ok(r.trades.length===1&&/TAKE PROFIT/.test(t.reason)&&t.partial,'partial at 1R then TP: single trade flagged partial');
 ok(t.R>1.2&&t.R<1.7,'R about 0.5*1R + 0.5*2R = 1.5 minus costs ('+t.R.toFixed(3)+')');}
/* 3. SL and 1R in the same bar -> stop wins (conservative) */
{const cs=[...flat(0,0,100),bar(1,100,101.5,98.5,100.5),...flat(2,4,100)];const r=run(cs,[sig(0)]);ok(r.trades[0]&&/STOP LOSS/.test(r.trades[0].reason)&&!r.trades[0].partial,'same-bar SL and 1R: stop wins');}
/* 4. trailing stop after partial: peak 103.5, trail = peak - 1.5*atr0 where atr0=.5 -> 102.75 */
{const cs=[...flat(0,0,100),bar(1,100.1,101.2,100.05,101.1),bar(2,101.1,103.5,101,103.4),bar(3,103.4,103.45,102.6,102.7),...flat(4,5,102.7)];
 const r=run(cs,[sig(0,{tp:110,rr:10})]);const t=r.trades[0];ok(t&&/TRAILING/.test(t.reason)&&t.partial,'trailing stop closes the rest after partial');
 const exit=102.75*(1-SLIP);ok(Math.abs(t.exit-exit)<1e-9,'trail level = peak - 1.5*ATR0 (exit '+t.exit.toFixed(4)+')');}
/* 5. break-even stop after partial */
{const cs=[...flat(0,0,100),bar(1,100.1,101.2,100.05,101.1),bar(2,101.1,101.15,99.9,100),...flat(3,4,100)];const r=run(cs,[sig(0,{tp:110,rr:10})]);const t=r.trades[0];
 ok(t&&/BREAK-EVEN/.test(t.reason)&&t.R>0.3&&t.R<0.75,'stop after partial locks in about half the 1R booking ('+(t.R||0).toFixed(3)+'R)');
 ok(Math.abs(t.exit-100.45*(1-SLIP))<1e-9,'stop had trailed from break-even to peak(101.2)-1.5*ATR0 = 100.45 before the pullback');}
/* 6. time exit: 49 flat bars, price within 0.3R */
{const cs=[...flat(0,60,100)];const r=run(cs,[sig(0)]);ok(r.trades[0]&&/TIME EXIT/.test(r.trades[0].reason),'time exit after 48 bars if price stays within 0.3R');}
/* 7. window-end forced close is flagged */
{const cs=[...flat(0,5,100)];const r=run(cs,[sig(0)]);ok(r.trades.length===1&&r.trades[0].forced&&r.forced===1,'open trade at window end is force-closed and flagged');}
/* 8. short side mirrors long */
{const cs=[...flat(0,0,100),bar(1,100,101.1,99.8,100.9),...flat(2,4,100.9)];const r=run(cs,[sig(0,{sd:-1,sl:101,tp:98})]);ok(r.trades[0]&&/STOP LOSS/.test(r.trades[0].reason)&&r.trades[0].R<-1,'short stop-loss works');}
/* 9. risk gates: 6th position blocked at 5, cooldown, and no new trade on a symbol with an open position */
{const syms=['A1USDT','A2USDT','A3USDT','A4USDT','A5USDT','PAXGUSDT'],cs={},sg={};syms.forEach((s,i)=>{cs[s]=flat(0,8,100);sg[s]=[sig(0,i===3||i===4?{sd:-1,sl:110,tp:80}:{sl:90,tp:120})];});
 const D=S.prep(cs,sg,syms);const r=S.simulate(D,CFG,T0,T0+9*TFMS);
 ok(r.trades.length===5&&r.skips.max_positions===1,'max 5 open positions: 6th signal skipped ('+JSON.stringify(r.skips)+')');
 const c2={},g2={},s2=['B1USDT','B2USDT','B3USDT','B4USDT'];s2.forEach(s=>{c2[s]=flat(0,8,100);g2[s]=[sig(0,{sl:90,tp:120})];});
 const rc=S.simulate(S.prep(c2,g2,s2),CFG,T0,T0+9*TFMS);ok(rc.trades.length===3&&rc.skips.corr_crypto===1,'correlation cap: 3 same-direction crypto trades max');
 const D2=S.prep({AAAUSDT:flat(0,8,100)},{AAAUSDT:[sig(0),sig(1)]},['AAAUSDT']);const r2=S.simulate(D2,CFG,T0,T0+9*TFMS);ok(r2.trades.length===1,'second signal ignored while a position on that coin is open');}
/* 10. style thresholds and anti-chase filter */
{const cs=[...flat(0,0,100),bar(1,100,100.2,98.9,99.1),...flat(2,3,99.1)];
 ok(run(cs,[sig(0,{sc:4})]).trades.length===0,'balanced style rejects confluence 4 (needs 5)');
 ok(S.simulate(S.prep({AAAUSDT:cs},{AAAUSDT:[sig(0,{sc:4})]},['AAAUSDT']),{...CFG,style:'active'},T0,T0+5*TFMS).trades.length===1,'active style accepts confluence 4');
 const r=run(cs,[sig(0,{x:3})],{...CFG,chase:true});ok(r.trades.length===0&&r.skips.anti_chase===1,'anti-chase filter blocks an extended entry');
 ok(run(cs,[sig(0,{x:3,type:'meanrev'})],{...CFG,chase:true}).trades.length===1,'anti-chase does not apply to mean-reversion');}
/* 11. metrics against hand numbers */
{const mk=(pnl,R,c)=>({pnl,R,closed:T0+c*864e5+1,opened:T0+c*864e5-36e5,fee:1,regime:'TREND / NORMAL vol',strategy:'x',sym:'A'});
 const trades=[mk(200,2,1),mk(-100,-1,2),mk(-100,-1,3),mk(200,2,4)],ets=[1,2,3,4,5].map(d=>T0+d*864e5),eqs=[100200,100100,100000,100200,100200].map(x=>x);
 const m=S.metrics({trades,ets,eqs,final:100200,forced:0,skips:{}});
 ok(m.n===4&&m.win_rate_pct===50&&m.profit_factor===2&&m.expectancy_r===.5,'win rate 50%, PF 2.0, expectancy 0.5R');
 ok(m.max_consec_losses===2,'max consecutive losses = 2');
 ok(Math.abs(m.max_drawdown_usd-200)<1&&Math.abs(m.max_drawdown_pct-0.2)<0.01,'max drawdown 200 USD / 0.2% from the equity series');
 ok(m.recovery_factor===1,'recovery factor = net 200 / max drawdown 200 = 1.0');
 ok(m.low_sample===true&&m.significant===false,'4 trades flagged as low sample, not significant');}
/* 12. determinism */
{const cs=[...flat(0,0,100),bar(1,100.1,101.2,100.05,101.1),bar(2,101.1,102.4,101,102.2),...flat(3,5,102.2)];const a=JSON.stringify(run(cs,[sig(0)])),b=JSON.stringify(run(cs,[sig(0)]));ok(a===b,'same input gives identical output');}
/* 13. walk-forward folds: no overlap between a fold's windows or between test windows; test is after train+validation */
{const D=864e5,f=S.folds(T0,T0+90*D);ok(f.length===5,'90 days -> 5 rolling folds (30/10/10, step 10)');
 for(const x of f){assert(x.train[1]===x.val[0]&&x.val[1]===x.test[0]&&x.train[0]<x.train[1]);}ok(true,'train -> validation -> test are strictly consecutive');
 for(let i=1;i<f.length;i++)assert(f[i].test[0]>=f[i-1].test[1]);ok(true,'out-of-sample test windows never overlap each other');
 ok(f[f.length-1].test[1]<=T0+90*D,'last test window ends inside the data');}
/* 14. synthetic end-to-end with the real Brain: no look-ahead (signals for a prefix equal the same bars in the longer series) */
function gen(n,seed,tf=TFMS){let s=seed;const r=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296;};let p=100,vol=.004;const o=[];
 for(let i=0;i<n;i++){if(i%300===0)vol=.002+r()*.006;const op=p,c=op*(1+Math.sin(i/400)*.0008+(r()-.5)*2*vol),h=Math.max(op,c)*(1+r()*vol*.6),l=Math.min(op,c)*(1-r()*vol*.6),v=100+r()*200;o.push({t:T0+i*tf,o:op,h,l,c,v,tb:v*(.4+r()*.2)});p=c;}return o;}
const agg=(a,k)=>{const o=[];for(let i=0;i+k<=a.length;i+=k){const g=a.slice(i,i+k);o.push({t:g[0].t,o:g[0].o,h:Math.max(...g.map(x=>x.h)),l:Math.min(...g.map(x=>x.l)),c:g[k-1].c,v:g.reduce((s,x)=>s+x.v,0),tb:g.reduce((s,x)=>s+x.tb,0)});}return o;};
const a15=gen(6000,11),c1=agg(a15,4),c4=agg(a15,16);
const full=S.genSignals(Brain,a15,c1,c4,T0,T0+1e15);
const cutBar=4500,cutT=T0+cutBar*TFMS,pre=S.genSignals(Brain,a15.slice(0,cutBar),c1.filter(x=>x.t+36e5<=cutT),c4.filter(x=>x.t+144e5<=cutT),T0,T0+1e15);
const fullPre=full.filter(x=>x.t<T0+cutBar*TFMS),key=x=>[x.t,x.id,x.sd,x.e,x.sl,x.tp,x.sc,x.ca,x.ev].join('|');
ok(full.length>50,'real Brain produces signals on synthetic data ('+full.length+')');
ok(pre.length===fullPre.length&&pre.every((x,i)=>key(x)===key(fullPre[i])),'NO LOOK-AHEAD: signals from the truncated series equal those from the full series ('+pre.length+' signals compared)');
/* 15. full pipeline: comparison + walk-forward run and are internally consistent */
{const ids=Brain.STRATS.map(s=>s.id);const D=S.prep({BTCUSDT:a15},{BTCUSDT:full},['BTCUSDT']);const t=Date.now();
 const cmp=S.compare(D,T0,T0+6000*TFMS,ids),dd=864e5;const wf=S.walkForward(D,T0,T0+6000*TFMS);
 ok(cmp.rows.length===4+ids.length,'comparison covers engine variants + every strategy solo ('+cmp.rows.length+' rows)');
 const v4=cmp.rows[0].metrics;ok(v4.n===cmp.rows[0].metrics.by_symbol.reduce((a,b)=>a+b.n,0),'trade count equals sum over symbols');
 const sumSolo=cmp.rows.filter(r=>r.group==='strategy').reduce((a,r)=>a+r.metrics.n,0);ok(sumSolo>0,'solo strategies traded ('+sumSolo+' trades total)');
 ok(wf.folds.length>=1&&wf.folds.every(f=>f.test[0]>=f.val[1]&&f.val[0]>=f.train[1]),'walk-forward windows ordered; '+wf.folds.length+' fold(s) on the synthetic series');
 console.log('   compare+walk-forward CPU ms (1 symbol, 62 days):',Date.now()-t,'| v4 trades',v4.n,'| WF OOS pooled',JSON.stringify(wf.pooled_oos_selected));}
console.log('\nALL '+pass+' CHECKS PASSED');
