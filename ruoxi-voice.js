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
#rxDock{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(92vw,390px);z-index:2147483000;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 8px;border-radius:999px;background:linear-gradient(135deg,#f6ecffee,#ffe6f3ee);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 34px #6b3fb544,0 0 0 1px #ffffffaa;color:#3a2a5c;font:600 13px system-ui,sans-serif}
#rxDock[hidden]{display:none}
#rxDock .o{position:relative;width:44px;height:44px;flex:none;border-radius:50%;cursor:pointer}
#rxDock .o img{position:absolute;inset:3px;width:38px;height:38px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px #fff,0 0 0 4px #ffb0d3}
#rxDock .o i{position:absolute;inset:0;border-radius:50%;border:2px solid #d9b8ff;opacity:0}
#rxDock[data-s=listening] .o i{animation:rxvp 1.8s ease-out infinite}
#rxDock[data-s=speaking] .o i{border-color:#ff9cca;animation:rxvp 1s ease-out infinite}
#rxDock[data-s=thinking] .o img{animation:rxvt 1.2s ease-in-out infinite}
#rxDock .t{flex:1;min-width:0;line-height:1.3}
#rxDock .t b{display:block;font-size:12px;color:#7a5cb0}
#rxDock .t span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500;color:#4b3475}
#rxDock button{width:34px;height:34px;border:0;border-radius:50%;background:#ffffffcc;color:#6b4a9c;font-size:15px;cursor:pointer;flex:none;box-shadow:0 2px 8px #b48be62e}
#rxDock button.on{background:#ff8fc0;color:#fff}
#rxp .rxv .vm{position:absolute;top:14px;left:14px;height:38px;padding:0 14px;border:0;border-radius:999px;background:#ffffffcc;color:#6b4a9c;font:700 12.5px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px #b48be633}
#rxp .rxmic{width:34px;height:34px;border:0;border-radius:50%;background:linear-gradient(135deg,#d9b8ff,#ffb8e0);display:grid;place-items:center;cursor:pointer;flex:none}
#rxp .rxmic svg{width:18px;height:18px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`;
const MIC='<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
let dock,mini=false,panel,ov,orb,stEl,txEl,sel,mbtn,rec=null,state='off',muted=false,mode='listen',spoken='',cfg={lang:LS('tosRxVLang')||'hi-IN'},wake=null,gen=0,premium=null,aud=null,acc='',cur='',tm=0,fails=0;
const SIL=750; /* she answers only after you have been quiet for this long (ms) */
const dev=/[\u0900-\u097F]/;
const T={st:{listening:'Listening…',thinking:'Thinking…',speaking:'Speaking… tap to interrupt',muted:'Mic is off'}};
const HELLO={'en-IN':'Hi, I am Ruoxi. Go ahead, I am listening.','hi-IN':'नमस्ते, मैं रुओशी हूँ। बोलिए, मैं सुन रही हूँ।','ja-JP':'こんにちは、若曦です。どうぞ話してください。','zh-CN':'你好，我是若曦。请说，我在听。'};
const SORRY={'en-IN':'Sorry, I could not get an answer just now. Please say it again.','hi-IN':'माफ़ कीजिए, अभी जवाब नहीं मिल पाया। फिर से बोलिए।','ja-JP':'すみません、うまく答えられませんでした。もう一度お願いします。','zh-CN':'抱歉，我刚才没能回答。请再说一遍。'};
const MORE={'en-IN':'The full details are in the chat.','hi-IN':'बाकी पूरी जानकारी चैट में है।','ja-JP':'詳しい内容はチャットに書いてあります。','zh-CN':'详细内容在聊天里。'};
const CONF={'en-IN':'Shall I place this trade? Just say yes or no.','hi-IN':'क्या मैं ये ट्रेड ले लूँ? बस हाँ या नहीं बोलिए।','ja-JP':'このトレードを実行しますか？「はい」か「いいえ」でお答えください。','zh-CN':'要执行这笔交易吗？请说“是”或“不”。'};
function setState(s){state=s;if(!ov)return;ov.dataset.s=s==='listening'&&muted?'muted':s;stEl.textContent=muted&&s==='listening'?T.st.muted:(T.st[s]||'');dockSync();}
function show(t){if(txEl)txEl.textContent=t||'';dockSync();}
function dockSync(){if(!dock)return;dock.dataset.s=state;dock.querySelector('.t b').textContent=muted&&state==='listening'?T.st.muted:(T.st[state]||'Voice chat');dock.querySelector('.t span').textContent=(txEl&&txEl.textContent)||'Say something, or tap to open';}
function langOf(t){if(/[\u3040-\u30ff]/.test(t))return'ja-JP';if(/[\u4e00-\u9fff]/.test(t))return'zh-CN';if(dev.test(t))return'hi-IN';return'en-IN';}

