// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
import { Brain } from "./brain.ts";
import { prep, genSignals, compare, walkForward, TFMS, START } from "./sim.ts";
/* Strategy Research Lab. COMPLETELY SEPARATE from live trading:
   - reads/writes only market_candles, bt_runs, bt_run_signals (never the live trader's state tables)
   - does not generate, create or activate strategies; it only replays the existing strategies on stored history
   A run is a small state machine advanced by cron (action "tick"): data -> audit -> signals -> compare -> walk_forward -> done. */
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, GET, OPTIONS','content-type':'application/json'};
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const SYMS=['BTCUSDT','ETHUSDT','PAXGUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT'];
const TF:any={'15m':900000,'1h':3600000,'4h':14400000};
const WARM=1000,PAGE=1000,PER_TICK=12,MINCOV=0.98;
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api-gcp.binance.com'];
const jget=async(path:string)=>{let last:any;for(const h of HOSTS){try{const r=await fetch(h+path);if(r.ok)return await r.json();last=r.status;}catch(e){last=String(e);}}throw new Error('binance '+last);};
const ASSUMPTIONS=[
 'Data: Binance spot klines (closed candles only), UTC, stored as received. Missing candles are reported, never filled or interpolated.',
 'Strategies: the exact Brain code of Trader v4 (checked by tests/brain_sync.mjs). Win-probability uses each strategy prior only (no live-stat blending).',
 'Higher-timeframe bias uses only 1h/4h candles that were already closed at the 15m bar close (no look-ahead).',
 'Execution is simulated on 15m candles. Inside one candle the stop is assumed to hit before the target (conservative). Live trader watches 1m candles, so results are an approximation.',
 'Costs as live: fee 0.05% per side, slippage 0.02% on entries and on stop / time exits; targets fill without slippage.',
 'Account rules as live: 1% risk, 35% notional cap, 50% partial at 1R then break-even + 1.5xATR trail, time exit after 48 bars, cooldowns, daily loss, streak and drawdown pauses, max 5 positions, correlation caps.',
 'Not modelled: optimizer overrides, exchange outages, funding, order-book depth, partial fills. Live win probabilities adapt to live results, backtest does not.',
 'A backtest describes the past. It does not show that a strategy will be profitable.'];

async function newRun(days:number,by:string|null){
  const now=Date.now(),end=Math.floor(now/TFMS)*TFMS-TFMS,endAligned=Math.floor(end/14400000)*14400000; /* end on a 4h boundary so every timeframe is complete */
  const start=endAligned-days*864e5;
  const {data,error}=await sb.from('bt_runs').insert({kind:'research',status:'queued',params:{days,syms:SYMS,start,end:endAligned,warm:WARM,by,engine:'bt1'},progress:{stage:'queued'}}).select('id').single();
  if(error)throw error;return data.id;}
const needRange=(p:any,tf:string)=>{const ms=TF[tf];return{from:Math.floor((p.start-WARM*ms)/ms)*ms,to:p.end-ms};};   /* last candle OPEN time included */
const toC=(r:any)=>({t:r[0],o:r[1],h:r[2],l:r[3],c:r[4],v:r[5],tb:r[6]});
const series=async(sym:string,tf:string,from:number,to:number)=>{const {data,error}=await sb.rpc('candle_series',{p_sym:sym,p_tf:tf,p_from:from,p_to:to});if(error)throw new Error(error.message);return data.map(toC);};

