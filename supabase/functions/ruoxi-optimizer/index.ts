// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
/* RUOXI AUTO-OPTIMIZER (paper account only). Runs from pg_cron every 10 minutes.
   It reads the closed trades of the shared simulated engine, finds which strategy loses in which session / regime / coin, and:
   (A) a strategy with 5+ closed trades since its current version and a win rate below 40% gets a NEW VERSION (v+1) with tighter filters,
   (B) a strategy that keeps losing in one trading session is limited to its better sessions.
   Changes are tighten-only filters (the same "overrides" the engine already understands), every version is stored with its evidence,
   version 0 (the original) is never deleted, and an admin can roll back or switch the optimizer off. After 4 failed tunings a strategy is parked (disabled).
   This is statistics on a small sample: it can reduce a repeating loss pattern, it cannot promise profit. */
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, OPTIONS','content-type':'application/json'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
/*PURE-START*/
const SESSIONS=['asia','london','newyork','late'],REGIMES=['TREND','WEAK TREND','RANGE','SQUEEZE'],SYMS=['BTCUSDT','ETHUSDT','PAXGUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT'];
const SL={asia:'Asia 00-07 UTC',london:'London 07-13 UTC',newyork:'New York 13-21 UTC',late:'Late 21-24 UTC'};
const NAMES={turtle:'Turtle Breakout',seykota:'Trend Rider',raschke:'Holy Grail Pullback',williams:'Volatility Breakout',connors:'RSI-2 Mean Reversion',ict_sweep:'Liquidity Sweep + MSS',ob_retest:'Order Block Retest',squeeze:'Squeeze Breakout',vcp:'VCP / Box Breakout',ptj200:'200-EMA Momentum'};
const IDS=Object.keys(NAMES);
const sessOf=t=>{const h=new Date(t).getUTCHours();return h<7?'asia':h<13?'london':h<21?'newyork':'late';};
const regOf=s=>String(s||'').split(' / ')[0];
const r2=x=>Math.round(x*100)/100;
function Mx(tr){let n=tr.length,w=0,pnl=0;for(const t of tr){if(t.pnl>0)w++;pnl+=t.pnl||0;}return{n,w,wr:n?Math.round(w/n*100):null,pnl:r2(pnl)};}
function grp(tr,fn){const o={};for(const t of tr){const k=fn(t);(o[k]=o[k]||[]).push(t);}const out={};for(const k in o)out[k]=Mx(o[k]);return out;}
const feat=t=>({sym:t.sym,regime:regOf(t.regime),session:sessOf(t.opened||t.closed),rr:t.rr||0,score:t.score||0,ev:t.ev||0});
function blocks(o,f){if(!o)return null;if(o.disabled)return 1;if(o.syms_off&&o.syms_off.includes(f.sym))return 1;if(o.regimes_off&&o.regimes_off.includes(f.regime))return 1;if(o.sessions_only&&!o.sessions_only.includes(f.session))return 1;if(o.minRR&&f.rr<o.minRR)return 1;if(o.minScore&&f.score<o.minScore)return 1;if(o.minEV&&f.ev<o.minEV)return 1;return null;}
function cf(tr,o){const kept=[],bl=[];for(const t of tr)(blocks(o,feat(t))?bl:kept).push(t);const a=Mx(tr),b=Mx(bl),k=Mx(kept);return{trades:a.n,blocked:b.n,blocked_net:b.pnl,kept:k.n,kept_wr:k.wr,kept_net:k.pnl,base_wr:a.wr,base_net:a.pnl};}
function validate(o){const out={};if(!o||typeof o!=='object')return null;
  if(o.minRR!=null){const v=+o.minRR;if(!(v>=1&&v<=5))return null;out.minRR=r2(v);}
  if(o.minScore!=null){const v=+o.minScore;if(!(v>=0&&v<=10))return null;out.minScore=v;}
  if(o.minEV!=null){const v=+o.minEV;if(!(v>=0&&v<=1))return null;out.minEV=r2(v);}
  if(o.regimes_off!=null){if(!Array.isArray(o.regimes_off)||o.regimes_off.some(x=>!REGIMES.includes(x))||o.regimes_off.length>=REGIMES.length)return null;if(o.regimes_off.length)out.regimes_off=o.regimes_off;}
  if(o.sessions_only!=null){if(!Array.isArray(o.sessions_only)||!o.sessions_only.length||o.sessions_only.some(x=>!SESSIONS.includes(x)))return null;if(o.sessions_only.length<SESSIONS.length)out.sessions_only=o.sessions_only;}
  if(o.syms_off!=null){if(!Array.isArray(o.syms_off)||o.syms_off.some(x=>!SYMS.includes(x))||o.syms_off.length>=SYMS.length)return null;if(o.syms_off.length)out.syms_off=o.syms_off;}
  if(o.disabled)out.disabled=true;return out;}
