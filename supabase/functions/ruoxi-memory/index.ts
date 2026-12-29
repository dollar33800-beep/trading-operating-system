// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
/* Ruoxi long-term memory: management API (list / correct / delete / clear / export / on-off).
   Every call is authenticated with the user's JWT; the user id always comes from the verified token, never from the request body. */
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type, apikey, x-client-info','access-control-allow-methods':'POST, OPTIONS','content-type':'application/json'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const CATS=['preference','communication','project','goal','decision','task','interest','instruction','fact'];
const SECRET=/(password|passwd|otp|pin\b|cvv|card number|api[ _-]?key|secret|token|private key|seed phrase|aadhaar|pan card|\b\d{12,19}\b|sk-[a-z0-9]{10,}|eyJ[a-zA-Z0-9_-]{20,})/i;
let ses:any=null;
async function embed(t:string):Promise<number[]|null>{try{if(!ses)ses=new (globalThis as any).Supabase.ai.Session('gte-small');const v=await ses.run(String(t).slice(0,600),{mean_pool:true,normalize:true});return Array.from(v as number[]);}catch(_){return null;}}
const lit=(v:number[])=>'['+v.map(x=>+x.toFixed(6)).join(',')+']';
async function audit(uid:string,op:string,mid:string|null,detail:any){try{await sb.from('ai_memory_events').insert({user_id:uid,memory_id:mid,op,detail});}catch(_){}}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});if(req.method!=='POST')return J({error:'POST only'},405);
  const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return J({error:'Please sign in.'},401);
  const{data:ud}=await sb.auth.getUser(jwt);const uid=ud?.user?.id;if(!uid)return J({error:'Please sign in.'},401);
  let b:any={};try{b=await req.json();}catch(_){}
  try{
  const{data:st}=await sb.from('ai_memory_settings').select('enabled').eq('user_id',uid).maybeSingle();const enabled=st?st.enabled:true;
  if(b.action==='list'){const{data}=await sb.from('ai_memories').select('id,category,content,importance,created_at,updated_at').eq('user_id',uid).order('updated_at',{ascending:false}).limit(200);return J({enabled,memories:data||[]});}
  if(b.action==='toggle'){const on=!!b.enabled;await sb.from('ai_memory_settings').upsert({user_id:uid,enabled:on,updated_at:new Date().toISOString()});await audit(uid,'toggle',null,{enabled:on});return J({enabled:on});}
  if(b.action==='delete'){const id=String(b.id||'');if(!/^[0-9a-f-]{36}$/i.test(id))return J({error:'bad id'},400);const{data}=await sb.from('ai_memories').delete().eq('id',id).eq('user_id',uid).select('id');await audit(uid,'delete',id,{n:(data||[]).length});return J({deleted:(data||[]).length});}
  if(b.action==='clear'){const{data}=await sb.from('ai_memories').delete().eq('user_id',uid).select('id');await audit(uid,'clear',null,{n:(data||[]).length});return J({deleted:(data||[]).length});}
  if(b.action==='update'){const id=String(b.id||'');const content=String(b.content||'').trim().slice(0,400);if(!/^[0-9a-f-]{36}$/i.test(id)||content.length<3)return J({error:'bad input'},400);if(SECRET.test(content))return J({error:'Memory cannot store passwords, keys or card numbers.'},400);
    const e=await embed(content);const patch:any={content,updated_at:new Date().toISOString()};if(e)patch.embedding=lit(e);if(b.category&&CATS.includes(b.category))patch.category=b.category;
    const{data}=await sb.from('ai_memories').update(patch).eq('id',id).eq('user_id',uid).select('id');await audit(uid,'update',id,{by:'user'});return J({updated:(data||[]).length});}
  if(b.action==='add'){const content=String(b.content||'').trim().slice(0,400);if(content.length<3)return J({error:'Write what to remember.'},400);if(SECRET.test(content))return J({error:'Memory cannot store passwords, keys or card numbers.'},400);
    const e=await embed(content);const{data,error}=await sb.from('ai_memories').insert({user_id:uid,content,category:CATS.includes(b.category)?b.category:'fact',importance:4,embedding:e?lit(e):null}).select('id').single();if(error)return J({error:'could not save'},500);await audit(uid,'add',data.id,{by:'user'});return J({id:data.id});}
  if(b.action==='export'){const{data}=await sb.from('ai_memories').select('category,content,importance,created_at,updated_at').eq('user_id',uid).order('created_at');const{data:ev}=await sb.from('ai_memory_events').select('op,created_at').eq('user_id',uid).order('created_at',{ascending:false}).limit(200);await audit(uid,'export',null,{n:(data||[]).length});return J({exported_at:new Date().toISOString(),memories:data||[],history:ev||[]});}
  if(b.action==='history'){const{data}=await sb.from('ai_memory_events').select('op,memory_id,detail,created_at').eq('user_id',uid).order('created_at',{ascending:false}).limit(50);return J({events:data||[]});}
  if(b.action==='selftest'){const e=await embed('hello');return J({embedding_dims:e?e.length:null});}
  return J({error:'Unknown action'},400);}catch(e){return J({error:'Memory service error'},500);}});
