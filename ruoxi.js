/* RUOXI (若曦): floating assistant. Talks only to the "ruoxi" backend function with the signed-in user's session.
   The browser never sends a user id; the server resolves identity from the session token. Optional on-device mode uses WebLLM (WebGPU). */
(function(){
'use strict';
const SU=()=>window.__SUPA||{},CL=()=>window.__cloud;
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){}return null;};
const S={open:false,cid:null,busy:false,msgs:[],local:false,eng:null,admin:null,loaded:false};
const ART=`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><linearGradient id="rxH" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2f7a"/><stop offset="1" stop-color="#1b8fb4"/></linearGradient>
<linearGradient id="rxS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9dc"/><stop offset="1" stop-color="#f6cdb9"/></linearGradient>
<linearGradient id="rxC" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9f3ff"/><stop offset="1" stop-color="#bfd8f5"/></linearGradient>
<radialGradient id="rxG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7fe6ff" stop-opacity=".9"/><stop offset="1" stop-color="#7fe6ff" stop-opacity="0"/></radialGradient></defs>
<circle cx="50" cy="50" r="48" fill="url(#rxG)" opacity=".45"/>
<path d="M14 96c2-18 16-26 36-26s34 8 36 26z" fill="url(#rxC)"/><path d="M38 72l12 14 12-14" fill="none" stroke="#6fb4e8" stroke-width="2.2" stroke-linecap="round"/><circle cx="50" cy="84" r="3" fill="#35d0ff"/>
<path d="M12 56c-4-30 12-46 38-46s42 16 38 46c-2 14-8 22-12 28-1-14-4-30-4-30H28s-3 16-4 30c-4-6-10-14-12-28z" fill="url(#rxH)"/>
<rect x="42" y="64" width="16" height="12" rx="6" fill="#f6cdb9"/>
<ellipse cx="50" cy="48" rx="25" ry="27" fill="url(#rxS)"/>
<path d="M25 44c2-20 14-27 27-26 14 1 23 10 23 26-9-3-16-9-20-17-5 9-17 15-30 17z" fill="url(#rxH)"/>
<path d="M30 28c6-8 14-11 22-11" stroke="#9be7ff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>
<g class="rx-eyes"><ellipse cx="39" cy="50" rx="5.2" ry="6.4" fill="#fff"/><ellipse cx="61" cy="50" rx="5.2" ry="6.4" fill="#fff"/>
<g class="rx-pupil"><ellipse cx="39.4" cy="51" rx="3.6" ry="4.9" fill="#2a5fb8"/><ellipse cx="61.4" cy="51" rx="3.6" ry="4.9" fill="#2a5fb8"/><circle cx="39.4" cy="51.4" r="2" fill="#10204a"/><circle cx="61.4" cy="51.4" r="2" fill="#10204a"/><circle cx="40.8" cy="49.2" r="1.3" fill="#fff"/><circle cx="62.8" cy="49.2" r="1.3" fill="#fff"/></g></g>
<path d="M33 44q6-4 12 0M55 44q6-4 12 0" stroke="#2b2f7a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<ellipse cx="32" cy="60" rx="4" ry="2.4" fill="#ff9fb0" opacity=".45"/><ellipse cx="68" cy="60" rx="4" ry="2.4" fill="#ff9fb0" opacity=".45"/>
<path d="M44 64q6 5 12 0" stroke="#c4566d" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M70 26l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#fff" stroke="#8fe3ff" stroke-width="1"/></svg>`;
const CSS=`
#rx{position:fixed;z-index:850;left:0;top:0;width:72px;height:72px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;transition:transform .25s cubic-bezier(.2,.9,.3,1.2),opacity .2s}
#rx.drag{cursor:grabbing;transition:none}#rx.min{transform:scale(.55)!important}
body[data-page=reels] #rx,body[data-page=reels] #rxp{display:none}
.rx-btn{position:absolute;inset:0;border:0;padding:0;border-radius:50%;background:var(--bg2,#1d2230);box-shadow:5px 6px 14px var(--sh-d,#0006),-3px -3px 9px var(--sh-l,#fff2),0 0 0 2px #35d0ff55;overflow:hidden;cursor:inherit}
.rx-btn svg{width:100%;height:100%;display:block;animation:rxfl 4s ease-in-out infinite}@keyframes rxfl{50%{transform:translateY(-2px)}}
.rx-eyes{animation:rxbl 5s infinite;transform-origin:50px 50px}@keyframes rxbl{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
#rx.busy .rx-pupil{transform:translate(0,-2px)}
.rx-dot{position:absolute;right:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#35d98a;border:2px solid var(--bg,#111)}
#rxp{position:fixed;z-index:851;display:none;flex-direction:column;background:var(--bg,#161a24);color:var(--tx,#e8ecf5);font-family:var(--font,system-ui);border-radius:22px;box-shadow:0 18px 50px #0009,0 0 0 1px #ffffff14;overflow:hidden;width:min(390px,calc(100vw - 20px));height:min(580px,calc(100dvh - 110px))}
#rxp.on{display:flex;animation:rxin .22s ease-out}@keyframes rxin{from{opacity:0;transform:translateY(14px) scale(.97)}}
.rxh{display:flex;align-items:center;gap:10px;padding:12px 12px 10px;border-bottom:1px solid #ffffff12;background:linear-gradient(135deg,#2b2f7a33,#1b8fb433)}
.rxh .av{width:38px;height:38px;border-radius:50%;overflow:hidden;flex:none;background:var(--bg2,#222)}.rxh .av svg{width:100%;height:100%}
.rxh b{font:800 15px var(--font)}.rxh small{display:block;color:var(--mut,#8a93a8);font:500 11px var(--font)}.rxh .sp{flex:1}
.rxh button{border:0;background:#ffffff14;color:inherit;width:32px;height:32px;border-radius:50%;font:700 15px var(--font);cursor:pointer}
.rxm{position:absolute;right:10px;top:56px;z-index:3;display:none;flex-direction:column;min-width:190px;background:var(--bg2,#222a3a);border-radius:14px;box-shadow:0 10px 30px #0009;padding:6px}.rxm.on{display:flex}
.rxm button{width:auto;height:auto;border-radius:10px;text-align:left;background:none;padding:10px 12px;font:600 13px var(--font)}.rxm button:hover{background:#ffffff12}
.rxl{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}
.rxb{max-width:88%;padding:10px 12px;border-radius:16px;font:500 14px/1.5 var(--font);word-wrap:break-word;overflow-wrap:anywhere}
.rxb.u{align-self:flex-end;background:linear-gradient(135deg,#2a6df4,#1b8fb4);color:#fff;border-bottom-right-radius:5px}
.rxb.a{align-self:flex-start;background:var(--bg2,#222a3a);border-bottom-left-radius:5px}
.rxb.a .meta{display:flex;gap:10px;margin-top:6px;color:var(--mut,#8a93a8);font:600 11px var(--font)}.rxb.a .meta button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0}
.rxb.e{align-self:center;background:#ff5d5d22;color:#ff9a9a;font-size:13px}
.rxt{display:flex;gap:4px;padding:12px 14px}.rxt i{width:7px;height:7px;border-radius:50%;background:#8fb8ff;animation:rxd 1s infinite}.rxt i:nth-child(2){animation-delay:.15s}.rxt i:nth-child(3){animation-delay:.3s}@keyframes rxd{0%,60%,100%{opacity:.3;transform:none}30%{opacity:1;transform:translateY(-4px)}}
.rxq{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}.rxq button{border:0;background:#ffffff12;color:inherit;border-radius:999px;padding:7px 11px;font:600 12px var(--font);cursor:pointer}
.rxf{display:flex;gap:8px;padding:10px;border-top:1px solid #ffffff12;background:var(--bg,#161a24)}
.rxf textarea{flex:1;resize:none;border:0;border-radius:14px;padding:10px 12px;background:var(--bg2,#222a3a);color:inherit;font:500 16px/1.35 var(--font);max-height:96px;outline:0}
.rxf button{flex:none;width:42px;border:0;border-radius:14px;background:linear-gradient(135deg,#2a6df4,#1b8fb4);color:#fff;font:800 17px var(--font);cursor:pointer}.rxf button:disabled{opacity:.5}
.rxs{padding:6px 14px;font:600 11px var(--font);color:var(--mut,#8a93a8);text-align:center}
.rxst{width:100%;border-collapse:collapse;font:500 11px var(--font)}.rxst td,.rxst th{padding:5px 4px;border-bottom:1px solid #ffffff12;text-align:left}
@media(max-width:560px){#rxp{left:10px!important;right:10px!important;width:auto;height:min(78dvh,640px);top:auto!important;bottom:max(10px,env(safe-area-inset-bottom))!important}}
`;
let root,panel,list,input,sendBtn;
function mount(){
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('div');root.id='rx';root.innerHTML='<button class="rx-btn" aria-label="Open Ruoxi">'+ART+'</button><span class="rx-dot"></span>';
  document.body.appendChild(root);
  panel=document.createElement('div');panel.id='rxp';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Ruoxi chat');
  panel.innerHTML=`<div class="rxh"><div class="av">${ART}</div><div><b>Ruoxi 若曦</b><small id="rxSub">Trading assistant</small></div><span class="sp"></span><button id="rxMenuB" aria-label="Menu">&#8943;</button><button id="rxMin" aria-label="Minimize">&#8211;</button></div>
  <div class="rxm" id="rxMenu"><button data-a="new">New conversation</button><button data-a="clear">Clear this conversation</button><button data-a="local">On-device mode (experimental)</button><button data-a="lab">Strategy Lab</button><button data-a="admin" style="display:none">AI provider status</button></div>
  <div class="rxl" id="rxList"></div><div class="rxq" id="rxQ"></div>
  <form class="rxf" id="rxForm"><textarea id="rxIn" rows="1" placeholder="Ask Ruoxi…" maxlength="1200" aria-label="Message"></textarea><button id="rxSend" aria-label="Send">&#10148;</button></form>
  <div class="rxs">Simulated account data only. Not financial advice.</div>`;
  document.body.appendChild(panel);
  list=panel.querySelector('#rxList');input=panel.querySelector('#rxIn');sendBtn=panel.querySelector('#rxSend');
  panel.querySelector('#rxForm').onsubmit=e=>{e.preventDefault();send();};
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
  input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(96,input.scrollHeight)+'px';});
  panel.querySelector('#rxMin').onclick=()=>toggle(false);
  panel.querySelector('#rxMenuB').onclick=e=>{e.stopPropagation();panel.querySelector('#rxMenu').classList.toggle('on');};
  panel.addEventListener('click',e=>{if(!e.target.closest('#rxMenu')&&!e.target.closest('#rxMenuB'))panel.querySelector('#rxMenu').classList.remove('on');});
  panel.querySelector('#rxMenu').onclick=e=>{const b=e.target.closest('button');if(!b)return;panel.querySelector('#rxMenu').classList.remove('on');({new:newChat,clear:clearChat,local:toggleLocal,admin:adminStatus,lab:()=>{toggle(false);window.__rxLab&&window.__rxLab();}})[b.dataset.a]();};
  panel.querySelector('#rxQ').onclick=e=>{const b=e.target.closest('button');if(b){input.value=b.textContent;send();}};
  drag();pos();window.addEventListener('resize',()=>{pos(true);place();});
  setTimeout(()=>{try{const u=CL()&&CL().user&&CL().user();if(u)checkAdmin();}catch(e){}},2500);
}
/* ---------- drag, position memory ---------- */
function clampXY(x,y){const w=72*(root.classList.contains('min')?.55:1),m=6;return[Math.max(m,Math.min(innerWidth-72-m,x)),Math.max(m+56,Math.min(innerHeight-72-m,y))];}
function pos(keep){let p=null;try{p=JSON.parse(LS('tosRuoxiPos')||'null');}catch(e){}
  let x,y;if(p&&typeof p.fx==='number'){x=p.fx*innerWidth;y=p.fy*innerHeight;}else{x=innerWidth-72-12;y=innerHeight-72-92;}
  [x,y]=clampXY(x,y);root.style.left=x+'px';root.style.top=y+'px';}
