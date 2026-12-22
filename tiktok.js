/* TIKTOK VIDEO HUB: curated feed of public TikTok posts using the official Embed Player (https://www.tiktok.com/player/v1/{id}).
   Not TikTok's For You algorithm. Nothing is downloaded or re-hosted. One iframe is created only when a viewer taps play. */
(function(){
'use strict';
const root=document.getElementById('pgTik');if(!root)return;
const CFG=window.TOS_TIKTOK||{categories:[],videos:[],playlists:[],publicPlaylists:[]};
const SU=window.__SUPA||{},URLB=SU.url,KEY=SU.key;
const $=(s,r)=>(r||root).querySelector(s),$$=(s,r)=>[...(r||root).querySelectorAll(s)];
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=m=>{try{window.__toast(m);}catch(e){alert(m);}};
const CAT=Object.fromEntries(CFG.categories);
const RX=/^https:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9._]{1,24})\/video\/(\d{15,22})\/?(?:\?.*)?$/;
function parseUrl(u){const m=RX.exec(String(u||'').trim());return m?{user:m[1],id:m[2],url:'https://www.tiktok.com/@'+m[1]+'/video/'+m[2]}:null;}
const S={tab:'discover',cat:'',q:'',n:9,items:[],db:[],loaded:false,err:'',play:null,pl:null,plI:0,admin:false,mine:[]};
const TABS=[['discover','Discover'],['trending','Trending'],['latest','Latest'],['categories','Categories'],['creators','Creators'],['playlists','Playlists'],['submit','Submit']];
/* ---------- data ---------- */
function fromCfg(){const out=[],seen=new Set();(CFG.videos||[]).forEach(v=>{const p=parseUrl(v.url);if(!p||seen.has(p.id))return;seen.add(p.id);out.push({id:p.id,user:p.user,url:p.url,title:String(v.title||'').slice(0,100)||'@'+p.user,cat:CAT[v.category]?v.category:'other',featured:!!v.featured,playlist:v.playlist||'',added:v.added||'2000-01-01',src:'config'});});return out;}
async function tok(){try{const c=window.__cloud&&window.__cloud.sb();if(c){const{data}=await c.auth.getSession();if(data&&data.session)return data.session.access_token;}}catch(e){}return KEY;}
async function api(path,o){o=o||{};const t=await tok(),r=await fetch(URLB+'/rest/v1/'+path,{method:o.method||'GET',headers:{apikey:KEY,authorization:'Bearer '+t,'content-type':'application/json',prefer:o.prefer||'return=representation'},body:o.body?JSON.stringify(o.body):undefined});const tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null;}catch(e){}if(!r.ok)throw new Error((j&&(j.message||j.hint))||('Request failed ('+r.status+')'));return j;}
async function load(force){if(S.loaded&&!force)return;S.err='';
  const base=fromCfg();let db=[];
  try{db=await api('tt_videos?select=*&order=created_at.desc&limit=500');}catch(e){S.err='';db=[];}
  S.db=db||[];const ids=new Set(base.map(x=>x.id));
  S.items=base.concat(S.db.filter(r=>r.status==='approved'&&!ids.has(r.video_id)).map(r=>({id:r.video_id,user:r.username,url:r.url,title:r.title,cat:r.category,featured:r.featured,playlist:'',added:(r.created_at||'').slice(0,10),src:'db'})));
  try{const u=window.__cloud&&window.__cloud.user();S.admin=false;if(u){const a=await api('bi_admins?select=user_id');S.admin=!!(a&&a.length);S.mine=S.db.filter(r=>r.user_id===u.id);}}catch(e){}
  S.loaded=true;paint();}
/* ---------- player (one at a time, created on demand) ---------- */
const PQ='?controls=1&progress_bar=1&play_button=1&volume_control=1&fullscreen_button=1&music_info=1&description=1&rel=0&autoplay=0&loop=0&closed_caption=1';
let activeBox=null,tmo=0;
function stop(){clearTimeout(tmo);if(activeBox&&activeBox.isConnected){const b=activeBox;b.classList.remove('on');b.innerHTML=b._poster||'';}activeBox=null;}
function startPlayer(box,id,url){
  stop();activeBox=box;box._poster=box._poster||box.innerHTML;box.classList.add('on');
  box.innerHTML='<div class="tk-load"><i></i><span>Loading video…</span></div>';
  const f=document.createElement('iframe');f.src='https://www.tiktok.com/player/v1/'+encodeURIComponent(id)+PQ;f.allow='fullscreen; encrypted-media; picture-in-picture';f.setAttribute('allowfullscreen','');f.title='TikTok video';f.referrerPolicy='strict-origin-when-cross-origin';f.className='tk-if';
  f.onload=()=>{const l=box.querySelector('.tk-load');if(l)l.remove();clearTimeout(tmo);};
  box.appendChild(f);
  tmo=setTimeout(()=>fail(box,url),14000);}