/* ---------- phone voice (fallback): always a female voice, chosen by the language of the sentence ---------- */
const FEM=/female|woman|girl|zira|samantha|heera|swara|neerja|aria|jenny|hazel|susan|veena|lekha|kalpana|priya|ananya|sara|natasha|libby|sonia|emma|nanami|kyoko|haruka|ayumi|mizuki|xiaoxiao|xiaoyi|huihui|yaoyao|tingting|meijia|sinji|\bnatural\b|neural|google (uk english female|हिन्दी|hindi|日本語|普通话|国语)|en-in-x-(ena|enc)|hi-in-x-(hia|hic)|ja-jp-x-(jab|jac)|cmn-cn-x-(ccc|cce)/i;
const MALE=/(^|[^e])male\b|\bman\b|david|mark|ravi|hemant|prabhat|rishi|james|george|daniel|alex\b|fred|ichiro|keita|takumi|kangkang|yunxi|yunjian|aaryan|madhur|prabhas/i;
function voices(){try{return TTS?TTS.getVoices():[];}catch(e){return[];}}
function score(v,lang){const L=(v.lang||'').replace('_','-').toLowerCase(),p=lang.split('-')[0].toLowerCase();let s=0;
  if(L===lang.toLowerCase())s+=40;else if(L.startsWith(p))s+=22;else return -1;
  if(FEM.test(v.name))s+=30;if(MALE.test(v.name)&&!/female/i.test(v.name))s-=45;
  if(/neural|natural|online|enhanced|premium/i.test(v.name))s+=10;if(v.localService===false)s+=3;return s;}
function pick(lang){let best=null,bs=-1;for(const v of voices()){const s=score(v,lang);if(s>bs){bs=s;best=v;}}return best;}

