/* PLATFORM: Broker Intelligence (research directory). Reads/writes Supabase tables bi_*; RLS decides who can edit. */
(function(){
'use strict';
const root=document.getElementById('pgPlat');if(!root)return;
const SU=window.__SUPA||{};const URLB=SU.url,KEY=SU.key;
const $=(s,r)=>(r||root).querySelector(s),$$=(s,r)=>[...(r||root).querySelectorAll(s)];
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{try{const x=new URL(u);return x.protocol==='https:'||x.protocol==='http:'?x.href:'';}catch(e){return '';}};
const toast=m=>{try{window.__toast(m);}catch(e){alert(m);}};
const CATS=[['forex_broker','Forex Brokers','Forex Broker'],['prop_firm','Prop Firms','Prop Firm'],['funded_account','Funded Accounts','Funded Account'],['platform','Trading Platforms','Trading Platform']];
const CN=Object.fromEntries(CATS.map(c=>[c[0],c[2]]));
const W_PROP={transparency:['Transparency & Verification',25],conditions:['Trading Conditions',20],payout:['Payout Reliability',20],rules:['Rules & Restrictions',15],fees:['Fees & Pricing',10],support:['Customer Support',5],feedback:['User Feedback',5]};
const W_FX={regulation:['Regulation & Safety',30],conditions:['Trading Conditions',20],fees:['Fees & Pricing',20],platforms:['Platforms & Tools',10],transparency:['Transparency',10],support:['Customer Support',5],feedback:['User Feedback',5]};
const WT=c=>c==='prop_firm'||c==='funded_account'?W_PROP:W_FX;
const PROP_F=[['challenge_type','Challenge type','t'],['account_size','Account size (USD)','n'],['challenge_fee','Challenge fee (USD)','n'],['profit_split','Profit split (%)','n'],['daily_dd','Daily drawdown (%)','n'],['max_dd','Max drawdown (%)','n'],['payout_freq','Payout frequency','t'],['news_trading','News trading allowed','b'],['weekend_holding','Weekend holding allowed','b'],['restrictions','Trading restrictions','t'],['profit_target','Profit target','t'],['min_days','Minimum trading days','n'],['consistency','Consistency rules','t'],['payout_rules','Payout rules','t'],['refund','Refund policy','t'],['scaling','Scaling plan','t'],['country','Country','t'],['account_types','Account types (comma separated)','l'],['deposit','Deposit methods','t'],['withdrawal','Withdrawal','t']];
const FIELDS={forex_broker:[['country','Country','t'],['spread','Spread (pips, from)','n'],['commission','Commission (USD per lot)','n'],['leverage','Max leverage (1:x)','n'],['account_types','Account types (comma separated)','l'],['execution','Execution model','t'],['swap','Swap fees','t'],['nbp','Negative balance protection','b'],['fund_protection','Client fund protection','t'],['license','Regulatory license info','t'],['deposit','Deposit methods','t'],['withdrawal','Withdrawal','t']],prop_firm:PROP_F,funded_account:PROP_F,platform:[['platform_type','Type','t'],['asset_classes','Asset classes (comma separated)','l'],['pricing','Pricing','t'],['devices','Devices','t'],['country','Country','t'],['features','Key features','t']]};
const FILT={forex_broker:[['country','Country','sel'],['regulation','Regulation','selr'],['min_deposit','Max minimum deposit ($)','max','col'],['spread','Max spread (pips)','max'],['commission','Max commission','max'],['leverage','Min leverage (1:x)','min'],['platform','Trading platform','selp'],['account_type','Account type','sell']],
 prop_firm:[['challenge_type','Challenge type','sel'],['account_size','Account size','sel'],['challenge_fee','Max challenge fee ($)','max'],['profit_split','Min profit split (%)','min'],['daily_dd','Min daily drawdown (%)','min'],['max_dd','Min max drawdown (%)','min'],['payout_freq','Payout frequency','sel'],['news_trading','News trading','bool'],['weekend_holding','Weekend holding','bool'],['restrictions','Restrictions contain','txt']],
 platform:[['platform_type','Type','sel'],['country','Country','sel']]};
FILT.funded_account=FILT.prop_firm;
const SORTS=[['score','Highest research score'],['fees','Lowest fees'],['reviews','Most reviewed'],['updated','Recently updated'],['alpha','Alphabetical']];
const UK={launch:'New company',fees:'Fees updated',plan:'New account plan',rules:'Trading rules',payout:'Payout policy',regulation:'Regulation',other:'Update'};
const S={all:[],loaded:false,err:'',upd:[],spons:[],rev:{},admin:false,sub:'overview',slug:'',cmp:[],f:{},sort:'score',q:'',adm:'companies',edit:null};
/* ---------- API ---------- */
async function tok(){try{const c=window.__cloud&&window.__cloud.sb();if(c){const{data}=await c.auth.getSession();if(data&&data.session)return data.session.access_token;}}catch(e){}return KEY;}
async function api(path,o){o=o||{};const t=await tok(),r=await fetch(URLB+'/rest/v1/'+path,{method:o.method||'GET',headers:{apikey:KEY,authorization:'Bearer '+t,'content-type':'application/json',prefer:o.prefer||'return=representation',...(o.h||{})},body:o.body?JSON.stringify(o.body):undefined});
  const tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null;}catch(e){}if(!r.ok)throw new Error((j&&(j.message||j.hint))||('Request failed ('+r.status+')'));return j;}
const me=()=>window.__cloud&&window.__cloud.user();
async function load(force){
  if(S.loaded&&!force)return;S.err='';paint();
  try{
    const [c,u,sp,rv]=await Promise.all([api('bi_companies?select=*&order=name'),api('bi_updates?select=*&order=published_on.desc&limit=60'),api('bi_sponsored?select=*&order=created_at.desc'),api('bi_reviews?select=company_id,rating&status=eq.approved&limit=5000')]);
    S.all=c||[];S.upd=u||[];S.spons=sp||[];S.rev={};(rv||[]).forEach(x=>{const r=S.rev[x.company_id]||(S.rev[x.company_id]={n:0,s:0});r.n++;r.s+=x.rating;});
    S.loaded=true;
    try{const a=me()?await api('bi_admins?select=user_id'):[];S.admin=!!(a&&a.length);}catch(e){S.admin=false;}
  }catch(e){S.err=e.message||'Could not load data';}
  paint();
}
/* ---------- helpers ---------- */
const pub=()=>S.all.filter(c=>c.status==='published');
const byCat=c=>pub().filter(x=>x.category===c);
const ranks=()=>{const R={};CATS.forEach(([k])=>{byCat(k).filter(x=>x.score!=null).sort((a,b)=>b.score-a.score).forEach((x,i)=>R[x.id]=i+1);});return R;};
const dv=(c,k)=>{const v=(c.data||{})[k];return v===undefined||v===null||v===''?null:v;};
const fmtV=(v,t)=>v==null?'<span class="pl-na">Not available</span>':t==='b'?(v?'Yes':'No'):Array.isArray(v)?E(v.join(', ')):E(v);
const money=n=>n==null?'—':'$'+Number(n).toLocaleString('en-US');
const dt=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):null;
const logo=c=>c.logo_url&&safeUrl(c.logo_url)?`<img class="pl-logo" src="${E(safeUrl(c.logo_url))}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'pl-logo pl-ini',textContent:'${E(c.name[0]).toUpperCase()}'}))">`:`<span class="pl-logo pl-ini">${E(c.name[0]).toUpperCase()}</span>`;
const demoB=c=>c.is_demo?'<span class="pl-badge demo">DEMO DATA</span>':'';
const ring=s=>s==null?'<div class="pl-score na" title="Not scored: verified metrics are incomplete"><b>—</b><small>Not scored</small></div>':`<div class="pl-score" style="--p:${s}"><b>${Math.round(s)}</b><small>Score</small></div>`;
const rating=id=>{const r=S.rev[id];return r?`★ ${(r.s/r.n).toFixed(1)} (${r.n})`:'No reviews yet';};
const feeVal=c=>{const d=c.data||{};if(c.category==='forex_broker'){return d.spread!=null?Number(d.spread)+Number(d.commission||0)/10:null;}if(c.category==='platform')return null;return d.challenge_fee!=null?Number(d.challenge_fee):null;};
const keyInfo=c=>{const d=c.data||{};return c.category==='forex_broker'?['Min deposit',c.min_deposit!=null?money(c.min_deposit):null]:c.category==='platform'?['Type',d.platform_type||null]:['Account size',d.account_size!=null?money(d.account_size):null];};
/* ---------- routing ---------- */
function hash(){return '#platform'+(S.sub==='overview'?'':'/'+(S.sub==='profile'?'c/'+S.slug:S.sub==='compare'?'compare/'+S.cmp.map(x=>x.slug||x).join(','):S.sub));}
window.__platHash=hash;
function parse(){const h=location.hash.replace(/^#platform\/?/,'');if(!h)return;const p=h.split('/');
  if(p[0]==='c'&&p[1]){S.sub='profile';S.slug=p[1];}else if(p[0]==='compare'){S.sub='compare';S.cmp=(p[1]||'').split(',').filter(Boolean).slice(0,4);}else if(p[0]==='admin')S.sub='admin';else if(CATS.some(c=>c[0]===p[0]))S.sub=p[0];}
function go(sub,slug){S.sub=sub;if(slug!=null)S.slug=slug;try{history.replaceState(null,'',hash());}catch(e){}paint();window.scrollTo(0,0);}
/* ---------- shell ---------- */
const NAV=[['overview','Overview'],['forex_broker','Forex Brokers'],['prop_firm','Prop Firms'],['funded_account','Funded Accounts'],['platform','Trading Platforms'],['compare','Compare']];
function paint(){
  const nav=NAV.concat(S.admin?[['admin','Admin']]:[]).map(([k,n])=>`<button data-go="${k}" class="${S.sub===k||(S.sub==='profile'&&k===(S.all.find(c=>c.slug===S.slug)||{}).category)?'on':''}">${n}${k==='compare'&&S.cmp.length?` <i>${S.cmp.length}</i>`:''}</button>`).join('');
  let body='';
  if(S.err)body=`<div class="pl-empty">Could not load data.<br><small>${E(S.err)}</small><br><button class="pl-btn" data-act="retry">Try again</button></div>`;
  else if(!S.loaded)body='<div class="pl-skel"></div><div class="pl-skel"></div><div class="pl-skel"></div>';
  else body=S.sub==='overview'?vOverview():S.sub==='profile'?vProfile():S.sub==='compare'?vCompare():S.sub==='admin'?(S.admin?vAdmin():'<div class="pl-empty">Admin access required.</div>'):vList(S.sub);
  root.innerHTML=`<div class="pl"><div class="pl-nav" id="plNav">${nav}</div>${body}<p class="pl-foot">Independent research directory. Information may change; always verify on the official website. Not financial advice. Sponsored content is labelled and never changes organic rankings.</p></div>`;
  const on=$('#plNav .on');if(on&&on.scrollIntoView)try{on.scrollIntoView({inline:'center',block:'nearest'});}catch(e){}
  if(S.sub==='overview')wireSearch();
}
function sponsoredCard(s){const co=S.all.find(c=>c.id===s.company_id),l=safeUrl(s.link||(co&&co.website)||'');return `<div class="pl-sp"><span class="pl-badge sp">SPONSORED</span><b>${E(s.headline)}</b>${s.body?`<p>${E(s.body)}</p>`:''}<div class="pl-row">${co?`<button class="pl-btn s" data-prof="${E(co.slug)}">${E(co.name)}</button>`:''}${l?`<a class="pl-btn s" href="${E(l)}" target="_blank" rel="noopener sponsored nofollow">Visit</a>`:''}</div></div>`;}
/* ---------- overview ---------- */
function vOverview(){
  const P=pub(),cnt=k=>P.filter(c=>c.category===k).length,recent=P.slice().sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at)).slice(0,5);
  const feat=S.spons.filter(s=>s.kind==='featured'||s.kind==='banner'),ofr=S.spons.filter(s=>s.kind==='offer'||s.kind==='listing'||s.kind==='review');
  return `<section class="pl-hero"><h1>Discover. Compare. Trade Smarter.</h1><p>Independent research, transparent rankings and detailed comparisons of global trading companies.</p>
   <div class="pl-search"><input id="plQ" placeholder="Search a company…" autocomplete="off" aria-label="Search companies"><div class="pl-ac" id="plAc" hidden></div></div>
   <div class="pl-chips">${CATS.map(([k,n])=>`<button data-go="${k}">${n}</button>`).join('')}<button data-go="compare">Compare</button></div></section>
   <div class="pl-stats"><div><b>${P.length}</b><small>Companies listed</small></div><div><b>${cnt('forex_broker')}</b><small>Forex brokers</small></div><div><b>${cnt('prop_firm')}</b><small>Prop firms</small></div><div><b>${cnt('funded_account')+cnt('platform')}</b><small>Funded accounts & platforms</small></div></div>
   ${feat.length?`<h3 class="pl-h">Featured</h3><div class="pl-grid2">${feat.map(sponsoredCard).join('')}</div>`:''}
   <h3 class="pl-h">Recently updated</h3>${recent.length?`<div class="pl-list">${recent.map(c=>`<button class="pl-mini" data-prof="${E(c.slug)}">${logo(c)}<span><b>${E(c.name)}</b><small>${CN[c.category]} · updated ${dt(c.updated_at)}</small></span>${c.score!=null?`<i>${Math.round(c.score)}</i>`:''}</button>`).join('')}</div>`:'<div class="pl-empty">No companies yet.</div>'}
   ${ofr.length?`<h3 class="pl-h">Offers</h3><div class="pl-grid2">${ofr.map(sponsoredCard).join('')}</div>`:''}
   <h3 class="pl-h">Latest updates</h3>${vUpdates(S.upd.slice(0,6))}
   <div class="pl-note"><b>How we rank.</b> Scores are calculated automatically from verified metrics with fixed weights (see each profile). A company without complete, verified data is shown as <i>Not scored</i>. Paid placements never influence the ranking.</div>`;}