function fail(box,url){if(!box.isConnected)return;const f=box.querySelector('iframe');if(f)f.remove();box.innerHTML=`<div class="tk-err"><b>Video unavailable</b><span>It may be private, removed, or not embeddable.</span><a class="pl-btn s" href="${E(url)}" target="_blank" rel="noopener">Open on TikTok</a></div>`;}
window.addEventListener('message',e=>{let hn='';try{hn=new URL(e.origin).hostname;}catch(er){return;}if(!/(^|\.)tiktok\.com$/.test(hn))return;const d=e.data;if(!d||!d['x-tiktok-player'])return;
  if(d.type==='onPlayerReady'){const l=activeBox&&activeBox.querySelector('.tk-load');if(l)l.remove();clearTimeout(tmo);}
  else if(d.type==='onError'&&activeBox){fail(activeBox,activeBox.dataset.url||'https://www.tiktok.com');}});
window.__tiktokClose=()=>stop();
/* ---------- views ---------- */
const ini=u=>E((u||'?')[0].toUpperCase());
function card(v,big){return `<article class="tk-card${big?' big':''}"><div class="tk-media" data-url="${E(v.url)}" data-id="${E(v.id)}"><button class="tk-poster" data-play="${E(v.id)}" aria-label="Play ${E(v.title)}"><span class="tk-av">${ini(v.user)}</span><span class="tk-pt">${E(v.title)}</span><span class="tk-pl" aria-hidden="true">▶</span></button></div>
  <div class="tk-meta"><b>${E(v.title)}</b><small><a data-creator="${E(v.user)}" href="#">@${E(v.user)}</a> · ${E(CAT[v.cat]||'Other')}${v.featured?' · <span class="pl-badge sp">FEATURED</span>':''}</small></div></article>`;}
function filt(L){const q=S.q.toLowerCase();return L.filter(v=>(!S.cat||v.cat===S.cat)&&(!q||v.title.toLowerCase().includes(q)||v.user.toLowerCase().includes(q)));}
const byDate=L=>L.slice().sort((a,b)=>String(b.added).localeCompare(String(a.added)));
function feed(L,title,sub){const T=L.length,shown=L.slice(0,S.n);
  return `<div class="pl-top"><h2>${title}</h2><small>${T} video${T===1?'':'s'}</small></div>${sub?`<p class="pl-small" style="margin:0 4px 10px">${sub}</p>`:''}
   ${T?`<div class="tk-feed" id="tkFeed">${shown.map(v=>card(v)).join('')}</div><div class="tk-pager"><button class="pl-btn s" data-nav="-1" aria-label="Previous video">‹ Previous</button><button class="pl-btn s" data-nav="1" aria-label="Next video">Next ›</button></div>${T>S.n?'<div class="pl-row" style="justify-content:center;margin-top:10px"><button class="pl-btn" data-more="1">Load more</button></div>':''}`:empty()}`;}
function empty(){return `<div class="pl-empty">No videos here yet.<br><small>Videos are added by the site owner or approved from user submissions.</small><br><button class="pl-btn" data-tab="submit">Submit a video</button></div>`;}
const catChips=()=>`<div class="pl-chips tk-chips"><button data-cat="" class="${S.cat?'':'on'}">All</button>${CFG.categories.map(([k,n])=>`<button data-cat="${k}" class="${S.cat===k?'on':''}">${E(n)}</button>`).join('')}</div>`;
function vDiscover(){const L=filt(S.items),feat=L.filter(v=>v.featured);
  return catChips()+(feat.length&&!S.q&&!S.cat?`<h3 class="pl-h">Featured</h3><div class="tk-row">${feat.slice(0,8).map(v=>card(v)).join('')}</div>`:'')+feed(byDate(L),'Discover','A curated feed of public TikTok posts. It is not TikTok’s personalised For You feed.');}
