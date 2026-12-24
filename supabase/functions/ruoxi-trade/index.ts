// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
import { Brain } from "./brain.ts";
import { SYMS, parseCommand, dryRun, applyAll, trendState, verdict, unreal, base, fp, equity, COMMANDISH } from "./trade.ts";
/* RUOXI trade control. Identity comes only from the verified JWT. Ruoxi can propose; only the user's own Confirm tap executes.
   Every plan and every execution is written to ai_audit_logs. Opening trades is blocked while the emergency stop is ON. */
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, OPTIONS','content-type':'application/json'};
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api-gcp.binance.com'];
async function jget(path:string){let last:any;for(const h of HOSTS){const c=new AbortController(),t=setTimeout(()=>c.abort(),7000);try{const r=await fetch(h+path,{signal:c.signal});if(r.ok)return await r.json();last=r.status;}catch(e){last=String(e);}finally{clearTimeout(t);}}throw new Error('market data unavailable ('+last+')');}
const mkc=(k:any)=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5],tb:+k[9]});
async function prices(){const px:any={};for(const x of await jget('/api/v3/ticker/price?symbols='+encodeURIComponent(JSON.stringify(SYMS))))px[x.symbol]=+x.price;return px;}
async function atrFor(sym:string){const k=(await jget(`/api/v3/klines?symbol=${sym}&interval=15m&limit=60`)).map(mkc);let a=0,n=0;for(let i=1;i<k.length;i++){const tr=Math.max(k[i].h-k[i].l,Math.abs(k[i].h-k[i-1].c),Math.abs(k[i].l-k[i-1].c));a=n<14?(a*n+tr)/(n+1):(a*13+tr)/14;n++;}return a;}
async function PH(sym:string){const g=async(iv:string,ms:number)=>{let c=(await jget(`/api/v3/klines?symbol=${sym}&interval=${iv}&limit=500`)).map(mkc);if(c.length&&c[c.length-1].t+ms>Date.now())c=c.slice(0,-1);return c;};
  const[a,b,c]=await Promise.all([g('15m',9e5),g('1h',36e5),g('4h',144e5)]);if(a.length<260||b.length<210||c.length<210)throw new Error('not enough candles');
  const P=Brain.prepare(a),p1=Brain.prepare(b),p4=Brain.prepare(c);return{P,H:{b1:Brain.htfBiasArr(p1)[p1.n-1],b4:Brain.htfBiasArr(p4)[p4.n-1]}};}
const audit=(uid:string,action:string,detail:any)=>sb.from('ai_audit_logs').insert({user_id:uid,action,detail}).then(()=>{},()=>{});
async function killState(){const{data}=await sb.from('ai_controls').select('value').eq('key','trade_kill_switch').maybeSingle();return!!(data&&data.value&&data.value.on);}
async function isAdmin(uid:string){const{data}=await sb.from('bi_admins').select('user_id').eq('user_id',uid).maybeSingle();return!!data;}
async function loadRow(uid:string){const{data}=await sb.from('tos_user_bots').select('user_id,enabled,capital,cfg,state,journal,rev,last_run').eq('user_id',uid).maybeSingle();return data;}
function stateOf(row:any){const S:any={...(row.state||{}),...(row.journal||{})};S.trades=S.trades||[];S.dec=S.dec||[];S.strat=S.strat||{};S.pos=S.pos||[];S.px=S.px||{};S.ev=S.ev||[];S.cool=S.cool||{};S.rk=S.rk||{sk:0,pause:0,today:0};S.stats=S.stats||{n:0,w:0,gp:0,gl:0,pnl:0};S.nid=S.nid||1;S.evn=S.evn||0;return S;}
async function saveRow(row:any,S:any){const{trades,dec,strat,_j,...core}=S;const upd:any={state:core,rev:(row.rev||0)+1,updated_at:new Date().toISOString()};if(_j)upd.journal={trades,dec,strat};
  const{data,error}=await sb.from('tos_user_bots').update(upd).eq('user_id',row.user_id).eq('rev',row.rev).eq('last_run',row.last_run).select('user_id');if(error)throw error;return!!(data&&data.length);}
async function convo(uid:string,cid:any,title:string){if(typeof cid==='string'){const{data}=await sb.from('ai_conversations').select('id').eq('id',cid).eq('user_id',uid).maybeSingle();if(data)return cid;}
  const{data}=await sb.from('ai_conversations').insert({user_id:uid,title:title.slice(0,48)}).select('id').single();return data.id;}
const say=(uid:string,cid:string,role:string,content:string,meta:any={})=>sb.from('ai_messages').insert({conversation_id:cid,user_id:uid,role,content,meta});
const pnlTxt=(x:number)=>(x>=0?'+':'-')+Math.abs(x).toFixed(2)+' USDT';

