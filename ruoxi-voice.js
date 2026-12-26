/* Ruoxi voice chat: speak to Ruoxi, she answers out loud, and you can interrupt her.
   Uses the browser's own speech recognition + speech synthesis (free, no key, no server cost).
   Trades are never executed by voice: Ruoxi reads the plan and you still tap Confirm. */
(()=>{
'use strict';
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,TTS=window.speechSynthesis;
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}};
const CSS=`
#rxp .rxv{position:absolute;inset:0;z-index:60!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:22px 18px 18px;border-radius:inherit;background:linear-gradient(160deg,#f6ecff 0%,#ffe6f3 55%,#e9f0ff 100%);color:#3a2a5c;text-align:center;overflow:hidden}
#rxp .rxv[hidden]{display:none}
#rxp .rxv .vx{position:absolute;top:14px;right:14px;width:38px;height:38px;border:0;border-radius:50%;background:#ffffffcc;color:#6b4a9c;font-size:18px;cursor:pointer;box-shadow:0 2px 10px #b48be633}
#rxp .rxv .vt{font-weight:800;font-size:15px;letter-spacing:.02em}
#rxp .rxv .orb{position:relative;width:176px;height:176px;margin:6px 0 2px;border-radius:50%;cursor:pointer;-webkit-tap-highlight-color:transparent;flex:none}
#rxp .rxv .orb img{position:absolute;inset:14px;width:calc(100% - 28px);height:calc(100% - 28px);border-radius:50%;object-fit:cover;box-shadow:0 0 0 4px #fff,0 0 0 7px #ffb0d3,0 10px 30px #c9a0f066;z-index:2}
#rxp .rxv .orb i{position:absolute;inset:0;border-radius:50%;border:2px solid #d9b8ff;opacity:0;z-index:1}
#rxp .rxv[data-s=listening] .orb i{animation:rxvp 2.2s ease-out infinite}
#rxp .rxv[data-s=listening] .orb i:nth-child(2){animation-delay:.7s}
#rxp .rxv[data-s=listening] .orb i:nth-child(3){animation-delay:1.4s}
#rxp .rxv[data-s=speaking] .orb i{border-color:#ff9cca;animation:rxvp 1.1s ease-out infinite}
#rxp .rxv[data-s=speaking] .orb i:nth-child(2){animation-delay:.35s}
#rxp .rxv[data-s=speaking] .orb i:nth-child(3){animation-delay:.7s}
#rxp .rxv[data-s=thinking] .orb img{animation:rxvt 1.2s ease-in-out infinite}
@keyframes rxvp{0%{transform:scale(.82);opacity:.75}100%{transform:scale(1.28);opacity:0}}
@keyframes rxvt{0%,100%{transform:scale(1)}50%{transform:scale(.95)}}
#rxp .rxv .st{font-size:18px;font-weight:800;min-height:24px}
#rxp .rxv .tx{max-width:100%;min-height:44px;max-height:96px;overflow:auto;font-size:14.5px;line-height:1.5;color:#5b4580;padding:0 6px;overflow-wrap:anywhere}
#rxp .rxv .ctl{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;margin-top:4px}
#rxp .rxv .ctl button,#rxp .rxv .ctl select{border:0;border-radius:999px;padding:9px 14px;background:#ffffffcc;color:#4b3475;font:700 12.5px inherit;font-family:inherit;box-shadow:0 2px 10px #b48be62e;max-width:190px;cursor:pointer}
#rxp .rxv .ctl button.on{background:#ff8fc0;color:#fff}
#rxp .rxv .hint{font-size:11.5px;color:#8a72b3;max-width:290px;line-height:1.45}
#rxp .rxmic{width:34px;height:34px;border:0;border-radius:50%;background:linear-gradient(135deg,#d9b8ff,#ffb8e0);display:grid;place-items:center;cursor:pointer;flex:none}
#rxp .rxmic svg{width:18px;height:18px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`;
const MIC='<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
let panel,ov,orb,stEl,txEl,sel,vsel,mbtn,rec=null,state='off',muted=false,mode='listen',spoken='',cfg={lang:LS('tosRxVLang')||'en-IN',voice:LS('tosRxVVoice')||''},wake=null,gen=0,busyAsk=false;