/* tighten-only merge of a new rule into the strategy's current overrides */
function merge(cur,add){const o={...(cur||{})};
  if(add.sessions_only)o.sessions_only=o.sessions_only?o.sessions_only.filter(s=>add.sessions_only.includes(s)):add.sessions_only;
  if(add.syms_off)o.syms_off=[...new Set([...(o.syms_off||[]),...add.syms_off])];
  if(add.regimes_off)o.regimes_off=[...new Set([...(o.regimes_off||[]),...add.regimes_off])];
  for(const k of['minRR','minScore','minEV'])if(add[k]!=null)o[k]=Math.max(o[k]||0,add[k]);
  if(add.disabled)o.disabled=true;return o;}
/* candidate rules found in a set of trades; minN = trades a group needs before it counts */
function levers(T,cur,minN){const out=[];if(!T.length)return out;
  const bs=grp(T,t=>sessOf(t.opened||t.closed)),bad=SESSIONS.filter(s=>bs[s]&&bs[s].n>=minN&&bs[s].pnl<0&&bs[s].wr<=34);
  if(bad.length&&bad.length<SESSIONS.length){const al=SESSIONS.filter(s=>!bad.includes(s));out.push({k:'session',title:'Only trade '+al.map(s=>SL[s]).join(' + '),why:'it lost in '+bad.map(s=>SL[s]+' ('+bs[s].n+' trades, '+bs[s].wr+'% wins, '+bs[s].pnl+')').join('; '),ovr:{sessions_only:al}});}
  const by=grp(T,t=>t.sym),sy=SYMS.filter(s=>by[s]&&by[s].n>=minN&&by[s].w===0&&by[s].pnl<0);
  if(sy.length&&sy.length<SYMS.length)out.push({k:'symbol',title:'Skip '+sy.join(', '),why:'every trade lost on '+sy.map(s=>s+' ('+by[s].n+' trades, '+by[s].pnl+')').join('; '),ovr:{syms_off:sy}});
  const br=grp(T,t=>regOf(t.regime)),rg=REGIMES.filter(s=>br[s]&&br[s].n>=minN&&br[s].pnl<0&&br[s].wr<=34);
  if(rg.length&&rg.length<REGIMES.length)out.push({k:'regime',title:'Skip '+rg.join(' / ')+' markets',why:'it lost in '+rg.map(s=>s+' ('+br[s].n+' trades, '+br[s].wr+'% wins, '+br[s].pnl+')').join('; '),ovr:{regimes_off:rg}});
  const W=T.filter(t=>t.pnl>0),L=T.filter(t=>t.pnl<=0),avg=(a,k)=>a.length?a.reduce((s,x)=>s+(x[k]||0),0)/a.length:null;
  if(W.length&&L.length>=2){const ws=avg(W,'score'),ls=avg(L,'score');if(ws!=null&&ls!=null&&ws>ls){const v=Math.min(9,Math.max(cur&&cur.minScore||0,Math.ceil((ws+ls)/2)));out.push({k:'score',title:'Require confluence score of at least '+v,why:'winners averaged score '+r2(ws)+' vs losers '+r2(ls),ovr:{minScore:v}});}
    const wr=avg(W,'rr'),lr=avg(L,'rr');if(wr!=null&&lr!=null&&wr>lr){const v=Math.min(4,Math.max(cur&&cur.minRR||0,Math.round(((wr+lr)/2)*10)/10));if(v>=1.4)out.push({k:'rr',title:'Require reward/risk of at least '+v,why:'winners averaged '+r2(wr)+'R target vs losers '+r2(lr),ovr:{minRR:v}});}}
  return out;}
/* choose the rules that would have avoided the most losses; at most 2 different kinds */
function pickRules(pool,all,cur){const sc=[];for(const c of pool){const m=merge(cur,c.ovr),v=validate(m);if(!v)continue;const x=cf(all,v);if(x.blocked>=1&&x.blocked_net<0&&x.blocked<=0.6*x.trades)sc.push({...c,cf:x,score:x.blocked_net});}
  sc.sort((a,b)=>a.score-b.score);const used=new Set(),pick=[];for(const c of sc){if(pick.length>=2)break;if(used.has(c.k))continue;used.add(c.k);pick.push(c);}return pick;}
