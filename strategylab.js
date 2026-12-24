/* STRATEGY LAB: strategy intelligence for every signed-in user (read-only) and versioned, admin-approved changes (admins only).
   All rules are enforced by the "ruoxi-strategy" backend; this screen only shows state and sends explicit button actions. Nothing here can change a live strategy silently. */
(function(){
'use strict';
const SU=()=>window.__SUPA||{},CL=()=>window.__cloud;
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=(x,d=2)=>x==null?'n/a':(typeof x==='number'?(+x.toFixed(d)).toLocaleString('en-US'):E(x));
const S={cat:null,admin:false,sid:null,an:null,vers:[],busy:false,rep:null};
let root,body,title,backB;
const CSS=`
#rxLab{position:fixed;inset:0;z-index:2147483000;display:none;flex-direction:column;background:var(--bg,#0f131c);color:var(--tx,#e8edf5);font-family:var(--font,system-ui,sans-serif)}
#rxLab.on{display:flex}
#rxLab .lh{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;border-bottom:1px solid #ffffff14;flex:0 0 auto}
#rxLab .lh b{font-size:16px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rxLab .lh button{border:0;border-radius:12px;background:var(--bg2,#1a2030);color:inherit;width:38px;height:38px;font-size:18px;cursor:pointer;box-shadow:3px 3px 8px var(--sh-d,#0005),-2px -2px 6px var(--sh-l,#ffffff10)}
#rxLab .lb{flex:1;overflow:auto;padding:12px 14px calc(24px + env(safe-area-inset-bottom,0px));-webkit-overflow-scrolling:touch}
#rxLab .note{font-size:12px;color:var(--mut,#8a94a8);margin:0 0 12px;line-height:1.5}
#rxLab .cd{background:var(--bg2,#1a2030);border-radius:16px;padding:12px 14px;margin:0 0 10px;box-shadow:4px 4px 12px var(--sh-d,#0005),-3px -3px 9px var(--sh-l,#ffffff10)}
#rxLab .cd.tap{cursor:pointer}
#rxLab .rw{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#rxLab .rw .sp{flex:1}
#rxLab h4{margin:14px 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut,#8a94a8)}
#rxLab .nm{font-weight:700;font-size:15px}
#rxLab .sb{font-size:12px;color:var(--mut,#8a94a8)}
#rxLab .gr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}
#rxLab .gr div{background:#ffffff0a;border-radius:10px;padding:7px 8px;min-width:0}
#rxLab .gr small{display:block;font-size:10px;color:var(--mut,#8a94a8)}
#rxLab .gr span{font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}
#rxLab .pos{color:#35d98a}#rxLab .neg{color:#ff6b6b}
#rxLab .ch{display:inline-block;border-radius:999px;padding:3px 9px;font:700 11px var(--font,system-ui);background:#ffffff14}
#rxLab .ch.active{background:#35d98a26;color:#35d98a}#rxLab .ch.approved{background:#35d0ff26;color:#35d0ff}#rxLab .ch.backtested{background:#ffc85a26;color:#ffc85a}
#rxLab .ch.rejected,#rxLab .ch.rolled_back{background:#ff6b6b26;color:#ff6b6b}#rxLab .ch.warning{background:#ffc85a26;color:#ffc85a}#rxLab .ch.ok{background:#35d98a26;color:#35d98a}
#rxLab button.ac{border:0;border-radius:12px;padding:9px 13px;font:700 13px var(--font,system-ui);cursor:pointer;color:#fff;background:linear-gradient(135deg,#2b6ef0,#1b8fb4)}
#rxLab button.ac.sec{background:#ffffff14;color:inherit}#rxLab button.ac.dg{background:#c94a4a}#rxLab button.ac:disabled{opacity:.5;cursor:default}
#rxLab .bar{height:6px;border-radius:6px;background:#ffffff14;overflow:hidden;margin-top:8px}#rxLab .bar i{display:block;height:100%;background:linear-gradient(90deg,#2b6ef0,#35d0ff);transition:width .3s}
#rxLab code{font-size:11px;word-break:break-word;background:#ffffff0f;padding:2px 5px;border-radius:6px}
#rxLab pre.rep{white-space:pre-wrap;word-break:break-word;font:12px/1.55 var(--font,system-ui);background:#ffffff08;border-radius:12px;padding:12px;margin:8px 0 0}
#rxLab input.in{width:84px;border:0;border-radius:10px;padding:8px;background:#ffffff10;color:inherit;font:600 13px var(--font,system-ui)}
#rxLab p{margin:6px 0;font-size:13px;line-height:1.5}
@media(min-width:760px){#rxLab .lb{padding-left:max(14px,calc(50% - 380px));padding-right:max(14px,calc(50% - 380px))}#rxLab .gr{grid-template-columns:repeat(6,minmax(0,1fr))}}`;
async function token(){try{const c=CL()&&CL().sb();if(!c)return null;const{data}=await c.auth.getSession();return data&&data.session?data.session.access_token:null;}catch(e){return null;}}
async function api(b){const t=await token();if(!t)throw new Error('Please sign in first.');
  const r=await fetch(SU().url+'/functions/v1/ruoxi-strategy',{method:'POST',headers:{'content-type':'application/json',apikey:SU().key,authorization:'Bearer '+t},body:JSON.stringify(b)});
  let j={};try{j=await r.json();}catch(e){}if(!r.ok){const e=new Error(j.error||('Request failed (HTTP '+r.status+')'));e.data=j;throw e;}return j;}
function toast(m){try{window.__toast&&window.__toast(m);}catch(e){}}
const pn=x=>x==null?'':(x>0?'pos':x<0?'neg':'');
function mount(){
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('div');root.id='rxLab';root.setAttribute('role','dialog');root.setAttribute('aria-label','Strategy Lab');
  root.innerHTML='<div class="lh"><button id="lbBack" aria-label="Back">&#8592;</button><b id="lbT">Strategy Lab</b><button id="lbX" aria-label="Close">&#10005;</button></div><div class="lb" id="lbB"></div>';
  document.body.appendChild(root);body=root.querySelector('#lbB');title=root.querySelector('#lbT');backB=root.querySelector('#lbBack');
  root.querySelector('#lbX').onclick=close;backB.onclick=()=>{if(S.sid){S.sid=null;S.an=null;S.rep=null;list();}else close();};
  body.addEventListener('click',onClick);
}
function open(){if(!root)mount();root.classList.add('on');document.documentElement.style.overflow='hidden';S.sid=null;S.an=null;S.rep=null;list();}
function close(){if(root)root.classList.remove('on');document.documentElement.style.overflow='';}
async function list(){title.textContent='Strategy Lab';backB.style.visibility='hidden';body.innerHTML='<p class="note">Loading strategies...</p>';
  try{S.cat=await api({action:'catalog'});S.admin=!!S.cat.is_admin;}catch(e){body.innerHTML='<p class="note">'+E(e.message)+'</p>';return;}
  const rows=S.cat.strategies;
  body.innerHTML='<p class="note">Live numbers come from the shared simulated AI engine (paper money). Every strategy starts as the original version. A change goes live only after backtest, forward test and administrator approval, and can always be rolled back.'+(S.admin?'':' You can view everything here; only administrators can change strategies.')+'</p>'
   +rows.map(s=>{const l=s.live;return`<div class="cd tap" data-sid="${E(s.id)}"><div class="rw"><span class="nm">${E(s.name)}</span><span class="sp"></span><span class="ch ${s.active_version&&s.active_version.version>0?'active':''}">${s.active_version?'v'+s.active_version.version:'v0'}</span></div><div class="sb">${E(s.trader)} &middot; ${E(s.type)}</div>
   <div class="gr"><div><small>Trades</small><span>${l.trades}</span></div><div><small>Win rate</small><span>${f(l.win_rate,1)}${l.win_rate==null?'':'%'}</span></div><div><small>Profit factor</small><span>${f(l.profit_factor)}</span></div><div><small>Net P&amp;L</small><span class="${pn(l.net_pnl)}">${f(l.net_pnl)}</span></div><div><small>Max drawdown</small><span>${f(l.max_drawdown)}</span></div><div><small>Expectancy R</small><span class="${pn(l.expectancy_R)}">${f(l.expectancy_R,3)}</span></div></div></div>`;}).join('');}
async function detail(sid){S.sid=sid;S.an=null;S.rep=null;backB.style.visibility='visible';render();if(S.admin)await loadVers();render();}
async function loadVers(){try{S.vers=(await api({action:'versions',strategy_id:S.sid})).versions;}catch(e){S.vers=[];toast(e.message);}}
function render(){const s=S.cat.strategies.find(x=>x.id===S.sid);if(!s)return;title.textContent=s.name;const l=s.live;
  let h=`<div class="cd"><div class="sb">${E(s.trader)} &middot; ${E(s.type)} &middot; ${E(S.cat.common.timeframe)}</div>
  <h4 style="margin-top:10px">How it works</h4><p><b>Entry:</b> ${E(s.entry)}</p><p><b>Stop loss:</b> ${E(s.sl)}</p><p><b>Take profit:</b> ${E(s.tp)}</p><p class="sb">${E(S.cat.common.exits)}. Safety gates: ${E(S.cat.common.gates)}.</p>
  <h4>Live performance (${l.trades} closed trades)</h4><div class="gr"><div><small>Win rate</small><span>${f(l.win_rate,1)}${l.win_rate==null?'':'%'}</span></div><div><small>Profit factor</small><span>${f(l.profit_factor)}</span></div><div><small>Net P&amp;L</small><span class="${pn(l.net_pnl)}">${f(l.net_pnl)}</span></div><div><small>Max drawdown</small><span>${f(l.max_drawdown)}</span></div><div><small>Expectancy R</small><span class="${pn(l.expectancy_R)}">${f(l.expectancy_R,3)}</span></div><div><small>Active version</small><span>v${s.active_version?s.active_version.version:0}</span></div></div></div>`;
  h+=`<div class="rw" style="margin:4px 0 10px"><button class="ac" data-a="analyze" ${S.busy?'disabled':''}>Analyze this strategy</button><button class="ac sec" data-a="report">Report</button></div>`;
  if(S.an){const a=S.an,m=a.metrics;h+=`<h4>Diagnosis (${a.sample} trades)</h4>`+a.findings.map(x=>`<div class="cd"><div class="rw"><span class="ch ${E(x.severity)}">${E(x.severity)}</span><b style="font-size:13px">${E(x.title)}</b></div><p>${E(x.detail)}</p><p class="sb">Confidence: ${E(x.confidence)}</p></div>`).join('');
    if(m.by_session&&m.by_session.length)h+=`<div class="cd"><b style="font-size:13px">By entry session</b>`+m.by_session.map(g=>`<div class="rw sb"><span>${E(g.key)}</span><span class="sp"></span><span>${g.n} trades &middot; ${f(g.wr,0)}% &middot; <span class="${pn(g.pnl)}">${f(g.pnl)}</span></span></div>`).join('')+'</div>';
    h+=`<h4>Suggested changes</h4>`;if(!a.proposals.length)h+='<p class="note">No change is suggested by the data right now (or the sample is too small). Nothing is applied automatically.</p>';
    h+=a.proposals.map((p,i)=>`<div class="cd"><b style="font-size:13px">${E(p.title)}</b><p>${E(p.why)}</p><p class="sb">On past trades this rule would have skipped ${p.counterfactual.blocked_trades} of ${p.counterfactual.trades} trades (their net result: ${f(p.counterfactual.blocked_net)}). ${E(p.warning)}</p><code>${E(JSON.stringify(p.overrides))}</code>${S.admin?`<div class="rw" style="margin-top:8px"><button class="ac" data-a="draft" data-i="${i}">Create draft version</button></div>`:''}</div>`).join('');}
  if(S.rep)h+=`<h4>Report</h4><div class="cd"><pre class="rep">${E(S.rep)}</pre><div class="rw" style="margin-top:8px"><button class="ac sec" data-a="copy">Copy</button></div></div>`;
  if(S.admin){h+=`<h4>Versions (administrator)</h4>`;
    h+=`<div class="cd"><div class="sb">Custom draft: stricter filters only</div><div class="rw" style="margin-top:8px"><label class="sb">Min R:R <input class="in" id="cuRR" type="number" step="0.1" min="1" max="5" placeholder="e.g. 2.2"></label><label class="sb">Min score <input class="in" id="cuSc" type="number" step="1" min="0" max="10" placeholder="e.g. 6"></label><button class="ac sec" data-a="custom">Create draft</button></div></div>`;
    h+=S.vers.map(v=>{const b=v.backtest,pr=b&&b.strategy,fw=v.forward;return`<div class="cd" data-vid="${E(v.id)}"><div class="rw"><b style="font-size:13px">v${v.version} ${E(v.title||'')}</b><span class="sp"></span><span class="ch ${E(v.status)}">${E(v.status.replace('_',' '))}</span></div>
    <div class="sb" style="margin:4px 0">${v.version===0?'Original engine rules (rollback target)':E(v.rationale||'')}</div>${v.version?`<code>${E(JSON.stringify(v.overrides))}</code>`:''}
    ${pr?`<p class="sb">Backtest: original ${pr.original.n} trades, net ${f(pr.original.net_pnl)}, PF ${f(pr.original.profit_factor)} &rarr; candidate ${pr.candidate.n} trades, net ${f(pr.candidate.net_pnl)}, PF ${f(pr.candidate.profit_factor)}</p>`:''}
    ${fw?`<p class="sb">Forward test: ${fw.counterfactual.trades} live trades since creation; would skip ${fw.counterfactual.blocked_trades} (net ${f(fw.counterfactual.blocked_net)}).</p>`:''}
    <div class="bar" style="display:none"><i style="width:0"></i></div><p class="sb prog"></p>
    <div class="rw" style="margin-top:8px">${acts(v)}</div></div>`;}).join('');}
  else h+='<p class="note">Only administrators can create, approve, deploy or roll back strategy versions.</p>';
  body.innerHTML=h;}
function acts(v){const a=[];if(v.version===0)return'<span class="sb">Always kept so any change can be undone.</span>';
  if(['draft','backtested'].includes(v.status))a.push(`<button class="ac" data-a="bt">${v.status==='backtested'?'Re-run backtest':'Run backtest'}</button>`);
  if(['draft','backtested','approved'].includes(v.status))a.push('<button class="ac sec" data-a="fw">Forward test</button>');
  if(v.status==='backtested')a.push('<button class="ac" data-a="approve">Approve</button>');
  if(['draft','backtested','approved'].includes(v.status))a.push('<button class="ac sec" data-a="reject">Reject</button>');
  if(v.status==='approved')a.push('<button class="ac dg" data-a="deploy">Deploy</button>');
  if(v.status==='active')a.push('<button class="ac dg" data-a="rollback">Roll back</button>');
  a.push('<button class="ac sec" data-a="vrep">Report</button>');return a.join('');}
async function run(btn,fn){if(S.busy)return;S.busy=true;const old=btn&&btn.textContent;if(btn){btn.disabled=true;}try{await fn();}catch(e){toast(e.message);alert(e.message);}finally{S.busy=false;if(btn){btn.disabled=false;if(old)btn.textContent=old;}}}
async function onClick(e){const c=e.target.closest('[data-sid]');if(c&&!S.sid&&!e.target.closest('button')){detail(c.dataset.sid);return;}
  const b=e.target.closest('button[data-a]');if(!b)return;const a=b.dataset.a,card=b.closest('[data-vid]'),vid=card&&card.dataset.vid;
  if(a==='analyze')return run(b,async()=>{b.textContent='Analyzing...';S.an=await api({action:'analyze',strategy_id:S.sid});render();});
  if(a==='report')return run(b,async()=>{S.rep=(await api({action:'report',strategy_id:S.sid})).markdown;render();});
  if(a==='vrep')return run(b,async()=>{S.rep=(await api({action:'report',version_id:vid})).markdown;render();});
  if(a==='copy'){try{await navigator.clipboard.writeText(S.rep);b.textContent='Copied';}catch(_){}return;}
  if(a==='draft')return run(b,async()=>{const p=S.an.proposals[+b.dataset.i];await api({action:'propose',strategy_id:S.sid,overrides:p.overrides,title:p.title,rationale:p.why,evidence:{counterfactual:p.counterfactual,sample:S.an.sample}});toast('Draft created. Now run the backtest.');await loadVers();render();});
  if(a==='custom')return run(b,async()=>{const rr=parseFloat(document.getElementById('cuRR').value),sc=parseFloat(document.getElementById('cuSc').value),o={};if(rr)o.minRR=rr;if(!isNaN(sc)&&document.getElementById('cuSc').value!=='')o.minScore=sc;if(!Object.keys(o).length)throw new Error('Enter at least one value.');
    await api({action:'propose',strategy_id:S.sid,overrides:o,title:'Custom stricter filter',rationale:'Created by an administrator.'});await loadVers();render();});
  if(a==='bt')return run(b,async()=>{const bar=card.querySelector('.bar'),pg=card.querySelector('.prog');bar.style.display='block';let first=true,j;
    for(let i=0;i<14;i++){j=await api({action:'backtest_step',version_id:vid,restart:first});first=false;if(j.done)break;bar.firstElementChild.style.width=Math.round(100*j.symbols_done/j.symbols_total)+'%';pg.textContent='Backtesting markets: '+j.symbols_done+' of '+j.symbols_total+' done...';}
    if(!j.done)throw new Error('Backtest is taking longer than expected. Press again to continue.');if(j.failed)throw new Error(j.error);toast('Backtest finished.');await loadVers();render();});
  if(a==='fw')return run(b,async()=>{await api({action:'forward',version_id:vid});await loadVers();render();});
  if(a==='approve')return run(b,async()=>{if(!confirm('Approve this version? It will NOT go live until you press Deploy.'))return;await api({action:'approve',version_id:vid});await loadVers();render();});
  if(a==='reject')return run(b,async()=>{if(!confirm('Reject this version?'))return;await api({action:'reject',version_id:vid});await loadVers();render();});
  if(a==='deploy')return run(b,async()=>{const t=prompt('This changes how the live simulated bots trade. Type DEPLOY to confirm.');if(t!=='DEPLOY')return;
    try{await api({action:'deploy',version_id:vid,confirm:'DEPLOY'});}catch(er){if(er.data&&er.data.needs_ack&&confirm(er.message+'\n\nDeploy anyway?'))await api({action:'deploy',version_id:vid,confirm:'DEPLOY',ack_forward:true});else throw er;}
    toast('Deployed. The live bots pick it up within a minute.');S.cat=await api({action:'catalog'});await loadVers();render();});
  if(a==='rollback')return run(b,async()=>{if(!confirm('Roll back to the previous version?'))return;const r=await api({action:'rollback',strategy_id:S.sid});toast('Restored version '+r.restored_version+'.');S.cat=await api({action:'catalog'});await loadVers();render();});
}
window.__rxLab=open;window.__rxLabClose=close;
})();