/* ---------- text to speak ---------- */
function plain(t){return String(t||'').replace(/```[\s\S]*?```/g,' ').replace(/https?:\/\/\S+/g,' ').replace(/^#{1,6}[^\n]*\n?/gm,'').replace(/[*_`>|~#]/g,' ').replace(/^\s*[-•]\s+/gm,'').replace(/\p{Extended_Pictographic}|[\uFE0F\u200d]/gu,'').replace(/\s+/g,' ').trim();}
function sentences(t){return (t.match(/[^.!?।。！？\n]+[.!?।。！？]*/g)||[t]).map(s=>s.trim()).filter(Boolean);}
function prepare(text,hasBar){const isLong=/^\u200b\u200b/.test(String(text));text=String(text).replace(/\u200b/g,'');const isNews=isLong||/\n\nSource: \[/.test(String(text));const t=plain(isNews?String(text).split('\n\nSource: [')[0]:text);let S=sentences(t),more=false;const capS=isNews?18:4,capC=isNews?3200:520;
  if(S.length>capS||t.length>capC){S=S.slice(0,capS);more=true;}
  const L=langOf(t);if(more)S.push(MORE[L]);if(hasBar)S.push(CONF[L]);return S;}

/* ---------- speaking: natural cloud voice when configured, else the phone's female voice ---------- */
function clip(txt){const A=window.__rxAPI;return A.fn('ruoxi-tts',{text:txt}).then(async r=>{if(!r.ok)throw new Error('tts '+r.status);return URL.createObjectURL(await r.blob());});}
function say(parts,done){const my=++gen;spoken=parts.join(' ').toLowerCase();setState('speaking');mode='speak';stopRec(); /* mic stays OFF while she talks: phone speakers would otherwise feed her own voice back as a question. Tap the picture to interrupt. */
  try{TTS&&TTS.cancel();}catch(e){}if(aud){try{aud.pause();}catch(e){}aud=null;}
  const useCloud=premium===true&&fails<2;let i=0;const pre=useCloud?parts.map((p,k)=>k<2?clip(p):null):[];
  const end=()=>{stopRec();spoken='';setTimeout(()=>{if(my===gen)done&&done();},320);};
  const device=txt=>new Promise(res=>{if(!TTS){res();return;}const L=langOf(txt),u=new SpeechSynthesisUtterance(txt),v=pick(L==='en-IN'&&cfg.lang!=='en-IN'?'en-US':L);
    if(v){u.voice=v;u.lang=v.lang;}else u.lang=L;u.pitch=1.08;u.rate=.96;u.volume=1;u.onend=()=>res();u.onerror=()=>res();try{TTS.speak(u);}catch(e){res();}});
  const next=async()=>{if(my!==gen)return;if(i>=parts.length){end();return;}
    const k=i++,txt=parts[k];show(txt);
    if(useCloud&&fails<2){if(i<parts.length&&!pre[i])pre[i]=clip(parts[i]);
      try{const url=await (pre[k]||clip(txt));if(my!==gen)return;await new Promise((res,rej)=>{const a=new Audio(url);aud=a;a.onended=()=>res();a.onerror=()=>rej(new Error('play'));const p=a.play();if(p&&p.catch)p.catch(rej);});fails=0;}
      catch(e){if(my!==gen)return;fails++;await device(txt);}}
    else await device(txt);
    if(my===gen)next();};
  setTimeout(next,60);}
function stopSpeaking(){gen++;try{TTS&&TTS.cancel();}catch(e){}if(aud){try{aud.pause();}catch(e){}aud=null;}spoken='';}

/* ---------- listening: waits for you to finish; talking while she speaks interrupts her ---------- */
function norm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u3040-\u30ff\u4e00-\u9fff ]+/g,' ').split(/\s+/).filter(Boolean);}
function isEcho(interim){const w=norm(interim);if(!w.length)return true;let fresh=0;for(const x of w){if(x.length<3)continue;if(!spoken.includes(x))fresh++;}return fresh<2;}
function stopRec(){clearTimeout(tm);const r=rec;rec=null;if(r){r.onresult=r.onend=r.onerror=null;try{r.abort();}catch(e){}}}
const total=()=>(acc+' '+cur).replace(/\s+/g,' ').trim();
function arm(){clearTimeout(tm);tm=setTimeout(commit,SIL);}
function commit(){const t=total();if(!t||mode!=='listen'||state!=='listening')return;acc=cur='';stopRec();handle(t);}
const handOff=()=>document.hidden&&!!(window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.RuoxiWake&&Capacitor.Plugins.RuoxiWake.pause)&&LS('tosWake')==='1';
document.addEventListener('visibilitychange',()=>{if(state==='off')return;if(handOff())stopRec();else if(!document.hidden&&state==='listening')listen();});
function startRec(){if(!SR||state==='off'||handOff()||(muted&&mode==='listen'))return;const old=rec;if(old){old.onresult=old.onend=old.onerror=null;try{old.abort();}catch(e){}}
  const r=new SR(),my=gen;rec=r;r.lang=cfg.lang;r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  r.onresult=e=>{let it='',fin='';for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)fin+=x[0].transcript+' ';else it+=x[0].transcript;}
    if(mode==='speak'){const heard=(fin+it).trim();if(isEcho(heard))return;stopSpeaking();mode='listen';setState('listening');acc='';cur='';}
    if(fin){acc+=' '+fin;cur='';}if(it)cur=it;if(!it&&fin)cur='';
    show(total());if(total()){clearTimeout(tm);tm=setTimeout(commit,(fin&&!it)?(/[?.!।]\s*$/.test(fin)?260:420):SIL);}};
  r.onerror=e=>{const c=e&&e.error;if(c==='not-allowed'||c==='service-not-allowed')fatal('Microphone permission is blocked. Allow the microphone for this site and open voice chat again.');};
  r.onend=()=>{if(rec!==r)return;rec=null;
    if(mode==='speak'){if(state==='speaking'&&my===gen)setTimeout(startRec,200);return;}
    if(cur){acc+=' '+cur;cur='';}
    if(state==='listening'&&!muted)setTimeout(()=>{if(state==='listening'&&mode==='listen'&&!rec)startRec();},120);};
  try{r.start();}catch(e){setTimeout(()=>{if(rec===r)rec=null;},0);}}
