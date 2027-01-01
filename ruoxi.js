/* RUOXI (若曦): floating assistant. Online answers come from the "ruoxi" backend function with the signed-in user's session.
   Trade control: the manual account (Market section) is handled in the browser by ruoxi-manual.js; the AI Auto Trader account by the
   "ruoxi-trade" function. In both cases: plan first, run only after the user taps Confirm.
   The browser never sends a user id; the server resolves identity from the session token. Optional on-device mode uses WebLLM (WebGPU). */
(function(){
'use strict';
const SU=()=>window.__SUPA||{},CL=()=>window.__cloud;
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){}return null;};
const S={open:false,cid:null,busy:false,msgs:[],local:false,eng:null,admin:null,loaded:false,ask:null,size:'m',h:0,prev:'m'};
/* anything that sounds like a trade instruction goes through the plan -> Confirm path (broad on purpose; the parser decides) */
const CMD=/(close|exit|square|\bband\b|\bbund\b|kaat|liquidate|\b(open|khol|kholo|naya|enter|buy|sell|long|short)\b|trade (open|kar)|\btrade\b.{0,20}\b(kar|karo|lagao)\b|\bsl\b|stop[ -]?loss|\btp\b|take[ -]?profit|trail|break[ -]?even|nazar|najar|watch|monitor|guard|kill ?switch|emergency|hold or|should i (hold|exit|close)|review (my )?(trade|position)|\b(my|meri|mere|show|dikha\w*|batao)\b.{0,25}\b(trades?|positions?)\b|can you .{0,30}(trade|order)|kya (tum|aap).{0,30}trade|trade.{0,20}kar (sak|pa))/i;
const CMDS=/(close|exit|square|band kar|bund kar|kaat|liquidate|\bopen\b.*\b(long|short|buy|sell|trade)|\b(buy|sell|long|short)\b.*\b(btc|eth|sol|bnb|xrp|doge|ada|avax|link|gold|bitcoin|ethereum)|\bsl\b|stop[ -]?loss|\btp\b|take[ -]?profit|trail|break[ -]?even|nazar|najar|watch|monitor|guard|kill ?switch|emergency|should i (hold|exit|close)|hold or (exit|close)|trade (open|kar)|review (my )?(trade|position))/i;
const AUTO=/\b(auto ?trader|ai auto|ai (ke |ka )?trades?|ai bot|the bot|bot ke|bot ka)\b/i;
const FOLLOW=/\b(btc|eth|sol|bnb|xrp|doge|ada|avax|link|gold|bitcoin|ethereum|long|short|buy|sell|all|losing|winning|last|sab|saari|ghate)\b/i;
const HJ=tk=>({'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk});
const MX=()=>window.__rxManual;
/* ---------- avatar with a soft 3D tilt (follows the pointer / finger) ---------- */
const AV='ruoxi-avatar.jpg';
const artEl=()=>{const d=document.createElement('span');d.className='rxav3d';const i=new Image();i.src=AV;i.alt='';i.decoding='async';i.draggable=false;d.appendChild(i);return d;};
const tiltTo=(x,y)=>{const r=document.documentElement.style;r.setProperty('--rx-x',x.toFixed(3));r.setProperty('--rx-y',y.toFixed(3));};
let rxRoot;
function mood(m,ms){if(!rxRoot)return;rxRoot.classList.remove('talk','think','happy');if(m)rxRoot.classList.add(m);if(m&&ms)setTimeout(()=>rxRoot.classList.remove(m),ms);}
const BOW='<svg class="bow" viewBox="0 0 48 32"><path d="M24 16C16 4 3 2 2 12c-1 9 12 11 22 4zM24 16c8-12 21-14 22-4 1 9-12 11-22 4z" fill="#ff8fbf"/><path d="M24 16c-6 3-10 12-13 14 5 0 9-6 13-14zM24 16c6 3 10 12 13 14-5 0-9-6-13-14z" fill="#ff6fa8"/><circle cx="24" cy="16" r="4.2" fill="#ff5c9a"/><circle cx="23" cy="15" r="1.4" fill="#ffd3e6"/></svg>';
const BF='<svg class="bf" viewBox="0 0 64 48"><g fill="#ffffff99" stroke="#f08fc4" stroke-width="1.4"><path d="M32 24C26 8 8 2 4 12c-3 8 6 16 18 14-8 2-14 8-10 14 5 7 17 0 20-16z"/><path d="M32 24c6-16 24-22 28-12 3 8-6 16-18 14 8 2 14 8 10 14-5 7-17 0-20-16z"/></g><path d="M32 14v22" stroke="#d98fc0" stroke-width="1.6" stroke-linecap="round"/></svg>';
const IC={full:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/></svg>',norm:'<svg viewBox="0 0 24 24"><path d="M10 4v6H4M14 20v-6h6M10 10L4 4M14 14l6 6"/></svg>',min:'<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>',more:'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',chev:'<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',send:'<svg viewBox="0 0 24 24"><path d="M3.4 20.4l17.4-7.7a.8.8 0 000-1.4L3.4 3.6a.8.8 0 00-1.1.9L4 10.5l9 1.5-9 1.5-1.7 6a.8.8 0 001.1.9z"/></svg>'};
const CSS=`
#rx{position:fixed;z-index:850;left:0;top:0;width:72px;height:72px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;transition:transform .25s cubic-bezier(.2,.9,.3,1.2),opacity .2s}
#rx.drag{cursor:grabbing;transition:none}#rx.min{transform:scale(.55)!important}
body[data-page=reels] #rx,body[data-page=reels] #rxp{display:none}
@media(max-width:640px){body.rx-open #rx{opacity:0;pointer-events:none;transform:scale(.6)}}
#rx:before{content:"";position:absolute;inset:-4px;border-radius:50%;background:conic-gradient(from 0deg,#ff8fbf,#b79bff,#8fc3ff,#ffd0e6,#ff8fbf);animation:rxsp 7s linear infinite;filter:blur(.3px);opacity:.95}
#rx.think:before{animation-duration:1.4s}#rx.talk:before{box-shadow:0 0 0 6px #ff8fbf33,0 0 26px #ff8fbfaa}
@keyframes rxsp{to{transform:rotate(360deg)}}
.rx-btn{position:absolute;inset:0;border:0;padding:0;border-radius:50%;background:#fff;box-shadow:0 8px 22px #b07be066,0 0 0 3px #fff;overflow:hidden;cursor:inherit}
.rx-dot{position:absolute;right:1px;top:1px;width:15px;height:15px;border-radius:50%;background:#35d98a;border:2.5px solid #fff;z-index:2}
.rxav3d{position:absolute;inset:0;display:block;border-radius:50%;overflow:hidden;perspective:260px;background:#f6e6f3}
.rxav3d img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%;transform:rotateY(calc(var(--rx-x,0)*16deg)) rotateX(calc(var(--rx-y,0)*-14deg)) scale(1.03);transition:transform .12s ease-out;animation:rxfl 4.5s ease-in-out infinite;will-change:transform}
.rxav3d:after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at calc(50% + var(--rx-x,0)*26%) calc(28% + var(--rx-y,0)*20%),#ffffff66,transparent 52%);pointer-events:none}
@keyframes rxfl{50%{transform:rotateY(calc(var(--rx-x,0)*16deg)) rotateX(calc(var(--rx-y,0)*-14deg)) scale(1.03) translateY(-2%)}}
#rxp{--ink:#3b2150;--soft:#7d5f99;--pk:#ff8fbf;--lv:#b79bff;--sk:#8fc3ff;position:fixed;z-index:851;display:none;flex-direction:column;color:var(--ink);font-family:var(--font,system-ui);border-radius:28px;overflow:hidden;
 background:radial-gradient(120% 60% at 0% 0%,#ffd9ec 0%,transparent 60%),radial-gradient(90% 55% at 100% 25%,#cfdcff 0%,transparent 62%),radial-gradient(110% 60% at 20% 100%,#ecd0ff 0%,transparent 62%),linear-gradient(165deg,#ddd5ff,#f6d6ea 55%,#d3e4ff);
 box-shadow:0 22px 60px #a46ad266,0 0 0 1px #ffffffb0 inset,0 0 0 1px #ffffff55}
#rxp.full{border-radius:0;z-index:9990;box-shadow:none}
#rxp.full .rxh{margin-top:calc(16px + env(safe-area-inset-top,0px))}
#rxp.on{display:flex;animation:rxin .25s ease-out}@keyframes rxin{from{opacity:0;transform:translateY(16px) scale(.97)}}
.rxbg{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:0}
.rxbg i{position:absolute;border-radius:50%;filter:blur(26px);mix-blend-mode:soft-light;opacity:.9}
.rxbg i:nth-child(1){width:70%;height:38%;left:-15%;top:12%;background:#ff9ccd;animation:rxbl1 12s ease-in-out infinite alternate}
.rxbg i:nth-child(2){width:65%;height:40%;right:-18%;top:38%;background:#8db7ff;animation:rxbl1 15s ease-in-out infinite alternate-reverse}
.rxbg i:nth-child(3){width:60%;height:34%;left:10%;bottom:-8%;background:#c9a2ff;animation:rxbl1 18s ease-in-out infinite alternate}
@keyframes rxbl1{to{transform:translate(14%,-10%) scale(1.15)}}
.rxbg svg.bf{position:absolute;width:38px;opacity:.55;animation:rxfly 9s ease-in-out infinite;filter:drop-shadow(0 2px 4px #d77fb855)}
.rxbg svg.bf:nth-of-type(1){left:7%;top:22%}.rxbg svg.bf:nth-of-type(2){right:9%;top:46%;width:30px;animation-delay:-3s}.rxbg svg.bf:nth-of-type(3){left:60%;top:70%;width:26px;animation-delay:-6s}
@keyframes rxfly{0%,100%{transform:translate(0,0) rotate(-8deg)}50%{transform:translate(10px,-14px) rotate(10deg)}}
#rxp>*:not(.rxbg){position:relative;z-index:1}
.rxgrip{position:absolute!important;left:0;right:0;top:0;height:20px;z-index:4!important;cursor:ns-resize;touch-action:none;display:flex;justify-content:center;align-items:flex-start}
.rxgrip:before{content:"";margin-top:6px;width:44px;height:5px;border-radius:9px;background:#ffffffcc;box-shadow:0 1px 4px #a46ad244}
.rxh{display:flex;align-items:center;gap:10px;margin:16px 10px 0;padding:8px 8px 8px 10px;border-radius:999px;background:#ffffffb8;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 6px 18px #b886e040,0 0 0 1px #fff inset}
.rxh .av{position:relative;width:42px;height:42px;border-radius:50%;flex:none;box-shadow:0 0 0 2.5px #fff,0 0 0 4.5px #ffb0d3}
.rxh .av .bow{position:absolute;left:-9px;top:-10px;width:26px;transform:rotate(-20deg);z-index:2;filter:drop-shadow(0 1px 2px #c4508a66)}
.rxh .ti{min-width:0;flex:1}.rxh b{display:block;font:italic 800 17px/1.15 Georgia,'Times New Roman',serif;color:var(--ink);letter-spacing:.2px}
.rxh small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:5px;color:var(--soft);font:600 11px var(--font)}.rxh small:before{content:"";width:7px;height:7px;border-radius:50%;background:#35d98a;box-shadow:0 0 0 2px #35d98a33}
.rxh .sp{display:none}
.rxh button,.rxside{border:0;background:#fff;color:#ff5c9a;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;cursor:pointer;box-shadow:0 3px 9px #c48ae640;padding:0}
.rxh button svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.rxh button:active{transform:scale(.92)}
.rxside:active{transform:translateY(-50%) scale(.92)}
.rxside{position:absolute!important;left:0;top:50%;transform:translateY(-50%);width:22px;height:70px;border-radius:0 16px 16px 0;z-index:5!important;background:#ffffffd9;box-shadow:3px 4px 12px #b07be04d}
.rxside svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.rxm{position:absolute!important;right:12px;top:68px;z-index:6!important;display:none;flex-direction:column;min-width:220px;background:#fffffff2;backdrop-filter:blur(14px);border-radius:18px;box-shadow:0 14px 36px #a46ad25c;padding:6px}.rxm.on{display:flex}
.rxm button{width:auto!important;height:auto!important;border-radius:12px!important;text-align:left;background:none!important;box-shadow:none!important;display:block!important;padding:10px 12px;font:600 13px var(--font);color:var(--ink)!important}.rxm button:hover{background:#ffe3f0!important}.rxm hr{border:0;border-top:1px solid #ecd6f5;margin:4px 6px}
.rxl{flex:1;overflow-y:auto;padding:14px 14px 8px 18px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#e7a8d0 transparent}
.rxb{max-width:90%;padding:10px 13px;border-radius:20px;font:500 14.5px/1.55 var(--font);word-wrap:break-word;overflow-wrap:anywhere;animation:rxpop .22s ease-out}@keyframes rxpop{from{opacity:0;transform:translateY(6px) scale(.98)}}
.rxb.u{align-self:flex-end;background:linear-gradient(135deg,#ffcfe2,#ffa9cc);color:#4a1634;border-bottom-right-radius:6px;box-shadow:0 5px 14px #ff8fbf55;border:1px solid #ffffffa6}
.rxb.a{align-self:flex-start;background:#ffffffd1;color:var(--ink);border-bottom-left-radius:6px;box-shadow:0 5px 16px #b07be038;border:1px solid #fff}
.rxb.a .meta{display:flex;gap:10px;margin-top:6px;color:var(--soft);font:600 11px var(--font)}.rxb.a .meta button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0}
.rxb.e{align-self:center;background:#fff;color:#c0264b;font-size:13px;border:1px solid #ffc2d2}
.rxt{display:flex;gap:4px;padding:12px 14px}.rxt i{width:8px;height:8px;border-radius:50%;background:linear-gradient(135deg,#ff8fbf,#b79bff);animation:rxd 1s infinite}.rxt i:nth-child(2){animation-delay:.15s}.rxt i:nth-child(3){animation-delay:.3s}@keyframes rxd{0%,60%,100%{opacity:.35;transform:none}30%{opacity:1;transform:translateY(-4px)}}
.rxq{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px 18px}.rxq button,.rxchips button{border:1px solid #ffffffd0;background:#ffffffb8;color:#c23b82;border-radius:999px;padding:7px 12px;font:700 12px var(--font);cursor:pointer;box-shadow:0 3px 9px #c48ae62e}.rxq button:active,.rxchips button:active{transform:scale(.95)}
.rxchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.rxf{display:flex;align-items:flex-end;gap:8px;margin:2px 10px 6px;padding:6px 6px 6px 14px;border-radius:26px;background:#ffffffeb;box-shadow:0 6px 20px #b07be045,0 0 0 1px #fff inset}
.rxf textarea{flex:1;resize:none;border:0;padding:9px 0;background:transparent;color:var(--ink);font:500 16px/1.35 var(--font);max-height:110px;outline:0}.rxf textarea::placeholder{color:#b79ac9}
.rxf button{flex:none;width:42px;height:42px;border:0;border-radius:50%;background:linear-gradient(135deg,#ff7aa8,#ff4f84);color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 5px 14px #ff4f8466}.rxf button svg{width:19px;height:19px;fill:#fff;margin-left:2px}.rxf button:disabled{opacity:.5}.rxf button:active{transform:scale(.92)}
.rxst{width:100%;border-collapse:collapse;font:500 11px var(--font)}.rxst td,.rxst th{padding:5px 4px;border-bottom:1px solid #ecd6f5;text-align:left}
.rxH{display:flex;align-items:center;gap:8px;margin:8px 0 5px;padding:6px 11px;border-radius:12px;font:italic 800 14px/1.3 Georgia,'Times New Roman',serif;color:var(--c);background:color-mix(in srgb,var(--c) 12%,#fff);border-left:3.5px solid var(--c);letter-spacing:.15px}
.rxb .rxH:first-child{margin-top:0}
.rxP{margin:2px 0}.rxGap{height:6px}
.rxLi{position:relative;margin:3px 0;padding-left:17px}.rxLi:before{content:"";position:absolute;left:4px;top:.6em;width:7px;height:7px;border-radius:50%;background:linear-gradient(135deg,#ff8fbf,#b79bff);box-shadow:0 0 6px #ff8fbf88}
.rxLn{margin:5px 0;padding:7px 10px;border-radius:12px;font-size:13.5px;line-height:1.45}
.rxLn.ok{background:#34d6a01f;border:1px solid #1ea87a45}.rxLn.wn{background:#ffb04a24;border:1px solid #e08a1e55}
.rxb b{color:#7a2f9e}.rxb.u b{color:#4a1634}
.chip{display:inline-block;padding:1px 8px;border-radius:999px;font:800 11px/1.55 var(--font);letter-spacing:.3px}
.chip.g{background:#2fd68a2b;color:#0b8a5a}.chip.r{background:#ff5d6e26;color:#c2243f}.chip.a{background:#ffb04a30;color:#a85d00}
.rxpos{color:#0b9a62;font-weight:800}.rxneg{color:#d12a4b;font-weight:800}
.rxlk{color:#7c4dff;font-weight:800;text-decoration:underline;word-break:break-word}
.rxbar{display:flex;align-items:center;gap:8px;margin-top:11px;flex-wrap:wrap}
.rxbar button{border:0;border-radius:14px;padding:10px 16px;font:800 13px var(--font);cursor:pointer;color:#fff}
.rxbar .go{background:linear-gradient(135deg,#2fd9a0,#2fb5e8);box-shadow:0 5px 16px #2fd9a066}.rxbar .no{background:#fff;color:#c23b82;box-shadow:0 3px 10px #c48ae62e}
.rxbar button:disabled{opacity:.55}.rxbar .cd{font:600 11px var(--font);color:var(--soft)}
.rxhero{display:flex;align-items:center;gap:14px;padding:12px;border-radius:22px;background:#ffffffb0;border:1px solid #fff;box-shadow:0 6px 18px #b07be033}
.rxhero .hm{position:relative;width:84px;height:84px;flex:none;border-radius:50%;box-shadow:0 0 0 3px #fff,0 0 0 6px #ffb0d3,0 8px 20px #ff8fbf66}
.rxhero .ht b{display:block;font:italic 800 19px Georgia,'Times New Roman',serif;color:var(--ink)}.rxhero .ht span{color:var(--soft);font:600 12px var(--font)}
.rxbg~.rxl{overscroll-behavior:contain}
@media(max-width:640px){.rxside{width:20px}}
`;
let root,panel,list,input,sendBtn;
function mount(){
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  root=rxRoot=document.createElement('div');root.id='rx';root.innerHTML='<button class="rx-btn" aria-label="Open Ruoxi"></button><span class="rx-dot"></span>';
  root.querySelector('.rx-btn').appendChild(artEl());
  document.body.appendChild(root);
  panel=document.createElement('div');panel.id='rxp';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Ruoxi chat');
  panel.innerHTML=`<div class="rxbg"><i></i><i></i><i></i>${BF}${BF}${BF}</div>
  <div class="rxgrip" id="rxGrip" title="Drag to resize"></div>
  <button class="rxside" id="rxSide" aria-label="Open full screen" title="Full screen">${IC.chev}</button>
  <div class="rxh"><div class="av">${BOW}</div><div class="ti"><b>Ruoxi 若曦</b><small id="rxSub">Online</small></div><span class="sp"></span><button id="rxFull" aria-label="Full screen" title="Full screen">${IC.full}</button><button id="rxMin" aria-label="Minimize" title="Minimize">${IC.min}</button><button id="rxMenuB" aria-label="Menu">${IC.more}</button></div>
  <div class="rxm" id="rxMenu"><button data-a="new">New conversation</button><button data-a="clear">Clear this conversation</button><hr><button data-a="sz-s">Small window</button><button data-a="sz-m">Normal window</button><button data-a="sz-f">Full screen</button><hr><button data-a="local">On-device mode (experimental)</button><button data-a="lab">Strategy Lab</button><button data-a="mem">Memory</button><button data-a="admin" style="display:none">AI provider status</button><button data-a="kill" style="display:none">Emergency stop (admin)</button></div>
  <div class="rxl" id="rxList"></div><div class="rxq" id="rxQ"></div>
  <form class="rxf" id="rxForm"><textarea id="rxIn" rows="1" placeholder="Message Ruoxi…" maxlength="1200" aria-label="Message"></textarea><button id="rxSend" aria-label="Send">${IC.send}</button></form>`;
  document.body.appendChild(panel);panel.querySelector('.av').appendChild(artEl());
  list=panel.querySelector('#rxList');input=panel.querySelector('#rxIn');sendBtn=panel.querySelector('#rxSend');
  try{const z=JSON.parse(LS('tosRuoxiSize')||'null');if(z&&['s','m','c'].includes(z.size)){S.size=z.size;S.h=z.h||0;}}catch(e){}
  panel.querySelector('#rxForm').onsubmit=e=>{e.preventDefault();send();};
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
  input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(110,input.scrollHeight)+'px';});
  input.addEventListener('focus',()=>setTimeout(()=>{fit();list.scrollTop=list.scrollHeight;},320));
  panel.querySelector('#rxMin').onclick=()=>toggle(false);
  panel.querySelector('#rxFull').onclick=panel.querySelector('#rxSide').onclick=()=>setSize(S.size==='f'?S.prev:'f');
  panel.querySelector('#rxMenuB').onclick=e=>{e.stopPropagation();panel.querySelector('#rxMenu').classList.toggle('on');};
  panel.addEventListener('click',e=>{if(!e.target.closest('#rxMenu')&&!e.target.closest('#rxMenuB'))panel.querySelector('#rxMenu').classList.remove('on');});
  panel.querySelector('#rxMenu').onclick=e=>{const b=e.target.closest('button');if(!b)return;panel.querySelector('#rxMenu').classList.remove('on');const a=b.dataset.a;
    if(a.startsWith('sz-'))return setSize(a.slice(3));({new:newChat,clear:clearChat,local:toggleLocal,admin:adminStatus,kill:killMenu,lab:()=>{toggle(false);window.__rxLab&&window.__rxLab();},mem:()=>{window.__rxMemory&&window.__rxMemory();}})[a]();};
  const qs=e=>{const b=e.target.closest('button');if(b){input.value=b.textContent;send();}};
  panel.querySelector('#rxQ').onclick=qs;list.addEventListener('click',e=>{if(e.target.closest('.rxchips'))qs(e);});
  drag();grip();pos();
  window.addEventListener('resize',()=>{pos(true);fit();});
  if(window.visualViewport){visualViewport.addEventListener('resize',fit);visualViewport.addEventListener('scroll',fit);}
  const tl=e=>{const t=e.touches?e.touches[0]:e;tiltTo(Math.max(-1,Math.min(1,(t.clientX/innerWidth-.5)*2)),Math.max(-1,Math.min(1,(t.clientY/innerHeight-.5)*2)));};
  addEventListener('pointermove',tl,{passive:true});addEventListener('touchmove',tl,{passive:true});
  setTimeout(()=>{try{const u=CL()&&CL().user&&CL().user();if(u)checkAdmin();}catch(e){}},2500);
}
/* ---------- window size: small / normal / full screen / drag to any height ---------- */
function setSize(z){if(z==='f'&&S.size!=='f')S.prev=S.size==='f'?'m':S.size;S.size=z;if(z!=='f'){S.prev=z;if(z!=='c')S.h=0;LS('tosRuoxiSize',JSON.stringify({size:z==='f'?S.prev:z,h:S.h}));}fit();}
function fit(){if(!panel||!S.open)return;
  const vv=window.visualViewport,W=innerWidth,VH=vv?vv.height:innerHeight,T=vv?vv.offsetTop:0,mob=W<=640,full=S.size==='f';
  panel.classList.toggle('full',full);document.body.classList.toggle('rx-open',S.open);
  const fb=panel.querySelector('#rxFull'),sd=panel.querySelector('#rxSide');
  fb.innerHTML=full?IC.norm:IC.full;fb.title=sd.title=full?'Back to normal size':'Full screen';sd.innerHTML=full?IC.chev.replace('M9 6l6 6-6 6','M15 6l-6 6 6 6'):IC.chev;
  let l,t,w,h;
  if(full){l=0;t=T;w=W;h=VH;}
  else if(mob){w=W-20;l=10;h=S.size==='c'&&S.h?S.h:(S.size==='s'?.46*VH:Math.min(.74*VH,660));h=Math.round(Math.max(270,Math.min(h,VH-16)));t=T+VH-h-10;}
  else{w=S.size==='s'?320:400;w=Math.min(w,W-20);h=S.size==='c'&&S.h?S.h:(S.size==='s'?400:Math.min(600,VH-110));h=Math.round(Math.max(300,Math.min(h,VH-20)));
    const r=root.getBoundingClientRect();l=r.left+36<W/2?r.right+10:r.left-w-10;l=Math.max(10,Math.min(W-w-10,l));t=T+Math.max(10,Math.min(VH-h-10,r.bottom-h));}
  Object.assign(panel.style,{left:l+'px',top:t+'px',width:w+'px',height:h+'px',right:'auto',bottom:'auto'});
  try{document.body.style.overflow=full?'hidden':'';}catch(e){}}
function grip(){const g=panel.querySelector('#rxGrip');let sy,sh,id=null;
  g.addEventListener('pointerdown',e=>{id=e.pointerId;sy=e.clientY;sh=panel.getBoundingClientRect().height;g.setPointerCapture(id);e.preventDefault();});
  g.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const vv=window.visualViewport,VH=vv?vv.height:innerHeight;
    let h=sh+(sy-e.clientY);h=Math.max(260,Math.min(h,VH-8));S.size='c';S.h=Math.round(h);fit();});
  const end=e=>{if(e.pointerId!==id)return;id=null;const vv=window.visualViewport,VH=vv?vv.height:innerHeight;
    if(S.h>VH*.9){S.prev='m';S.size='f';}else LS('tosRuoxiSize',JSON.stringify({size:'c',h:S.h}));fit();};
  g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);}