function vUpdates(L){if(!L.length)return '<div class="pl-empty">No updates published yet.</div>';return `<div class="pl-list">${L.map(u=>{const c=S.all.find(x=>x.id===u.company_id),l=safeUrl(u.source_url);return `<div class="pl-upd"><span class="pl-badge">${UK[u.kind]||'Update'}</span><b>${E(u.title)}</b>${u.body?`<p>${E(u.body)}</p>`:''}<small>${c?E(c.name)+' · ':''}${dt(u.published_on)}${l?` · <a href="${E(l)}" target="_blank" rel="noopener">Source</a>`:''}</small></div>`;}).join('')}</div>`;}
function wireSearch(){const q=$('#plQ'),ac=$('#plAc');if(!q)return;q.oninput=()=>{const v=q.value.trim().toLowerCase();if(!v){ac.hidden=true;return;}const m=pub().filter(c=>c.name.toLowerCase().includes(v)).slice(0,6);ac.innerHTML=m.length?m.map(c=>`<button data-prof="${E(c.slug)}">${logo(c)}<span>${E(c.name)}<small>${CN[c.category]}</small></span></button>`).join(''):'<div class="pl-na" style="padding:10px">No match</div>';ac.hidden=false;};q.onkeydown=e=>{if(e.key==='Enter'){const m=pub().find(c=>c.name.toLowerCase().includes(q.value.trim().toLowerCase()));if(m)go('profile',m.slug);}};}
/* ---------- listing ---------- */
function opts(L,get){const s=new Set();L.forEach(c=>{const v=get(c);(Array.isArray(v)?v:[v]).forEach(x=>{if(x!==null&&x!==undefined&&x!=='')s.add(String(x));});});return [...s].sort((a,b)=>isNaN(a)||isNaN(b)?a.localeCompare(b):a-b);}
function getF(c,k){const d=c.data||{};switch(k){case 'regulation':return (c.regulation||'').split(/[,;/]/).map(x=>x.trim()).filter(Boolean);case 'platform':return c.platforms||[];case 'account_type':return d.account_types||[];case 'min_deposit':return c.min_deposit;default:return d[k];}}
function applyF(L,cat){const F=S.f[cat]||{};return L.filter(c=>{for(const [k,,t,src] of FILT[cat]||[]){const v=F[k];if(v===undefined||v===''||v===false)continue;const x=getF(c,k);
    if(t==='max'){if(x==null||Number(x)>Number(v))return false;}else if(t==='min'){if(x==null||Number(x)<Number(v))return false;}else if(t==='bool'){if(x!==true)return false;}else if(t==='txt'){if(!String(x||'').toLowerCase().includes(String(v).toLowerCase()))return false;}else{const arr=Array.isArray(x)?x.map(String):[String(x)];if(x==null||!arr.includes(String(v)))return false;}}return true;});}