function listen(){if(state==='off')return;mode='listen';spoken='';acc=cur='';setState('listening');show('');if(muted)return;if(!SR){show('Voice input needs Chrome or Edge. You can still type.');return;}setTimeout(startRec,150);}
const ASKMORE='Aur koi kaam hai?';let job=0;
async function handle(text){stopRec();setState('thinking');show('“'+text+'”');
  const A=window.__rxAPI;let out=null,bar=false;
  if(!A){fatal('Ruoxi is not ready yet.');return;}
  if(!(A.pending&&A.pending())&&/^\s*(stop|bye|goodbye|end( the)? (call|voice|chat)|that'?s all|band karo|bas( karo)?|ruko|रुको|बस|बंद करो|बंद|止めて|ストップ|バイバイ|停止|再见|结束)\s*[.!।]*\s*$/i.test(text)){close();return;}
  if(A.fix)text=A.fix(text)||text;
  const before=panel.querySelectorAll('.rxbar').length;
  if(window.__rxSite&&!(A.pending&&A.pending())){let R=null;try{R=await window.__rxSite.run(text,{before:async()=>{minimize();await new Promise(r=>setTimeout(r,350));}});}catch(e){R=null;}
    if(R&&R.handled){if(state==='off')return;
      if(R.done){R.claimed=true;const n=++job;
        /* keep listening while the task runs, so a new command can replace it */
        R.done.then(m=>{if(!m||n!==job||state==='off')return;stopRec();say(sentences(plain(m)).slice(0,10).concat(ASKMORE),listen);});}
      try{A.note&&await A.note(text,R.say);}catch(e){}
      {const lg=/^\u200b\u200b/.test(String(R.say));say(sentences(plain(String(R.say).replace(/\u200b/g,''))).slice(0,lg?16:6),listen);}return;}}
  try{out=await A.ask(text);}catch(e){out=null;}
  if(state==='off')return;
  bar=panel.querySelectorAll('.rxbar').length>before;
  if(!out){say([SORRY[cfg.lang]||SORRY['en-IN']],listen);return;}
  say(prepare(out,bar),listen);}
function fatal(m){setState('off');stopRec();stopSpeaking();if(ov){stEl.textContent='Voice chat stopped';txEl.textContent=m;ov.dataset.s='off';}}

/* ---------- open / close ---------- */
async function open(){if(!ov)return;ov.hidden=false;muted=false;mbtn.classList.remove('on');mbtn.textContent='Mute mic';
  if(window.__rxAPI&&window.__rxAPI.voice)window.__rxAPI.voice(true);
  state='idle';fails=0;try{if(navigator.wakeLock)wake=await navigator.wakeLock.request('screen');}catch(e){}
  if(!SR){setState('off');stEl.textContent='Voice input not supported';txEl.textContent='This browser cannot listen. Use Chrome or Edge on Android or desktop. Ruoxi can still speak her answers if you type.';return;}
  show('');state='listening';
  if(premium===null){try{const r=await window.__rxAPI.fn('ruoxi-tts',{action:'status'});const j=await r.json();premium=!!j.premium;}catch(e){premium=false;}}
  say([HELLO[cfg.lang]||HELLO['en-IN']],listen);}
function close(){state='off';vadStop();stopRec();stopSpeaking();try{wake&&wake.release();}catch(e){}wake=null;if(ov)ov.hidden=true;mini=false;if(dock)dock.hidden=true;if(window.__rxAPI&&window.__rxAPI.voice)window.__rxAPI.voice(false);}
function minimize(){if(state==='off'||!dock)return;mini=true;ov.hidden=true;dock.hidden=false;dockSync();const A=window.__rxAPI;if(A&&A.open&&A.isOpen&&A.isOpen())A.open(false);}
function expand(){const A=window.__rxAPI;mini=false;if(dock)dock.hidden=true;if(A&&A.open)A.open(true);if(ov&&state!=='off')ov.hidden=false;}
/* ---------- barge-in by voice level: you can cut in while she speaks (echo-cancelled mic, needs sustained loud speech) ---------- */
let vadS=null,vadT=null;
async function vadStart(){if(vadS||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return;
  try{const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false}});
    const AC=window.AudioContext||window.webkitAudioContext,ac=new AC(),src=ac.createMediaStreamSource(st),an=ac.createAnalyser();an.fftSize=1024;src.connect(an);
    const buf=new Float32Array(an.fftSize);let loud=0,floor=.02;
    vadT=setInterval(()=>{if(state==='off'){vadStop();return;}an.getFloatTimeDomainData(buf);let s=0;for(let i=0;i<buf.length;i++)s+=buf[i]*buf[i];const r=Math.sqrt(s/buf.length);
      if(state!=='speaking'||muted){loud=0;floor=floor*.9+r*.1;return;}
      if(r>Math.max(.085,floor*3.2)){loud+=50;if(loud>=400){loud=0;interrupt();}}else loud=Math.max(0,loud-100);},50);
    vadS={st,ac};}catch(e){vadS=null;}}