function generic(cur){const c=cur||{};if((c.minRR||0)<3.4)return{title:'Raise the reward/risk bar to '+r2(Math.min(3.5,(c.minRR||2)+0.3)),why:'no single session, coin or market type explains the losses, so the entry bar is raised',ovr:{minRR:Math.min(3.5,(c.minRR||2)+0.3)}};
  if((c.minScore||0)<8)return{title:'Require a higher confluence score ('+((c.minScore||5)+1)+')',why:'no single pattern explains the losses, so entries need more confirmations',ovr:{minScore:(c.minScore||5)+1}};return null;}
/* decide what to do for ONE strategy. returns null or {kind,title,why,ovr,evidence} */
function decide(sid,cv,all,now){const ver=cv?cv.version:0,cur=(cv&&cv.overrides)||{};if(cur.disabled)return null;
  const dep=ver>0&&cv.deployed_at?Date.parse(cv.deployed_at):0,samp=all.filter(t=>(t.closed||0)>dep),m=Mx(samp);
  if(ver>0&&now-dep<6*36e5)return null;
  if(samp.length>=5&&m.wr<40){
    if(ver>=4)return{kind:'retire',title:'Parked: still under 40% wins after '+ver+' tunings',why:'win rate '+m.wr+'% over '+m.n+' trades since the last version',ovr:merge(cur,{disabled:true}),evidence:{sample:m}};
    let pick=pickRules(levers(samp,cur,2),all,cur);if(!pick.length)pick=pickRules(levers(all,cur,3),all,cur);
    let ovr=cur,title,why,x;
    if(pick.length){for(const p of pick)ovr=merge(ovr,p.ovr);const v=validate(ovr);ovr=v;x=cf(all,ovr);title=pick.map(p=>p.title).join(' and ');why=pick.map(p=>p.why).join('. ');}
    else{const g=generic(cur);if(!g)return{kind:'none',title:'No further tightening possible',why:'win rate '+m.wr+'% over '+m.n+' trades',ovr:null,evidence:{sample:m}};ovr=validate(merge(cur,g.ovr));x=cf(all,ovr);title=g.title;why=g.why;}
    return{kind:'evolve',title,why:'Win rate was '+m.wr+'% over the last '+m.n+' trades ('+m.pnl+'). '+why,ovr,evidence:{sample:m,counterfactual:x,by_session:grp(all,t=>sessOf(t.opened||t.closed))}};}
  /* (B) a session that keeps losing, even without a poor streak */
  if(all.length>=6){const bs=grp(all,t=>sessOf(t.opened||t.closed)),bad=SESSIONS.filter(s=>bs[s]&&bs[s].n>=3&&bs[s].pnl<0&&bs[s].wr<=34&&!(cur.sessions_only&&!cur.sessions_only.includes(s)));
    if(bad.length&&bad.length<SESSIONS.length){const al=SESSIONS.filter(s=>!bad.includes(s)),ovr=validate(merge(cur,{sessions_only:al})),x=cf(all,ovr);
      if(ovr&&x.blocked>=2&&x.blocked_net<0&&x.blocked<=0.6*x.trades)return{kind:'session',title:'Only trade '+(ovr.sessions_only||al).map(s=>SL[s]).join(' + '),why:'It kept losing in '+bad.map(s=>SL[s]+' ('+bs[s].n+' trades, '+bs[s].wr+'% wins, '+bs[s].pnl+')').join('; ')+'.',ovr,evidence:{counterfactual:x,by_session:bs}};}}
  return null;}