const dev=/[\u0900-\u097F]/;
const T={st:{listening:'Listening…',thinking:'Thinking…',speaking:'Speaking… tap to interrupt',muted:'Mic is off'}};
function setState(s){state=s;if(!ov)return;ov.dataset.s=s==='listening'&&muted?'muted':s;stEl.textContent=muted&&s==='listening'?T.st.muted:(T.st[s]||'');}
function show(t){if(txEl)txEl.textContent=t||'';}

/* ---------- voices: prefer a natural female voice ---------- */
const FEM=/female|woman|girl|zira|samantha|heera|swara|neerja|aria|jenny|hazel|susan|veena|lekha|kalpana|priya|ananya|sara|natasha|libby|sonia|emma|\bnatural\b|neural|google (uk english female|हिन्दी|hindi)|en-in-x-(ena|enc)|hi-in-x-(hia|hic)/i;
const MALE=/(^|[^e])male\b|\bman\b|david|mark|ravi|hemant|prabhat|rishi|james|george|daniel|alex\b|fred|aaryan|madhur|prabhas/i;
function voices(){try{return TTS?TTS.getVoices():[];}catch(e){return[];}}
function score(v,lang){const L=(v.lang||'').replace('_','-'),p=lang.split('-')[0];let s=0;
  if(L.toLowerCase()===lang.toLowerCase())s+=40;else if(L.toLowerCase().startsWith(p))s+=22;else return -1;
  if(FEM.test(v.name))s+=30;if(MALE.test(v.name)&&!/female/i.test(v.name))s-=45;
  if(/neural|natural|online|enhanced|premium/i.test(v.name))s+=10;if(v.localService===false)s+=3;return s;}
function pick(lang){const all=voices();if(!all.length)return null;
  if(cfg.voice){const m=all.find(v=>v.voiceURI===cfg.voice&&score(v,lang)>=0);if(m)return m;}
  let best=null,bs=-1;for(const v of all){const s=score(v,lang);if(s>bs){bs=s;best=v;}}return best;}
function fillVoices(){if(!vsel)return;const all=voices().filter(v=>/^(en|hi)/i.test(v.lang||''));
  all.sort((a,b)=>(FEM.test(b.name)?1:0)-(FEM.test(a.name)?1:0)||a.name.localeCompare(b.name));
  vsel.innerHTML='<option value="">Voice: auto (female)</option>'+all.map(v=>`<option value="${v.voiceURI.replace(/"/g,'&quot;')}">${v.name.replace(/</g,'')} · ${v.lang}</option>`).join('');vsel.value=cfg.voice;}

