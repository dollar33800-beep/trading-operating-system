// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
import { Brain } from "./brain.ts";
import { SYMS, DOCS, COMMON, SESSION_LABEL, num, metrics, analyze, counterfactual, validateOvr, btChunk, summarizeBacktest } from "./engine.ts";
/* RUOXI strategy intelligence: read-only analysis for every signed-in user, versioned changes for admins.
   Nothing here edits a live strategy by itself: a version must be backtested, approved and deployed by an admin, and the original (version 0) is always kept for rollback. */
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, OPTIONS','content-type':'application/json'};
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const IDS=Brain.STRATS.map((s:any)=>s.id);
async function engineTrades(){const{data}=await sb.from('tos_ai_state').select('data').eq('id',2).maybeSingle();return(data?.data?.trades||[]) as any[];}
const audit=(uid:string,action:string,detail:any)=>sb.from('ai_audit_logs').insert({user_id:uid,action,detail});
async function activeMap(){const{data}=await sb.from('strategy_versions').select('id,strategy_id,version,title,overrides,deployed_at').eq('status','active');return Object.fromEntries((data||[]).map((v:any)=>[v.strategy_id,v]));}

function reportMd(sid:string,name:string,M:any,an:any,v:any){
  const L:string[]=[];const f=(x:any)=>x==null?'n/a':x;
  L.push(`# Strategy report: ${name}`,'',`Generated ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC. Simulated account data. Not financial advice.`,'');
  L.push('## Live performance (shared simulated engine)',`- Closed trades: ${M.n}, win rate ${f(M.win_rate)}%, net P&L ${f(M.net_pnl)}`,`- Profit factor ${f(M.profit_factor)}, expectancy ${f(M.expectancy_R)}R, max drawdown ${f(M.max_drawdown)} (${f(M.max_drawdown_pct_of_start)}% of start)`,`- Average win ${f(M.avg_win)}, average loss ${f(M.avg_loss)}, fees ${f(M.fees)}`,`- Max consecutive losses ${M.max_consecutive_losses}, current loss streak ${M.current_loss_streak}, average hold ${f(M.avg_hold_hours)}h`,'');
  if(an){L.push('## Diagnosis');for(const x of an.findings)L.push(`- [${x.severity}] **${x.title}** (${x.confidence} confidence): ${x.detail}`);L.push('');}
  if(an&&an.proposals.length){L.push('## Proposed changes (not applied)');for(const p of an.proposals)L.push(`- **${p.title}**: ${p.why} Estimated on past trades: would filter ${p.counterfactual.blocked_trades} trades worth ${f(p.counterfactual.blocked_net)}.`);L.push('');}
  if(v){L.push(`## Version ${v.version}: ${v.title||''} (${v.status})`,`Overrides: \`${JSON.stringify(v.overrides)}\``,v.rationale?'Reason: '+v.rationale:'','');
    if(v.backtest){const b=v.backtest,a=b.strategy.original,c=b.strategy.candidate,pa=b.portfolio.original,pc=b.portfolio.candidate;
      L.push('### Backtest (original vs candidate)',b.window?`Window ${b.window.from.slice(0,10)} to ${b.window.to.slice(0,10)}`:'',`| | Original | Candidate |`,`|---|---|---|`,`| This strategy: trades | ${a.n} | ${c.n} |`,`| This strategy: net | ${f(a.net_pnl)} | ${f(c.net_pnl)} |`,`| This strategy: win rate | ${f(a.win_rate)}% | ${f(c.win_rate)}% |`,`| This strategy: profit factor | ${f(a.profit_factor)} | ${f(c.profit_factor)} |`,`| Whole engine: trades | ${pa.n} | ${pc.n} |`,`| Whole engine: net | ${f(pa.net_pnl)} | ${f(pc.net_pnl)} |`,`| Whole engine: max drawdown | ${f(pa.max_drawdown)} | ${f(pc.max_drawdown)} |`,'');
      for(const c2 of b.caveats)L.push('- Caveat: '+c2);L.push('');}
    if(v.forward){const w=v.forward;L.push('### Forward test (live trades since the version was created)',`- Strategy trades since ${String(w.since).slice(0,10)}: ${w.counterfactual.trades}; the candidate would have skipped ${w.counterfactual.blocked_trades} (net ${f(w.counterfactual.blocked_net)}) and kept ${w.counterfactual.kept_trades} (net ${f(w.counterfactual.kept_net)}).`,w.counterfactual.trades<10?'- Sample is small, so treat this as inconclusive.':'','');}}
  L.push('---','Backtests and counterfactuals describe the past. A change should only go live after an admin approves it.');return L.filter(x=>x!==undefined).join('\n');}

Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});if(req.method!=='POST')return J({error:'POST only'},405);
  const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return J({error:'Please sign in.'},401);
  const{data:ud}=await sb.auth.getUser(jwt);const user=ud?.user;if(!user)return J({error:'Please sign in.'},401);const uid=user.id;
  let b:any={};try{b=await req.json();}catch(_){return J({error:'Bad request'},400);}
  const{data:adm}=await sb.from('bi_admins').select('user_id').eq('user_id',uid).maybeSingle();const isAdmin=!!adm;const need=()=>isAdmin?null:J({error:'Administrator permission required.'},403);
  const sid=typeof b.strategy_id==='string'?b.strategy_id:'';if(sid&&!IDS.includes(sid))return J({error:'Unknown strategy'},400);
  try{
  switch(b.action){
  case 'catalog':{const[tr,act]=await Promise.all([engineTrades(),activeMap()]);
    return J({common:COMMON,is_admin:isAdmin,strategies:Brain.STRATS.map((s:any)=>{const m=metrics(tr.filter(t=>t.sid===s.id));return{id:s.id,name:s.name,trader:s.trader,type:s.type,min_reward_risk:s.minRR,prior_win_rate:s.p0,...DOCS[s.id],active_version:act[s.id]?{version:act[s.id].version,title:act[s.id].title,overrides:act[s.id].overrides}:null,live:{trades:m.n,win_rate:m.win_rate,profit_factor:m.profit_factor,net_pnl:m.net_pnl,max_drawdown:m.max_drawdown,expectancy_R:m.expectancy_R}};})});}
  case 'performance':{const tr=await engineTrades();const day=new Date().toISOString().slice(0,10);const strategies=IDS.map(id=>({id,name:Brain.BY[id].name,...metrics(tr.filter(t=>t.sid===id))}));
    const tn=[...new Set(tr.map(t=>t.trader).filter(Boolean))];const traders=tn.map(n=>({trader:n,...metrics(tr.filter(t=>t.trader===n))}));
    for(const s of strategies)await sb.from('strategy_performance').upsert({strategy_id:s.id,day,trades:s.n,wins:s.wins,net_pnl:s.net_pnl,profit_factor:s.profit_factor,max_drawdown:s.max_drawdown,metrics:s},{onConflict:'strategy_id,day'});
    for(const t of traders)await sb.from('trader_performance').upsert({trader:t.trader,day,trades:t.n,wins:t.wins,net_pnl:t.net_pnl,profit_factor:t.profit_factor,max_drawdown:t.max_drawdown,metrics:t},{onConflict:'trader,day'});
    const ranked=strategies.filter(s=>s.n>=5).sort((a:any,b2:any)=>(b2.net_pnl||0)-(a.net_pnl||0));
    return J({trades_in_window:tr.length,note:'Based on the closed trades retained by the shared simulated engine (most recent '+tr.length+').',strategies,traders,best:ranked[0]?.id||null,worst:ranked.length>1?ranked[ranked.length-1].id:null});}
  case 'analyze':{if(!sid)return J({error:'strategy_id required'},400);const tr=(await engineTrades()).filter(t=>t.sid===sid);const an=analyze(sid,tr);
    if(isAdmin)await sb.from('strategy_analysis').insert({strategy_id:sid,created_by:uid,metrics:an.metrics,findings:an.findings,proposals:an.proposals});
    return J({strategy:{id:sid,name:Brain.BY[sid].name},...an});}
  case 'report':{if(!sid&&!b.version_id)return J({error:'strategy_id or version_id required'},400);let v:any=null,s2=sid;
    if(b.version_id){const g=need();if(g)return g;const{data}=await sb.from('strategy_versions').select('*').eq('id',b.version_id).maybeSingle();if(!data)return J({error:'Version not found'},404);v=data;s2=data.strategy_id;}
    const tr=(await engineTrades()).filter(t=>t.sid===s2);const an=analyze(s2,tr);return J({markdown:reportMd(s2,Brain.BY[s2].name,an.metrics,an,v)});}
  case 'versions':{if(!sid)return J({error:'strategy_id required'},400);const g=need();if(g)return g;const{data}=await sb.from('strategy_versions').select('id,version,status,title,rationale,overrides,backtest,forward,created_at,approved_at,deployed_at,note').eq('strategy_id',sid).order('version',{ascending:false});return J({versions:data||[]});}
  case 'propose':{const g=need();if(g)return g;if(!sid)return J({error:'strategy_id required'},400);const v=validateOvr(b.overrides);if(v.err)return J({error:v.err},400);if(!Object.keys(v.clean).length)return J({error:'Empty change'},400);
    const{data:cur}=await sb.from('strategy_versions').select('id,version').eq('strategy_id',sid).order('version',{ascending:false});const next=(cur?.[0]?.version||0)+1;const act=(await activeMap())[sid];
    const{data,error}=await sb.from('strategy_versions').insert({strategy_id:sid,version:next,status:'draft',overrides:v.clean,base_version_id:act?.id||null,title:String(b.title||'Proposed change').slice(0,120),rationale:String(b.rationale||'').slice(0,600),evidence:b.evidence||null,created_by:uid}).select('*').single();if(error)return J({error:error.message},400);
    await audit(uid,'strategy_propose',{strategy_id:sid,version:next,overrides:v.clean});return J({version:data});}
  case 'backtest_step':{const g=need();if(g)return g;const{data:v}=await sb.from('strategy_versions').select('*').eq('id',b.version_id).maybeSingle();if(!v)return J({error:'Version not found'},404);
    if(!['draft','backtested'].includes(v.status))return J({error:'Only draft or backtested versions can be backtested.'},400);
    if(b.restart)await sb.from('strategy_backtests').delete().eq('version_id',v.id);
    const{data:rows}=await sb.from('strategy_backtests').select('symbol,state,done').eq('version_id',v.id);const have:any=Object.fromEntries((rows||[]).map((r:any)=>[r.symbol,r]));
    const todo=SYMS.filter(s=>!have[s]||!have[s].done).slice(0,2);const ovr={[v.strategy_id]:v.overrides};
    await Promise.all(todo.map(async s=>{let st=have[s]?.state||{};try{const r=await btChunk(s,ovr,st,450);st=r.state;if(r.error)st.error=r.error;await sb.from('strategy_backtests').upsert({version_id:v.id,symbol:s,state:st,done:!!r.done,updated_at:new Date().toISOString()});have[s]={symbol:s,state:st,done:!!r.done};}
      catch(e){st.error=String(e?.message||e).slice(0,120);await sb.from('strategy_backtests').upsert({version_id:v.id,symbol:s,state:st,done:true,updated_at:new Date().toISOString()});have[s]={symbol:s,state:st,done:true};}}));
    const doneN=SYMS.filter(s=>have[s]&&have[s].done).length;
    if(doneN===SYMS.length){const summary=summarizeBacktest(SYMS.map(s=>({symbol:s,state:have[s].state})),v.strategy_id);const ok=Object.values(summary.symbols).filter((x:any)=>!x.error).length;
      if(ok<5)return J({done:true,failed:true,error:'Market data could not be loaded for enough symbols ('+ok+'/10). Try again later.',summary});
      await sb.from('strategy_versions').update({backtest:summary,status:'backtested'}).eq('id',v.id);await audit(uid,'strategy_backtest',{version_id:v.id});return J({done:true,summary});}
    return J({done:false,symbols_done:doneN,symbols_total:SYMS.length});}
  case 'forward':{const g=need();if(g)return g;const{data:v}=await sb.from('strategy_versions').select('*').eq('id',b.version_id).maybeSingle();if(!v)return J({error:'Version not found'},404);
    const tr=(await engineTrades()).filter(t=>t.sid===v.strategy_id&&(t.closed||0)>=new Date(v.created_at).getTime());const cf=counterfactual(tr,v.overrides);
    const fw={since:v.created_at,evaluated_at:new Date().toISOString(),counterfactual:cf,note:'Live trades closed after this version was created, replayed through the candidate rules. No extra orders are placed.'};
    await sb.from('strategy_versions').update({forward:fw}).eq('id',v.id);return J({forward:fw});}
  case 'approve':case 'reject':{const g=need();if(g)return g;const{data:v}=await sb.from('strategy_versions').select('*').eq('id',b.version_id).maybeSingle();if(!v)return J({error:'Version not found'},404);
    if(b.action==='approve'){if(v.status!=='backtested')return J({error:'Run the backtest first. Only a backtested version can be approved.'},400);
      await sb.from('strategy_versions').update({status:'approved',approved_by:uid,approved_at:new Date().toISOString(),note:b.note?String(b.note).slice(0,300):v.note}).eq('id',v.id);}
    else{if(['active','archived','rolled_back'].includes(v.status))return J({error:'This version cannot be rejected.'},400);await sb.from('strategy_versions').update({status:'rejected',note:b.note?String(b.note).slice(0,300):v.note}).eq('id',v.id);}
    await audit(uid,'strategy_'+b.action,{version_id:v.id,strategy_id:v.strategy_id});return J({ok:true});}
  case 'deploy':{const g=need();if(g)return g;const{data:v}=await sb.from('strategy_versions').select('*').eq('id',b.version_id).maybeSingle();if(!v)return J({error:'Version not found'},404);
    if(v.status!=='approved')return J({error:'Only an approved version can be deployed.'},400);if(b.confirm!=='DEPLOY')return J({error:'Type DEPLOY to confirm.'},400);
    const fwN=v.forward?.counterfactual?.trades||0;if(fwN<10&&!b.ack_forward)return J({error:'Forward test has only '+fwN+' live trades. Confirm that you accept this (acknowledge small forward sample) or wait for more trades.',needs_ack:true},400);
    const{data:cur}=await sb.from('strategy_versions').select('id').eq('strategy_id',v.strategy_id).eq('status','active').maybeSingle();
    if(cur)await sb.from('strategy_versions').update({status:'archived'}).eq('id',cur.id);
    const{error}=await sb.from('strategy_versions').update({status:'active',deployed_by:uid,deployed_at:new Date().toISOString()}).eq('id',v.id);
    if(error){if(cur)await sb.from('strategy_versions').update({status:'active'}).eq('id',cur.id);return J({error:error.message},400);}
    await audit(uid,'strategy_deploy',{version_id:v.id,strategy_id:v.strategy_id,version:v.version,overrides:v.overrides,forward_trades:fwN});return J({ok:true});}
  case 'rollback':{const g=need();if(g)return g;if(!sid)return J({error:'strategy_id required'},400);
    const{data:cur}=await sb.from('strategy_versions').select('id,version').eq('strategy_id',sid).eq('status','active').maybeSingle();if(!cur)return J({error:'No active version'},400);if(cur.version===0)return J({error:'Already on the original version.'},400);
    const{data:prev}=await sb.from('strategy_versions').select('id,version').eq('strategy_id',sid).in('status',['archived']).order('deployed_at',{ascending:false}).limit(1);
    let target=prev?.[0];if(!target){const{data:o}=await sb.from('strategy_versions').select('id,version').eq('strategy_id',sid).eq('version',0).single();target=o;}
    await sb.from('strategy_versions').update({status:'rolled_back'}).eq('id',cur.id);
    const{error}=await sb.from('strategy_versions').update({status:'active',deployed_at:new Date().toISOString(),deployed_by:uid}).eq('id',target.id);
    if(error){await sb.from('strategy_versions').update({status:'active'}).eq('id',cur.id);return J({error:error.message},400);}
    await audit(uid,'strategy_rollback',{strategy_id:sid,from_version:cur.version,to_version:target.version});return J({ok:true,restored_version:target.version});}
  }}catch(e){return J({error:String(e?.message||e).slice(0,200)},500);}
  return J({error:'Unknown action'},400);
});