/*PURE-END*/
async function getCfg(){const{data}=await sb.from('tos_ai_state').select('data').eq('id',3).maybeSingle();const d=data&&data.data||{};return{enabled:d.enabled!==false,lastRun:d.lastRun||0,log:d.log||[]};}
async function putCfg(c){await sb.from('tos_ai_state').upsert({id:3,data:c,updated_at:new Date().toISOString()});}
async function engineTrades(){const{data}=await sb.from('tos_ai_state').select('data').eq('id',2).maybeSingle();return(data&&data.data&&data.data.trades)||[];}
async function actives(){const{data}=await sb.from('strategy_versions').select('id,strategy_id,version,overrides,deployed_at').eq('status','active');return Object.fromEntries((data||[]).map(v=>[v.strategy_id,v]));}
async function deploy(sid,cv,d,now){
  const{data:top}=await sb.from('strategy_versions').select('version').eq('strategy_id',sid).order('version',{ascending:false}).limit(1);const next=((top&&top[0]&&top[0].version)||0)+1;
  if(cv)await sb.from('strategy_versions').update({status:'archived'}).eq('id',cv.id);
  const{error}=await sb.from('strategy_versions').insert({strategy_id:sid,version:next,status:'active',overrides:d.ovr,base_version_id:cv?cv.id:null,title:('Auto v'+next+': '+d.title).slice(0,120),rationale:d.why.slice(0,900),evidence:{...d.evidence,caveat:'Small-sample statistics on simulated trades. Tighten-only filters. Roll back from Strategy Lab if needed.'},note:'AUTO-OPTIMIZER',deployed_at:new Date(now).toISOString()});
  if(error){if(cv)await sb.from('strategy_versions').update({status:'active'}).eq('id',cv.id);return null;}
  try{await sb.from('ai_audit_logs').insert({user_id:null,action:'auto_optimizer_deploy',detail:{strategy:sid,version:next,kind:d.kind,title:d.title,overrides:d.ovr}});}catch(_){}
  return next;}
async function runOptimizer(force){const now=Date.now(),cfg=await getCfg();
  if(!cfg.enabled)return{skipped:'optimizer is off'};if(!force&&now-cfg.lastRun<4*60000)return{skipped:'ran recently'};
  const[tr,act]=await Promise.all([engineTrades(),actives()]);const done=[];
  for(const sid of IDS){const all=tr.filter(t=>t.sid===sid),cv=act[sid]||null;let d=null;try{d=decide(sid,cv,all,now);}catch(_){d=null;}
    if(!d||d.kind==='none'||!d.ovr)continue;const from=cv?cv.version:0,to=await deploy(sid,cv,d,now);
    if(to!=null)done.push({ts:now,sid,name:NAMES[sid],from,to,kind:d.kind,title:d.title,why:d.why,ovr:d.ovr});}
  cfg.lastRun=now;cfg.log=[...done.reverse(),...cfg.log].slice(0,40);await putCfg(cfg);return{changed:done.length,done};}
function statusOf(tr,act,cfg,now){const rows=IDS.map(sid=>{const cv=act[sid]||null,ver=cv?cv.version:0,dep=ver>0&&cv.deployed_at?Date.parse(cv.deployed_at):0,all=tr.filter(t=>t.sid===sid),samp=all.filter(t=>(t.closed||0)>dep),m=Mx(samp),a=Mx(all);
    const ov=(cv&&cv.overrides)||{};let state=ov.disabled?'parked':samp.length<5?'collecting':m.wr<40?'poor':'ok';
    return{id:sid,name:NAMES[sid],version:ver,overrides:ov,since:m,all:a,state,sessions:grp(all,t=>sessOf(t.opened||t.closed))};});
  return{enabled:cfg.enabled,rows,sessions:grp(tr,t=>sessOf(t.opened||t.closed)),total:Mx(tr),log:cfg.log,labels:SL,now};}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});if(req.method!=='POST')return J({error:'POST only'},405);
  let b={};try{b=await req.json();}catch(_){}
  try{
  if(b.action==='run')return J(await runOptimizer(false));
  const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return J({error:'Please sign in.'},401);
  const{data:ud}=await sb.auth.getUser(jwt);const uid=ud&&ud.user&&ud.user.id;if(!uid)return J({error:'Please sign in.'},401);
  const{data:adm}=await sb.from('bi_admins').select('user_id').eq('user_id',uid).maybeSingle();const isAdmin=!!adm;
  if(b.action==='status'){const[tr,act,cfg]=await Promise.all([engineTrades(),actives(),getCfg()]);return J({...statusOf(tr,act,cfg,Date.now()),is_admin:isAdmin});}
  if(!isAdmin)return J({error:'Administrator permission required.'},403);
  if(b.action==='toggle'){const cfg=await getCfg();cfg.enabled=!!b.enabled;cfg.log=[{ts:Date.now(),sid:'-',name:'Auto-Optimizer',kind:'switch',title:cfg.enabled?'Switched ON by admin':'Switched OFF by admin',why:''},...cfg.log].slice(0,40);await putCfg(cfg);return J({enabled:cfg.enabled});}
  if(b.action==='run_now')return J(await runOptimizer(true));
  return J({error:'Unknown action'},400);}catch(e){return J({error:String(e)},500);}});
