/* REELS: full-screen vertical short-video feed built on PeerTube (federated, open-source video network).
   Discovery: Sepia Search public API (https://sepiasearch.org/api/v1/search/videos), no key or account.
   Playback: the video's own PeerTube instance streams it (HLS playlist from /api/v1/videos/{uuid}, else MP4 file, else the official embed).
   Nothing is downloaded or re-hosted; every card credits the channel + instance and links to the original.
   Config can be overridden with window.TOS_REELS = {search, durationMax, hls}. */
(function(){
'use strict';
const root=document.getElementById('pgReels');if(!root)return;
const CFG=Object.assign({search:'https://sepiasearch.org/api/v1/search/videos',durationMax:180,hlsSrc:'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js',pageSize:15,ttl:10*60*1000},window.TOS_REELS||{});
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* PeerTube default category ids (instances may rename or add; label comes from each video) */
const CATS=[['','All'],[13,'Education'],[15,'Science & Tech'],[11,'News'],[9,'Comedy'],[1,'Music'],[5,'Sports'],[12,'How To'],[4,'Art'],[16,'Animals'],[18,'Food'],[6,'Travel']];
const TABS=[['trending','Trending'],['latest','Latest'],['discover','Discover']];
const DISCOVER_TERMS=['short','how','explained','daily','nature','market','science','story','tips','city','music','learn'];
const S={tab:'trending',cat:'',items:[],seen:new Set(),bad:new Set(),start:0,more:true,busy:false,err:'',idx:-1,muted:true,open:false,term:0,gen:0};
let io=null,pool=new Map(),hlsLib=null;
const save=(()=>{try{return navigator.connection&&navigator.connection.saveData;}catch(e){return false;}})();

/* ---------- data ---------- */
function ck(k){return 'tosReels:'+k;}
function cget(k){try{const o=JSON.parse(localStorage.getItem(ck(k))||'null');if(o&&Date.now()-o.t<CFG.ttl)return o.d;}catch(e){}return null;}
function cset(k,d){try{localStorage.setItem(ck(k),JSON.stringify({t:Date.now(),d}));}catch(e){try{Object.keys(localStorage).filter(x=>x.indexOf('tosReels:')===0).forEach(x=>localStorage.removeItem(x));}catch(er){}}}
function qs(o){return Object.keys(o).filter(k=>o[k]!==''&&o[k]!=null).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(o[k])).join('&');}
function params(start){
  const p={count:CFG.pageSize,start,nsfw:'false',isLive:'false',durationMax:CFG.durationMax,categoryOneOf:S.cat};
  if(S.tab==='latest')p.sort='-publishedAt';
  else if(S.tab==='trending'){p.sort='-views';p.startDate=new Date(Date.now()-7*864e5).toISOString();}
  else{p.sort='-match';p.search=DISCOVER_TERMS[(S.term+Math.floor(start/CFG.pageSize))%DISCOVER_TERMS.length];}
  return p;}
async function fetchJson(url,ms){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms||12000);try{const r=await fetch(url,{signal:c.signal,headers:{accept:'application/json'}});if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e;}return await r.json();}finally{clearTimeout(t);}}
async function page(start){
  const p=params(start),key=S.tab+'|'+S.cat+'|'+start+'|'+(S.tab==='discover'?S.term:'');
  const hit=cget(key);if(hit)return hit;
  let j;
  try{j=await fetchJson(CFG.search+'?'+qs(p));}
  catch(e){
    if(e.status===400&&!p.search){p.search='video';j=await fetchJson(CFG.search+'?'+qs(p));}
    else if(e.status===400&&p.startDate){delete p.startDate;j=await fetchJson(CFG.search+'?'+qs(p));}
    else throw e;}
  const d=(j&&j.data||[]).map(norm).filter(Boolean);
  const out={d,total:j&&typeof j.total==='number'?j.total:null};
  cset(key,out);return out;}