/* ---- stage: data ---- */
async function stageData(run:any,t0:number){
  const p=run.params,pr=run.progress;pr.data=pr.data||{};
  const jobs:any[]=[];for(const sym of p.syms)for(const tf of Object.keys(TF)){const k=sym+'|'+tf;if(!pr.data[k])pr.data[k]={rows:0,dups:0,cursor:null,done:false,err:0};if(!pr.data[k].done)jobs.push({sym,tf,k});}
  if(!jobs.length){pr.stage='audit';return;}
  await Promise.all(jobs.slice(0,PER_TICK).map(async(j:any)=>{
    const d=pr.data[j.k],ms=TF[j.tf],r=needRange(p,j.tf);
    if(d.cursor==null){const {data}=await sb.from('market_candles').select('t').eq('sym',j.sym).eq('tf',j.tf).gte('t',r.from).lte('t',r.to).order('t',{ascending:false}).limit(1);
      d.cursor=data&&data.length?data[0].t+ms:r.from;}
    if(d.cursor>r.to){d.done=true;return;}
    try{const ks=await jget(`/api/v3/klines?symbol=${j.sym}&interval=${j.tf}&startTime=${d.cursor}&endTime=${p.end-1}&limit=${PAGE}`);
      const seen=new Set<number>(),rows:any[]=[];for(const k of ks){const t=+k[0];if(t+ms>p.end)continue;if(seen.has(t)){d.dups++;continue;}seen.add(t);
        rows.push({sym:j.sym,tf:j.tf,t,o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5],tb:+k[9]});}
      const bad=rows.filter(x=>!(x.h>=x.l&&x.h>=x.o&&x.h>=x.c&&x.l<=x.o&&x.l<=x.c&&x.o>0&&x.c>0));d.bad=(d.bad||0)+bad.length;
      const good=rows.filter(x=>!bad.includes(x));
      if(good.length){const {error}=await sb.from('market_candles').upsert(good,{onConflict:'sym,tf,t'});if(error)throw new Error(error.message);d.rows+=good.length;}
      if(ks.length){d.cursor=Math.max(...ks.map((k:any)=>+k[0]))+ms;}else d.cursor+=PAGE*ms;   /* empty page = exchange has no candles there; skip, the audit reports it */
      if(ks.length<PAGE||d.cursor>r.to)d.done=true;d.err=0;
    }catch(e){d.err=(d.err||0)+1;d.last_error=String(e).slice(0,200);}
  }));
  const fails=Object.values(pr.data).filter((d:any)=>d.err>=8).length;if(fails)throw new Error('market data download failed repeatedly ('+fails+' series); last: '+(Object.values(pr.data).find((d:any)=>d.err>=8) as any).last_error);}

/* ---- stage: audit ---- */
async function stageAudit(run:any){
  const p=run.params,q:any={by_symbol:{},excluded:[],totals:{candles:0,gaps:0,missing:0,duplicates_dropped:0,invalid_dropped:0}};
  for(const sym of p.syms){q.by_symbol[sym]={};
    for(const tf of Object.keys(TF)){const ms=TF[tf],r=needRange(p,tf);
      const {data,error}=await sb.rpc('candle_audit',{p_sym:sym,p_tf:tf,p_from:r.from,p_to:r.to,p_ms:ms});if(error)throw new Error(error.message);
      const d=run.progress.data[sym+'|'+tf]||{};const cov=data.expected?data.count/data.expected:0;
      q.by_symbol[sym][tf]={...data,coverage_pct:+(100*cov).toFixed(2),duplicates_dropped:d.dups||0,invalid_dropped:d.bad||0};
      q.totals.candles+=data.count;q.totals.gaps+=data.gaps;q.totals.missing+=+data.missing;q.totals.duplicates_dropped+=d.dups||0;q.totals.invalid_dropped+=d.bad||0;}
    const w=q.by_symbol[sym];const okc=Object.keys(TF).every(tf=>w[tf].coverage_pct>=100*MINCOV&&w[tf].misaligned===0);
    if(!okc)q.excluded.push({sym,reason:'candle coverage below '+MINCOV*100+'% or misaligned timestamps in at least one timeframe'});}
  const used=p.syms.filter((s:string)=>!q.excluded.find((e:any)=>e.sym===s));
  if(!used.includes('BTCUSDT'))throw new Error('BTCUSDT data failed the integrity check; run stopped (BTC is needed for the market-shock filter).');
  q.used=used;run.progress.quality=q;run.progress.stage='signals';run.progress.sig_done=[];}

/* ---- stage: signals ---- */
async function stageSignals(run:any,t0:number){
  const p=run.params,pr=run.progress,todo=pr.quality.used.filter((s:string)=>!pr.sig_done.includes(s));
  for(const sym of todo.slice(0,3)){
    const r15=needRange(p,'15m'),r1=needRange(p,'1h'),r4=needRange(p,'4h');
    const [a,c1,c4]=await Promise.all([series(sym,'15m',r15.from,r15.to),series(sym,'1h',r1.from,r1.to),series(sym,'4h',r4.from,r4.to)]);
    const sigs=genSignals(Brain,a,c1,c4,p.start,p.end);
    const {error}=await sb.from('bt_run_signals').upsert({run_id:run.id,sym,data:sigs,n:sigs.length,brain_len:JSON.stringify(Brain.STRATS.map((s:any)=>s.id)).length});if(error)throw new Error(error.message);
    pr.sig_done.push(sym);pr.signals=(pr.signals||{});pr.signals[sym]=sigs.length;
    if(Date.now()-t0>1500)break;}
  if(pr.sig_done.length>=pr.quality.used.length)pr.stage='compare';}

async function loadD(run:any){
  const p=run.params,used=run.progress.quality.used,cs:any={},sg:any={};
  await Promise.all(used.map(async(s:string)=>{cs[s]=await series(s,'15m',p.start,p.end-TFMS);
    const {data,error}=await sb.from('bt_run_signals').select('data').eq('run_id',run.id).eq('sym',s).single();if(error)throw new Error(error.message);sg[s]=data.data;}));
  return prep(cs,sg,used);}