function vList(cat){
  const R=ranks(),all=byCat(cat),F=S.f[cat]||(S.f[cat]={}),q=S.q.toLowerCase();let L=applyF(all,cat).filter(c=>!q||c.name.toLowerCase().includes(q));
  const cmpf={score:(a,b)=>(b.score==null?-1:b.score)-(a.score==null?-1:a.score),fees:(a,b)=>(feeVal(a)==null?1e9:feeVal(a))-(feeVal(b)==null?1e9:feeVal(b)),reviews:(a,b)=>((S.rev[b.id]||{}).n||0)-((S.rev[a.id]||{}).n||0),updated:(a,b)=>new Date(b.updated_at)-new Date(a.updated_at),alpha:(a,b)=>a.name.localeCompare(b.name)};L.sort(cmpf[S.sort]);
  const fl=(FILT[cat]||[]).map(([k,n,t])=>{const v=F[k]??'';let inp='';
    if(t==='max'||t==='min')inp=`<input data-f="${k}" type="number" inputmode="decimal" min="0" value="${E(v)}" placeholder="Any">`;
    else if(t==='bool')inp=`<label class="pl-chk"><input data-f="${k}" type="checkbox" ${v?'checked':''}> Required</label>`;
    else if(t==='txt')inp=`<input data-f="${k}" value="${E(v)}" placeholder="Any">`;
    else{const o=opts(all,c=>getF(c,k));inp=`<select data-f="${k}"><option value="">Any</option>${o.map(x=>`<option ${String(v)===x?'selected':''}>${E(x)}</option>`).join('')}</select>`;}
    return `<div class="pl-fi"><label>${n}</label>${inp}</div>`;}).join('');
  const active=Object.values(F).some(v=>v!==''&&v!==false&&v!==undefined);
  return `<div class="pl-top"><h2>${CATS.find(c=>c[0]===cat)[1]}</h2><small>${L.length} of ${all.length} shown</small></div>
   <div class="pl-bar"><input id="plLq" placeholder="Search in list…" value="${E(S.q)}"><select id="plSort" aria-label="Sort">${SORTS.map(([k,n])=>`<option value="${k}" ${S.sort===k?'selected':''}>${n}</option>`).join('')}</select><button class="pl-btn s" data-act="ftog">Filters${active?' •':''}</button></div>
   <div class="pl-filters" id="plF" hidden>${fl}<div class="pl-row"><button class="pl-btn s" data-act="fclr">Clear filters</button></div></div>
   ${L.length?L.map(c=>card(c,R)).join(''):`<div class="pl-empty">${all.length?'No company matches these filters.':'No companies listed here yet.'}</div>`}`;}