function norm(v){
  if(!v||!v.uuid||!v.url||v.isLive||v.nsfw)return null;
  let o;try{o=new URL(v.url).origin;}catch(e){return null;}
  if(o.indexOf('https://')!==0)return null;
  return{uuid:v.uuid,origin:o,host:(v.account&&v.account.host)||new URL(o).host,url:v.url,title:String(v.name||'Untitled').slice(0,140),
    chan:String((v.channel&&(v.channel.displayName||v.channel.name))||(v.account&&v.account.displayName)||''),
    thumb:v.thumbnailUrl||(v.thumbnailPath?o+v.thumbnailPath:''),dur:v.duration||0,views:v.views||0,
    cat:(v.category&&v.category.label)||'',lic:(v.licence&&v.licence.label)||'',embed:v.embedUrl||(o+'/videos/embed/'+v.uuid)};}
async function more(){
  if(S.busy||!S.more)return;S.busy=true;S.err='';const g=S.gen;paintTail();
  try{const r=await page(S.start);if(g!==S.gen)return;
    S.start+=CFG.pageSize;
    const fresh=r.d.filter(x=>{const k=x.origin+'|'+x.uuid;if(S.seen.has(k)||S.bad.has(k))return false;S.seen.add(k);return true;});
    if(!r.d.length||(r.total!=null&&S.start>=r.total)){if(S.tab==='discover'&&S.start<CFG.pageSize*DISCOVER_TERMS.length){}else S.more=false;}
    const from=S.items.length;S.items=S.items.concat(fresh);addSlides(from);
    if(!fresh.length&&S.more&&S.items.length<3){S.busy=false;return more();}
  }catch(e){if(g===S.gen)S.err=e&&e.name==='AbortError'?'Connection is slow.':'Could not load videos.';}
  finally{if(g===S.gen)S.busy=false;paintTail();if(!S.items.length&&!S.err&&!S.more)emptyView();}}

/* ---------- ui shell ---------- */
function shell(){
  root.innerHTML=`<div class="rl-top"><button class="rl-x" aria-label="Close">&#10005;</button><div class="rl-tabs">${TABS.map(t=>`<button data-t="${t[0]}">${t[1]}</button>`).join('')}</div></div>
  <div class="rl-cats">${CATS.map(c=>`<button data-c="${c[0]}">${E(c[1])}</button>`).join('')}</div>
  <div class="rl-feed" tabindex="0"></div>`;
  root.querySelector('.rl-x').onclick=()=>{try{if(history.state&&history.state.rl)history.back();else window.__setPage(window.__lastPage||'home');}catch(e){}};
  root.querySelector('.rl-tabs').onclick=e=>{const b=e.target.closest('button');if(b&&b.dataset.t!==S.tab){S.tab=b.dataset.t;S.term=Math.floor(Math.random()*DISCOVER_TERMS.length);reset();}};
  root.querySelector('.rl-cats').onclick=e=>{const b=e.target.closest('button');if(b&&String(b.dataset.c)!==String(S.cat)){S.cat=b.dataset.c;reset();}};
  root.querySelector('.rl-feed').addEventListener('keydown',e=>{const f=feed();if(e.key==='ArrowDown'||e.key==='PageDown'){f.scrollBy({top:f.clientHeight,behavior:'smooth'});e.preventDefault();}if(e.key==='ArrowUp'||e.key==='PageUp'){f.scrollBy({top:-f.clientHeight,behavior:'smooth'});e.preventDefault();}if(e.key===' '){togglePlay();e.preventDefault();}if(e.key==='m')toggleMute();});
  paintBar();}