function vTrending(){const L=filt(S.items).filter(v=>v.featured);return catChips()+feed(byDate(L),'Trending','Our featured picks. Trending here means hand-picked by us, not ranked by TikTok.');}
function vLatest(){return catChips()+feed(byDate(filt(S.items)),'Latest added');}
function vCats(){const c=k=>S.items.filter(v=>v.cat===k).length;return `<div class="pl-top"><h2>Categories</h2></div><div class="tk-cats">${CFG.categories.map(([k,n])=>`<button data-cat="${k}" data-tab="discover"><b>${E(n)}</b><small>${c(k)} video${c(k)===1?'':'s'}</small></button>`).join('')}</div>`;}
function vCreators(){const m={};S.items.forEach(v=>(m[v.user]=m[v.user]||[]).push(v));const names=Object.keys(m).sort();
  if(S.cr){const u=S.cr;return `<button class="pl-back" data-tab="creators">‹ Creators</button><div class="pl-sec"><h3>@${E(u)}</h3><p class="pl-small">Official TikTok profile embed. It loads from tiktok.com only when you open it, and shows public information and recent videos when TikTok supports it.</p><div id="tkProf"><button class="pl-btn" data-loadprof="${E(u)}">Load profile</button></div><a class="pl-btn s" style="margin-top:10px" href="https://www.tiktok.com/@${E(u)}" target="_blank" rel="noopener">Open on TikTok</a></div>${feed(byDate(m[u]||[]),'Videos on this hub')}`;}
  return `<div class="pl-top"><h2>Creators</h2><small>${names.length}</small></div>${names.length?`<div class="pl-list">${names.map(u=>`<button class="pl-mini" data-creator="${E(u)}"><span class="pl-logo pl-ini">${ini(u)}</span><span><b>@${E(u)}</b><small>${m[u].length} video${m[u].length===1?'':'s'} on this hub</small></span></button>`).join('')}</div>`:empty()}`;}