function card(c,R){const k=keyInfo(c),inC=S.cmp.some(x=>(x.slug||x)===c.slug),w=safeUrl(c.website);
  return `<article class="pl-card"><div class="pl-ch">${logo(c)}<div class="pl-ct"><h3>${E(c.name)} ${demoB(c)}</h3><small>${R[c.id]?'Rank #'+R[c.id]+' · ':''}${CN[c.category]}</small></div>${ring(c.score)}</div>
   <dl class="pl-kv"><div><dt>Founded</dt><dd>${c.founded||'<span class="pl-na">—</span>'}</dd></div><div><dt>Headquarters</dt><dd>${E(c.hq)||'<span class="pl-na">—</span>'}</dd></div><div><dt>Regulation</dt><dd>${E(c.regulation)||'<span class="pl-na">—</span>'}</dd></div><div><dt>${k[0]}</dt><dd>${k[1]?E(k[1]):'<span class="pl-na">—</span>'}</dd></div><div><dt>Fees</dt><dd>${E(c.fees)||'<span class="pl-na">—</span>'}</dd></div><div><dt>Platforms</dt><dd>${(c.platforms||[]).length?E(c.platforms.join(', ')):'<span class="pl-na">—</span>'}</dd></div></dl>
   <div class="pl-cf"><small>${c.verified_at?'Verified '+dt(c.verified_at):'Not verified yet'} · ${rating(c.id)}</small><div class="pl-row"><button class="pl-btn" data-prof="${E(c.slug)}">View Profile</button><button class="pl-btn s ${inC?'on':''}" data-cmp="${E(c.slug)}">${inC?'✓ Added':'Compare'}</button>${w?`<a class="pl-btn s" href="${E(w)}" target="_blank" rel="noopener nofollow">Official Website</a>`:''}</div></div></article>`;}
/* ---------- profile ---------- */
function kvRows(c){const L=FIELDS[c.category]||[];return L.map(([k,n,t])=>`<div><dt>${n.replace(/ \(.*\)/,'')}</dt><dd>${fmtV(dv(c,k),t)}</dd></div>`).join('');}
function vProfile(){
  const c=S.all.find(x=>x.slug===S.slug);if(!c)return '<div class="pl-empty">Company not found.<br><button class="pl-btn" data-go="overview">Back</button></div>';
  const R=ranks(),w=safeUrl(c.website),inC=S.cmp.some(x=>(x.slug||x)===c.slug),W=WT(c.category),bd=c.score_breakdown&&c.score_breakdown.values;
  const sec=(t,b)=>`<section class="pl-sec"><h3>${t}</h3>${b}</section>`;
  const un=S.upd.filter(u=>u.company_id===c.id);
  return `<button class="pl-back" data-go="${c.category}">‹ ${CATS.find(x=>x[0]===c.category)[1]}</button>
   <article class="pl-card big"><div class="pl-ch">${logo(c)}<div class="pl-ct"><h2>${E(c.name)} ${demoB(c)}</h2><small>${R[c.id]?'Rank #'+R[c.id]+' · ':''}${CN[c.category]}${c.status!=='published'?' · '+c.status.toUpperCase():''}</small></div>${ring(c.score)}</div>
    <div class="pl-row">${w?`<a class="pl-btn" href="${E(w)}" target="_blank" rel="noopener nofollow">Official Website</a>`:''}<button class="pl-btn s ${inC?'on':''}" data-cmp="${E(c.slug)}">${inC?'✓ In comparison':'Compare'}</button></div></article>
   ${c.is_demo?'<div class="pl-note warn">This is a demo record used to show the layout. It is not real company information and is not scored.</div>':''}
   ${sec('Company overview',`<p>${c.summary?E(c.summary):'<span class="pl-na">Not available</span>'}</p><dl class="pl-kv"><div><dt>Founded</dt><dd>${c.founded||'<span class="pl-na">—</span>'}</dd></div><div><dt>Headquarters</dt><dd>${E(c.hq)||'<span class="pl-na">—</span>'}</dd></div><div><dt>Last verified</dt><dd>${dt(c.verified_at)||'<span class="pl-na">Not verified</span>'}</dd></div></dl>`)}
   ${c.background?sec('Company background',`<p>${E(c.background)}</p>`):''}
   ${sec('Regulation & legal status',`<p>${c.regulation?E(c.regulation):'<span class="pl-na">Not available</span>'}</p>`)}
   ${sec('Trading conditions, rules & pricing',`<dl class="pl-kv">${kvRows(c)}<div><dt>Minimum deposit</dt><dd>${c.min_deposit!=null?money(c.min_deposit):'<span class="pl-na">Not available</span>'}</dd></div><div><dt>Fees</dt><dd>${E(c.fees)||'<span class="pl-na">Not available</span>'}</dd></div></dl>`)}
   ${sec('Trading platforms',(c.platforms||[]).length?`<div class="pl-tags">${c.platforms.map(p=>`<span>${E(p)}</span>`).join('')}</div>`:'<span class="pl-na">Not available</span>')}
   ${sec('Pros & cons',`<div class="pl-pc"><div><h4>Pros</h4>${(c.pros||[]).length?'<ul>'+c.pros.map(x=>`<li>${E(x)}</li>`).join('')+'</ul>':'<span class="pl-na">Not available</span>'}</div><div><h4>Cons</h4>${(c.cons||[]).length?'<ul>'+c.cons.map(x=>`<li>${E(x)}</li>`).join('')+'</ul>':'<span class="pl-na">Not available</span>'}</div></div>`)}
   ${sec('Research score',c.score!=null&&bd?`<div class="pl-bars">${Object.entries(W).map(([k,[n,wt]])=>`<div><span>${n} <small>${wt}%</small></span><div class="pl-bar2"><i style="width:${bd[k]}%"></i></div><b>${Math.round(bd[k])}</b></div>`).join('')}</div><p class="pl-small">Score = weighted average of verified metrics. Paid placements are not an input.</p>`:`<p><span class="pl-na">Not scored.</span> ${c.is_demo?'Demo records are never scored.':'A score is shown only when every metric is verified.'}</p>`)}
   ${sec('Sources',(c.sources||[]).length?'<ul class="pl-src">'+c.sources.map(s=>{const l=safeUrl(s.url);return `<li>${l?`<a href="${E(l)}" target="_blank" rel="noopener">${E(s.label||l)}</a>`:E(s.label)}<small>${s.verified_at?' · verified '+dt(s.verified_at):''}</small></li>`;}).join('')+'</ul>':'<span class="pl-na">No sources listed.</span>')}
   ${sec('Latest updates',vUpdates(un))}
   <section class="pl-sec" id="plRev"><h3>User reviews <small>${rating(c.id)}</small></h3><div id="plRevBody"><div class="pl-skel s"></div></div></section>`;}