function savePos(){const r=root.getBoundingClientRect();LS('tosRuoxiPos',JSON.stringify({fx:r.left/innerWidth,fy:r.top/innerHeight}));}
function drag(){let sx,sy,ox,oy,moved=false,id=null;
  root.addEventListener('pointerdown',e=>{id=e.pointerId;sx=e.clientX;sy=e.clientY;const r=root.getBoundingClientRect();ox=r.left;oy=r.top;moved=false;root.setPointerCapture(id);});
  root.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const dx=e.clientX-sx,dy=e.clientY-sy;if(!moved&&Math.hypot(dx,dy)<7)return;moved=true;root.classList.add('drag');const[x,y]=clampXY(ox+dx,oy+dy);root.style.left=x+'px';root.style.top=y+'px';if(S.open)place();});
  const end=e=>{if(e.pointerId!==id)return;id=null;root.classList.remove('drag');
    if(moved){const r=root.getBoundingClientRect();const x=r.left+36<innerWidth/2?8:innerWidth-72-8;root.style.left=x+'px';savePos();if(S.open)place();}
    else toggle(!S.open);};
  root.addEventListener('pointerup',end);root.addEventListener('pointercancel',e=>{id=null;root.classList.remove('drag');});
  root.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle(!S.open);}});}
function place(){if(innerWidth<=560)return;const r=root.getBoundingClientRect(),pw=Math.min(390,innerWidth-20),ph=Math.min(580,innerHeight-110);
  let left=r.left+36<innerWidth/2?r.right+10:r.left-pw-10;left=Math.max(10,Math.min(innerWidth-pw-10,left));let top=Math.max(10,Math.min(innerHeight-ph-10,r.bottom-ph));panel.style.left=left+'px';panel.style.top=top+'px';}