function plItems(p){return S.items.filter(v=>v.playlist===p.id).slice(0,20);}
function vPlaylists(){const P=(CFG.playlists||[]);
  if(S.pl){const p=P.find(x=>x.id===S.pl),L=p?plItems(p):[];if(p&&L.length){const v=L[Math.min(S.plI,L.length-1)];return `<button class="pl-back" data-tab="playlists" data-clr="1">‹ Playlists</button><div class="pl-top"><h2>${E(p.title)}</h2><small>${S.plI+1} / ${L.length}</small></div>${p.desc?`<p class="pl-small" style="margin:0 4px 10px">${E(p.desc)}</p>`:''}<div class="tk-pl-wrap">${card(v,true)}<div class="tk-pager"><button class="pl-btn s" data-pln="-1" ${S.plI<=0?'disabled':''}>‹ Previous</button><button class="pl-btn" data-pln="1" ${S.plI>=L.length-1?'disabled':''}>Next ›</button></div></div><div class="pl-list" style="margin-top:12px">${L.map((x,i)=>`<button class="pl-mini ${i===S.plI?'tk-cur':''}" data-pli="${i}"><b style="flex:1">${i+1}. ${E(x.title)}</b><small>@${E(x.user)}</small></button>`).join('')}</div>`;}}
  const pub=CFG.publicPlaylists||[];
  return `<div class="pl-top"><h2>Playlists</h2></div>${P.length?`<div class="tk-cats">${P.map(p=>`<button data-pl="${E(p.id)}"><b>${E(p.title)}</b><small>${plItems(p).length} video(s)${p.desc?' · '+E(p.desc):''}</small></button>`).join('')}</div>`:'<div class="pl-empty">No custom playlists yet.</div>'}
   ${pub.length?`<h3 class="pl-h">Public TikTok playlists</h3><div class="pl-list">${pub.filter(x=>/^https:\/\/(www\.)?tiktok\.com\//.test(x.url)).map(x=>`<a class="pl-mini" href="${E(x.url)}" target="_blank" rel="noopener"><b style="flex:1">${E(x.title)}</b><small>Open on TikTok ↗</small></a>`).join('')}</div>`:''}
   <p class="pl-small" style="margin:14px 4px">Custom playlists hold up to 20 posts and play one at a time. This does not give access to every TikTok video.</p>`;}
function vSubmit(){const u=window.__cloud&&window.__cloud.user();
  const mine=S.mine.length?`<h3 class="pl-h">Your submissions</h3><div class="pl-list">${S.mine.map(r=>`<div class="pl-mini"><span style="flex:1"><b>${E(r.title)}</b><small>@${E(r.username)}</small></span><span class="pl-badge ${r.status==='approved'?'ok':r.status==='rejected'?'demo':''}">${r.status.toUpperCase()}</span></div>`).join('')}</div>`:'';
  return `<div class="pl-top"><h2>Submit a video</h2></div>${u?`<form id="tkSf" class="pl-form"><div class="pl-fi"><label>TikTok video URL</label><input name="url" required placeholder="https://www.tiktok.com/@username/video/1234567890123456789" inputmode="url" autocomplete="off"></div><div class="pl-fi"><label>Title</label><input name="title" required minlength="3" maxlength="100"></div><div class="pl-fi"><label>Category</label><select name="category">${CFG.categories.map(([k,n])=>`<option value="${k}">${E(n)}</option>`).join('')}</select></div><button class="pl-btn">Submit for review</button><p class="pl-small">Every submission is reviewed before it appears. Only public tiktok.com post links are accepted (no short links). Maximum 5 per day.</p></form>`:'<div class="pl-note">Log in to submit a video.</div>'}${mine}`;}
function vReview(){const BULK=`<h3 class="pl-h">Bulk add (approved at once)</h3><form id="tkBf" class="pl-form"><div class="pl-fi"><label>Category for all</label><select name="category">\${CFG.categories.map(([k,n])=>\`<option value="\${k}">\${E(n)}</option>\`).join('')}</select></div><div class="pl-fi"><label>One public TikTok post URL per line (optional: url | title). Up to 300.</label><textarea name="list" rows="8" placeholder="https://www.tiktok.com/@user/video/1234567890123456789 | My title"></textarea></div><button class="pl-btn">Add all</button></form>\`;`;const L=S.db.filter(r=>r.status==='pending');return `<div class="pl-top"><h2>Review queue</h2><small>${L.length} pending</small></div>${L.length?L.map(r=>`<div class="pl-rv"><b>${E(r.title)}</b><p class="pl-small">@${E(r.username)} · ${E(CAT[r.category]||'')}<br><a href="${E(r.url)}" target="_blank" rel="noopener">${E(r.url)}</a></p><div class="pl-row"><button class="pl-btn s" data-rv="approved" data-id="${r.id}">Approve</button><button class="pl-btn s" data-rv="approved" data-feat="1" data-id="${r.id}">Approve + feature</button><button class="pl-btn s dng" data-rv="rejected" data-id="${r.id}">Reject</button></div></div>`).join(''):'<div class="pl-empty">Nothing waiting.</div>'}${BULK}<h3 class="pl-h">Approved (remove)</h3>${S.db.filter(r=>r.status==='approved').map(r=>`<div class="pl-mini"><span style="flex:1"><b>${E(r.title)}</b><small>@${E(r.username)}</small></span><button class="pl-btn s dng" data-del="${r.id}">Delete</button></div>`).join('')||'<div class="pl-empty">None.</div>'}`;}
function paint(){
  stop();
  const tabs=TABS.concat(S.admin?[['review','Review']]:[]);
  const body=!S.loaded?'<div class="tk-sk"><div class="pl-skel"></div><div class="pl-skel"></div></div>':({discover:vDiscover,trending:vTrending,latest:vLatest,categories:vCats,creators:vCreators,playlists:vPlaylists,submit:vSubmit,review:vReview}[S.tab]||vDiscover)();
  const sb=['discover','trending','latest'].includes(S.tab)?`<div class="tk-search"><input id="tkQ" type="search" placeholder="Search videos or creators…" value="${E(S.q)}" aria-label="Search"></div>`:'';
  root.innerHTML=`<div class="pl"><div class="pl-top"><h2>TIKTOK VIDEO HUB</h2></div><div class="pl-nav" id="tkNav">${tabs.map(([k,n])=>`<button data-tab="${k}" class="${S.tab===k?'on':''}">${n}</button>`).join('')}</div>${sb}${body}<p class="pl-foot">Curated public TikTok posts shown with TikTok’s official embed player. This site is not affiliated with or endorsed by TikTok. Videos that are removed or made private on TikTok stop working here.</p></div>`;
  const on=$('#tkNav .on');if(on&&on.scrollIntoView)try{on.scrollIntoView({inline:'center',block:'nearest'});}catch(e){}
  const f=$('#tkSf');if(f)f.onsubmit=submit;const bf=$('#tkBf');if(bf)bf.onsubmit=bulk;}
async function bulk(e){e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),rows=[],seen=new Set(),bad=[];
  d.list.split('\n').map(s=>s.trim()).filter(Boolean).forEach(l=>{const [u,...t]=l.split('|'),p=parseUrl(u);if(!p){bad.push(l.slice(0,50));return;}if(seen.has(p.id))return;seen.add(p.id);rows.push({url:p.url,video_id:p.id,username:p.user,title:(t.join('|').trim()||'@'+p.user+' video').slice(0,100),category:d.category,status:'approved'});});
  if(bad.length)return toast(bad.length+' invalid line(s), e.g. '+bad[0]);if(!rows.length)return toast('Nothing to add.');if(rows.length>300)return toast('Max 300 at a time.');
  const b=f.querySelector('button');b.disabled=true;try{await api('tt_videos?on_conflict=video_id',{method:'POST',prefer:'resolution=ignore-duplicates,return=minimal',body:rows});toast(rows.length+' videos processed (duplicates skipped).');await load(true);}catch(er){toast(er.message);b.disabled=false;}}
async function submit(e){e.preventDefault();const f=e.target,b=f.querySelector('button'),d=Object.fromEntries(new FormData(f));const p=parseUrl(d.url);
  if(!p)return toast('Please paste a full public TikTok post URL (tiktok.com/@user/video/…).');if(d.title.trim().length<3)return toast('Title is too short.');
  b.disabled=true;try{await api('tt_videos',{method:'POST',prefer:'return=minimal',body:{url:p.url,video_id:p.id,username:p.user,title:d.title.trim(),category:d.category}});toast('Submitted. It will appear after review.');await load(true);}
  catch(er){toast(/duplicate|unique/i.test(er.message)?'This video was already submitted.':er.message);b.disabled=false;}}
/* ---------- events ---------- */
root.addEventListener('click',async e=>{const t=e.target.closest('[data-play],[data-tab],[data-cat],[data-more],[data-nav],[data-creator],[data-loadprof],[data-pl],[data-pln],[data-pli],[data-rv],[data-del]');if(!t)return;const D=t.dataset;
  if(D.creator!==undefined){e.preventDefault();S.cr=D.creator;S.tab='creators';return paint();}
  if(D.play){const box=t.closest('.tk-media');return startPlayer(box,D.play,box.dataset.url);}
  if(D.cat!==undefined){S.cat=D.cat;S.n=9;if(D.tab)S.tab=D.tab;return paint();}
  if(D.tab){S.tab=D.tab;if(D.tab==='creators')S.cr=null;if(D.clr)S.pl=null;if(D.tab==='playlists')S.pl=null;S.n=9;return paint();}
  if(D.more){S.n+=9;return paint();}
  if(D.nav){const F=$('#tkFeed');if(!F)return;const cs=[...F.children],y=F.scrollTop,w=F.clientWidth>0&&getComputedStyle(F).display==='flex';
    let idx=cs.findIndex(c=>(w?c.offsetLeft:c.offsetTop)>=(w?F.scrollLeft:y)-2);if(idx<0)idx=0;const nx=Math.max(0,Math.min(cs.length-1,idx+(+D.nav)));cs[nx].scrollIntoView({behavior:'smooth',block:'nearest',inline:'start'});return;}
  if(D.pl){S.pl=D.pl;S.plI=0;return paint();}
  if(D.pln){S.plI+=+D.pln;return paint();}if(D.pli){S.plI=+D.pli;return paint();}
  if(D.loadprof){const h=$('#tkProf'),u=D.loadprof;h.innerHTML=`<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@${E(u)}" data-unique-id="${E(u)}" data-embed-type="creator" style="max-width:780px;min-width:288px"><section><a target="_blank" rel="noopener" href="https://www.tiktok.com/@${E(u)}">@${E(u)}</a></section></blockquote>`;
    const s=document.createElement('script');s.async=true;s.src='https://www.tiktok.com/embed.js';s.onerror=()=>{h.innerHTML='<div class="pl-empty">Could not load the TikTok profile embed.</div>';};document.body.appendChild(s);return;}
  if(D.rv){try{await api('tt_videos?id=eq.'+D.id,{method:'PATCH',prefer:'return=minimal',body:{status:D.rv,featured:!!D.feat}});toast('Done.');await load(true);}catch(er){toast(er.message);}return;}
  if(D.del){if(!confirm('Delete this video?'))return;try{await api('tt_videos?id=eq.'+D.del,{method:'DELETE',prefer:'return=minimal'});await load(true);}catch(er){toast(er.message);}}});
let qt=0;root.addEventListener('input',e=>{if(e.target.id==='tkQ'){S.q=e.target.value;S.n=9;clearTimeout(qt);qt=setTimeout(()=>{paint();const q=$('#tkQ');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length);}},300);}});
window.__tiktokOpen=()=>{if(!S.loaded)load();else paint();};
})();
