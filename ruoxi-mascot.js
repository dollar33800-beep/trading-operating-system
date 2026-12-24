/* RUOXI (若曦) mascot: original character, layered SVG with real depth.
   Each layer (aura, back hair, body, face, front hair, effects) sits at its own distance, so the figure turns and parallaxes
   toward the pointer. Eyes follow, she blinks, breathes, sways; mouth moves while she talks; eyes close in a smile when happy. */
(function(){
'use strict';
let N=0;
const L=(cls,inner,id)=>`<svg class="mcl ${cls}" viewBox="0 0 300 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
function art(){
  const u='m'+(++N);const g=n=>'url(#'+n+u+')';
  const defs=`<defs>
  <linearGradient id="hair${u}" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#4b3fd0"/><stop offset=".45" stop-color="#2d2c9a"/><stop offset="1" stop-color="#17a6d6"/></linearGradient>
  <linearGradient id="hairF${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a49e0"/><stop offset=".6" stop-color="#3532ad"/><stop offset="1" stop-color="#2a63c9"/></linearGradient>
  <linearGradient id="shine${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#cfe6ff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="skin${u}" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#fff0e6"/><stop offset=".6" stop-color="#ffdcca"/><stop offset="1" stop-color="#f4bfab"/></linearGradient>
  <radialGradient id="face${u}" cx=".35" cy=".28" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="neck${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9a995"/><stop offset=".5" stop-color="#f6c9b8"/></linearGradient>
  <radialGradient id="iris${u}" cx=".5" cy=".28" r=".85"><stop offset="0" stop-color="#d9b7ff"/><stop offset=".35" stop-color="#7b5cf0"/><stop offset=".8" stop-color="#2c6fe0"/><stop offset="1" stop-color="#1b3fa8"/></radialGradient>
  <linearGradient id="jk${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe0f5"/></linearGradient>
  <linearGradient id="col${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2f7a"/><stop offset="1" stop-color="#1c1f55"/></linearGradient>
  <radialGradient id="aura${u}" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#7fe6ff" stop-opacity=".55"/><stop offset=".6" stop-color="#8a7bff" stop-opacity=".18"/><stop offset="1" stop-color="#8a7bff" stop-opacity="0"/></radialGradient>
  <linearGradient id="bow${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7fb8"/><stop offset="1" stop-color="#b64cff"/></linearGradient>
  <filter id="glow${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="eyeL${u}"><ellipse cx="122" cy="154" rx="17.5" ry="20.5"/></clipPath><clipPath id="eyeR${u}"><ellipse cx="178" cy="154" rx="17.5" ry="20.5"/></clipPath>
  </defs>`;
  const aura=L('l-aura',defs+`<circle cx="150" cy="150" r="140" fill="${g('aura')}"/>
    <g class="mc-halo" fill="none" stroke="#9be7ff" stroke-linecap="round"><ellipse cx="150" cy="44" rx="58" ry="11" stroke-width="2.4" opacity=".85" filter="${g('glow')}"/><ellipse cx="150" cy="44" rx="58" ry="11" stroke-width="1" stroke-dasharray="3 9" opacity=".9" stroke="#fff"/></g>`);
  const back=L('l-back',`<path d="M62 160C48 92 92 38 150 38S252 92 238 160c8 70 2 128 20 182H42c18-54 12-112 20-182z" fill="${g('hair')}"/>
    <path d="M84 120c-6 70-4 140-18 220M216 120c6 70 4 140 18 220M118 70c-10 60-6 150-30 270M182 70c10 60 6 150 30 270" fill="none" stroke="#1a1a6e" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
    <path d="M66 170c4 50 0 100-12 150" fill="none" stroke="#7fe6ff" stroke-opacity=".5" stroke-width="2.2" stroke-linecap="round"/>`);
  const body=L('l-body',`<path d="M118 205h64v62c-12 10-52 10-64 0z" fill="${g('neck')}"/>
    <path d="M34 342c4-52 36-78 84-90l32 16 32-16c48 12 80 38 84 90z" fill="${g('jk')}"/>
    <path d="M34 342c4-52 36-78 84-90" fill="none" stroke="#35d0ff" stroke-width="2.4" stroke-linecap="round" filter="${g('glow')}" opacity=".9"/>
    <path d="M266 342c-4-52-36-78-84-90" fill="none" stroke="#35d0ff" stroke-width="2.4" stroke-linecap="round" filter="${g('glow')}" opacity=".9"/>
    <path d="M118 252l32 40 32-40-12-6-20 14-20-14z" fill="${g('col')}"/>
    <path d="M118 252l-14 28 30 20 16-8zM182 252l14 28-30 20-16-8z" fill="#fff" stroke="#bcd3ee" stroke-width="1.2"/>
    <path d="M150 262l-26-12c-6 8-6 20 0 28zM150 262l26-12c6 8 6 20 0 28z" fill="${g('bow')}"/><circle cx="150" cy="262" r="7" fill="#ff9ad0"/><circle cx="148" cy="260" r="2.4" fill="#fff" opacity=".8"/>
    <path d="M150 300v40" stroke="#35d0ff" stroke-opacity=".6" stroke-width="2"/><rect x="144" y="306" width="12" height="12" rx="2" transform="rotate(45 150 312)" fill="#35d0ff" filter="${g('glow')}"/>
    <ellipse cx="150" cy="262" rx="40" ry="8" fill="#000" opacity=".06"/>`);
  const head=L('l-head',`<path d="M86 142C86 92 114 74 150 74s64 18 64 68c0 36-16 66-42 78-12 6-32 6-44 0-26-12-42-42-42-78z" fill="${g('skin')}"/>
    <path d="M86 142C86 92 114 74 150 74s64 18 64 68c0 36-16 66-42 78-12 6-32 6-44 0-26-12-42-42-42-78z" fill="${g('face')}"/>
    <path d="M110 214c12 12 68 12 80 0-6 12-18 18-40 18s-34-6-40-18z" fill="#000" opacity=".05"/>
    <ellipse cx="106" cy="184" rx="13" ry="7" fill="#ff8fa8" opacity=".42"/><ellipse cx="194" cy="184" rx="13" ry="7" fill="#ff8fa8" opacity=".42"/>
    <g class="mc-eyes">
      <g class="mc-open">
        <g class="mc-eye"><ellipse cx="122" cy="154" rx="17.5" ry="20.5" fill="#fff"/>
          <g clip-path="${g('eyeL')}"><g class="mc-pupil"><ellipse cx="122" cy="157" rx="14" ry="18" fill="${g('iris')}"/><ellipse cx="122" cy="160" rx="6.5" ry="9.5" fill="#111a4a"/><ellipse cx="122" cy="172" rx="9" ry="5" fill="#8fe1ff" opacity=".55"/>
          <ellipse cx="115.5" cy="146" rx="5.2" ry="6.2" fill="#fff"/><circle cx="129" cy="165" r="2.6" fill="#fff" opacity=".95"/><circle cx="117" cy="170" r="1.4" fill="#fff" opacity=".7"/></g>
          <path d="M104 138q18-8 36 0v-12h-36z" fill="#000" opacity=".12"/></g>
          <path d="M103 148c3-12 14-19 26-17 6 1 10 4 13 8-8-4-17-5-26 0-6 3-10 7-13 9z" fill="#1c1a5e"/><path d="M104 146c-3 2-4 5-4 8" stroke="#1c1a5e" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
        <g class="mc-eye"><ellipse cx="178" cy="154" rx="17.5" ry="20.5" fill="#fff"/>
          <g clip-path="${g('eyeR')}"><g class="mc-pupil"><ellipse cx="178" cy="157" rx="14" ry="18" fill="${g('iris')}"/><ellipse cx="178" cy="160" rx="6.5" ry="9.5" fill="#111a4a"/><ellipse cx="178" cy="172" rx="9" ry="5" fill="#8fe1ff" opacity=".55"/>
          <ellipse cx="171.5" cy="146" rx="5.2" ry="6.2" fill="#fff"/><circle cx="185" cy="165" r="2.6" fill="#fff" opacity=".95"/><circle cx="173" cy="170" r="1.4" fill="#fff" opacity=".7"/></g>
          <path d="M160 138q18-8 36 0v-12h-36z" fill="#000" opacity=".12"/></g>
          <path d="M197 148c-3-12-14-19-26-17-6 1-10 4-13 8 8-4 17-5 26 0 6 3 10 7 13 9z" fill="#1c1a5e"/><path d="M196 146c3 2 4 5 4 8" stroke="#1c1a5e" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
      </g>
      <g class="mc-happy"><path d="M105 158q17-22 34 0" stroke="#1c1a5e" stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M161 158q17-22 34 0" stroke="#1c1a5e" stroke-width="4.2" fill="none" stroke-linecap="round"/></g>
    </g>
    <path d="M104 126q18-9 36-2M160 124q18-7 36 2" stroke="#2a2a80" stroke-width="3" fill="none" stroke-linecap="round" class="mc-brows"/>
    <path d="M148 183q2 3 4 0" stroke="#d58f86" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <g class="mc-mouth"><path class="m-smile" d="M138 196q12 11 24 0" stroke="#c4566d" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <g class="m-open"><path d="M139 195q11 0 22 0q-2 15-11 15t-11-15z" fill="#a3294a"/><path d="M143 204q7 6 14 0q-3 5-7 5t-7-5z" fill="#ff8aa3"/><path d="M139 195q11 0 22 0" stroke="#7d1c38" stroke-width="1.4" fill="none"/></g></g>`);
  const front=L('l-front',`<path d="M74 168C56 92 100 34 150 34s94 58 76 134c-4-30-10-52-22-68-6 18-26 34-54 36-28-2-48-18-54-36-12 16-18 38-22 68z" fill="${g('hairF')}"/>
    <path d="M150 38c-4 40-18 70-42 88 14 4 28-2 38-14 4 14 16 22 28 24-8-14-10-32-6-50 8 16 22 24 40 26-8-18-26-34-58-74z" fill="#2a2aa8" opacity=".55"/>
    <path d="M86 126c-12 34-8 96 6 146 8-32 8-72 14-108zM214 126c12 34 8 96-6 146-8-32-8-72-14-108z" fill="${g('hairF')}"/>
    <path d="M148 40c-8-22 8-34 20-22-10 0-14 8-10 24z" fill="#4b3fd0"/>
    <path d="M92 92c20-24 60-32 96-22" fill="none" stroke="${g('shine')}" stroke-width="9" stroke-linecap="round" opacity=".8"/>
    <path d="M100 104c14-10 30-14 48-14" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
    <path d="M226 130c8 28 2 70-2 100" fill="none" stroke="#7fe6ff" stroke-opacity=".7" stroke-width="2.4" stroke-linecap="round"/>
    <g class="mc-clip" filter="${g('glow')}"><path d="M200 86l4-10 4 10 10 4-10 4-4 10-4-10-10-4z" fill="#fff" stroke="#8fe3ff" stroke-width="1.4"/></g>
    <g transform="translate(94 96)"><path d="M0 0c-14-10-24-2-22 8 2 8 14 8 22-8zM0 0c14-10 24-2 22 8-2 8-14 8-22-8z" fill="${g('bow')}" transform="rotate(-18)"/><circle r="4.6" fill="#ffc2e4"/></g>`);
  const fx=L('l-fx',`<g class="mc-sp"><path d="M44 96l3-8 3 8 8 3-8 3-3 8-3-8-8-3z" fill="#fff" opacity=".9" filter="${g('glow')}"/><path d="M252 70l2.4-6 2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4z" fill="#bfeaff" opacity=".9"/><circle cx="258" cy="200" r="2.6" fill="#8fe3ff"/><circle cx="38" cy="214" r="2" fill="#ffb6e0"/><circle cx="270" cy="130" r="1.8" fill="#fff"/></g>
    <g class="mc-think"><circle cx="232" cy="62" r="4" fill="#fff" opacity=".9"/><circle cx="246" cy="48" r="6" fill="#fff" opacity=".9"/><circle cx="266" cy="30" r="9" fill="#fff" opacity=".9"/></g>`);
  return `<div class="mc"><div class="mc-cam"><div class="mc-3d">${aura}${back}${body}${head}${front}${fx}</div></div></div>`;
}
function build(){const h=art();return h;}
const CSS=`
.mc{position:absolute;inset:0;overflow:hidden;border-radius:inherit;--px:0;--py:0;--ry:0;--rx:0;--ex:0;--ey:0;--s:.44;--tx:-62px;--ty:-48px}
.mc-cam{position:absolute;left:0;top:0;width:300px;height:340px;transform-origin:0 0;transform:scale(var(--s)) translate(var(--tx),var(--ty));perspective:640px}
.mc-3d{position:absolute;inset:0;transform-style:preserve-3d;transform-origin:150px 170px;transform:rotateY(calc(var(--ry)*1deg)) rotateX(calc(var(--rx)*1deg));will-change:transform}
.mcl{position:absolute;inset:0;width:300px;height:340px;overflow:visible;will-change:transform}
.l-aura{transform:translate3d(calc(var(--px)*-5px),calc(var(--py)*-4px),-40px) scale(1.12)}
.l-back{transform:translate3d(calc(var(--px)*-3px),calc(var(--py)*-2px),-18px)}
.l-body{transform:translate3d(calc(var(--px)*-1.5px),calc(var(--py)*-1px),-6px);animation:mcbr 4.2s ease-in-out infinite}
.l-head{transform:translate3d(calc(var(--px)*2px),calc(var(--py)*1.4px),8px);animation:mcbob 4.2s ease-in-out infinite}
.l-front{transform:translate3d(calc(var(--px)*3.5px),calc(var(--py)*2.2px),18px);animation:mcbob 4.2s ease-in-out infinite}
.l-fx{transform:translate3d(calc(var(--px)*6px),calc(var(--py)*4px),34px)}
@keyframes mcbr{50%{transform:translate3d(calc(var(--px)*-1.5px),calc(var(--py)*-1px + 2px),-6px)}}
@keyframes mcbob{50%{transform:translate3d(calc(var(--px)*2px),calc(var(--py)*1.4px + 1.6px),8px)}}
.l-front{animation-name:mcbob2}@keyframes mcbob2{50%{transform:translate3d(calc(var(--px)*3.5px),calc(var(--py)*2.2px + 2.2px),18px)}}
.mc-pupil{transform:translate(calc(var(--ex)*3.4px),calc(var(--ey)*3px))}
.mc-eyes .mc-open{transform-origin:150px 135px;animation:mcbl 5.2s infinite}
@keyframes mcbl{0%,93%,100%{transform:scaleY(1)}95.5%{transform:scaleY(.06)}}
.mc-happy{opacity:0}
.mc.happy .mc-open{opacity:0}.mc.happy .mc-happy{opacity:1}
.mc-halo{transform-origin:150px 44px;animation:mchalo 7s linear infinite}@keyframes mchalo{50%{transform:translateY(-2px) scaleX(.96)}}
.mc-sp{animation:mcsp 3.4s ease-in-out infinite}@keyframes mcsp{50%{opacity:.45;transform:translateY(-3px)}}
.mc-clip{animation:mcclip 2.6s ease-in-out infinite}@keyframes mcclip{50%{opacity:.6}}
.mc .m-open{opacity:0}.mc.talk .m-smile{opacity:0}.mc.talk .m-open{opacity:1;transform-origin:150px 196px;animation:mctk .28s ease-in-out infinite alternate}
@keyframes mctk{from{transform:scaleY(.35)}to{transform:scaleY(1)}}
.mc-think{opacity:0;transition:opacity .2s}.mc.think .mc-think{opacity:1;animation:mcth 1.2s ease-in-out infinite}@keyframes mcth{50%{transform:translateY(-3px)}}
.mc.think{--ey:-1}
.mc-brows{transition:transform .25s}.mc.think .mc-brows{transform:translateY(-3px)}
@media(prefers-reduced-motion:reduce){.mc *{animation:none!important}}
`;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
/* ---- animation loop: eyes + body follow the pointer, gentle idle sway when nobody is moving ---- */
const T={x:0,y:0,t:0};let last=0;const cur={x:0,y:0};
addEventListener('pointermove',e=>{T.x=e.clientX;T.y=e.clientY;T.t=performance.now();},{passive:true});
addEventListener('pointerdown',e=>{T.x=e.clientX;T.y=e.clientY;T.t=performance.now();},{passive:true});
function loop(now){
  if(document.hidden){requestAnimationFrame(loop);return;}
  const roots=document.querySelectorAll('.mc');const idle=now-T.t>3500,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  roots.forEach(el=>{const r=el.parentElement.getBoundingClientRect();if(r.width===0||r.bottom<0||r.top>innerHeight)return;
    let nx,ny;if(idle||reduced){nx=Math.sin(now/2600+r.left)*.35;ny=Math.cos(now/3300)*.15;}
    else{const cx=r.left+r.width/2,cy=r.top+r.height*.4;nx=Math.max(-1,Math.min(1,(T.x-cx)/Math.max(220,innerWidth*.45)));ny=Math.max(-1,Math.min(1,(T.y-cy)/Math.max(220,innerHeight*.45)));}
    const k=el.__k||(el.__k={x:0,y:0});k.x+=(nx-k.x)*.09;k.y+=(ny-k.y)*.09;
    const s=el.style;s.setProperty('--px',k.x.toFixed(3));s.setProperty('--py',k.y.toFixed(3));s.setProperty('--ry',(k.x*9).toFixed(2));s.setProperty('--rx',(-k.y*6).toFixed(2));s.setProperty('--ex',k.x.toFixed(3));s.setProperty('--ey',(el.classList.contains('think')?-1:k.y).toFixed(3));});
  requestAnimationFrame(loop);}
requestAnimationFrame(loop);
window.__rxArt=function(o){o=o||{};const w=document.createElement('div');w.innerHTML=build();const el=w.firstChild;
  if(o.s)el.style.setProperty('--s',o.s);if(o.tx!=null)el.style.setProperty('--tx',o.tx+'px');if(o.ty!=null)el.style.setProperty('--ty',o.ty+'px');return el;};
window.__rxMood=function(m,ms){document.querySelectorAll('.mc').forEach(e=>{['talk','think','happy'].forEach(c=>e.classList.toggle(c,c===m));});
  if(m&&ms)setTimeout(()=>document.querySelectorAll('.mc').forEach(e=>e.classList.remove(m)),ms);};
})();