async function loadReviews(c){const box=$('#plRevBody');if(!box)return;try{const L=await api('bi_reviews?select=*&company_id=eq.'+c.id+'&status=eq.approved&order=helpful.desc,created_at.desc&limit=30');
  const form=me()?`<form id="plRf" class="pl-form"><label>Your rating<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><input name="title" maxlength="100" placeholder="Title (optional)"><textarea name="body" minlength="20" maxlength="2000" required placeholder="Share your experience (20+ characters)"></textarea><div class="pl-two"><input name="pros" maxlength="300" placeholder="Pros"><input name="cons" maxlength="300" placeholder="Cons"></div><button class="pl-btn">Submit for review</button><small class="pl-small">Reviews are moderated before they appear. The “Verified customer” badge is added only after we verify an account.</small></form>`:'<div class="pl-note">Log in to write a review.</div>';
  box.innerHTML=(L.length?L.map(r=>`<div class="pl-rv"><div><b>${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</b> ${r.verified_customer?'<span class="pl-badge ok">Verified customer</span>':''}<small> ${dt(r.created_at)}</small></div>${r.title?`<h4>${E(r.title)}</h4>`:''}<p>${E(r.body)}</p>${r.pros?`<p class="pl-small">＋ ${E(r.pros)}</p>`:''}${r.cons?`<p class="pl-small">－ ${E(r.cons)}</p>`:''}${r.reply?`<div class="pl-reply"><b>Company reply</b><p>${E(r.reply)}</p></div>`:''}<div class="pl-row"><button class="pl-btn s" data-vote="helpful" data-r="${r.id}">Helpful (${r.helpful})</button><button class="pl-btn s" data-vote="report" data-r="${r.id}">Report</button></div></div>`).join(''):'<div class="pl-empty">No reviews yet.</div>')+form;
  const f=$('#plRf');if(f)f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;const d=Object.fromEntries(new FormData(f));
    try{if(d.body.trim().length<20)throw new Error('Review must be at least 20 characters.');await api('bi_reviews',{method:'POST',prefer:'return=minimal',body:{company_id:c.id,rating:+d.rating,title:d.title.trim()||null,body:d.body.trim(),pros:d.pros.trim()||null,cons:d.cons.trim()||null}});toast('Thanks. Your review is waiting for moderation.');f.reset();}
    catch(er){toast(/duplicate|unique/i.test(er.message)?'You already reviewed this company.':er.message);}b.disabled=false;};
 }catch(e){box.innerHTML='<div class="pl-empty">Could not load reviews.</div>';}}
/* ---------- compare ---------- */
function cmpList(){return S.cmp.map(x=>S.all.find(c=>c.slug===(x.slug||x))).filter(Boolean);}
function vCompare(){
  const L=cmpList(),P=pub().filter(c=>!L.includes(c));
  const rows=[['Category',c=>CN[c.category]],['Research score',c=>c.score!=null?Math.round(c.score)+' / 100':null],['Founded',c=>c.founded],['Headquarters',c=>c.hq],['Regulation',c=>c.regulation],['Minimum deposit',c=>c.min_deposit!=null?money(c.min_deposit):null],['Fees',c=>c.fees],['Platforms',c=>(c.platforms||[]).join(', ')||null]];
  const keys=new Map();L.forEach(c=>(FIELDS[c.category]||[]).forEach(([k,n,t])=>{if(!keys.has(k))keys.set(k,[n.replace(/ \(.*\)/,''),t]);}));
  keys.forEach(([n,t],k)=>rows.push([n,c=>{const v=dv(c,k);return v==null?null:t==='b'?(v?'Yes':'No'):Array.isArray(v)?v.join(', '):v;}]));
  rows.push(['Last verified',c=>dt(c.verified_at)]);
  const tbl=L.length?`<div class="pl-tw"><table class="pl-t"><thead><tr><th></th>${L.map(c=>`<th>${logo(c)}<a data-prof="${E(c.slug)}">${E(c.name)}</a>${demoB(c)}<button class="pl-x" data-cmp="${E(c.slug)}" aria-label="Remove ${E(c.name)}">✕</button></th>`).join('')}</tr></thead><tbody>${rows.map(([n,f])=>{const v=L.map(c=>f(c));const diff=L.length>1&&new Set(v.map(x=>String(x))).size>1;return `<tr class="${diff?'diff':''}"><th>${n}</th>${v.map(x=>`<td>${x==null||x===''?'<span class="pl-na">—</span>':E(x)}</td>`).join('')}</tr>`;}).join('')}</tbody></table></div><p class="pl-small">Highlighted rows differ between the selected companies.</p>`:'<div class="pl-empty">Pick up to four companies to compare.</div>';
  return `<div class="pl-top"><h2>Compare</h2><small>${L.length}/4 selected</small></div>
   <div class="pl-bar"><select id="plAdd" ${L.length>=4?'disabled':''}><option value="">Add a company…</option>${P.map(c=>`<option value="${E(c.slug)}">${E(c.name)} · ${CN[c.category]}</option>`).join('')}</select><button class="pl-btn s" data-act="share" ${L.length?'':'disabled'}>Copy share link</button><button class="pl-btn s" data-act="cclr" ${L.length?'':'disabled'}>Clear</button></div>${tbl}`;}