/* ---------- text to speak ---------- */
function plain(t){return String(t||'').replace(/```[\s\S]*?```/g,' ').replace(/https?:\/\/\S+/g,' ').replace(/^#{1,6}[^\n]*\n?/gm,'').replace(/[*_`>|~#]/g,' ').replace(/^\s*[-•]\s+/gm,'').replace(/\p{Extended_Pictographic}|[\uFE0F\u200d]/gu,'').replace(/\s+/g,' ').trim();}
function sentences(t){return (t.match(/[^.!?।\n]+[.!?।]*/g)||[t]).map(s=>s.trim()).filter(Boolean);}
function prepare(text,hasBar){let t=plain(text),S=sentences(t),more=false;
  if(S.length>4||t.length>520){S=S.slice(0,4);more=true;}
  const hi=dev.test(t);
  if(more)S.push(hi?'बाकी पूरी जानकारी चैट में है।':'The full details are in the chat.');
  if(hasBar)S.push(hi?'प्लान तैयार है। Confirm दबाइए।':'The plan is ready. Tap Confirm on the screen to run it.');
  return S;}

/* ---------- speaking ---------- */
function say(parts,done){if(!TTS){done&&done();return;}
  const my=++gen;let i=0;spoken=parts.join(' ').toLowerCase();setState('speaking');mode='speak';startRec();
  const next=()=>{if(my!==gen)return;if(i>=parts.length){stopRec();spoken='';setTimeout(()=>{if(my===gen)done&&done();},300);return;}
    const txt=parts[i++];show(txt);const u=new SpeechSynthesisUtterance(txt),hi=dev.test(txt),lang=hi?'hi-IN':(cfg.lang==='hi-IN'?'en-IN':cfg.lang),v=pick(lang);
    if(v){u.voice=v;u.lang=v.lang;}else u.lang=lang;u.pitch=1.12;u.rate=1.0;u.volume=1;
    u.onend=next;u.onerror=e=>{if(my===gen)next();};try{TTS.speak(u);}catch(e){next();}};
  try{TTS.cancel();}catch(e){}setTimeout(next,60);}
function stopSpeaking(){gen++;try{TTS&&TTS.cancel();}catch(e){}spoken='';}

/* ---------- listening (and listening while she talks = interrupt) ---------- */
function norm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097F ]+/g,' ').split(/\s+/).filter(Boolean);}
function isEcho(interim){const w=norm(interim);if(!w.length)return true;const bag=spoken;let fresh=0;for(const x of w){if(x.length<3)continue;if(!bag.includes(x))fresh++;}return fresh<2;}
function stopRec(){const r=rec;rec=null;if(r){r.onresult=r.onend=r.onerror=null;try{r.abort();}catch(e){}}}
function startRec(){if(!SR||state==='off'||muted&&mode==='listen')return;stopRec();
  const r=new SR(),my=gen;rec=r;r.lang=cfg.lang;r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  let fin='',interrupted=false;
  r.onresult=e=>{let it='';for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)fin+=x[0].transcript+' ';else it+=x[0].transcript;}
    const heard=(fin+it).trim();
    if(mode==='speak'&&!interrupted){if(!isEcho(heard)){interrupted=true;stopSpeaking();mode='listen';setState('listening');}else return;}
    show(heard);};
  r.onerror=e=>{const c=e&&e.error;if(c==='not-allowed'||c==='service-not-allowed'){fatal('Microphone permission is blocked. Allow the microphone for this site and open voice chat again.');}};
  r.onend=()=>{if(rec!==r)return;rec=null;
    if(mode==='speak'&&!interrupted){if(state==='speaking'&&my===gen)setTimeout(startRec,200);return;}
    const t=fin.trim();
    if(t){handle(t);}else if(state==='listening'&&!muted)setTimeout(()=>{if(state==='listening')startRec();},250);};
  try{r.start();}catch(e){setTimeout(()=>{if(rec===r)rec=null;},0);}}
function listen(){if(state==='off')return;mode='listen';spoken='';setState('listening');show('');if(muted)return;if(!SR){show('Voice input needs Chrome or Edge. You can still type.');return;}setTimeout(startRec,150);}
async function handle(text){stopRec();setState('thinking');show('“'+text+'”');
  const A=window.__rxAPI;let out=null,bar=false;
  if(!A){fatal('Ruoxi is not ready yet.');return;}
  const before=panel.querySelectorAll('.rxbar').length;
  try{busyAsk=true;out=await A.ask(text);}catch(e){out=null;}finally{busyAsk=false;}
  if(state==='off')return;
  bar=panel.querySelectorAll('.rxbar').length>before;
  if(!out){say([cfg.lang==='hi-IN'?'माफ़ कीजिए, अभी जवाब नहीं मिल पाया। फिर से बोलिए।':'Sorry, I could not get an answer just now. Please say it again.'],listen);return;}
  say(prepare(out,bar),()=>{if(bar){close();A.scroll&&A.scroll();}else listen();});}
function fatal(m){setState('off');stopRec();stopSpeaking();if(ov){stEl.textContent='Voice chat stopped';txEl.textContent=m;ov.dataset.s='off';}}