/* ---------- chat ---------- */
async function toggle(on){S.open=on;panel.classList.toggle('on',on);root.classList.toggle('min',false);
  if(on){place();root.querySelector('.rx-dot').style.display='none';if(!S.loaded){S.loaded=true;await loadLast();}setTimeout(()=>input.focus({preventScroll:true}),150);}}
function md(t){return E(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^[-•*] (.+)$/gm,'• $1').replace(/\n/g,'<br>');}
function addMsg(role,text,meta){const d=document.createElement('div');d.className='rxb '+(role==='user'?'u':role==='error'?'e':'a');
  if(role==='assistant'){d.innerHTML='<div class="t">'+md(text)+'</div><div class="meta"><button data-c>Copy</button>'+(meta?'<span>'+E(meta)+'</span>':'')+'</div>';d.querySelector('[data-c]').onclick=async e=>{try{await navigator.clipboard.writeText(text);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy',1200);}catch(x){}};}
  else d.textContent=text;
  list.appendChild(d);list.scrollTop=list.scrollHeight;return d;}
function typeOut(el,text){return new Promise(res=>{const t=el.querySelector('.t');if(matchMedia('(prefers-reduced-motion:reduce)').matches||text.length>900){t.innerHTML=md(text);res();return;}
  let i=0;const step=Math.max(2,Math.ceil(text.length/90));const iv=setInterval(()=>{i+=step;t.innerHTML=md(text.slice(0,i));list.scrollTop=list.scrollHeight;if(i>=text.length){clearInterval(iv);res();}},18);});}
function quick(){const q=panel.querySelector('#rxQ');q.innerHTML=S.msgs.length?'':['Check my trading account','Why did my last trades lose?','Check my open trades','Which strategy performs best?','Analyze BTC','Latest market news'].map(x=>'<button type="button">'+x+'</button>').join('');}
function typing(on){let t=list.querySelector('.rxt');if(on&&!t){t=document.createElement('div');t.className='rxb a rxt';t.innerHTML='<i></i><i></i><i></i>';list.appendChild(t);list.scrollTop=list.scrollHeight;}else if(!on&&t)t.remove();root.classList.toggle('busy',on);}
async function token(){try{const c=CL()&&CL().sb();if(!c)return null;const{data}=await c.auth.getSession();return data&&data.session?data.session.access_token:null;}catch(e){return null;}}
async function rest(path,o){const t=await token();if(!t)return null;const r=await fetch(SU().url+'/rest/v1/'+path,{method:(o&&o.method)||'GET',headers:{apikey:SU().key,authorization:'Bearer '+t}});if(!r.ok)return null;return r.status===204?[]:r.json();}
async function loadLast(){list.innerHTML='';S.msgs=[];S.cid=null;
  const c=await rest('ai_conversations?select=id&order=updated_at.desc&limit=1');
  if(c&&c[0]){const m=await rest('ai_messages?select=role,content,meta&conversation_id=eq.'+c[0].id+'&order=id.asc&limit=40');if(m&&m.length){S.cid=c[0].id;m.forEach(x=>{S.msgs.push(x);addMsg(x.role,x.content,x.meta&&x.meta.provider&&x.meta.provider!=='local'?'via '+x.meta.provider:'');});}}
  if(!S.msgs.length)addMsg('assistant','Hi, I am Ruoxi. I can read your AI Auto Trader account, explain your trades, check open positions, analyse crypto markets and summarise the news. What would you like to know?');
  quick();}
function newChat(){S.cid=null;S.msgs=[];list.innerHTML='';addMsg('assistant','New conversation started. What would you like to check?');quick();}
async function clearChat(){if(S.cid)await rest('ai_conversations?id=eq.'+S.cid,{method:'DELETE'});newChat();}
async function send(){const text=input.value.trim();if(!text||S.busy)return;input.value='';input.style.height='auto';S.busy=true;sendBtn.disabled=true;
  addMsg('user',text);S.msgs.push({role:'user',content:text});quick();typing(true);
  try{
    if(S.local){const t=await localChat(text);typing(false);const el=addMsg('assistant','','on-device');await typeOut(el,t);el.querySelector('.meta [data-c]').onclick=()=>navigator.clipboard&&navigator.clipboard.writeText(t);S.msgs.push({role:'assistant',content:t});}
    else{const tk=await token();if(!tk){typing(false);addMsg('error','Please sign in to chat with Ruoxi. Your account data stays private to you.');return;}
      const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),70000);
      const r=await fetch(SU().url+'/functions/v1/ruoxi',{method:'POST',signal:ctl.signal,headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk},body:JSON.stringify({message:text,conversation_id:S.cid})});clearTimeout(tm);
      const j=await r.json().catch(()=>({}));typing(false);
      if(!r.ok){addMsg('error',j.error||('Ruoxi is unavailable right now (HTTP '+r.status+').'));return;}
      S.cid=j.conversation_id;const el=addMsg('assistant','',j.provider&&j.provider!=='local'?'via '+j.provider:'');await typeOut(el,j.reply);el.querySelector('[data-c]').onclick=async e=>{try{await navigator.clipboard.writeText(j.reply);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy',1200);}catch(x){}};S.msgs.push({role:'assistant',content:j.reply});}
  }catch(e){typing(false);addMsg('error',e&&e.name==='AbortError'?'That took too long. Please try again.':'Could not reach Ruoxi. Check your connection and try again.');}
  finally{S.busy=false;sendBtn.disabled=false;typing(false);}}
/* ---------- on-device (WebLLM) ---------- */
async function toggleLocal(){S.local=!S.local;const sub=panel.querySelector('#rxSub');
  if(!S.local){sub.textContent='Trading assistant';addMsg('assistant','Back to the online assistant. It can use your account data.');return;}
  sub.textContent='On-device mode';addMsg('assistant','On-device mode: the model runs in your browser (needs a WebGPU phone/PC and a large one-time download). It cannot see your account data; it answers general trading questions only. Send a message to start loading it.');}
async function localChat(text){
  if(!navigator.gpu)throw new Error('This device does not support WebGPU, so on-device mode cannot run.');
  if(!S.eng){const note=addMsg('assistant','Loading the on-device model… 0%');
    const mod=await import('https://esm.run/@mlc-ai/web-llm');
    S.eng=await mod.CreateMLCEngine('Llama-3.2-1B-Instruct-q4f16_1-MLC',{initProgressCallback:p=>{note.querySelector('.t').textContent='Loading the on-device model… '+Math.round((p.progress||0)*100)+'%';}});note.remove();}
  const t0=Date.now();const hist=S.msgs.slice(-7).map(m=>({role:m.role,content:String(m.content).slice(0,500)}));
  const r=await S.eng.chat.completions.create({messages:[{role:'system',content:'You are Ruoxi, a concise trading-education assistant. You have no access to the user account or live prices. Do not invent numbers. Not financial advice.'},...hist],max_tokens:400,temperature:0.5});
  const out=r.choices[0].message.content;try{const tk=await token();if(tk)fetch(SU().url+'/functions/v1/ruoxi',{method:'POST',headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk},body:JSON.stringify({action:'log_local',ok:true,ms:Date.now()-t0,model:'Llama-3.2-1B'})});}catch(e){}return out;}
/* ---------- admin ---------- */
async function checkAdmin(){const a=await rest('bi_admins?select=user_id');S.admin=!!(a&&a.length);panel.querySelector('[data-a=admin]').style.display=S.admin?'':'none';}
async function adminStatus(){const tk=await token();if(!tk)return;typing(true);try{const r=await fetch(SU().url+'/functions/v1/ruoxi',{method:'POST',headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk},body:JSON.stringify({action:'status'})});const j=await r.json();typing(false);
  if(!r.ok){addMsg('error',j.error||'Not allowed');return;}
  const d=document.createElement('div');d.className='rxb a';d.style.maxWidth='100%';d.innerHTML='<b>AI providers</b><table class="rxst"><tr><th>Provider</th><th>Status</th><th>24h req/err</th><th>ms</th></tr>'+j.providers.map(p=>`<tr><td>${E(p.name)}</td><td>${E(p.last_status||'-')}${p.cooldown_until&&new Date(p.cooldown_until)>new Date()?' (cooldown)':''}</td><td>${p.last_24h.requests}/${p.last_24h.errors}</td><td>${p.avg_ms||'-'}</td></tr>`).join('')+'</table><div class="meta" style="margin-top:6px"><span>'+j.models.length+' models in registry: '+j.models.filter(m=>m.status==='ok').length+' ok</span></div>';list.appendChild(d);list.scrollTop=list.scrollHeight;}catch(e){typing(false);addMsg('error','Status unavailable.');}}
function boot(){if(document.getElementById('rx'))return;mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