/* ---------- drag, position memory ---------- */
function clampXY(x,y){const m=6;return[Math.max(m,Math.min(innerWidth-72-m,x)),Math.max(m+56,Math.min(innerHeight-72-m,y))];}
function pos(keep){let p=null;try{p=JSON.parse(LS('tosRuoxiPos')||'null');}catch(e){}
  let x,y;if(p&&typeof p.fx==='number'){x=p.fx*innerWidth;y=p.fy*innerHeight;}else{x=innerWidth-72-12;y=innerHeight-72-92;}
  [x,y]=clampXY(x,y);root.style.left=x+'px';root.style.top=y+'px';}
function savePos(){const r=root.getBoundingClientRect();LS('tosRuoxiPos',JSON.stringify({fx:r.left/innerWidth,fy:r.top/innerHeight}));}
function drag(){let sx,sy,ox,oy,moved=false,id=null;
  root.addEventListener('pointerdown',e=>{id=e.pointerId;sx=e.clientX;sy=e.clientY;const r=root.getBoundingClientRect();ox=r.left;oy=r.top;moved=false;root.setPointerCapture(id);});
  root.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const dx=e.clientX-sx,dy=e.clientY-sy;if(!moved&&Math.hypot(dx,dy)<7)return;moved=true;root.classList.add('drag');const[x,y]=clampXY(ox+dx,oy+dy);root.style.left=x+'px';root.style.top=y+'px';if(S.open)fit();});
  const end=e=>{if(e.pointerId!==id)return;id=null;root.classList.remove('drag');
    if(moved){const r=root.getBoundingClientRect();const x=r.left+36<innerWidth/2?8:innerWidth-72-8;root.style.left=x+'px';savePos();if(S.open)fit();}
    else toggle(!S.open);};
  root.addEventListener('pointerup',end);root.addEventListener('pointercancel',e=>{id=null;root.classList.remove('drag');});
  root.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle(!S.open);}});}
