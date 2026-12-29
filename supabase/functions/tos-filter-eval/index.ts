// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
/* Filter Performance Monitor.
   tos-ai-trader stores every candidate trade (allowed or rejected by a filter) in filter_signals.
   This function (1) simulates what each signal would have done using real Binance 15m candles that closed AFTER the signal,
   (2) reports, per filter, whether rejecting those signals saved or cost R. Read-only aggregates; no user data. */
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, GET, OPTIONS','content-type':'application/json'};
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const FEE=0.0005,SLIP=0.0002,TFMS=900000,MAXBARS=48,MINN=30;
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api-gcp.binance.com'];
const jget=async(path:string)=>{let last:any;for(const h of HOSTS){try{const r=await fetch(h+path);if(r.ok)return await r.json();last=r.status;}catch(e){last=String(e);}}throw new Error('binance '+last);};
const mkc=(k:any)=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]});
/*PURE-START*/
/* Simulate one signal on closed candles. Fixed stop and target, no trailing; if stop and target are in the same candle the stop wins (conservative).
   Returns null while fewer than MAXBARS candles exist and neither level was touched yet. */
function simulate(sig:any,candles:any[],now:number){
  const d=Math.abs(sig.entry-sig.sl);if(!(d>0))return{outcome:'timeout',r:0};
  const cost=(2*FEE+2*SLIP)*sig.entry/d,sd=sig.side;
  const bars=candles.filter((c:any)=>c.t>sig.bar_t&&c.t+TFMS<=now).slice(0,MAXBARS);
  for(const c of bars){
    const hitSL=sd>0?c.l<=sig.sl:c.h>=sig.sl,hitTP=sd>0?c.h>=sig.tp:c.l<=sig.tp;
    if(hitSL)return{outcome:'sl',r:-1-cost};
    if(hitTP)return{outcome:'tp',r:Math.abs(sig.tp-sig.entry)/d-cost};}
  if(bars.length>=MAXBARS){const c=bars[bars.length-1];return{outcome:'timeout',r:(c.c-sig.entry)*sd/d-cost};}
  return null;}
const sumR=(a:any[])=>a.reduce((s,x)=>s+x.r_result,0);
function stat(a:any[]){const n=a.length;if(!n)return{n:0,wins:0,win_rate_pct:null,avg_r:null,sum_r:0};const w=a.filter(x=>x.r_result>0).length;return{n,wins:w,win_rate_pct:+(100*w/n).toFixed(1),avg_r:+(sumR(a)/n).toFixed(3),sum_r:+sumR(a).toFixed(2)};}
function grp(a:any[],k:(x:any)=>string){const m:any={};for(const x of a){const g=k(x)||'?';(m[g]=m[g]||[]).push(x);}return Object.entries(m).map(([key,v]:any)=>({key,...stat(v),r_avoided:+(-sumR(v)).toFixed(2)})).sort((x:any,y:any)=>y.n-x.n);}
/* verdict needs MINN resolved rejected signals. "helped" = rejected signals averaged worse than allowed ones AND lost R overall. */
function verdict(rej:any[],base:any){if(rej.length<MINN)return{label:'collecting',note:`needs ${MINN} resolved rejected signals, has ${rej.length}`};
  const r=stat(rej);if(base.n<10)return{label:'collecting',note:'needs at least 10 resolved allowed signals for comparison'};
  if(r.sum_r<0&&r.avg_r<base.avg_r)return{label:'helped',note:'rejected signals lost R and did worse than allowed ones'};
  if(r.sum_r>0&&r.avg_r>base.avg_r)return{label:'hurt',note:'rejected signals made R and did better than allowed ones'};
  return{label:'inconclusive',note:'no clear difference yet'};}
function report(rows:any[]){const res=rows.filter(x=>x.status==='resolved'&&typeof x.r_result==='number');
  const allowed=res.filter(x=>x.decision==='allowed'),base=stat(allowed);
  const names=[...new Set(rows.filter(x=>x.decision==='rejected').map(x=>x.filter))];
  const filters=names.map(f=>{const all=rows.filter(x=>x.decision==='rejected'&&x.filter===f),rej=res.filter(x=>x.decision==='rejected'&&x.filter===f),s=stat(rej);
    return{filter:f,signals_rejected:all.length,resolved:rej.length,pending:all.length-rej.length,...s,r_avoided:+(-sumR(rej)).toFixed(2),
      winners_rejected:rej.filter(x=>x.r_result>0).length,losers_avoided:rej.filter(x=>x.r_result<=0).length,verdict:verdict(rej,base),by_regime:grp(rej,x=>x.regime),by_symbol:grp(rej,x=>x.sym)};});
  return{generated:new Date().toISOString(),method:'Each stored signal is replayed on real 15m candles that closed after it: fixed stop and target, 12h time limit, fees and slippage included, stop wins ties. The live engine also books half at 1R and trails, so these are comparisons between groups, not live P&L.',
    min_sample:MINN,signals_total:rows.length,signals_pending:rows.filter(x=>x.status==='open').length,allowed:{...base,signals:rows.filter(x=>x.decision==='allowed').length},filters};}
/*PURE-END*/
async function resolve(){
  const now=Date.now();const{data:open}=await sb.from('filter_signals').select('id,bar_t,sym,side,entry,sl,tp').eq('status','open').order('bar_t').limit(400);
  const by:any={};for(const s of open||[]){(by[s.sym]=by[s.sym]||[]).push(s);}
  let done=0,expired=0,kept=0;
  for(const sym of Object.keys(by)){const rows=by[sym];let cs:any[]=[];
    try{cs=(await jget(`/api/v3/klines?symbol=${sym}&interval=15m&startTime=${rows[0].bar_t+TFMS}&limit=1000`)).map(mkc);}catch(e){continue;}
    for(const s of rows){const r=simulate(s,cs,now);
      if(r){await sb.from('filter_signals').update({status:'resolved',outcome:r.outcome,r_result:r.r,resolved_at:new Date().toISOString()}).eq('id',s.id);done++;}
      else if(now-s.bar_t>8*864e5){await sb.from('filter_signals').update({status:'expired',resolved_at:new Date().toISOString()}).eq('id',s.id);expired++;}
      else kept++;}}
  return{resolved:done,expired,still_open:kept};}
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  let b:any={};try{b=req.method==='POST'?await req.json():{};}catch(_){}
  const a=b.action||'report';
  try{
    if(a==='resolve')return J(await resolve());
    if(a==='report'){const{data,error}=await sb.from('filter_signals').select('id,bar_t,sym,decision,filter,regime,status,r_result,outcome').gte('created_at',new Date(Date.now()-60*864e5).toISOString()).limit(8000);
      if(error)throw error;return J(report(data||[]));}
    return J({error:'unknown action'},400);
  }catch(e){return J({error:'filter evaluation failed'},500);}
});
