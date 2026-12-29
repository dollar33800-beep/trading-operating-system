/* Ruoxi Memory panel: real list / add / edit / delete / clear / export / on-off, all through the ruoxi-memory edge function. */
(function(){
  var CATS=['preference','communication','project','goal','decision','task','interest','instruction','fact'];
  var ov=null,st={enabled:true,items:[],err:'',busy:false};
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function css(){if(document.getElementById('rxmcss'))return;var s=document.createElement('style');s.id='rxmcss';s.textContent=
  '#rxmem{position:fixed;inset:0;z-index:100000;background:#2a143c66;backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center}'+
  '#rxmem .bx{width:min(560px,100%);max-height:88vh;overflow:auto;background:#fff;border-radius:24px 24px 0 0;padding:18px 16px 24px;font:500 14px/1.45 var(--font,system-ui);color:#2b1a3a}'+
  '#rxmem h3{margin:0 0 2px;font-size:18px}#rxmem .sub{color:#7a6a8a;font-size:12.5px;margin-bottom:12px}'+
  '#rxmem .row{display:flex;gap:8px;align-items:center;margin:8px 0}#rxmem .it{background:#faf3ff;border-radius:14px;padding:10px 12px;margin:8px 0}'+
  '#rxmem .it small{color:#9a7ab0;font-weight:700;text-transform:uppercase;font-size:10.5px;letter-spacing:.04em}#rxmem .it p{margin:3px 0 6px;word-break:break-word}'+
  '#rxmem button{border:0;border-radius:12px;padding:8px 12px;font:600 13px var(--font,system-ui);background:#f3e4ff;color:#5a2d82;cursor:pointer}#rxmem button.p{background:#8d4fd0;color:#fff}#rxmem button.d{background:#ffe3e8;color:#b3224a}'+
  '#rxmem input,#rxmem select,#rxmem textarea{font:inherit;border:1px solid #e3cdf2;border-radius:12px;padding:9px 10px;width:100%;box-sizing:border-box}#rxmem .er{color:#b3224a;font-size:12.5px;margin:6px 0}';
  document.head.appendChild(s);}
  async function call(body){var r=await window.__rxAPI.fn('ruoxi-memory',body);var j=null;try{j=await r.json();}catch(e){}if(!r.ok)throw new Error((j&&j.error)||('HTTP '+r.status));return j;}
  async function load(){st.busy=true;st.err='';paint();try{var j=await call({action:'list'});st.enabled=!!j.enabled;st.items=j.memories||[];}catch(e){st.err=e.message;}st.busy=false;paint();}
  function paint(){if(!ov)return;var h='<div class="bx"><div class="row"><h3 style="flex:1">Ruoxi Memory</h3><button id="rmx">Close</button></div>'+
    '<div class="sub">Things Ruoxi remembers about you to answer better. Only you can see them. Passwords, keys and card numbers are never saved.</div>'+
    '<div class="row"><label style="flex:1"><b>Memory '+(st.enabled?'ON':'OFF')+'</b></label><button id="rmt" class="p">Turn '+(st.enabled?'off':'on')+'</button></div>'+
    '<div class="row"><textarea id="rma" rows="2" maxlength="400" placeholder="Add something for Ruoxi to remember, e.g. I prefer short Hinglish answers"></textarea></div>'+
    '<div class="row"><select id="rmc" style="flex:1">'+CATS.map(function(c){return'<option>'+c+'</option>';}).join('')+'</select><button id="rmad" class="p">Add</button></div>'+
    (st.err?'<div class="er">'+esc(st.err)+'</div>':'')+(st.busy?'<div class="sub">Loading…</div>':'')+
    (!st.busy&&!st.items.length&&!st.err?'<div class="sub">Nothing saved yet. Tell Ruoxi your preferences or goals, or add one above.</div>':'')+
    st.items.map(function(m){return'<div class="it" data-id="'+esc(m.id)+'"><small>'+esc(m.category)+'</small><p>'+esc(m.content)+'</p><button data-e="1">Edit</button> <button class="d" data-d="1">Delete</button></div>';}).join('')+
    '<div class="row" style="margin-top:14px"><button id="rmex">Export (JSON)</button><button id="rmcl" class="d">Delete all</button></div></div>';
    ov.innerHTML=h;}
  async function act(fn){try{st.err='';await fn();await load();}catch(e){st.err=e.message;paint();}}
  function open(){css();if(ov)return;ov=document.createElement('div');ov.id='rxmem';document.body.appendChild(ov);
    ov.addEventListener('click',function(e){var t=e.target;if(t===ov||t.id==='rmx'){ov.remove();ov=null;return;}
      var it=t.closest('.it'),id=it&&it.dataset.id;
      if(t.id==='rmt')return act(function(){return call({action:'toggle',enabled:!st.enabled});});
      if(t.id==='rmad'){var v=ov.querySelector('#rma').value.trim();if(!v)return;return act(function(){return call({action:'add',content:v,category:ov.querySelector('#rmc').value});});}
      if(t.dataset.d&&id)return act(function(){return call({action:'delete',id:id});});
      if(t.dataset.e&&id){var cur=(st.items.find(function(x){return x.id===id;})||{}).content||'';var n=window.prompt('Edit memory',cur);if(n==null||!n.trim())return;return act(function(){return call({action:'update',id:id,content:n.trim()});});}
      if(t.id==='rmcl'){if(!window.confirm('Delete ALL your Ruoxi memories? This cannot be undone.'))return;return act(function(){return call({action:'clear'});});}
      if(t.id==='rmex')return(async function(){try{var j=await call({action:'export'});var b=new Blob([JSON.stringify(j,null,2)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='ruoxi-memory.json';document.body.appendChild(a);a.click();a.remove();}catch(e){st.err=e.message;paint();}})();
    });load();}
  window.__rxMemory=open;
})();
