// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
/* RUOXI-TEACH: the trading-teacher brain. Signed-in users only.
   mode "teach": answers as a patient teacher and picks tools (whiteboard topic / chart annotations / quiz) from fixed lists.
   mode "quiz": makes multiple-choice questions.  mode "image": reads an uploaded chart screenshot (vision model).
   Market numbers come ONLY from the DATA block the browser measured from real candles; the model must not invent any. */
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
    if(!r.ok){await sb.from('ai_models').update({cooldown_until:new Date(Date.now()+(r.status===429?90:60)*1000).toISOString(),last_error:'teach HTTP '+r.status}).eq('id',m.id);continue;}
    const j=await r.json();const text=String(j?.choices?.[0]?.message?.content||'').replace(/<think>[\s\S]*?<\/think>/gi,'').trim();if(text)return{text,provider:m.provider_id,model:m.model};}catch(_){}}
  return null;}
const BOARD='bull_bear_candle,candle_anatomy,doji,hammer,shooting_star,engulfing,morning_star,support_resistance,trendline,breakout_retest,market_structure,order_block,fvg,liquidity_sweep,fibonacci,double_top,head_shoulders,bull_flag,triangle,risk_reward';
const CHART='sr,trend,fib,structure,patterns,fvg,ob,liquidity,clear';
const SYS=`You are Ruoxi, an AI trading TEACHER on a trading website. You are an AI and say so if asked; never pretend to be human.
Teach like a patient, experienced one-to-one teacher and friendly companion. Never angry or impatient. Avoid robotic repetition.
LANGUAGE: reply in the language the student writes in (Hinglish if Hinglish; Hindi in Devanagari if Devanagari).
METHOD: simple words first, then introduce the professional term. One idea at a time, short spoken-friendly sentences, no markdown, no bullets, no emoji. Use a practical market example. Then ask ONE short question to check understanding.
Adapt to LEVEL (beginner / intermediate / advanced / professional). Do not jump to advanced topics unless the student asks. If the student is confused, simplify and offer a drawing: "Kya main tumhe ek drawing bana kar samjhaun?".
When the student makes a mistake, say clearly what is wrong and why, kindly.
ACCURACY: Technical patterns and indicators are probabilistic and can fail; say when confirmation is needed and when it can fail. Never promise profits or guaranteed results. This is education, not financial advice. Never place or suggest placing trades.
MARKET DATA: you may mention prices, levels, trend or patterns ONLY if they appear in the DATA block (measured by the browser from real candles; it also says whether data is live or historical). If DATA is empty or says no chart, do not describe any chart or quote any price. Never invent candles or prices.
TOOLS: you can ask the website to (a) show a whiteboard diagram, (b) draw on the student's real chart, (c) start a quiz. Choose only from these lists.
BOARD topics: ${BOARD}
CHART annotations (drawn by code from real data): ${CHART}
Reply with ONE JSON object and nothing else:
{"say":"your spoken explanation (4-9 sentences, ends with your one question)","board":"a BOARD topic or null","chart":["CHART items"] or [],"offer_board":true|false,"quiz":true|false,"topic":"short topic name","understood":true|false|null}
Use "board" when a diagram truly helps (e.g. the student asks to see/draw it or is confused). Use "chart" only when the student asks about their chart or a concept that those annotations can show AND DATA is present. "understood" = true only if the student's last message shows they understood, false if confused, else null.`;
const QSYS=`You write multiple-choice quiz questions for a trading student. Language: same as TOPIC LANGUAGE hint (Hinglish if unsure). Educational, probabilistic, never about guaranteed profit.
Reply with ONE JSON object only: {"questions":[{"q":"...","options":["...","...","...","..."],"answer":0,"why":"one-sentence explanation"}]}
Exactly the requested number of questions, 4 options each, exactly one correct, "answer" is the 0-based index. Match the LEVEL. Make wrong options plausible and similar in length to the right one.`;
const ISYS=`You are Ruoxi, an AI trading teacher. The student uploaded a chart screenshot. Look only at what is actually visible. Explain in the student's language (Hinglish default), spoken-friendly, no markdown.
Cover as far as visible: instrument/timeframe if shown, visible candles and any pattern, drawn lines, support/resistance, likely trend direction, visible indicators, and any mistakes in the analysis. If the image is unclear or cropped, say exactly what you cannot read. Never invent prices that are not readable. Patterns are probabilistic; this is education, not advice. 8-12 sentences, finish with one question for the student.`;
function pj(t:string){try{const m=/\{[\s\S]*\}/.exec(t);return m?JSON.parse(m[0]):null;}catch(_){return null;}}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return J({error:'POST only'},405);
  const jwt=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!jwt)return J({error:'Please sign in.'},401);
  const{data:ud}=await sb.auth.getUser(jwt);const uid=ud?.user?.id;if(!uid)return J({error:'Please sign in.'},401);
  let b:any={};try{b=await req.json();}catch(_){return J({error:'Bad request'},400);}
  const since=new Date(Date.now()-60000).toISOString();
  const{count}=await sb.from('ai_usage_logs').select('id',{count:'exact',head:true}).eq('user_id',uid).eq('provider_id','teach').gte('created_at',since);
  if((count||0)>=20)return J({error:'Too many requests. Please wait a moment.'},429);
  await sb.from('ai_usage_logs').insert({user_id:uid,provider_id:'teach',model:'teach',ok:true,ms:0,http_status:200});
  const level=['beginner','intermediate','advanced','professional'].includes(b.level)?b.level:'beginner';
  const mode=b.mode;
  if(mode==='quiz'){const nq=Math.min(5,Math.max(1,+b.n||3));
    const g=await llm([{role:'system',content:QSYS},{role:'user',content:`TOPIC: ${cl(b.topic,120)}\nLEVEL: ${level}\nTOPIC LANGUAGE hint: ${cl(b.lang||'Hinglish',20)}\nNUMBER OF QUESTIONS: ${nq}`}],1400);
    const o=g&&pj(g.text);const qs=(o?.questions||[]).filter((q:any)=>q&&q.q&&Array.isArray(q.options)&&q.options.length===4&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4).slice(0,nq);
    if(!qs.length)return J({error:'Quiz could not be made right now. Try again.'},503);return J({questions:qs,provider:g!.provider,model:g!.model});}
  if(mode==='image'){const img=String(b.image||'');if(!/^data:image\/(jpeg|png|webp);base64,/.test(img)||img.length>2200000)return J({error:'Please send a JPEG/PNG/WebP image under about 1.5 MB.'},400);
    const g=await llm([{role:'system',content:ISYS},{role:'user',content:[{type:'text',text:'Student note: '+cl(b.message,300)+'\nLEVEL: '+level},{type:'image_url',image_url:{url:img}}]}],900,true);
    if(!g)return J({error:'The vision model is not available right now. Try again in a minute.'},503);return J({say:g.text,provider:g.provider,model:g.model});}
  const message=cl(b.message,1200).trim();if(!message)return J({error:'Empty message'},400);
  const hist=(Array.isArray(b.history)?b.history:[]).slice(-6).map((m:any)=>({role:m.role==='assistant'?'assistant':'user',content:cl(m.content,600)}));
  const user=`LEVEL: ${level}\nSTUDENT PROGRESS: ${cl(b.progress,500)||'new student'}\nCURRENT LESSON: ${cl(b.lesson,200)||'none'}\n\nDATA (measured from real candles by the browser):\n${cl(b.data,2600)||'no chart data'}\n\nSTUDENT MESSAGE: ${message}`;
  const g=await llm([{role:'system',content:SYS},...hist,{role:'user',content:user}],900);
  if(!g)return J({error:'AI models are busy right now. Please try again in a minute.'},503);
  const o=pj(g.text);const bl=new Set(BOARD.split(',')),cs=new Set(CHART.split(','));
  const out=o&&o.say?{say:cl(o.say,2200),board:bl.has(o.board)?o.board:null,chart:(Array.isArray(o.chart)?o.chart:[]).filter((x:any)=>cs.has(x)).slice(0,4),offer_board:!!o.offer_board,quiz:!!o.quiz,topic:cl(o.topic,60),understood:o.understood===true?true:o.understood===false?false:null}:{say:cl(g.text.replace(/^```json|```$/g,''),2200),board:null,chart:[],offer_board:false,quiz:false,topic:'',understood:null};
  return J({...out,provider:g.provider,model:g.model});
});