async function reviewText(S:any,px:any,syms:string[]){
  const ps=S.pos.filter((p:any)=>!syms.length||syms.includes(p.sym));
  if(!ps.length)return '## 📭 No open positions\nThere is no open trade to review right now.';
  const out:string[]=['## 🧭 Trade check'];
  for(const p of ps){
    const cur=px[p.sym]||p.entry,u=unreal(p,cur),R=p.r0?(cur-p.entry)*p.side/p.r0:null;
    out.push(`\n## ${p.side>0?'🟢':'🔴'} ${base(p.sym)} ${p.side>0?'LONG':'SHORT'}`);
    out.push(`Entry ${fp(p.entry)} · now ${fp(cur)} · P&L ${pnlTxt(u)}${R!=null?` (${R>=0?'+':''}${R.toFixed(2)}R)`:''}\nStop ${p.sl?fp(p.sl):'none'} · Target ${p.tp?fp(p.tp):'none'}${p.trail?' · trailing ON':''}${p.guard&&p.guard.on?' · Ruoxi watching':''}`);
    try{const{P,H}=await PH(p.sym);const ts=trendState(P,H,p.side),v=verdict(ts);
      out.push(`**Verdict: ${v}** (${ts.against} of ${ts.total} signals are against this trade)`);
      if(ts.agrees.length)out.push('## ✅ Confirmed (from live candles)\n'+ts.agrees.map((x:string)=>'- '+x+' agrees with the trade').join('\n'));
      if(ts.why.length)out.push('## ⚠️ Against the trade\n'+ts.why.map((x:string)=>'- '+x+' is against it').join('\n'));
      out.push('## 💭 Possible interpretation\n'+(v==='HOLD'?'- The original idea still looks intact. This does not mean the price cannot reverse.':v==='REVIEW'?'- Conditions have started to shift. Consider tightening the stop or reducing risk, then re-check after the next candles.':'- The original thesis looks invalidated by several signals. Closing, or at least a much tighter stop, deserves serious consideration.')+`\n- Trend strength (ADX) is ${ts.adx.toFixed(0)}.`);
    }catch(e){out.push('Live candle analysis is unavailable right now ('+String(e.message||e).slice(0,60)+'). Only the numbers above are confirmed.');}
  }
  out.push('\nThese labels are not predictions or advice. Say “close BTC” or “watch BTC” if you want me to act.');return out.join('\n');}

function planReply(title:string,lines:any[],okAny:boolean){
  return `## ⚡ Plan: ${title}\n`+lines.map(l=>(l.ok?'✅ ':'⚠️ ')+l.text).join('\n')+(okAny?'\n\n**Nothing has happened yet.** Tap Confirm to execute, or Cancel.':'\n\nI could not make a valid plan from this. Nothing was changed.');}