const meta=(run:any)=>({period:{start:run.params.start,end:run.params.end,days:run.params.days},symbols:run.progress.quality.used,excluded:run.progress.quality.excluded,start_equity:START,assumptions:ASSUMPTIONS,engine:'bt1',strategies:Brain.STRATS.map((s:any)=>s.id)});

async function stageCompare(run:any){
  const D=await loadD(run);const c=compare(D,run.params.start,run.params.end,Brain.STRATS.map((s:any)=>s.id));
  run.result={meta:meta(run),data_quality:run.progress.quality,comparison:c.rows,sample_trades:c.trades};run.progress.stage='walk_forward';}
async function stageWF(run:any){
  const D=await loadD(run);const w=walkForward(D,run.params.start,run.params.end);
  run.result={...run.result,walk_forward:w};run.progress.stage='done';}

async function advance(){
  const t0=Date.now();
  const {data:runs}=await sb.from('bt_runs').select('*').in('status',['queued','running']).order('created_at',{ascending:true}).limit(1);
  const run=runs&&runs[0];if(!run)return{idle:true};
  if(Date.now()-new Date(run.updated_at).getTime()<15000&&run.status==='running')return{skipped:true};
  await sb.from('bt_runs').update({updated_at:new Date().toISOString(),status:'running'}).eq('id',run.id);
  try{
    run.progress=run.progress||{};let st=run.progress.stage;if(st==='queued')st=run.progress.stage='data';
    if(st==='data')await stageData(run,t0);
    else if(st==='audit')await stageAudit(run);
    else if(st==='signals')await stageSignals(run,t0);
    else if(st==='compare')await stageCompare(run);
    else if(st==='walk_forward')await stageWF(run);
    const done=run.progress.stage==='done';
    await sb.from('bt_runs').update({status:done?'done':'running',progress:run.progress,result:run.result||null,updated_at:new Date().toISOString()}).eq('id',run.id);
    return{run:run.id,stage:run.progress.stage,ms:Date.now()-t0};
  }catch(e){await sb.from('bt_runs').update({status:'failed',error:String(e&&e.message||e).slice(0,500),progress:run.progress,updated_at:new Date().toISOString()}).eq('id',run.id);return{run:run.id,failed:String(e)};}}

async function who(req:Request){const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return{uid:null,admin:false};
  try{const {data}=await sb.auth.getUser(jwt);const uid=data&&data.user&&data.user.id;if(!uid)return{uid:null,admin:false};
    const {data:a}=await sb.from('bi_admins').select('user_id').eq('user_id',uid).maybeSingle();return{uid,admin:!!a};}catch(_){return{uid:null,admin:false};}}
const brief=(r:any)=>({id:r.id,created_at:r.created_at,status:r.status,error:r.error,days:r.params&&r.params.days,period:r.params?{start:r.params.start,end:r.params.end}:null,stage:r.progress&&r.progress.stage,
  data:r.progress&&r.progress.data?(()=>{const v=Object.values(r.progress.data) as any[];return{done:v.filter(x=>x.done).length,total:v.length};})():null,
  signals_done:r.progress&&r.progress.sig_done?r.progress.sig_done.length:null,symbols:r.progress&&r.progress.quality?r.progress.quality.used.length:null});

Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  let b:any={};try{b=await req.json();}catch(_){}
  try{
    if(b.action==='tick')return J(await advance());
    if(b.action==='report'||!b.action){
      const [{data:runs},{data:last},w]=await Promise.all([sb.from('bt_runs').select('id,created_at,status,error,params,progress').order('created_at',{ascending:false}).limit(15),
        sb.from('bt_runs').select('id,created_at,result').eq('status','done').order('created_at',{ascending:false}).limit(1),who(req)]);
      return J({runs:(runs||[]).map(brief),latest:last&&last[0]?{id:last[0].id,created_at:last[0].created_at,...last[0].result}:null,is_admin:w.admin,live_isolated:true});}
    const w=await who(req);if(!w.admin)return J({error:'Administrator permission required.'},403);
    if(b.action==='start'){const {data:act}=await sb.from('bt_runs').select('id').in('status',['queued','running']).limit(1);if(act&&act.length)return J({error:'A backtest is already running.'},409);
      const days=Math.max(60,Math.min(120,+b.days||90));return J({ok:true,id:await newRun(days,w.uid)});}
    if(b.action==='cancel'){await sb.from('bt_runs').update({status:'cancelled'}).in('status',['queued','running']);return J({ok:true});}
    return J({error:'unknown action'},400);
  }catch(e){return J({error:String(e&&e.message||e)},500);}
});