/* ---------- chat ---------- */
async function toggle(on){S.open=on;if(!on){try{panel.dispatchEvent(new Event('rx-close'));}catch(e){}}panel.classList.toggle('on',on);root.classList.toggle('min',false);document.body.classList.toggle('rx-open',on);
  if(on){fit();root.querySelector('.rx-dot').style.display='none';if(!S.loaded){S.loaded=true;await loadLast();}setTimeout(()=>{if(S.size!=='f'||matchMedia('(pointer:fine)').matches)input.focus({preventScroll:true});},180);}
  else{try{document.body.style.overflow='';}catch(e){}}}
const HC=[[/plan|⚡/i,'#7c4dff'],[/done|✅|confirmed|profit|best|yes, i can/i,'#0f9d6a'],[/interpret|possible|💭|explanation/i,'#a05ce6'],[/against|⚠️|risk|loss|lose|stop|emergency|🔒|no open|no .* position|📭|unavailable|❓|which|paused|stopped|⏸|cannot|expired|⌛/i,'#d9770a'],[/check|🧭|verdict|trade|📋/i,'#0a8fb8'],[/market|analysis|price/i,'#2f6fe0'],[/news/i,'#d6338a'],[/strateg|lab/i,'#0e9c94']];
const hcol=t=>{for(const[r,c]of HC)if(r.test(t))return c;return '#6b5be6';};
function inl(x){return E(x).replace(/\[([^\]]{1,160})\]\((https?:\/\/[^\s)]+)\)/g,'<a class="rxlk" href="$2" target="_blank" rel="noopener noreferrer">$1 ↗</a>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\bEXIT CANDIDATE\b/g,'<span class="chip r">EXIT CANDIDATE</span>').replace(/\bREVIEW\b/g,'<span class="chip a">REVIEW</span>').replace(/\bHOLD\b/g,'<span class="chip g">HOLD</span>').replace(/\b(LONG|BUY)\b/g,'<span class="chip g">$1</span>').replace(/\b(SHORT|SELL)\b/g,'<span class="chip r">$1</span>').replace(/(^|[\s(·])([+\-−]\d[\d,]*(?:\.\d+)?)(\s?(?:USDT|%|R)\b)?/g,(m,p,n,u)=>p+'<span class="'+(n[0]==='+'?'rxpos':'rxneg')+'">'+n+(u||'')+'</span>');}
const titleCase=t=>t.toLowerCase().replace(/(^|\s)([a-z])/g,(m,a,b)=>a+b.toUpperCase());
function md(t){let o='';for(const ln of String(t==null?'':t).split('\n')){const tr=ln.trim();let h=ln.match(/^#{1,3}\s+(.*)$/);
  if(!h&&/^[A-Z][A-Z0-9 &\/'’\-]{3,38}:?$/.test(tr)&&/[A-Z]{3}/.test(tr))h=[0,titleCase(tr.replace(/:$/,''))];      /* CONFIRMED FACTS */
  if(!h){const bh=tr.match(/^\*\*([^*]{3,40})\*\*:?$/);if(bh)h=[0,bh[1]];}
  if(h){o+='<div class="rxH" style="--c:'+hcol(h[1])+'">'+inl(h[1])+'</div>';continue;}
  if(/^\s*[-•*]\s+/.test(ln)){o+='<div class="rxLi">'+inl(ln.replace(/^\s*[-•*]\s+/,''))+'</div>';continue;}
  if(ln.startsWith('✅')||ln.startsWith('⚠')){o+='<div class="rxLn '+(ln.startsWith('✅')?'ok':'wn')+'">'+inl(ln)+'</div>';continue;}
  if(!ln.trim()){o+='<div class="rxGap"></div>';continue;}
  o+='<div class="rxP">'+inl(ln)+'</div>';}return o;}
function addMsg(role,text,meta){const d=document.createElement('div');d.className='rxb '+(role==='user'?'u':role==='error'?'e':'a');
  if(role==='assistant'){d.innerHTML='<div class="t">'+md(text)+'</div><div class="meta"><button data-c>Copy</button>'+(meta?'<span>'+E(meta)+'</span>':'')+'</div>';d.querySelector('[data-c]').onclick=async e=>{try{await navigator.clipboard.writeText(d.dataset.raw||text);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy',1200);}catch(x){}};}
  else d.textContent=text;
  list.appendChild(d);list.scrollTop=list.scrollHeight;return d;}
function typeOut(el,text){el.dataset.raw=text;mood('talk');return new Promise(res0=>{const res=()=>{mood(/✅|Done/.test(text)?'happy':null);if(/✅|Done/.test(text))setTimeout(()=>mood(null),1800);res0();};const t=el.querySelector('.t');if(S.voice||matchMedia('(prefers-reduced-motion:reduce)').matches||text.length>900){t.innerHTML=md(text);res();return;}
  let i=0;const step=Math.max(2,Math.ceil(text.length/90));const iv=setInterval(()=>{i+=step;t.innerHTML=md(text.slice(0,i));list.scrollTop=list.scrollHeight;if(i>=text.length){clearInterval(iv);res();}},18);});}
function quick(){const q=panel.querySelector('#rxQ');q.innerHTML=S.msgs.length?'':['Open a trade','Close my losing trades','Trailing stop + watch my trade','Should I hold or exit?','Show my open trades','Analyze BTC'].map(x=>'<button type="button">'+x+'</button>').join('');}
function typing(on){on?mood('think'):mood(null);let t=list.querySelector('.rxt');if(on&&!t){t=document.createElement('div');t.className='rxb a rxt';t.innerHTML='<i></i><i></i><i></i>';list.appendChild(t);list.scrollTop=list.scrollHeight;}else if(!on&&t)t.remove();root.classList.toggle('busy',on);}
async function token(){try{const c=CL()&&CL().sb();if(!c)return null;const{data}=await c.auth.getSession();return data&&data.session?data.session.access_token:null;}catch(e){return null;}}
async function rest(path,o){const t=await token();if(!t)return null;const r=await fetch(SU().url+'/rest/v1/'+path,{method:(o&&o.method)||'GET',headers:{apikey:SU().key,authorization:'Bearer '+t}});if(!r.ok)return null;return r.status===204?[]:r.json();}
const GREET='## 👋 Hi, I am Ruoxi\nI can **open, close and manage your trades** in the Market section: stop loss, take profit, a trailing stop, and a watch rule that closes a trade if the trend turns. I can also read your AI Auto Trader, analyse crypto and summarise the news.\n\nEvery action shows a plan first and runs only after you tap **Confirm**.';
async function loadLast(){list.innerHTML='';S.msgs=[];S.cid=null;S.ask=null;
  const c=await rest('ai_conversations?select=id&order=updated_at.desc&limit=1');
  if(c&&c[0]){const m=await rest('ai_messages?select=role,content,meta&conversation_id=eq.'+c[0].id+'&order=id.asc&limit=40');if(m&&m.length){S.cid=c[0].id;m.forEach(x=>{S.msgs.push(x);addMsg(x.role,x.content,x.meta&&x.meta.provider&&x.meta.provider!=='local'?'via '+x.meta.provider:'');});}}
  if(!S.msgs.length){hero();addMsg('assistant',GREET);}
  quick();}
function newChat(){S.cid=null;S.msgs=[];S.ask=null;list.innerHTML='';hero();addMsg('assistant','## ✨ New conversation\nWhat would you like to check or do?');quick();}
async function clearChat(){if(S.cid)await rest('ai_conversations?id=eq.'+S.cid,{method:'DELETE'});newChat();}
function addChips(el,chips){const c=document.createElement('div');c.className='rxchips';c.innerHTML=chips.map(x=>'<button type="button">'+E(x)+'</button>').join('');el.insertBefore(c,el.querySelector('.meta'));list.scrollTop=list.scrollHeight;}
async function reply(r,meta){typing(false);const el=addMsg('assistant','',meta);await typeOut(el,r.reply);S.msgs.push({role:'assistant',content:r.reply});
  if(r.chips)addChips(el,r.chips);if(r.plan)attachBar(el,{local:r.plan});S.ask=r.ask||null;return el;}

/* ---------- understanding: mis-heard names, yes/no for trades, news reading ---------- */
const NAMEV=/\b(ruoxi|ruo ?xi|buoxi|boxi|bu ?oxi|roxy|roxie|roxi|ruoshi|ruoxy|ruxi|rooxi|luoxi|ruochi|rui ?xi|ruo ?si|ruoksi|ruoxie|rochi|rushi)\b|रुओक्सी|रूओक्सी|रोक्सी|रुओशी|रूओशी|बुओक्सी|रुओ सी|रूशी/gi;
function fixName(t){let s=String(t||'').trim();const N=NAMEV.source;
  s=s.replace(new RegExp('^\\s*(?:hey|hi|hello|ok|okay|arre|are|oye)?[\\s,]*(?:'+N+')[\\s,:!.\\-]*','i'),'').replace(new RegExp('[\\s,]*(?:'+N+')[\\s,!.]*$','i'),'');
  s=s.replace(NAMEV,'Ruoxi').trim();return s||String(t||'').trim();}
const TRADEGUARD=/\\b(long|short|buy|sell|sl|tp|stop ?loss|take ?profit|btc|eth|sol|xrp|bnb|doge|gold|usdt)\\b|\\d/i;
const YESW=new Set(['ok','okay','yes','yeah','yep','yup','sure','haan','han','haa','ha','haanji','hanji','ji','theek','thik','sahi','bilkul','kar','karo','kardo','de','dedo','le','lo','lelo','lijiye','chalo','chalao','chala','chalu','confirm','confirmed','go','ahead','proceed','execute','do','it','place','done','trade','kijiye','kijie','हाँ','हां','जी','ठीक','कर','करो','दो','ले','लो','लीजिए','चलो','बिल्कुल','हा','はい','お願いします','実行して','是','好','好的','确认','执行','对']);
const NOW=new Set(['no','nope','nahi','nhi','nahin','na','mat','cancel','ruko','ruk','rehne','rehne','abort','dont',"don't",'नहीं','नही','मत','रुको','रद्द','रहने','いいえ','やめて','やめ','不','不要','取消']);
function yn(t){const s=String(t||'').toLowerCase().replace(/[.,!?।'’"]/g,' ').replace(/\\s+/g,' ').trim();const w=s.split(' ').filter(Boolean);if(!w.length||w.length>8)return null;
  if(w.some(x=>NOW.has(x))||/^(い|不)/.test(s)&&NOW.has(w[0]))return 'no';if(TRADEGUARD.test(s))return null;
  return w.some(x=>YESW.has(x))&&w.filter(x=>YESW.has(x)).length>=Math.ceil(w.length/2)?'yes':null;}
function pendBar(){const bs=[...list.querySelectorAll('.rxbar')];const b=bs[bs.length-1];return b&&b.querySelector('.go:not(:disabled)')?b:null;}
const NEWSW='(news|khabar|khabr|khabren|samachar|article|headline|न्यू[जस]|न्यु[जस]|न्यूज|खबर|ख़बर|ख़बरें|समाचार|ニュース|新闻|新聞)';
const READV='(pad|padh|padho|read|explain|samjha|samjhao|sunao|suna|detail|poori|puri|full|complete|summar|batao|bata do|bataiye|tell me|बताओ|बता|बताइए|पढ|पद\\s*(के|कर|कि|को)|पड़|सुना|समझा|सार|解説|読|讲|读|教えて|说说)';
const POSTW='(post|posts|tweet|tweets|social|पोस्ट|ट्वीट|सोशल|ツイート|投稿|帖子|推文)';
const NEWSREAD=new RegExp(NEWSW+'.{0,60}'+READV+'|'+READV+'.{0,60}'+NEWSW,'i');
const POSTREAD=new RegExp(POSTW+'.{0,60}'+READV+'|'+READV+'.{0,60}'+POSTW,'i');
const TOPICMAP=[[/गोल्ड|सोना|सोने|gold|sona/i,'gold'],[/बिटकॉइन|बिटकोइन|bitcoin|btc/i,'bitcoin'],[/इथेरियम|एथेरियम|ethereum|eth\b/i,'ethereum'],[/क्रिप्टो|crypto/i,'crypto'],[/डॉलर|दोलर|dollar|usd/i,'dollar'],[/तेल|क्रूड|oil|crude/i,'oil'],[/फेड|fed\b|ब्याज|interest/i,'fed rates'],[/शेयर|स्टॉक|stock/i,'stocks'],[/चांदी|चाँदी|silver/i,'silver'],[/सोलाना|solana/i,'solana'],[/ट्रंप|ट्रम्प|trump/i,'trump'],[/महंगाई|inflation/i,'inflation'],[/चीन|china/i,'china'],[/भारत|india/i,'india']];
function topicWords(t){const o=[];for(const [r,w] of TOPICMAP)if(r.test(t))o.push(w);return o.join(' ');}
window.__rxIntent={NEWSW:new RegExp(NEWSW,'i'),NEWSREAD,POSTREAD,topicWords};
const AIN={openrouter:'OpenAI GPT',kilo:'Kilo free gateway',ovh:'OVHcloud',pollinations:'Pollinations',horde:'AI Horde',local:'data-only'};
function aiName(a){if(!a||!a.model)return 'AI';const m=String(a.model).split('/').pop().replace(/:free$/,'').replace(/^gpt-/i,'GPT-').replace(/-mini$/i,' mini');return a.provider==='openrouter'?m:m+' ('+(AIN[a.provider]||a.provider)+')';}
async function send(){let text=fixName(input.value.trim());if(!text||S.busy)return;input.value='';input.style.height='auto';S.busy=true;sendBtn.disabled=true;
  addMsg('user',text);S.msgs.push({role:'user',content:text});quick();typing(true);
  try{
    /* spoken or typed yes / no for a waiting trade plan: no button needed */
    const pb=pendBar();if(pb){const a=yn(text);
      if(a==='yes'){typing(false);const n0=S.msgs.length;await pb.querySelector('.go').onclick();if(S.msgs.length===n0){const m='✅ Done. Maine trade le liya.';const e=addMsg('assistant','','trade');await typeOut(e,m);S.msgs.push({role:'assistant',content:m});}return;}
      if(a==='no'){typing(false);await pb.querySelector('.no').onclick();const m='Theek hai, cancel kar diya. Koi trade nahi liya.';const e=addMsg('assistant','','trade');await typeOut(e,m);S.msgs.push({role:'assistant',content:m});return;}
      if(text.split(/\s+/).length<=2&&!TRADEGUARD.test(text)&&!/(captain|कैप्टन)/i.test(text)){typing(false);const m='Kya main ye trade le loon? Bas "haan" ya "nahi" bolo.';const e=addMsg('assistant','','trade');await typeOut(e,m);S.msgs.push({role:'assistant',content:m});return;}}
    /* read a full news article and explain it */
    if(NEWSREAD.test(text)&&!/(buy|sell|long|short)\b/i.test(text)){const tk1=await token();if(!tk1){typing(false);addMsg('error','Please sign in to chat with Ruoxi.');return;}
      const S2=window.__rxSite,hint=S2&&S2.lastUrl&&Date.now()-S2.lastUrlAt<240000&&/\b(this|is|iss|isse|isko|ise|yeh|ye|uski|uska|us|woh|wo|first|pehli|ye wali|इस|यह|ये|इसे)\b/i.test(text)?S2.lastUrl:'';
      const rr=await fetch(SU().url+'/functions/v1/ruoxi-read',{method:'POST',headers:HJ(tk1),body:JSON.stringify({query:text+(topicWords(text)?' '+topicWords(text):''),url:hint,mode:'explain'})});const rj=await rr.json().catch(()=>({}));typing(false);
      if(!rr.ok||!rj.explanation){const m=(rj.error||'News padh nahi payi.')+(rj.url?'\n\n[Original link]('+rj.url+')':'');const e=addMsg('assistant','','news');await typeOut(e,m);S.msgs.push({role:'assistant',content:m});return;}
      if(rj.provider)S.lastAI={provider:rj.provider,model:rj.model};
      const out=rj.explanation+(rj.partial?'\n\n(Is site ne poora article nahi dikhaya, isliye sirf headline aur summary ke hisab se bataya.)':'')+'\n\nSource: ['+(rj.title||rj.source).slice(0,90)+']('+rj.url+')';
      const e=addMsg('assistant','','news · '+aiName({provider:rj.provider,model:rj.model}));await typeOut(e,out);S.msgs.push({role:'assistant',content:out});return;}
    if(/^\s*(hey |hi |ok |ok, )?(captain|कैप्टन|कप्तान|キャプテン|船长)\b/i.test(text)&&text.split(/\s+/).length<=7&&!/(buy|sell|long|short|trade)/i.test(text)){
      let ai=S.lastAI||null;try{const tk0=await token();if(tk0){const pr=await fetch(SU().url+'/functions/v1/ruoxi-act',{method:'POST',headers:HJ(tk0),body:JSON.stringify({message:'COMMAND: hello\nCURRENT PAGE: home\nCONTROLS:\n0|nav|Home'})});const pj=await pr.json().catch(()=>({}));if(pj&&pj.model)ai={provider:pj.provider,model:pj.model};}}catch(e){}
      typing(false);const nm=aiName(ai);const hi=/[\u0900-\u097F]/.test(text)||/\b(kya|kaun|kon|abhi|batao|ruoxi)\b/i.test(text)||true;
      const msg=ai?`Captain, abhi main **${nm}** use kar rahi hu${ai.provider==='openrouter'?' (OpenAI GPT, OpenRouter ke through, sabse pehli choice)':''}. Agar ye busy ya band ho gaya to free backup models apne aap chalu ho jayenge.`:'Captain, abhi mujhe pata nahi chal raha ki kaun sa model chal raha hai. Ek sawal pucho, phir main bata dungi.';
      const el=addMsg('assistant','','model');await typeOut(el,msg);S.msgs.push({role:'assistant',content:msg});return;}
    /* chart analyst: draws zones, liquidity, indicators on the real chart */
    if(window.__rxChart&&window.__rxChart.intent(text)){const CR=await window.__rxChart.run(text);typing(false);const ec=addMsg('assistant','','chart');await typeOut(ec,CR.say);S.msgs.push({role:'assistant',content:CR.say});return;}
    /* teaching mode: lessons, board, chart drawing, quizzes */
    if(window.__rxLearn&&!S.local&&window.__rxLearn.intent(text)){const tk2=await token();if(!tk2){typing(false);addMsg('error','Please sign in to learn with Ruoxi.');return;}
      const R2=await window.__rxLearn.handle(text);typing(false);const e2=addMsg('assistant','','teacher');await typeOut(e2,R2.say);S.msgs.push({role:'assistant',content:R2.say});if(R2.after)setTimeout(()=>{R2.after();},200);return;}
    if(window.__rxSite&&!S.local){const R=await window.__rxSite.run(text,{before:()=>toggle(false)});if(R.handled){typing(false);const e=addMsg('assistant','','on the site');await typeOut(e,R.say);S.msgs.push({role:'assistant',content:R.say});return;}}
    if(S.local){const t=await localChat(text);typing(false);const el=addMsg('assistant','','on-device');await typeOut(el,t);S.msgs.push({role:'assistant',content:t});return;}
    /* 1) manual account (Market section), unless the user names the AI Auto Trader */
    const follow=S.ask&&text.length<90&&FOLLOW.test(text);if(S.ask&&!follow)S.ask=null;
    if(MX()&&(follow||CMD.test(text))&&!AUTO.test(text)){
      let r=null;try{r=await MX().plan(follow?S.ask.text+' '+text:text);}catch(e){r=null;}
      if(r&&r.auto){if(!(await token())){await reply(r,'manual account');return;}}
      else if(r){await reply(r,'manual account');return;}}
    S.ask=null;
    const tk=await token();if(!tk){typing(false);addMsg('error','Please sign in to chat with Ruoxi. Your account data stays private to you.');return;}
    /* 2) AI Auto Trader account (cloud, runs 24/7) */
    if(CMDS.test(text)){try{const rp=await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'plan',message:text,conversation_id:S.cid})});const pj=await rp.json().catch(()=>({}));
      if(rp.status===429){typing(false);addMsg('error',pj.error||'Too many requests. Please wait a moment.');return;}
      if(rp.ok&&pj.handled){S.cid=pj.conversation_id||S.cid;typing(false);const el=addMsg('assistant','','AI Auto Trader');await typeOut(el,pj.reply);S.msgs.push({role:'assistant',content:pj.reply});if(pj.proposal)attachBar(el,pj.proposal);return;}}catch(e){}}
    /* 3) normal chat */
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),70000);
    const r=await fetch(SU().url+'/functions/v1/ruoxi',{method:'POST',signal:ctl.signal,headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+tk},body:JSON.stringify({message:S.voice?text+'\n\n(Voice mode: reply in the same language the user spoke, in at most 3 short, warm, natural spoken sentences. No lists, headings or emoji.)':text,conversation_id:S.cid})});clearTimeout(tm);
    const j=await r.json().catch(()=>({}));typing(false);
    if(!r.ok){addMsg('error',j.error||('Ruoxi is unavailable right now (HTTP '+r.status+').'));return;}
    let out=j.reply||'';if(CMD.test(text)&&/(cannot|can't|unable to|not able to|not available in this simulation).{0,40}(place|open|close|trade|order)/i.test(out))out+='\n\n## ⚡ You can say it like this\n- “BTC long open karo”\n- “close my losing trades”\n- “BTC sl 64000 tp 68000”';
    S.cid=j.conversation_id;if(j.provider&&j.provider!=='local')S.lastAI={provider:j.provider,model:j.model};const el=addMsg('assistant','',j.provider&&j.provider!=='local'?'via '+aiName({provider:j.provider,model:j.model}):'');await typeOut(el,out);S.msgs.push({role:'assistant',content:out});
  }catch(e){typing(false);addMsg('error',e&&e.name==='AbortError'?'That took too long. Please try again.':'Could not reach Ruoxi. Check your connection and try again.');}
  finally{S.busy=false;sendBtn.disabled=false;typing(false);}}
/* ---------- trade confirmation bar, hero, emergency stop ---------- */
function hero(){const d=document.createElement('div');d.className='rxhero';const m=document.createElement('div');m.className='hm';m.appendChild(artEl());d.appendChild(m);const t=document.createElement('div');t.className='ht';t.innerHTML='<b>若曦 Ruoxi</b><span>Your trading assistant</span>';d.appendChild(t);list.appendChild(d);}
function attachBar(el,pr){const loc=pr.local;const bar=document.createElement('div');bar.className='rxbar';bar.innerHTML='<button class="go" type="button">'+(pr.kill?'Confirm':'Confirm &amp; run')+'</button><button class="no" type="button">Cancel</button><span class="cd"></span>';el.insertBefore(bar,el.querySelector('.meta'));list.scrollTop=list.scrollHeight;
  const go=bar.querySelector('.go'),no=bar.querySelector('.no'),cd=bar.querySelector('.cd');const end=new Date((loc||pr).expires_at).getTime();
  const iv=setInterval(()=>{const left=Math.max(0,Math.round((end-Date.now())/1000));cd.textContent='expires in '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(!left){clearInterval(iv);bar.innerHTML='<span class="cd">Plan expired. Ask me again.</span>';}},500);
  const done=txt=>{clearInterval(iv);bar.innerHTML='<span class="cd">'+E(txt)+'</span>';};
  no.onclick=async()=>{go.disabled=no.disabled=true;if(!loc){const tk=await token();try{await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'cancel',id:pr.id})});}catch(e){}}done('Cancelled. Nothing was changed.');};
  go.onclick=async()=>{go.disabled=no.disabled=true;go.textContent='Running…';
    if(loc){try{const j=await MX().run(loc);done(j.changed?'Confirmed and executed.':'Nothing changed.');const e2=addMsg('assistant','','manual account');await typeOut(e2,j.reply);S.msgs.push({role:'assistant',content:j.reply});}catch(e){done('Something went wrong. Check your open trades before retrying.');}return;}
    const tk=await token();if(!tk){done('Please sign in again.');return;}
    try{const r=await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'confirm',id:pr.id})});const j=await r.json().catch(()=>({}));
      if(!r.ok){done(j.error||'Could not run this plan.');return;}done(j.changed?'Confirmed and executed.':'Nothing changed.');
      const e2=addMsg('assistant','','AI Auto Trader');await typeOut(e2,j.reply);list.scrollTop=list.scrollHeight;S.msgs.push({role:'assistant',content:j.reply});
      try{window.dispatchEvent(new CustomEvent('rx-trade-done'));}catch(x){}
    }catch(e){done('Network problem. Check your open trades before retrying.');}};}
