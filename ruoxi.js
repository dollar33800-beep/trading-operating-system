/* RUOXI (若曦): floating assistant. Talks only to the "ruoxi" backend function with the signed-in user's session.
   The browser never sends a user id; the server resolves identity from the session token. Optional on-device mode uses WebLLM (WebGPU). */
(function(){
'use strict';
const SU=()=>window.__SUPA||{},CL=()=>window.__cloud;
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){}return null;};
const S={open:false,cid:null,busy:false,msgs:[],local:false,eng:null,admin:null,loaded:false};
const CMD=/(close|exit|square|band kar|bund kar|kaat|liquidate|\bopen\b.*\b(long|short|buy|sell|trade)|\b(buy|sell|long|short)\b.*\b(btc|eth|sol|bnb|xrp|doge|ada|avax|link|gold|bitcoin|ethereum)|\bsl\b|stop[ -]?loss|\btp\b|take[ -]?profit|trail|break[ -]?even|nazar|najar|watch|monitor|guard|kill ?switch|emergency|should i (hold|exit|close)|hold or (exit|close)|trade (open|kar)|review (my )?(trade|position))/i;
const artEl=o=>window.__rxArt?window.__rxArt(o):document.createElement('span');
const HJ=tk=>({'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk});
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
.rx-btn svg{display:none}
.rxh .av{position:relative}
.rxH{display:flex;align-items:center;gap:8px;margin:6px 0 4px;padding:6px 10px;border-radius:10px;font:800 13px/1.3 var(--font);color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);border-left:3px solid var(--c)}
.rxb .rxH:first-child{margin-top:0}
.rxP{margin:2px 0}.rxGap{height:6px}
.rxLi{position:relative;margin:3px 0;padding-left:16px}.rxLi:before{content:"";position:absolute;left:4px;top:.62em;width:6px;height:6px;border-radius:50%;background:#35d0ff;box-shadow:0 0 8px #35d0ff88}
.rxLn{margin:4px 0;padding:6px 9px;border-radius:9px;font-size:13px;line-height:1.45}
.rxLn.ok{background:#2fd68a1c;border:1px solid #2fd68a40}.rxLn.wn{background:#ffb04a1a;border:1px solid #ffb04a40}
.rxb b{color:#cfe3ff}.rxb.u b{color:#fff}
.chip{display:inline-block;padding:1px 7px;border-radius:999px;font:800 11px/1.5 var(--font);letter-spacing:.3px}
.chip.g{background:#2fd68a26;color:#43e8a0}.chip.r{background:#ff5d6e26;color:#ff7d8b}.chip.a{background:#ffb04a26;color:#ffc069}
.rxpos{color:#43e8a0;font-weight:700}.rxneg{color:#ff7d8b;font-weight:700}
.rxbar{display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap}
.rxbar button{border:0;border-radius:12px;padding:9px 14px;font:800 13px var(--font);cursor:pointer;color:#fff}
.rxbar .go{background:linear-gradient(135deg,#1fcf86,#17a6d6);box-shadow:0 4px 14px #1fcf8655}.rxbar .no{background:#ffffff18}
.rxbar button:disabled{opacity:.55}.rxbar .cd{font:600 11px var(--font);color:var(--mut,#8a93a8)}
.rxhero{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:18px;background:linear-gradient(135deg,#2b2f7a55,#1b8fb455);border:1px solid #ffffff14}
.rxhero .hm{position:relative;width:96px;height:108px;flex:none;border-radius:16px;overflow:hidden;background:radial-gradient(circle at 50% 40%,#3b3f9a66,#12162a)}
.rxhero .ht b{display:block;font:800 17px var(--font)}.rxhero .ht span{color:var(--mut,#8a93a8);font:600 12px var(--font)}
.rxb.a{background:linear-gradient(160deg,color-mix(in srgb,var(--bg2,#222a3a) 92%,#6f8cff),var(--bg2,#222a3a));border:1px solid #ffffff10}
@media(max-width:560px){#rxp{left:10px!important;right:10px!important;width:auto;height:min(78dvh,640px);top:auto!important;bottom:max(10px,env(safe-area-inset-bottom))!important}}
`;
let root,panel,list,input,sendBtn;
function mount(){
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('div');root.id='rx';root.innerHTML='<button class="rx-btn" aria-label="Open Ruoxi"></button><span class="rx-dot"></span>';
  root.querySelector('.rx-btn').appendChild(artEl({s:.42,tx:-65,ty:-52}));
  document.body.appendChild(root);
  panel=document.createElement('div');panel.id='rxp';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Ruoxi chat');
  panel.innerHTML=`<div class="rxh"><div class="av"></div><div><b>Ruoxi 若曦</b><small id="rxSub">Trading assistant</small></div><span class="sp"></span><button id="rxMenuB" aria-label="Menu">&#8943;</button><button id="rxMin" aria-label="Minimize">&#8211;</button></div>
  <div class="rxm" id="rxMenu"><button data-a="new">New conversation</button><button data-a="clear">Clear this conversation</button><button data-a="local">On-device mode (experimental)</button><button data-a="lab">Strategy Lab</button><button data-a="admin" style="display:none">AI provider status</button><button data-a="kill" style="display:none">Emergency stop (admin)</button></div>
  <div class="rxl" id="rxList"></div><div class="rxq" id="rxQ"></div>
  <form class="rxf" id="rxForm"><textarea id="rxIn" rows="1" placeholder="Ask Ruoxi…" maxlength="1200" aria-label="Message"></textarea><button id="rxSend" aria-label="Send">&#10148;</button></form>
  <div class="rxs">Simulated account. Trades run only after you tap Confirm. Not financial advice.</div>`;
  document.body.appendChild(panel);panel.querySelector('.av').appendChild(artEl({s:.22,tx:-65,ty:-52}));
  list=panel.querySelector('#rxList');input=panel.querySelector('#rxIn');sendBtn=panel.querySelector('#rxSend');
  panel.querySelector('#rxForm').onsubmit=e=>{e.preventDefault();send();};
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
  input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(96,input.scrollHeight)+'px';});
  panel.querySelector('#rxMin').onclick=()=>toggle(false);
  panel.querySelector('#rxMenuB').onclick=e=>{e.stopPropagation();panel.querySelector('#rxMenu').classList.toggle('on');};
  panel.addEventListener('click',e=>{if(!e.target.closest('#rxMenu')&&!e.target.closest('#rxMenuB'))panel.querySelector('#rxMenu').classList.remove('on');});
  panel.querySelector('#rxMenu').onclick=e=>{const b=e.target.closest('button');if(!b)return;panel.querySelector('#rxMenu').classList.remove('on');({new:newChat,clear:clearChat,local:toggleLocal,admin:adminStatus,kill:killMenu,lab:()=>{toggle(false);window.__rxLab&&window.__rxLab();}})[b.dataset.a]();};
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
const HC=[[/plan|⚡/i,'#9b7bff'],[/done|✅|confirmed|profit|best/i,'#2fd68a'],[/interpret|possible|💭|explanation/i,'#c9a6ff'],[/against|⚠️|risk|loss|lose|stop|emergency|🔒|no open|no .* position|📭|unavailable|❓|which|paused|stopped|⏸/i,'#ffb04a'],[/check|🧭|verdict|trade/i,'#35d0ff'],[/market|analysis|price/i,'#4ea1ff'],[/news/i,'#ff7bc2'],[/strateg|lab/i,'#27d3c3']];
const hcol=t=>{for(const[r,c]of HC)if(r.test(t))return c;return '#6f8cff';};
function inl(x){return E(x).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\bEXIT CANDIDATE\b/g,'<span class="chip r">EXIT CANDIDATE</span>').replace(/\bREVIEW\b/g,'<span class="chip a">REVIEW</span>').replace(/\bHOLD\b/g,'<span class="chip g">HOLD</span>').replace(/\b(LONG|BUY)\b/g,'<span class="chip g">$1</span>').replace(/\b(SHORT|SELL)\b/g,'<span class="chip r">$1</span>').replace(/(^|[\s(·])([+\-−]\d[\d,]*(?:\.\d+)?)(\s?(?:USDT|%|R)\b)?/g,(m,p,n,u)=>p+'<span class="'+(n[0]==='+'?'rxpos':'rxneg')+'">'+n+(u||'')+'</span>');}
function md(t){let o='';for(const ln of String(t==null?'':t).split('\n')){const h=ln.match(/^#{1,3}\s+(.*)$/);
  if(h){o+='<div class="rxH" style="--c:'+hcol(h[1])+'">'+inl(h[1])+'</div>';continue;}
  if(/^\s*[-•*]\s+/.test(ln)){o+='<div class="rxLi">'+inl(ln.replace(/^\s*[-•*]\s+/,''))+'</div>';continue;}
  if(ln.startsWith('✅')||ln.startsWith('⚠')){o+='<div class="rxLn '+(ln.startsWith('✅')?'ok':'wn')+'">'+inl(ln)+'</div>';continue;}
  if(!ln.trim()){o+='<div class="rxGap"></div>';continue;}
  o+='<div class="rxP">'+inl(ln)+'</div>';}return o;}
function addMsg(role,text,meta){const d=document.createElement('div');d.className='rxb '+(role==='user'?'u':role==='error'?'e':'a');
  if(role==='assistant'){d.innerHTML='<div class="t">'+md(text)+'</div><div class="meta"><button data-c>Copy</button>'+(meta?'<span>'+E(meta)+'</span>':'')+'</div>';d.querySelector('[data-c]').onclick=async e=>{try{await navigator.clipboard.writeText(text);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy',1200);}catch(x){}};}
  else d.textContent=text;
  list.appendChild(d);list.scrollTop=list.scrollHeight;return d;}
function typeOut(el,text){window.__rxMood&&window.__rxMood('talk');return new Promise(res0=>{const res=()=>{window.__rxMood&&window.__rxMood(/✅|Done/.test(text)?'happy':null,1800);res0();};const t=el.querySelector('.t');if(matchMedia('(prefers-reduced-motion:reduce)').matches||text.length>900){t.innerHTML=md(text);res();return;}
  let i=0;const step=Math.max(2,Math.ceil(text.length/90));const iv=setInterval(()=>{i+=step;t.innerHTML=md(text.slice(0,i));list.scrollTop=list.scrollHeight;if(i>=text.length){clearInterval(iv);res();}},18);});}
function quick(){const q=panel.querySelector('#rxQ');q.innerHTML=S.msgs.length?'':['Check my trading account','Should I hold or exit?','Put a trailing stop and watch my trade','Close my losing trades','Which strategy performs best?','Analyze BTC'].map(x=>'<button type="button">'+x+'</button>').join('');}
function typing(on){window.__rxMood&&(on?window.__rxMood('think'):window.__rxMood(null));let t=list.querySelector('.rxt');if(on&&!t){t=document.createElement('div');t.className='rxb a rxt';t.innerHTML='<i></i><i></i><i></i>';list.appendChild(t);list.scrollTop=list.scrollHeight;}else if(!on&&t)t.remove();root.classList.toggle('busy',on);}
async function token(){try{const c=CL()&&CL().sb();if(!c)return null;const{data}=await c.auth.getSession();return data&&data.session?data.session.access_token:null;}catch(e){return null;}}
async function rest(path,o){const t=await token();if(!t)return null;const r=await fetch(SU().url+'/rest/v1/'+path,{method:(o&&o.method)||'GET',headers:{apikey:SU().key,authorization:'Bearer '+t}});if(!r.ok)return null;return r.status===204?[]:r.json();}
async function loadLast(){list.innerHTML='';S.msgs=[];S.cid=null;
  const c=await rest('ai_conversations?select=id&order=updated_at.desc&limit=1');
  if(c&&c[0]){const m=await rest('ai_messages?select=role,content,meta&conversation_id=eq.'+c[0].id+'&order=id.asc&limit=40');if(m&&m.length){S.cid=c[0].id;m.forEach(x=>{S.msgs.push(x);addMsg(x.role,x.content,x.meta&&x.meta.provider&&x.meta.provider!=='local'?'via '+x.meta.provider:'');});}}
  if(!S.msgs.length)hero();addMsg('assistant','## 👋 Hi, I am Ruoxi\nI can read your AI Auto Trader account, explain your trades, check open positions, analyse crypto markets and summarise the news. I can also **manage your open trades**: close, set stop loss / take profit, add a trailing stop, open a new trade, or watch a trade and close it if the trend turns. Every action shows a plan first and runs only after you tap Confirm.');
  quick();}
function newChat(){S.cid=null;S.msgs=[];list.innerHTML='';hero();addMsg('assistant','## ✨ New conversation\nWhat would you like to check or do?');quick();}
async function clearChat(){if(S.cid)await rest('ai_conversations?id=eq.'+S.cid,{method:'DELETE'});newChat();}
async function send(){const text=input.value.trim();if(!text||S.busy)return;input.value='';input.style.height='auto';S.busy=true;sendBtn.disabled=true;
  addMsg('user',text);S.msgs.push({role:'user',content:text});quick();typing(true);
  try{
    if(S.local){const t=await localChat(text);typing(false);const el=addMsg('assistant','','on-device');await typeOut(el,t);el.querySelector('.meta [data-c]').onclick=()=>navigator.clipboard&&navigator.clipboard.writeText(t);S.msgs.push({role:'assistant',content:t});}
    else{const tk=await token();if(!tk){typing(false);addMsg('error','Please sign in to chat with Ruoxi. Your account data stays private to you.');return;}
      if(CMD.test(text)){try{const rp=await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'plan',message:text,conversation_id:S.cid})});const pj=await rp.json().catch(()=>({}));
        if(rp.status===429){typing(false);addMsg('error',pj.error||'Too many requests. Please wait a moment.');return;}
        if(rp.ok&&pj.handled){typing(false);S.cid=pj.conversation_id||S.cid;const el=addMsg('assistant','','trade control');await typeOut(el,pj.reply);S.msgs.push({role:'assistant',content:pj.reply});if(pj.proposal)attachBar(el,pj.proposal);return;}}catch(e){}}
      const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),70000);
      const r=await fetch(SU().url+'/functions/v1/ruoxi',{method:'POST',signal:ctl.signal,headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk},body:JSON.stringify({message:text,conversation_id:S.cid})});clearTimeout(tm);
      const j=await r.json().catch(()=>({}));typing(false);
      if(!r.ok){addMsg('error',j.error||('Ruoxi is unavailable right now (HTTP '+r.status+').'));return;}
      S.cid=j.conversation_id;const el=addMsg('assistant','',j.provider&&j.provider!=='local'?'via '+j.provider:'');await typeOut(el,j.reply);el.querySelector('[data-c]').onclick=async e=>{try{await navigator.clipboard.writeText(j.reply);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy',1200);}catch(x){}};S.msgs.push({role:'assistant',content:j.reply});}
  }catch(e){typing(false);addMsg('error',e&&e.name==='AbortError'?'That took too long. Please try again.':'Could not reach Ruoxi. Check your connection and try again.');}
  finally{S.busy=false;sendBtn.disabled=false;typing(false);}}
/* ---------- trade confirmation bar, hero, emergency stop ---------- */
function hero(){const d=document.createElement('div');d.className='rxhero';const m=document.createElement('div');m.className='hm';m.appendChild(artEl({s:.5,tx:0,ty:0}));d.appendChild(m);const t=document.createElement('div');t.className='ht';t.innerHTML='<b>若曦 Ruoxi</b><span>Your trading assistant</span>';d.appendChild(t);list.appendChild(d);}
function attachBar(el,pr){const bar=document.createElement('div');bar.className='rxbar';bar.innerHTML='<button class="go" type="button">'+(pr.kill?'Confirm':'Confirm &amp; run')+'</button><button class="no" type="button">Cancel</button><span class="cd"></span>';el.insertBefore(bar,el.querySelector('.meta'));list.scrollTop=list.scrollHeight;
  const go=bar.querySelector('.go'),no=bar.querySelector('.no'),cd=bar.querySelector('.cd');const end=new Date(pr.expires_at).getTime();
  const iv=setInterval(()=>{const left=Math.max(0,Math.round((end-Date.now())/1000));cd.textContent='expires in '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(!left){clearInterval(iv);bar.innerHTML='<span class="cd">Plan expired. Ask me again.</span>';}},500);
  const done=txt=>{clearInterval(iv);bar.innerHTML='<span class="cd">'+E(txt)+'</span>';};
  no.onclick=async()=>{go.disabled=no.disabled=true;const tk=await token();try{await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'cancel',id:pr.id})});}catch(e){}done('Cancelled. Nothing was changed.');};
  go.onclick=async()=>{go.disabled=no.disabled=true;go.textContent='Running…';const tk=await token();if(!tk){done('Please sign in again.');return;}
    try{const r=await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'confirm',id:pr.id})});const j=await r.json().catch(()=>({}));
      if(!r.ok){done(j.error||'Could not run this plan.');return;}done(j.changed?'Confirmed and executed.':'Nothing changed.');
      const e2=addMsg('assistant','','trade control');await typeOut(e2,j.reply);list.scrollTop=list.scrollHeight;S.msgs.push({role:'assistant',content:j.reply});
      try{window.dispatchEvent(new CustomEvent('rx-trade-done'));}catch(x){}
    }catch(e){done('Network problem. Check your open trades before retrying.');}};}
async function killMenu(){const tk=await token();if(!tk)return;try{const r=await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'status'})});const j=await r.json();input.value=j.kill?'kill switch off':'kill switch on';send();}catch(e){addMsg('error','Could not read the emergency stop status.');}}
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
async function checkAdmin(){const a=await rest('bi_admins?select=user_id');S.admin=!!(a&&a.length);panel.querySelector('[data-a=admin]').style.display=S.admin?'':'none';panel.querySelector('[data-a=kill]').style.display=S.admin?'':'none';}
async function adminStatus(){const tk=await token();if(!tk)return;typing(true);try{const r=await fetch(SU().url+'/functions/v1/ruoxi',{method:'POST',headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk},body:JSON.stringify({action:'status'})});const j=await r.json();typing(false);
  if(!r.ok){addMsg('error',j.error||'Not allowed');return;}
  const d=document.createElement('div');d.className='rxb a';d.style.maxWidth='100%';d.innerHTML='<b>AI providers</b><table class="rxst"><tr><th>Provider</th><th>Status</th><th>24h req/err</th><th>ms</th></tr>'+j.providers.map(p=>`<tr><td>${E(p.name)}</td><td>${E(p.last_status||'-')}${p.cooldown_until&&new Date(p.cooldown_until)>new Date()?' (cooldown)':''}</td><td>${p.last_24h.requests}/${p.last_24h.errors}</td><td>${p.avg_ms||'-'}</td></tr>`).join('')+'</table><div class="meta" style="margin-top:6px"><span>'+j.models.length+' models in registry: '+j.models.filter(m=>m.status==='ok').length+' ok</span></div>';list.appendChild(d);list.scrollTop=list.scrollHeight;}catch(e){typing(false);addMsg('error','Status unavailable.');}}
function boot(){if(document.getElementById('rx'))return;mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