/* ---------- admin ---------- */
const AT=[['companies','Companies'],['reviews','Reviews'],['updates','Updates'],['sponsored','Sponsored'],['history','Ranking history']];
function vAdmin(){return `<div class="pl-top"><h2>Admin</h2><small>Only visible to administrators</small></div><div class="pl-chips">${AT.map(([k,n])=>`<button data-adm="${k}" class="${S.adm===k?'on':''}">${n}</button>`).join('')}</div><div id="plAdm"><div class="pl-skel s"></div></div>`;}
const inp=(n,l,v,t)=>`<div class="pl-fi"><label>${l}</label><input name="${n}" ${t==='number'?'type="number" step="any"':''} value="${E(v==null?'':v)}"></div>`;
function compForm(c){c=c||{category:'forex_broker',status:'draft',data:{},metrics:{},sources:[],platforms:[],pros:[],cons:[]};const cat=c.category;
  return `<form id="plCf" class="pl-form"><h3>${c.id?'Edit '+E(c.name):'Add company'}</h3><div class="pl-two">${inp('name','Name',c.name)}${inp('slug','Slug (a-z, 0-9, -)',c.slug)}</div>
  <div class="pl-two"><div class="pl-fi"><label>Category</label><select name="category">${CATS.map(([k,n,s])=>`<option value="${k}" ${k===cat?'selected':''}>${s}</option>`).join('')}</select></div><div class="pl-fi"><label>Status</label><select name="status">${['draft','published','archived'].map(s=>`<option ${s===c.status?'selected':''}>${s}</option>`).join('')}</select></div></div>
  <label class="pl-chk"><input type="checkbox" name="is_demo" ${c.is_demo?'checked':''}> Demo record (never scored)</label>
  <div class="pl-two">${inp('website','Official website (https://…)',c.website)}${inp('logo_url','Logo URL',c.logo_url)}</div><div class="pl-fi"><label>Upload logo (PNG/JPG/WebP, max 500 KB)</label><input type="file" id="plLogo" accept="image/png,image/jpeg,image/webp"></div>
  <div class="pl-two">${inp('founded','Founded year',c.founded,'number')}${inp('hq','Headquarters',c.hq)}</div>${inp('regulation','Regulation (comma separated)',c.regulation)}
  <div class="pl-fi"><label>Summary</label><textarea name="summary">${E(c.summary||'')}</textarea></div><div class="pl-fi"><label>Background</label><textarea name="background">${E(c.background||'')}</textarea></div>
  <div class="pl-two">${inp('min_deposit','Minimum deposit (USD)',c.min_deposit,'number')}${inp('fees','Fees (short text)',c.fees)}</div>${inp('platforms','Platforms (comma separated)',(c.platforms||[]).join(', '))}
  <h4>Company data</h4><div class="pl-two" id="plDf">${(FIELDS[cat]||[]).map(([k,n,t])=>{const v=(c.data||{})[k];return t==='b'?`<div class="pl-fi"><label>${n}</label><select name="d_${k}"><option value="">Unknown</option><option value="1" ${v===true?'selected':''}>Yes</option><option value="0" ${v===false?'selected':''}>No</option></select></div>`:inp('d_'+k,n,t==='l'?(v||[]).join(', '):v,t==='n'?'number':'');}).join('')}</div>
  <h4>Verified metrics (0-100, leave empty if not verified)</h4><div class="pl-two">${Object.entries(WT(cat)).map(([k,[n,w]])=>inp('m_'+k,n+' ('+w+'%)',(c.metrics||{})[k],'number')).join('')}</div>
  ${inp('verified_at','Verification date (YYYY-MM-DD)',c.verified_at)}
  <div class="pl-fi"><label>Sources (one per line: Label | https://url | YYYY-MM-DD)</label><textarea name="sources">${E((c.sources||[]).map(s=>[s.label,s.url,s.verified_at||''].join(' | ')).join('\n'))}</textarea></div>
  <div class="pl-two"><div class="pl-fi"><label>Pros (one per line)</label><textarea name="pros">${E((c.pros||[]).join('\n'))}</textarea></div><div class="pl-fi"><label>Cons (one per line)</label><textarea name="cons">${E((c.cons||[]).join('\n'))}</textarea></div></div>
  <div class="pl-row"><button class="pl-btn">Save</button><button type="button" class="pl-btn s" data-act="aclose">Cancel</button>${c.id?'<button type="button" class="pl-btn s dng" data-act="adel">Delete</button>':''}</div></form>`;}
async function admLog(a,t){try{await api('bi_admin_log',{method:'POST',prefer:'return=minimal',body:{action:a,target:t}});}catch(e){}}
async function admPaint(){const box=$('#plAdm');if(!box)return;
  try{
  if(S.adm==='companies'){if(S.edit!==null){box.innerHTML=compForm(S.edit.id?S.edit:null);wireForm();return;}
    box.innerHTML=`<div class="pl-row"><button class="pl-btn" data-act="anew">+ Add company</button></div>`+(S.all.length?S.all.map(c=>`<div class="pl-mini"><span style="flex:1"><b>${E(c.name)} ${demoB(c)}</b><small>${CN[c.category]} · ${c.status}${c.score!=null?' · score '+Math.round(c.score):' · not scored'}</small></span><button class="pl-btn s" data-aedit="${c.id}">Edit</button></div>`).join(''):'<div class="pl-empty">No companies yet.</div>');}
  else if(S.adm==='reviews'){const L=await api('bi_reviews?select=*&order=status.asc,reports.desc,created_at.desc&limit=100');
    box.innerHTML=L.length?L.map(r=>{const c=S.all.find(x=>x.id===r.company_id);return `<div class="pl-rv"><div><b>${'★'.repeat(r.rating)}</b> <span class="pl-badge">${r.status}</span>${r.verified_customer?'<span class="pl-badge ok">verified</span>':''}<small> ${E(c?c.name:'')} · reports ${r.reports}</small></div><p>${E(r.body)}</p><div class="pl-row"><button class="pl-btn s" data-rv="approved" data-r="${r.id}">Approve</button><button class="pl-btn s" data-rv="rejected" data-r="${r.id}">Reject</button><button class="pl-btn s" data-rvv="${r.id}" data-v="${r.verified_customer?0:1}">${r.verified_customer?'Remove verified':'Mark verified'}</button><button class="pl-btn s" data-rrep="${r.id}">Reply</button><button class="pl-btn s dng" data-rdel="${r.id}">Delete</button></div></div>`;}).join(''):'<div class="pl-empty">No reviews.</div>';}
  else if(S.adm==='updates'){box.innerHTML=`<form id="plUf" class="pl-form"><h3>Add update</h3><div class="pl-two"><div class="pl-fi"><label>Company</label><select name="company_id" required><option value="">Choose…</option>${S.all.map(c=>`<option value="${c.id}">${E(c.name)}</option>`).join('')}</select></div><div class="pl-fi"><label>Type</label><select name="kind">${Object.entries(UK).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></div></div>${inp('title','Title')}<div class="pl-fi"><label>Details</label><textarea name="body"></textarea></div><div class="pl-two">${inp('source_url','Source URL (required)')}${inp('published_on','Publication date (YYYY-MM-DD)',new Date().toISOString().slice(0,10))}</div><button class="pl-btn">Publish</button></form>`+S.upd.map(u=>`<div class="pl-mini"><span style="flex:1"><b>${E(u.title)}</b><small>${dt(u.published_on)}</small></span><button class="pl-btn s dng" data-udel="${u.id}">Delete</button></div>`).join('');wireUpd();}
  else if(S.adm==='sponsored'){box.innerHTML=`<form id="plSf" class="pl-form"><h3>Add sponsored placement</h3><p class="pl-small">Always shown with a Sponsored label. Never affects ranking.</p><div class="pl-two"><div class="pl-fi"><label>Company (optional)</label><select name="company_id"><option value="">None</option>${S.all.map(c=>`<option value="${c.id}">${E(c.name)}</option>`).join('')}</select></div><div class="pl-fi"><label>Type</label><select name="kind"><option value="featured">Featured company</option><option value="listing">Sponsored listing</option><option value="review">Sponsored review</option><option value="offer">Promotional offer</option><option value="banner">Banner</option></select></div></div>${inp('headline','Headline')}<div class="pl-fi"><label>Text</label><textarea name="body"></textarea></div><div class="pl-two">${inp('link','Link (https://…)')}${inp('ends_on','Ends on (YYYY-MM-DD, optional)')}</div><button class="pl-btn">Add</button></form>`+S.spons.map(s=>`<div class="pl-mini"><span style="flex:1"><b>${E(s.headline)}</b><small>${s.kind} · ${s.active?'active':'paused'}</small></span><button class="pl-btn s" data-stog="${s.id}" data-a="${s.active?0:1}">${s.active?'Pause':'Activate'}</button><button class="pl-btn s dng" data-sdel="${s.id}">Delete</button></div>`).join('');wireSp();}
  else if(S.adm==='history'){const L=await api('bi_ranking_history?select=*&order=at.desc&limit=100'),lg=await api('bi_admin_log?select=*&order=at.desc&limit=30');
    box.innerHTML='<h3 class="pl-h">Score changes</h3>'+(L.length?L.map(h=>{const c=S.all.find(x=>x.id===h.company_id);return `<div class="pl-mini"><span style="flex:1"><b>${E(c?c.name:h.company_id)}</b><small>${new Date(h.at).toLocaleString()}</small></span><i>${Math.round(h.score)}</i></div>`;}).join(''):'<div class="pl-empty">No score history yet.</div>')+'<h3 class="pl-h">Admin activity</h3>'+(lg.length?lg.map(h=>`<div class="pl-mini"><span style="flex:1"><b>${E(h.action)}</b><small>${E(h.target)} · ${new Date(h.at).toLocaleString()}</small></span></div>`).join(''):'<div class="pl-empty">No activity.</div>');}
  }catch(e){box.innerHTML='<div class="pl-empty">'+E(e.message)+'</div>';}}