function vadStop(){clearInterval(vadT);vadT=null;if(vadS){try{vadS.st.getTracks().forEach(t=>t.stop());}catch(e){}try{vadS.ac.close();}catch(e){}vadS=null;}}
function interrupt(){if(state==='speaking'){stopSpeaking();stopRec();listen();}}

function mount(){panel=document.getElementById('rxp');if(!panel||panel.querySelector('.rxv'))return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  ov=document.createElement('div');ov.className='rxv';ov.hidden=true;
  ov.innerHTML=`<button class="vx" type="button" aria-label="End voice chat">✕</button><div class="vt">Voice chat with Ruoxi</div>
  <div class="orb" role="button" aria-label="Tap to interrupt"><i></i><i></i><i></i><img alt="" src="ruoxi-avatar.jpg"></div>
  <div class="st"></div><div class="tx"></div>
  <div class="ctl"><button type="button" class="mu">Mute mic</button><select class="lg" aria-label="I speak"><option value="en-IN">I speak: English</option><option value="hi-IN">I speak: हिंदी / Hinglish</option><option value="ja-JP">I speak: 日本語</option><option value="zh-CN">I speak: 中文</option></select></div>
  <div class="hint">Speak normally and take your time: she answers only after you stop. To interrupt her, tap her picture. For a trade she reads the plan and asks: just say yes or no.</div>`;
  panel.appendChild(ov);
  const vm=document.createElement('button');vm.type='button';vm.className='vm';vm.textContent='▾ Minimise';vm.onclick=minimize;ov.appendChild(vm);
  dock=document.createElement('div');dock.id='rxDock';dock.hidden=true;dock.innerHTML='<div class="o" role="button" aria-label="Open voice chat"><i></i><img alt="" src="ruoxi-avatar.jpg"></div><div class="t"><b>Voice chat</b><span></span></div><button type="button" class="dm" aria-label="Mute mic">🎙</button><button type="button" class="dx" aria-label="End voice chat">✕</button>';document.body.appendChild(dock);
  dock.querySelector('.o').onclick=()=>{if(state==='speaking')interrupt();else expand();};dock.querySelector('.t').onclick=expand;
  dock.querySelector('.dm').onclick=function(){mbtn.click();this.classList.toggle('on',muted);dockSync();};dock.querySelector('.dx').onclick=close;
  orb=ov.querySelector('.orb');stEl=ov.querySelector('.st');txEl=ov.querySelector('.tx');sel=ov.querySelector('.lg');mbtn=ov.querySelector('.mu');
  sel.value=cfg.lang;
  ov.querySelector('.vx').onclick=close;orb.onclick=interrupt;
  mbtn.onclick=()=>{muted=!muted;mbtn.classList.toggle('on',muted);mbtn.textContent=muted?'Unmute mic':'Mute mic';if(muted){stopRec();if(state==='listening')setState('listening');}else if(state==='listening')listen();};
  sel.onchange=()=>{cfg.lang=sel.value;LS('tosRxVLang',cfg.lang);if(state==='listening'){stopRec();listen();}};
  const b=document.createElement('button');b.type='button';b.className='rxmic';b.id='rxMic';b.title='Voice chat';b.setAttribute('aria-label','Voice chat');b.innerHTML=MIC;b.onclick=open;
  const h=panel.querySelector('.rxh'),f=panel.querySelector('#rxFull');if(h&&f)h.insertBefore(b,f);
    panel.addEventListener('rx-close',()=>{if(state!=='off'&&!mini)minimize();});
  }