const feed=()=>root.querySelector('.rl-feed');
function paintBar(){root.querySelectorAll('.rl-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===S.tab));root.querySelectorAll('.rl-cats button').forEach(b=>b.classList.toggle('on',String(b.dataset.c)===String(S.cat)));}
function skeleton(){return '<section class="rl-s rl-sk"><div class="rl-shim"></div><div class="rl-meta"><i></i><i></i></div></section>';}
function reset(){S.gen++;teardownAll();S.items=[];S.seen=new Set();S.start=0;S.more=true;S.busy=false;S.err='';S.idx=-1;paintBar();const f=feed();f.scrollTop=0;f.innerHTML=skeleton();if(io)io.disconnect();more();}
function slideHtml(v,i){
  const mins=v.dur?Math.floor(v.dur/60)+':'+String(Math.floor(v.dur%60)).padStart(2,'0'):'';
  return `<section class="rl-s" data-i="${i}"><div class="rl-bg" style="background-image:url('${E(v.thumb)}')"></div><div class="rl-vbox"><img class="rl-poster" alt="" ${i<2?'':'loading="lazy"'} src="${E(v.thumb)}"></div><div class="rl-load"><i></i></div>
  <div class="rl-meta"><b>${E(v.title)}</b><span>${E(v.chan)}${v.chan?' · ':''}${E(v.host)}${mins?' · '+mins:''}</span><span class="rl-lic">${E(v.cat)}${v.cat&&v.lic?' · ':''}${E(v.lic)}</span></div>
  <div class="rl-act"><button class="rl-mute" aria-label="Sound"></button><a href="${E(v.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open original">&#8599;</a><button class="rl-share" aria-label="Share">&#10150;</button></div></section>`;}
function addSlides(from){
  const f=feed();const sk=f.querySelector('.rl-sk');if(sk)sk.remove();
  const tail=f.querySelector('.rl-tail');if(tail)tail.remove();
  f.insertAdjacentHTML('beforeend',S.items.slice(from).map((v,k)=>slideHtml(v,from+k)).join(''));
  f.querySelectorAll('.rl-s[data-i]').forEach(s=>{if(!s._o){s._o=1;io.observe(s);}});
  paintTail();paintMute();
  if(S.idx<0&&S.items.length)activate(0);}
function paintTail(){
  const f=feed();if(!f)return;let t=f.querySelector('.rl-tail');
  const need=S.busy&&S.items.length>0||S.err&&S.items.length>0||(!S.more&&S.items.length>0);
  if(S.err&&!S.items.length){f.innerHTML=`<section class="rl-s rl-msg"><b>${E(S.err)}</b><span>Check your connection and try again.</span><button class="rl-retry">Retry</button></section>`;f.querySelector('.rl-retry').onclick=()=>{S.err='';f.innerHTML=skeleton();more();};return;}
  if(!need){if(t)t.remove();return;}
  if(!t){t=document.createElement('section');t.className='rl-s rl-tail';f.appendChild(t);}
  t.innerHTML=S.err?`<b>${E(S.err)}</b><button class="rl-retry">Retry</button>`:S.busy?'<div class="rl-load on"><i></i></div>':'<b>You are all caught up</b><span>Try another tab or category.</span>';
  const b=t.querySelector('.rl-retry');if(b)b.onclick=()=>{S.err='';more();};}
function emptyView(){const f=feed();f.innerHTML='<section class="rl-s rl-msg"><b>No videos here yet</b><span>Try another tab or category.</span></section>';}

/* ---------- playback ---------- */
function loadHls(){if(window.Hls)return Promise.resolve(window.Hls);if(hlsLib)return hlsLib;
  hlsLib=new Promise((res,rej)=>{const s=document.createElement('script');s.src=CFG.hlsSrc;s.onload=()=>window.Hls?res(window.Hls):rej(new Error('hls'));s.onerror=()=>rej(new Error('hls'));document.head.appendChild(s);});hlsLib.catch(()=>{hlsLib=null;});return hlsLib;}
const detCache=new Map();
async function detail(v){const k=v.origin+'|'+v.uuid;if(detCache.has(k))return detCache.get(k);
  const p=fetchJson(v.origin+'/api/v1/videos/'+encodeURIComponent(v.uuid),10000).then(d=>{
    const sp=(d.streamingPlaylists||[]).filter(x=>x&&x.playlistUrl)[0];
    const files=((d.files||[]).concat(...(d.streamingPlaylists||[]).map(x=>[]))).filter(f=>f&&f.fileUrl&&/\.mp4(\?|$)/i.test(f.fileUrl)).sort((a,b)=>((a.resolution&&a.resolution.id)||0)-((b.resolution&&b.resolution.id)||0));
    const cap=save?480:720;const mp4=(files.filter(f=>((f.resolution&&f.resolution.id)||0)<=cap).pop())||files[0]||null;
    return{hls:sp?sp.playlistUrl:'',mp4:mp4?mp4.fileUrl:''};});
  detCache.set(k,p);p.catch(()=>detCache.delete(k));return p;}
function slideEl(i){return feed().querySelector('.rl-s[data-i="'+i+'"]');}
async function prepare(i,play){
  const v=S.items[i],s=slideEl(i);if(!v||!s)return;
  let e=pool.get(i);
  if(e){if(play)startPlay(i);return;}
  e={i,video:null,hls:null,ready:false,dead:false,play:!!play};pool.set(i,e);
  s.classList.remove('err');s.querySelector('.rl-load').classList.add('on');
  try{
    let d=null;try{d=await detail(v);}catch(er){d=null;}
    if(e.dead)return;
    if(!d||(!d.hls&&!d.mp4))return embedFallback(i,e);
    const vid=document.createElement('video');vid.className='rl-video';vid.playsInline=true;vid.setAttribute('playsinline','');vid.setAttribute('webkit-playsinline','');vid.loop=true;vid.muted=S.muted;vid.preload='auto';vid.disablePictureInPicture=true;vid.poster=v.thumb||'';
    e.video=vid;
    vid.addEventListener('loadeddata',()=>{e.ready=true;s.classList.add('rdy');s.querySelector('.rl-load').classList.remove('on');const r=vid.videoWidth/(vid.videoHeight||1);s.classList.toggle('wide',r>1.1);});
    vid.addEventListener('waiting',()=>{if(S.idx===i)s.querySelector('.rl-load').classList.add('on');});
    vid.addEventListener('playing',()=>s.querySelector('.rl-load').classList.remove('on'));
    vid.addEventListener('error',()=>{if(e.dead||e.fb)return;if(d.mp4&&e.src!==d.mp4&&!e.mp4){e.mp4=1;try{if(e.hls)e.hls.destroy();}catch(x){}e.hls=null;e.src=d.mp4;vid.src=d.mp4;if(S.idx===i)vid.play().catch(()=>{});}else fallback(i,e);});
    s.querySelector('.rl-vbox').appendChild(vid);
    const native=vid.canPlayType('application/vnd.apple.mpegurl');
    const useMp4=()=>{e.src=d.mp4;vid.src=d.mp4;};
    if(d.hls){
      let Hls=null;try{Hls=await loadHls();}catch(er){Hls=null;}
      if(e.dead)return;
      if(Hls&&Hls.isSupported()){
        const h=new Hls({capLevelToPlayerSize:true,startLevel:save?0:-1,maxBufferLength:S.idx===i?20:6,maxMaxBufferLength:30,enableWorker:true,abrEwmaDefaultEstimate:save?400000:2000000});
        e.hls=h;e.src=d.hls;h.loadSource(d.hls);h.attachMedia(vid);
        h.on(Hls.Events.ERROR,(ev,data)=>{if(!data.fatal||e.dead)return;
          if(data.type==='networkError'&&(e.retry=(e.retry||0)+1)<=1){h.startLoad();}
          else if(data.type==='mediaError'&&!e.mrec){e.mrec=1;h.recoverMediaError();}
          else if(d.mp4&&!e.mp4){e.mp4=1;try{h.destroy();}catch(x){}e.hls=null;useMp4();if(S.idx===i)vid.play().catch(()=>{});}
          else fallback(i,e);});}
      else if(native){e.src=d.hls;vid.src=d.hls;}
      else if(d.mp4)useMp4();
      else return fallback(i,e);}
    else useMp4();
    if(e.play||S.idx===i)startPlay(i);
  }catch(er){fallback(i,e);}}
function fallback(i,e){if(e.dead)return;if(e.fb)return failSlide(i,e);try{if(e.hls)e.hls.destroy();}catch(x){}e.hls=null;if(e.video){try{e.video.pause();e.video.removeAttribute('src');e.video.load();}catch(x){}e.video.remove();e.video=null;}embedFallback(i,e);}
function embedFallback(i,e){
  const v=S.items[i],s=slideEl(i);if(!s||e.dead)return;e.fb=true;
  if(S.idx!==i){e.pendingEmbed=true;return;}
  const f=document.createElement('iframe');f.className='rl-video rl-embed';f.src=v.embed+(v.embed.indexOf('?')<0?'?':'&')+'autoplay=1&muted=1&loop=1&title=0&warningTitle=0&peertubeLink=0';f.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';f.setAttribute('allowfullscreen','');f.setAttribute('sandbox','allow-same-origin allow-scripts allow-popups');f.title=v.title;f.referrerPolicy='no-referrer';
  f.onload=()=>{s.classList.add('rdy','wide');s.querySelector('.rl-load').classList.remove('on');};
  e.frame=f;s.querySelector('.rl-vbox').appendChild(f);setTimeout(()=>{if(!e.dead&&!s.classList.contains('rdy'))failSlide(i,e);},14000);}
function failSlide(i,e){
  const v=S.items[i],s=slideEl(i);S.bad.add(v.origin+'|'+v.uuid);destroy(i);if(!s)return;
  s.classList.add('err');s.querySelector('.rl-load').classList.remove('on');
  let m=s.querySelector('.rl-fail');if(m)m.remove();
  s.insertAdjacentHTML('beforeend','<div class="rl-fail"><b>Video unavailable</b><span>It may have been removed or the server is busy.</span><button class="rl-retry">Retry</button><a href="'+E(v.url)+'" target="_blank" rel="noopener noreferrer">Open original</a></div>');
  s.querySelector('.rl-retry').onclick=()=>{S.bad.delete(v.origin+'|'+v.uuid);detCache.delete(v.origin+'|'+v.uuid);s.classList.remove('err');const f=s.querySelector('.rl-fail');if(f)f.remove();prepare(i,true);};}
function startPlay(i){const e=pool.get(i);if(!e||!e.video)return;const v=e.video;v.muted=S.muted;const p=v.play();if(p&&p.catch)p.catch(()=>{if(!v.muted){S.muted=true;v.muted=true;paintMute();v.play().catch(()=>{});}});s2(i);}
function s2(i){const e=pool.get(i);if(e&&e.hls){try{e.hls.config.maxBufferLength=20;}catch(x){}}}
function destroy(i){const e=pool.get(i);if(!e)return;e.dead=true;pool.delete(i);
  try{if(e.hls)e.hls.destroy();}catch(x){}
  if(e.video){try{e.video.pause();e.video.removeAttribute('src');e.video.load();}catch(x){}e.video.remove();}
  if(e.frame)e.frame.remove();
  const s=slideEl(i);if(s){s.classList.remove('rdy','wide');const l=s.querySelector('.rl-load');if(l)l.classList.remove('on');}}
function teardownAll(){[...pool.keys()].forEach(destroy);pool.clear();}
function activate(i){
  if(i===S.idx||i<0||i>=S.items.length)return;
  const prev=S.idx;S.idx=i;
  pool.forEach((e,k)=>{if(k!==i&&e.video)try{e.video.pause();}catch(x){}});
  /* keep only active + next alive; free everything else */
  [...pool.keys()].forEach(k=>{if(k!==i&&k!==i+1)destroy(k);});
  const e=pool.get(i);
  if(e&&e.pendingEmbed){e.pendingEmbed=false;embedFallback(i,e);}
  else if(e&&e.video){if(e.video.currentTime>0&&prev>i)e.video.currentTime=0;startPlay(i);}
  else if(!e)prepare(i,true);
  if(i+1<S.items.length)prepare(i+1,false);
  if(i>=S.items.length-4)more();}
function togglePlay(){const e=pool.get(S.idx);if(!e||!e.video)return;const s=slideEl(S.idx);if(e.video.paused){e.video.play().catch(()=>{});s.classList.remove('paused');}else{e.video.pause();s.classList.add('paused');}}
function toggleMute(){S.muted=!S.muted;pool.forEach(e=>{if(e.video)e.video.muted=S.muted;});paintMute();const e=pool.get(S.idx);if(e&&e.video&&e.video.paused&&!slideEl(S.idx).classList.contains('paused'))e.video.play().catch(()=>{});}
function paintMute(){feed().querySelectorAll('.rl-mute').forEach(b=>{b.innerHTML=S.muted?'&#128263;':'&#128266;';b.classList.toggle('muted',S.muted);});}
async function share(i){const v=S.items[i];if(!v)return;try{if(navigator.share)await navigator.share({title:v.title,url:v.url});else{await navigator.clipboard.writeText(v.url);try{window.__toast('Link copied');}catch(e){}}}catch(e){}}

/* ---------- lifecycle ---------- */
function bind(){
  const f=feed();
  io=new IntersectionObserver(es=>{es.forEach(en=>{if(en.isIntersecting&&en.intersectionRatio>=0.6){const i=+en.target.dataset.i;if(!isNaN(i))activate(i);}});},{root:f,threshold:[0.6]});
  f.addEventListener('click',e=>{
    if(e.target.closest('.rl-mute')){toggleMute();return;}
    if(e.target.closest('.rl-share')){const s=e.target.closest('.rl-s');share(+s.dataset.i);return;}
    if(e.target.closest('a,button'))return;
    const s=e.target.closest('.rl-s[data-i]');if(s&&+s.dataset.i===S.idx){if(S.muted&&pool.get(S.idx)&&pool.get(S.idx).video&&e.target.closest('.rl-vbox')&&!S.userUnmuted){S.userUnmuted=1;S.muted=false;pool.forEach(x=>{if(x.video)x.video.muted=false;});paintMute();}else togglePlay();}});}
document.addEventListener('visibilitychange',()=>{if(!S.open)return;const e=pool.get(S.idx);if(!e||!e.video)return;if(document.hidden)e.video.pause();else if(!slideEl(S.idx).classList.contains('paused'))e.video.play().catch(()=>{});});
window.__reelsOpen=()=>{S.open=true;try{if(!(history.state&&history.state.rl))history.pushState({rl:1},'','#reels');}catch(e){}if(!root.firstChild){shell();bind();S.term=Math.floor(Math.random()*DISCOVER_TERMS.length);feed().innerHTML=skeleton();more();}
  else{const e=pool.get(S.idx);if(e&&e.video&&!slideEl(S.idx).classList.contains('paused'))e.video.play().catch(()=>{});else if(S.idx>=0){const c=S.idx;S.idx=-1;activate(c);}}
  try{feed().focus({preventScroll:true});}catch(e){}};
window.addEventListener('popstate',()=>{if(S.open&&!(history.state&&history.state.rl)){try{window.__setPage(window.__lastPage||'home');}catch(e){}}});
window.__reelsClose=()=>{if(!S.open)return;S.open=false;pool.forEach(e=>{if(e.video)try{e.video.pause();}catch(x){}if(e.frame){const k=[...pool.keys()].find(z=>pool.get(z)===e);if(k!=null)destroy(k);}});};
})();