async function killMenu(){const tk=await token();if(!tk)return;try{const r=await fetch(SU().url+'/functions/v1/ruoxi-trade',{method:'POST',headers:HJ(tk),body:JSON.stringify({action:'status'})});const j=await r.json();input.value=j.kill?'auto trader kill switch off':'auto trader kill switch on';send();}catch(e){addMsg('error','Could not read the emergency stop status.');}}
/* ---------- on-device (WebLLM) ---------- */
async function toggleLocal(){S.local=!S.local;const sub=panel.querySelector('#rxSub');
  if(!S.local){sub.textContent='Online';addMsg('assistant','Back to the online assistant. It can use your account data.');return;}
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
window.__rxAPI={tell:t=>{const e=addMsg('assistant','','phone');e.dataset.raw=t;e.querySelector('.t').textContent=t;S.msgs.push({role:'assistant',content:t});},fix:fixName,yn:yn,pending:()=>!!pendBar(),ask:async t=>{if(S.busy)return null;const n=S.msgs.length;input.value=t;await send();return S.msgs.slice(n).filter(x=>x.role==='assistant').map(x=>x.content).join(' ')||null;},voice:v=>{S.voice=!!v;},open:v=>toggle(!!v),isOpen:()=>S.open,note:async(u,a)=>{addMsg('user',u);S.msgs.push({role:'user',content:u});const e=addMsg('assistant','','on the site');await typeOut(e,a);S.msgs.push({role:'assistant',content:a});},fn:async(name,body)=>{const tk=await token();return fetch(SU().url+'/functions/v1/'+name,{method:'POST',headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+(tk||'')},body:JSON.stringify(body)});},scroll:()=>{try{list.scrollTop=list.scrollHeight;}catch(e){}}};
function boot(){if(document.getElementById('rx'))return;mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
window.__rxMood=mood;
})();
