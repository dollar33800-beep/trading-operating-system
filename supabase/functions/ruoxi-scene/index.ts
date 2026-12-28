// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
/* RUOXI-SCENE: turns a trading topic into a small JSON 'live chart scene' (made-up candles + drawing steps + narration) that the browser animates. Signed-in users only. */
const SB_URL=Deno.env.get('SUPABASE_URL')!;
const sb=createClient(SB_URL,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, OPTIONS','content-type':'application/json'};
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const cl=(s:any,n:number)=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,' ').slice(0,n);
let _ork:string|null=null,_orT=0;async function orKey(){const e=Deno.env.get('OPENROUTER_API_KEY');if(e)return e;if(_ork&&Date.now()-_orT<300000)return _ork;const{data}=await sb.from('ai_secrets').select('value').eq('name','OPENROUTER_API_KEY').maybeSingle();_ork=data?.value||null;_orT=Date.now();return _ork;}
async function llm(messages:any[],max:number,visionOnly=false){
  const[{data:P},{data:M}]=await Promise.all([sb.from('ai_providers').select('*'),sb.from('ai_models').select('*')]);const pm:any=Object.fromEntries((P||[]).map((p:any)=>[p.id,p]));const now=Date.now();
  let list=(M||[]).filter((m:any)=>{const p=pm[m.provider_id];if(!p||!p.enabled||['webllm','horde'].includes(p.id))return false;if(visionOnly&&m.provider_id!=='openrouter')return false;if(p.cooldown_until&&new Date(p.cooldown_until).getTime()>now)return false;if(m.cooldown_until&&new Date(m.cooldown_until).getTime()>now)return false;return true;});
  const rank=(m:any)=>[m.provider_id==='openrouter'?-1:0,m.provider_id==='openrouter'?(m.tier==='strong'?0:1):0,{kilo:0,ovh:1,pollinations:2}[m.provider_id]??3];
  list.sort((a:any,b:any)=>{const x=rank(a),y=rank(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;});
  let n=0;for(const m of list){if(n>=5)break;n++;try{const c=new AbortController(),t=setTimeout(()=>c.abort(),40000);const hd:any={'content-type':'application/json'};if(m.provider_id==='openrouter'){const k=await orKey();if(!k)continue;hd.authorization='Bearer '+k;}
    const r=await fetch(m.endpoint,{method:'POST',headers:hd,signal:c.signal,body:JSON.stringify({model:m.model,messages,max_tokens:max,temperature:0.4})});clearTimeout(t);
    if(!r.ok){await sb.from('ai_models').update({cooldown_until:new Date(Date.now()+(r.status===429?90:60)*1000).toISOString(),last_error:'scene HTTP '+r.status}).eq('id',m.id);continue;}
    const j=await r.json();const text=String(j?.choices?.[0]?.message?.content||'').replace(/<think>[\s\S]*?<\/think>/gi,'').trim();if(text)return{text,provider:m.provider_id,model:m.model};}catch(_){}}
  return null;}
function pj(t:string){try{const m=/\{[\s\S]*\}/.exec(t);return m?JSON.parse(m[0]):null;}catch(_){return null;}}

const SYS=`You design ONE short animated trading lesson that a chalkboard chart will play: made-up candles are drawn live one by one while a teacher talks and draws on them.
Output ONE JSON object and nothing else (no markdown):
{"title":"short Hinglish title","start":100,"candles":[...],"beats":[...],"ask":"one short check question in Hinglish"}
CANDLES (max 60 candles in total, price scale around 100, keep all prices between 60 and 160):
 - leg: {"to":105,"n":6,"tag":"a"}  = n candles moving from the previous close to price "to". The tag names the LAST candle of the leg.
 - single candle: {"o":100,"h":103,"l":99,"c":102,"tag":"b"} (use for patterns, must satisfy l<=min(o,c), h>=max(o,c)).
Tags are short lowercase words (a,b,c1,top,low...). Every tag you use later must exist.
BEATS (3 to 9 items, played in order). Each: {"to":TAG or "end" or a candle count,"say":"1-3 short spoken sentences in simple Hinglish (Roman letters)","ops":[...]}
 The chart first draws candles up to "to" (live), then executes ops, while "say" is spoken. Say what is happening in the chart at that moment. Beats must reveal the concept step by step, starting from the simplest picture.
OPS (drawing, appear with animation). Colours: g=green, r=red, b=blue, y=yellow, p=purple. "p" values are numbers or "high"/"low"/"open"/"close" of the tagged candle in "at".
 {"op":"hline","p":105,"col":"r","label":"Resistance"}
 {"op":"zone","lo":99,"hi":101,"col":"g","label":"Support zone"}
 {"op":"mark","at":"b","dir":"up"|"down","label":"Hammer","col":"y"}
 {"op":"dot","at":"a","p":"high","col":"y","label":"Swing high"}
 {"op":"tline","at":"a","p":"low","at2":"c","p2":"low","col":"b","label":"Trendline"}   (extends to the right)
 {"op":"seg","at":"a","p":"high","at2":"c","p2":"low","col":"p","label":"..."}   (a segment/arrow between two points)
 {"op":"box","at":"a","at2":"c","lo":99,"hi":102,"col":"y","label":"Order block"}
 {"op":"text","at":"a","p":104,"label":"HH","col":"g"}
 {"op":"hl","at":"a","at2":"c","col":"y","label":"Breakout"}  (highlight a time range)
 {"op":"fib","at":"a","p":"low","at2":"c","p2":"high"}
 {"op":"ma","n":20,"col":"b","label":"MA 20"}   {"op":"bb"}   {"op":"rsi"}  (indicators are computed from your candles; use only for indicator lessons; give at least 25 candles then)
RULES: Only made-up teaching prices, never claim they are real. No profit promises; say patterns can fail and need confirmation. Teach for the student's LEVEL: beginner = very simple words. Use at most 14 ops in total. Every "say" is spoken aloud: no symbols, no markdown, no emoji. The lesson must teach exactly the requested topic, not a different one.
EXAMPLE (liquidity sweep): {"title":"Liquidity Sweep","start":100,"candles":[{"to":106,"n":5,"tag":"a"},{"to":104,"n":3,"tag":"b"},{"to":106,"n":3,"tag":"c"},{"to":103,"n":3,"tag":"d"},{"to":106.1,"n":3,"tag":"e"},{"o":106,"h":107.6,"l":103.5,"c":104,"tag":"s"},{"to":99,"n":6,"tag":"f"}],"beats":[{"to":"a","say":"Pehle price upar gaya aur ek high bana.","ops":[{"op":"dot","at":"a","p":"high","col":"y","label":"High 1"}]},{"to":"e","say":"Phir price do baar usi level ke paas aaya. Yahan barabar highs bane, aur unke upar bahut traders ke stop loss padhe hain.","ops":[{"op":"hline","p":106.2,"col":"p","label":"Equal highs"}]},{"to":"s","say":"Ab ek candle ne us level ke upar jaakar stop loss pakde, aur turant wapas neeche aa gayi. Isko sweep kehte hain.","ops":[{"op":"mark","at":"s","dir":"down","label":"Sweep","col":"r"}]},{"to":"end","say":"Uske baad price neeche gaya. Badi players ko bechne ke liye jo orders chahiye the, wo mil gaye.","ops":[]}],"ask":"Batao, sweep me stop loss kyun pakde jaate hain?"}`;

Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return J({error:'POST only'},405);
  const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return J({error:'Please sign in.'},401);
  const{data:ud}=await sb.auth.getUser(jwt);const uid=ud?.user?.id;if(!uid)return J({error:'Please sign in.'},401);
  let b:any={};try{b=await req.json();}catch(_){return J({error:'Bad request'},400);}
  const since=new Date(Date.now()-60000).toISOString();
  const{count}=await sb.from('ai_usage_logs').select('id',{count:'exact',head:true}).eq('user_id',uid).eq('provider_id','scene').gte('created_at',since);
  if((count||0)>=10)return J({error:'Too many requests. Please wait a moment.'},429);
  await sb.from('ai_usage_logs').insert({user_id:uid,provider_id:'scene',model:'scene',ok:true,ms:0,http_status:200});
  const topic=cl(b.topic,200);if(!topic)return J({error:'No topic'},400);
  const level=['beginner','intermediate','advanced','professional'].includes(b.level)?b.level:'beginner';
  for(let k=0;k<2;k++){
    const g=await llm([{role:'system',content:SYS},{role:'user',content:`TOPIC REQUESTED BY STUDENT: ${topic}\nLEVEL: ${level}\nMake the lesson scene JSON now.`}],2600);
    const o=g&&pj(g.text);
    if(o&&Array.isArray(o.candles)&&o.candles.length&&Array.isArray(o.beats)&&o.beats.length)return J({scene:o,provider:g!.provider});
  }
  return J({error:'Scene could not be made right now. Try again.'},503);
});