function readForm(f){const d=Object.fromEntries(new FormData(f)),cat=d.category,out={name:d.name.trim(),slug:d.slug.trim().toLowerCase(),category:cat,status:d.status,is_demo:!!d.is_demo,website:d.website.trim()||null,logo_url:d.logo_url.trim()||null,founded:d.founded?+d.founded:null,hq:d.hq.trim()||null,regulation:d.regulation.trim()||null,summary:d.summary.trim()||null,background:d.background.trim()||null,min_deposit:d.min_deposit!==''?+d.min_deposit:null,fees:d.fees.trim()||null,platforms:d.platforms.split(',').map(x=>x.trim()).filter(Boolean),verified_at:d.verified_at.trim()||null,pros:d.pros.split('\n').map(x=>x.trim()).filter(Boolean),cons:d.cons.split('\n').map(x=>x.trim()).filter(Boolean)};
  if(!/^[a-z0-9-]{2,60}$/.test(out.slug))throw new Error('Slug: 2-60 chars, a-z 0-9 and -');if(out.name.length<2)throw new Error('Name is required');
  for(const k of['website','logo_url'])if(out[k]&&!safeUrl(out[k]))throw new Error('Invalid URL in '+k);
  if(out.verified_at&&!/^\d{4}-\d{2}-\d{2}$/.test(out.verified_at))throw new Error('Verification date must be YYYY-MM-DD');
  const data={};(FIELDS[cat]||[]).forEach(([k,,t])=>{const v=d['d_'+k];if(v===undefined||v==='')return;data[k]=t==='n'?+v:t==='b'?v==='1':t==='l'?v.split(',').map(x=>x.trim()).filter(Boolean):v.trim();});out.data=data;
  const m={};Object.keys(WT(cat)).forEach(k=>{const v=d['m_'+k];if(v!==undefined&&v!==''){const n=+v;if(!(n>=0&&n<=100))throw new Error('Metrics must be 0-100');m[k]=n;}});out.metrics=m;
  out.sources=d.sources.split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(a=>a[0]).map(a=>{if(a[1]&&!safeUrl(a[1]))throw new Error('Invalid source URL: '+a[1]);return{label:a[0],url:a[1]||'',verified_at:a[2]||null};});return out;}
function wireForm(){const f=$('#plCf');f.category.onchange=()=>{S.edit={...S.edit,...(()=>{try{return readFormSoft(f);}catch(e){return{};}})(),category:f.category.value};admPaint();};
  f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{const o=readForm(f);if(S.edit.id){await api('bi_companies?id=eq.'+S.edit.id,{method:'PATCH',body:o});}else await api('bi_companies',{method:'POST',body:o});await admLog(S.edit.id?'edit company':'add company',o.slug);S.edit=null;toast('Saved.');await load(true);admPaint();}catch(er){toast(er.message);b.disabled=false;}};
  const lg=$('#plLogo');if(lg)lg.onchange=async()=>{const fl=lg.files[0];if(!fl)return;if(!/^image\/(png|jpeg|webp)$/.test(fl.type)||fl.size>512000)return toast('Use PNG/JPG/WebP up to 500 KB.');
    try{const t=await tok(),name=(f.slug.value||'logo').replace(/[^a-z0-9-]/g,'')+'-'+Date.now()+'.'+fl.type.split('/')[1],r=await fetch(URLB+'/storage/v1/object/bi-logos/'+name,{method:'POST',headers:{apikey:KEY,authorization:'Bearer '+t,'content-type':fl.type},body:fl});if(!r.ok)throw new Error('Upload failed');f.logo_url.value=URLB+'/storage/v1/object/public/bi-logos/'+name;toast('Logo uploaded. Press Save.');}catch(er){toast(er.message);}};}