Deno.serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  try{
    const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return J({error:'Sign in required'},401);
    const{data:ud,error:ue}=await sb.auth.getUser(jwt);if(ue||!ud?.user)return J({error:'Sign in required'},401);const uid=ud.user.id;
    const body=await req.json().catch(()=>({}));const act=String(body.action||'');
    const admin=await isAdmin(uid);

    if(act==='status'){const kill=await killState();const row=await loadRow(uid);const S=row?stateOf(row):null;
      return J({admin,kill,bot:row?{enabled:row.enabled,open:S.pos.length,watching:S.pos.filter((p:any)=>p.guard&&p.guard.on).length,trailing:S.pos.filter((p:any)=>p.trail).length}:null});}

    if(act==='kill'){if(!admin)return J({error:'Administrators only'},403);const on=!!body.on;
      await sb.from('ai_controls').upsert({key:'trade_kill_switch',value:{on,by:uid,at:new Date().toISOString()},updated_by:uid,updated_at:new Date().toISOString()});await audit(uid,on?'kill_switch_on':'kill_switch_off',{});return J({ok:true,kill:on});}

    if(act==='plan'){
      const message=String(body.message||'').slice(0,400);if(!message||!COMMANDISH.test(message))return J({handled:false});
      const since=new Date(Date.now()-60000).toISOString();const{count}=await sb.from('ai_pending_actions').select('id',{count:'exact',head:true}).eq('user_id',uid).gte('created_at',since);if((count||0)>=8)return J({error:'Too many trade requests in a minute. Please wait a moment.'},429);
      const row=await loadRow(uid);
      let px:any={};try{px=await prices();}catch(e){}
      const S=row?stateOf(row):null;
      const cmd:any=parseCommand(message,S||{pos:[]},px,admin);
      if(!cmd.handled)return J({handled:false});
      const cid=await convo(uid,body.conversation_id,message);await say(uid,cid,'user',message);
      const finish=async(reply:string,extra:any={})=>{await say(uid,cid,'assistant',reply,{provider:'trade-control',tools:['trade']});await sb.from('ai_conversations').update({updated_at:new Date().toISOString()}).eq('id',cid);return J({handled:true,reply,conversation_id:cid,...extra});};
      if(cmd.reply)return finish(cmd.reply);
      if(!row||!S)return finish('## 📭 No Auto Trader account\nTrade control works on your AI Auto Trader account. Turn the AI Auto Trader on from the Home page first, then ask me again.');
      if(cmd.review){if(!Object.keys(px).length)return finish('## ⚠️ Market data unavailable\nI cannot read live prices right now, so I will not guess. Try again in a minute.');await audit(uid,'trade_review',{syms:cmd.syms});return finish(await reviewText(S,px,cmd.syms||[]));}
      if(!Object.keys(px).length)return finish('## ⚠️ Market data unavailable\nI cannot read live prices right now, so I will not prepare a trade plan on guessed numbers. Try again in a minute.');
      const kill=await killState();const atr:any={};
      for(const st of cmd.steps)if(st.t==='open'){try{atr[st.sym]=await atrFor(st.sym);}catch(e){}}
      if(cmd.steps.some((s:any)=>s.t==='open')&&!row.enabled)return finish('## ⏸ Auto Trader is stopped\nNew trades are managed by the cloud engine, which only runs while your AI Auto Trader is ON. Turn it on from the Home page, then ask me again.');
      const o={kill,atr,risk:+(row.cfg&&row.cfg.risk)||.01};
      let lines:any[]=[],any=false;
      if(cmd.steps[0]&&cmd.steps[0].t==='kill'){lines=[{ok:true,text:cmd.title+'. While ON: no new trades can be opened by any bot or by Ruoxi. Existing stops, targets, trailing and watch rules keep protecting open positions.'}];any=true;}
      else{const d=dryRun(S,cmd.steps,px,Date.now(),o);lines=d.lines;any=d.any;}
      await audit(uid,'trade_plan',{title:cmd.title,steps:cmd.steps.map((s:any)=>s.t),valid:any});
      if(!any)return finish(planReply(cmd.title,lines,false));
      const{data:pa}=await sb.from('ai_pending_actions').insert({user_id:uid,conversation_id:cid,action:{steps:cmd.steps},summary:cmd.title}).select('id,expires_at').single();
      const reply=planReply(cmd.title,lines,true);
      return finish(reply,{proposal:{id:pa.id,title:cmd.title,lines,expires_at:pa.expires_at,kill:cmd.steps[0]&&cmd.steps[0].t==='kill'}});}

    if(act==='cancel'){await sb.from('ai_pending_actions').update({status:'cancelled'}).eq('id',String(body.id||'')).eq('user_id',uid).eq('status','pending');await audit(uid,'trade_cancel',{id:body.id});return J({ok:true});}

    if(act==='confirm'){
      const id=String(body.id||'');
      const{data:claim}=await sb.from('ai_pending_actions').update({status:'executed',executed_at:new Date().toISOString()}).eq('id',id).eq('user_id',uid).eq('status','pending').gt('expires_at',new Date().toISOString()).select('id,action,conversation_id,summary').maybeSingle();
      if(!claim)return J({error:'This plan has expired or was already used. Ask me again.'},409);
      const steps=claim.action.steps||[];const fail=async(msg:string)=>{await sb.from('ai_pending_actions').update({status:'failed',result:{error:msg}}).eq('id',id);await audit(uid,'trade_exec_failed',{id,msg});return J({error:msg},409);};
      let result:any;
      if(steps[0]&&steps[0].t==='kill'){if(!admin)return fail('Administrators only');await sb.from('ai_controls').upsert({key:'trade_kill_switch',value:{on:!!steps[0].on,by:uid,at:new Date().toISOString()},updated_by:uid,updated_at:new Date().toISOString()});result={lines:[{ok:true,text:'Emergency stop is now '+(steps[0].on?'ON: no new trades can be opened.':'OFF: normal trading can resume.')}],changed:1};}
      else{
        const kill=await killState();let px:any;try{px=await prices();}catch(e){return fail('Live prices are unavailable, so nothing was executed.');}
        const atr:any={};for(const st of steps)if(st.t==='open'){try{atr[st.sym]=await atrFor(st.sym);}catch(e){}}
        let done=false;
        for(let tries=0;tries<4&&!done;tries++){
          const row=await loadRow(uid);if(!row)return fail('No Auto Trader account found.');
          if(steps.some((s:any)=>s.t==='open')&&!row.enabled)return fail('Auto Trader is stopped, so no new trade was opened.');
          const S=stateOf(row);S.px={...S.px,...px};const r=applyAll(S,steps,px,Date.now(),{kill,atr,risk:+(row.cfg&&row.cfg.risk)||.01});
          if(!r.changed){result={lines:r.lines,changed:0};done=true;break;}
          if(await saveRow(row,S)){result=r;done=true;}else await new Promise(r=>setTimeout(r,350));}
        if(!done)return fail('Your account was busy updating. Nothing was executed, please try again.');}
      await sb.from('ai_pending_actions').update({result}).eq('id',id);
      await audit(uid,'trade_exec',{id,title:claim.summary,steps:steps.map((s:any)=>s.t),changed:result.changed});
      const txt=`## ${result.changed?'✅ Done':'⚠️ Nothing changed'}\n`+result.lines.map((l:any)=>(l.ok?'✅ ':'⚠️ ')+l.text).join('\n');
      if(claim.conversation_id)await say(uid,claim.conversation_id,'assistant',txt,{provider:'trade-control',tools:['trade']});
      return J({ok:true,changed:result.changed,lines:result.lines,reply:txt});}

    return J({error:'Unknown action'},400);
  }catch(e:any){return J({error:'Trade service error: '+String(e?.message||e).slice(0,120)},500);}
});