let sGen=0;
async function speakAny(t,o){o=o||{};const my=++sGen;let parts=sentences(plain(String(t)));if(cfg.lang==='hi-IN'&&window.__rxDev)parts=parts.map(p=>/[\u0900-\u097F]/.test(p)?p:window.__rxDev.conv(p));if(!parts.length)return;try{TTS&&TTS.cancel();}catch(e){}if(aud){try{aud.pause();}catch(e){}aud=null;}
  if(premium===null){try{const r=await window.__rxAPI.fn('ruoxi-tts',{action:'status'});const j=await r.json();premium=!!j.premium;}catch(e){premium=false;}}
  if(my!==sGen)return;const pre=[];const cloud=()=>premium===true&&fails<2;
  const dev=txt=>new Promise(res=>{if(!TTS){res();return;}const L=langOf(txt),u=new SpeechSynthesisUtterance(txt),vv=pick(L==='en-IN'&&cfg.lang!=='en-IN'?'en-US':L);if(vv){u.voice=vv;u.lang=vv.lang;}else u.lang=L;u.pitch=o.pitch||1.08;u.rate=o.rate||.96;u.volume=1;let d=0;const nx=()=>{if(d)return;d=1;res();};u.onend=nx;u.onerror=nx;setTimeout(nx,Math.max(3000,txt.length*(o.rate&&o.rate<.9?150:110)));try{TTS.speak(u);}catch(e){nx();}});
  if(cloud())pre[0]=clip(parts[0]);
  for(let i=0;i<parts.length;i++){if(my!==sGen)return;const txt=parts[i];
    if(cloud()){if(i+1<parts.length&&!pre[i+1])pre[i+1]=clip(parts[i+1]);
      try{const url=await(pre[i]||clip(txt));if(my!==sGen)return;await new Promise((res,rej)=>{const a=new Audio(url);aud=a;a.onended=()=>res();a.onerror=()=>rej(new Error('play'));const p=a.play();if(p&&p.catch)p.catch(rej);});fails=0;}
      catch(e){if(my!==sGen)return;fails++;await dev(txt);}}
    else await dev(txt);
    if(o.gap&&i<parts.length-1)await new Promise(r=>setTimeout(r,o.gap));}}
function pauseAny(on){try{if(aud){on?aud.pause():aud.play();}if(TTS){on?TTS.pause():TTS.resume();}}catch(e){}}
function stopSpeakAny(){sGen++;try{TTS&&TTS.cancel();}catch(e){}if(aud){try{aud.pause();}catch(e){}aud=null;}}
window.__rxVoice={open,close,state:()=>state,_handle:handle,speakAny,stopSpeakAny,pauseAny,sayText:t=>new Promise(r=>{if(state==='off'){r();return;}say(sentences(plain(String(t))).slice(0,8),r);})};
const t=setInterval(()=>{if(document.getElementById('rxp')&&window.__rxAPI){clearInterval(t);mount();}},300);
setTimeout(()=>clearInterval(t),30000);
})();