/* ---------- open / close ---------- */
async function open(){if(!ov)return;ov.hidden=false;muted=false;mbtn.classList.remove('on');mbtn.textContent='Mute mic';
  if(window.__rxAPI&&window.__rxAPI.voice)window.__rxAPI.voice(true);
  state='idle';fillVoices();try{if(navigator.wakeLock)wake=await navigator.wakeLock.request('screen');}catch(e){}
  if(!SR){setState('off');stEl.textContent='Voice input not supported';txEl.textContent='This browser cannot listen. Use Chrome or Edge on Android or desktop. Ruoxi can still speak her answers if you type.';return;}
  show('');const g=window.__rxAPI&&window.__rxAPI.hello;
  state='listening';
  say([cfg.lang==='hi-IN'?'नमस्ते, मैं रुओशी हूँ। बोलिए।':'Hi, I am Ruoxi. Go ahead, I am listening.'],listen);}
function close(){state='off';stopRec();stopSpeaking();try{wake&&wake.release();}catch(e){}wake=null;if(ov)ov.hidden=true;if(window.__rxAPI&&window.__rxAPI.voice)window.__rxAPI.voice(false);}
function interrupt(){if(state==='speaking'){stopSpeaking();stopRec();listen();}}

function mount(){panel=document.getElementById('rxp');if(!panel||panel.querySelector('.rxv'))return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  ov=document.createElement('div');ov.className='rxv';ov.hidden=true;
  ov.innerHTML=`<button class="vx" type="button" aria-label="End voice chat">✕</button><div class="vt">Voice chat with Ruoxi</div>
  <div class="orb" role="button" aria-label="Tap to interrupt"><i></i><i></i><i></i><img alt="" src="ruoxi-avatar.jpg"></div>
  <div class="st"></div><div class="tx"></div>
  <div class="ctl"><button type="button" class="mu">Mute mic</button><select class="lg" aria-label="Language"><option value="en-IN">English / Hinglish</option><option value="hi-IN">हिंदी</option></select><select class="vo" aria-label="Voice"></select></div>
  <div class="hint">Speak normally. To interrupt her, just talk or tap her picture. Trades are never placed by voice: you always tap Confirm.</div>`;
  panel.appendChild(ov);
  orb=ov.querySelector('.orb');stEl=ov.querySelector('.st');txEl=ov.querySelector('.tx');sel=ov.querySelector('.lg');vsel=ov.querySelector('.vo');mbtn=ov.querySelector('.mu');
  sel.value=cfg.lang;
  ov.querySelector('.vx').onclick=close;orb.onclick=interrupt;
  mbtn.onclick=()=>{muted=!muted;mbtn.classList.toggle('on',muted);mbtn.textContent=muted?'Unmute mic':'Mute mic';if(muted){stopRec();if(state==='listening')setState('listening');}else if(state==='listening')listen();};
  sel.onchange=()=>{cfg.lang=sel.value;LS('tosRxVLang',cfg.lang);if(state==='listening'){stopRec();listen();}};
  vsel.onchange=()=>{cfg.voice=vsel.value;LS('tosRxVVoice',cfg.voice);if(state!=='off'){stopRec();stopSpeaking();say([cfg.lang==='hi-IN'?'यह मेरी आवाज़ है।':'This is how I sound.'],listen);}};
  const b=document.createElement('button');b.type='button';b.className='rxmic';b.id='rxMic';b.title='Voice chat';b.setAttribute('aria-label','Voice chat');b.innerHTML=MIC;b.onclick=open;
  const h=panel.querySelector('.rxh'),f=panel.querySelector('#rxFull');if(h&&f)h.insertBefore(b,f);
  if(TTS){TTS.onvoiceschanged=fillVoices;fillVoices();}
  panel.addEventListener('rx-close',close);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state!=='off')close();});}
window.__rxVoice={open,close,state:()=>state,_handle:handle};
const t=setInterval(()=>{if(document.getElementById('rxp')&&window.__rxAPI){clearInterval(t);mount();}},300);
setTimeout(()=>clearInterval(t),30000);
})();
