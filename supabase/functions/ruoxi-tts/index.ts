/* Ruoxi voice: turns a sentence into a natural female voice (mp3) with Azure Speech.
   Needs two secrets set in Supabase (Edge Functions > Secrets): AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.
   Without them the function answers {premium:false} and the app falls back to the phone's own voice.
   Only signed-in users can call it. One voice (Ava, multilingual) speaks English, Hindi, Japanese and Chinese. */
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, x-client-info, apikey, content-type','access-control-allow-methods':'POST, OPTIONS'};
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'content-type':'application/json'}});
const KEY=Deno.env.get('AZURE_SPEECH_KEY')||'',REG=(Deno.env.get('AZURE_SPEECH_REGION')||'').trim(),VOICE=Deno.env.get('RUOXI_VOICE')||'en-US-AvaMultilingualNeural';
const SU=Deno.env.get('SUPABASE_URL')||'',ANON=Deno.env.get('SUPABASE_ANON_KEY')||'';
const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const hits=new Map<string,number[]>();
Deno.serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:CORS});
  if(req.method!=='POST')return J({error:'POST only'},405);
  const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
  if(!jwt)return J({error:'Sign in first'},401);
  let uid='';try{const r=await fetch(SU+'/auth/v1/user',{headers:{apikey:ANON,authorization:'Bearer '+jwt}});if(!r.ok)return J({error:'Sign in first'},401);uid=(await r.json()).id||'';}catch(_){return J({error:'Auth check failed'},502);}
  let b:any={};try{b=await req.json();}catch(_){}
  if(b.action==='status')return J({premium:!!(KEY&&REG),voice:KEY&&REG?VOICE:null});
  if(!KEY||!REG)return J({premium:false,error:'Premium voice is not configured'},503);
  const text=String(b.text||'').replace(/\s+/g,' ').trim().slice(0,600);
  if(!text)return J({error:'No text'},400);
  /* soft per-user limit so one account cannot burn the free monthly quota: 40 sentences per minute */
  const now=Date.now(),a=(hits.get(uid)||[]).filter(t=>now-t<60000);if(a.length>=40)return J({error:'Too many voice requests. Wait a moment.'},429);a.push(now);hits.set(uid,a);
  const ssml=`<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice name="${esc(VOICE)}"><prosody rate="-4%" pitch="+2%">${esc(text)}</prosody></voice></speak>`;
  try{
    const r=await fetch(`https://${REG}.tts.speech.microsoft.com/cognitiveservices/v1`,{method:'POST',headers:{'Ocp-Apim-Subscription-Key':KEY,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3','User-Agent':'tos-ruoxi'},body:ssml,signal:AbortSignal.timeout(15000)});
    if(!r.ok)return J({error:'Voice service error '+r.status},r.status===429?429:502);
    return new Response(await r.arrayBuffer(),{headers:{...CORS,'content-type':'audio/mpeg','cache-control':'no-store'}});
  }catch(e){return J({error:'Voice service unreachable'},502);}
});