function readFormSoft(f){const d=Object.fromEntries(new FormData(f));return{name:d.name,slug:d.slug,status:d.status,is_demo:!!d.is_demo,website:d.website,logo_url:d.logo_url,hq:d.hq,regulation:d.regulation,summary:d.summary,background:d.background,fees:d.fees};}
function wireUpd(){const f=$('#plUf');f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));try{if(d.title.trim().length<3)throw new Error('Title is too short');if(!safeUrl(d.source_url))throw new Error('A valid source URL is required');await api('bi_updates',{method:'POST',prefer:'return=minimal',body:{company_id:d.company_id,kind:d.kind,title:d.title.trim(),body:d.body.trim()||null,source_url:d.source_url.trim(),published_on:d.published_on}});await admLog('add update',d.title);toast('Published.');await load(true);admPaint();}catch(er){toast(er.message);}};}
function wireSp(){const f=$('#plSf');f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));try{if(d.headline.trim().length<3)throw new Error('Headline is too short');if(d.link&&!safeUrl(d.link))throw new Error('Invalid link');await api('bi_sponsored',{method:'POST',prefer:'return=minimal',body:{company_id:d.company_id||null,kind:d.kind,headline:d.headline.trim(),body:d.body.trim()||null,link:d.link.trim()||null,ends_on:d.ends_on.trim()||null}});await admLog('add sponsored',d.headline);toast('Added.');await load(true);admPaint();}catch(er){toast(er.message);}};}
/* ---------- events ---------- */
root.addEventListener('click',async e=>{
  const t=e.target.closest('[data-go],[data-prof],[data-cmp],[data-act],[data-vote],[data-adm],[data-aedit],[data-rv],[data-rvv],[data-rrep],[data-rdel],[data-udel],[data-stog],[data-sdel]');if(!t)return;const D=t.dataset;
  if(D.go)return go(D.go);if(D.prof!==undefined){e.preventDefault();return go('profile',D.prof);}
  if(D.cmp){const i=S.cmp.findIndex(x=>(x.slug||x)===D.cmp);if(i>=0)S.cmp.splice(i,1);else{if(S.cmp.length>=4)return toast('You can compare up to four companies.');S.cmp.push(D.cmp);}try{history.replaceState(null,'',hash());}catch(er){}return paint();}
  if(D.vote){try{await api('rpc/bi_vote',{method:'POST',prefer:'return=minimal',body:{p_review:D.r,p_kind:D.vote}});toast(D.vote==='report'?'Reported. Thank you.':'Thanks for your feedback.');}catch(er){toast(/Login/.test(er.message)?'Log in to vote.':er.message);}return;}
  if(D.adm){S.adm=D.adm;S.edit=null;paint();return admPaint();}
  const act=D.act;
  if(act==='retry')return load(true);if(act==='ftog'){const f=$('#plF');f.hidden=!f.hidden;return;}
  if(act==='fclr'){S.f[S.sub]={};return paint();}
  if(act==='share'){const u=location.origin+location.pathname+hash();try{await navigator.clipboard.writeText(u);toast('Link copied.');}catch(er){prompt('Copy this link',u);}return;}
  if(act==='cclr'){S.cmp=[];try{history.replaceState(null,'',hash());}catch(er){}return paint();}
  if(act==='anew'){S.edit={};return admPaint();}if(act==='aclose'){S.edit=null;return admPaint();}
  if(D.aedit){S.edit=S.all.find(c=>c.id===D.aedit);return admPaint();}
  if(act==='adel'){if(!confirm('Delete this company and its reviews/updates?'))return;try{await api('bi_companies?id=eq.'+S.edit.id,{method:'DELETE',prefer:'return=minimal'});await admLog('delete company',S.edit.slug);S.edit=null;await load(true);admPaint();}catch(er){toast(er.message);}return;}
  try{
   if(D.rv){await api('bi_reviews?id=eq.'+D.r,{method:'PATCH',prefer:'return=minimal',body:{status:D.rv}});await admLog('review '+D.rv,D.r);}
   else if(D.rvv){await api('bi_reviews?id=eq.'+D.rvv,{method:'PATCH',prefer:'return=minimal',body:{verified_customer:D.v==='1'}});await admLog('verify review',D.rvv);}
   else if(D.rrep){const r=prompt('Company reply (leave empty to remove):');if(r===null)return;await api('bi_reviews?id=eq.'+D.rrep,{method:'PATCH',prefer:'return=minimal',body:{reply:r.trim()||null}});await admLog('reply review',D.rrep);}
   else if(D.rdel){if(!confirm('Delete this review?'))return;await api('bi_reviews?id=eq.'+D.rdel,{method:'DELETE',prefer:'return=minimal'});await admLog('delete review',D.rdel);}
   else if(D.udel){if(!confirm('Delete this update?'))return;await api('bi_updates?id=eq.'+D.udel,{method:'DELETE',prefer:'return=minimal'});await load(true);}
   else if(D.stog){await api('bi_sponsored?id=eq.'+D.stog,{method:'PATCH',prefer:'return=minimal',body:{active:D.a==='1'}});await load(true);}
   else if(D.sdel){if(!confirm('Delete this placement?'))return;await api('bi_sponsored?id=eq.'+D.sdel,{method:'DELETE',prefer:'return=minimal'});await load(true);}
   else return;admPaint();
  }catch(er){toast(er.message);}
});
root.addEventListener('input',e=>{const t=e.target;
  if(t.id==='plLq'){S.q=t.value;const p=t.selectionStart;paintKeep(p);}
  else if(t.dataset&&t.dataset.f){const F=S.f[S.sub]||(S.f[S.sub]={});F[t.dataset.f]=t.type==='checkbox'?t.checked:t.value;clearTimeout(S._ft);S._ft=setTimeout(()=>paintKeep(),t.type==='number'||t.type==='text'?350:0);}});
root.addEventListener('change',e=>{const t=e.target;if(t.id==='plSort'){S.sort=t.value;paintKeep();}else if(t.id==='plAdd'&&t.value){if(S.cmp.length<4)S.cmp.push(t.value);try{history.replaceState(null,'',hash());}catch(er){}paint();}else if(t.dataset&&t.dataset.f&&t.tagName==='SELECT'){const F=S.f[S.sub]||(S.f[S.sub]={});F[t.dataset.f]=t.value;paintKeep();}});
function paintKeep(pos){const open=!($('#plF')||{hidden:true}).hidden,fo=document.activeElement&&document.activeElement.id,fd=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.f;paint();if(open){const f=$('#plF');if(f)f.hidden=false;}let el=fo?$('#'+fo):fd?$('[data-f="'+fd+'"]'):null;if(el){el.focus();if(pos!=null&&el.setSelectionRange)try{el.setSelectionRange(pos,pos);}catch(e){}}}
const _paint=paint;paint=function(){_paint();if(S.loaded&&S.sub==='profile'){const c=S.all.find(x=>x.slug===S.slug);if(c)loadReviews(c);}if(S.loaded&&S.sub==='admin'&&S.admin)admPaint();};
window.__platformOpen=()=>{parse();if(!S.loaded)load();else{paint();if(Date.now()-(S.at||0)>90000){S.at=Date.now();load(true);}}S.at=S.at||Date.now();};
parse();
})();
