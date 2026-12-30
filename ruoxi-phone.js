/* RUOXI AI PHONE CONTROL (Android app only).
   Pipeline: command (voice/text) -> structured action -> permission check -> native execution (TosPhone plugin) -> verified result.
   Messages are never sent without the Confirm button. No code from the AI is executed; the parser below only
   produces a fixed set of actions. In a normal browser this module does nothing. */
(function(){
'use strict';
const APPS={whatsapp:/\bwhats\s?app\b|व्हाट्सएप|वॉट्सऐप/i,telegram:/\btelegram\b|टेलीग्राम/i,instagram:/\binstagram\b|इंस्टाग्राम/i,chrome:/\bchrome\b|\bbrowser\b|क्रोम/i,
  gmail:/\bgmail\b|\be-?mail\b/i,maps:/\b(google\s)?maps?\b|मैप/i,youtube:/\byou\s?tube\b|यूट्यूब/i,dialer:/\b(dialer|phone app|dial pad)\b/i,settings:/\bsettings?\b|सेटिंग/i};
const LABEL={whatsapp:'WhatsApp',telegram:'Telegram',instagram:'Instagram',chrome:'Chrome',gmail:'Gmail',maps:'Google Maps',youtube:'YouTube',dialer:'Phone',settings:'Settings'};
const clean=s=>String(s||'').replace(/^[\s"'“”]+|[\s"'“”.]+$/g,'').trim();
function appOf(t){for(const k in APPS)if(APPS[k].test(t))return k;return null;}
const mk=(app,action,target,params,risk,confirm)=>({app,action,target:target||'',params:params||{},risk,confirm:!!confirm,status:'planned'});

/* ---- command -> structured action (rule based, deterministic, testable) ---- */
function parse(text){
  const t=clean(text);if(!t)return null;
  if(/^(cancel|stop|abort|ruk[oa]|band karo|रुको|बंद करो)\b/i.test(t))return mk('ruoxi','cancel','',{},'low',false);
  const noSend=/(don'?t|do not|dont|mat|na)\s+(send|bhej)|\bdraft\b|without sending|but don'?t send|bhejna mat/i.test(t);
  const strip=s=>clean(s.replace(/\s*(,|\.)?\s*(but\s+)?(don'?t|do not|dont)\s+send(\s+it)?\s*$/i,'').replace(/\s*(and\s+)?(don'?t|do not|dont)\s+send(\s+it)?\s*$/i,''));
  let m;
  // WhatsApp message with a body: "send Rahul a (whatsapp) message saying X" / "message Rahul: X" / "write this message to Amit: X"
  if((m=t.match(/(?:send|bhej(?:o|na)?|write|likho|draft)\s+(?:a\s+|this\s+)?(?:whats\s?app\s+)?(?:message|msg|text)\s+to\s+(.+?)\s*(?:saying|that says|that|:|-)\s*(.+)$/i))
    ||(m=t.match(/(?:send|bhej(?:o|na)?)\s+(.+?)\s+(?:a\s+)?(?:whats\s?app\s+)?(?:message|msg|text)\s*(?:saying|that says|that|:|-)\s*(.+)$/i))
    ||(m=t.match(/(?:whats\s?app|message|msg|text)\s+(.+?)\s*(?:saying|:|-)\s*(.+)$/i))){
    const name=strip(m[1].replace(/^(open whats\s?app and\s+)/i,'')),msg=strip(m[2]);
    if(name&&msg)return mk('whatsapp',noSend?'draft_message':'send_message',name,{message:msg},noSend?'medium':'high',!noSend);}
  if((m=t.match(/(?:open\s+)?whats\s?app\s+(?:and\s+)?(?:search|find)\s+(?:for\s+)?(.+)$/i))||(m=t.match(/(?:search|find)\s+(.+?)\s+(?:on|in)\s+whats\s?app/i)))
    return mk('whatsapp','search_contact',clean(m[1]),{},'low',false);
  if((m=t.match(/^call\s+(.+)$/i))||(m=t.match(/^(.+?)\s+ko\s+(?:call|phone)\s*(?:karo)?$/i)))return mk('dialer','call',clean(m[1]),{},'medium',true);
  if(/\b(read|batao|bolo)\b.*\b(screen|display)\b|what('?s| is) on (the |my )?screen/i.test(t))return mk('screen','read_screen','',{},'medium',true);
  if(/^scroll\s+(up|down)\b/i.test(t))return mk('screen','scroll','',{dir:/up/i.test(t)?'up':'down'},'low',false);
  if(/^(go\s+)?back$|^peeche( jao)?$|^वापस$/i.test(t))return mk('screen','back','',{},'low',false);
  if((m=t.match(/^(?:click|tap|press)\s+(?:on\s+)?(.+)$/i)))return mk('screen','tap',clean(m[1]),{},'medium',true);
  // search in an app
  const a=appOf(t);
  if((m=t.match(/(?:search|find|dhundo|khojo)\s+(?:for\s+)?(.+?)(?:\s+(?:on|in)\s+(?:chrome|google|youtube|maps|google maps))?$/i))&&a&&['chrome','youtube','maps'].includes(a)){
    const q=clean(m[1].replace(/\s+(on|in)\s+(chrome|google|youtube|maps|google maps)\s*$/i,''));if(q)return mk(a,'search',q,{},'low',false);}
  if((m=t.match(/^(?:search|find)\s+(?:for\s+)?(.+?)\s+(?:on|in)\s+(chrome|google|youtube|maps|google maps)$/i)))
    return mk(appOf(m[2])||'chrome','search',clean(m[1]),{},'low',false);
  if(a&&/\b(open|launch|start|kholo|khol do|chalu)\b|^.{0,24}$/i.test(t))return mk(a,'open_app','',{},'low',false);
  return null;
}

const N=window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform();
const P=N&&Capacitor.Plugins&&Capacitor.Plugins.TosPhone;
window.__rxPhone={parse,native:!!P};
if(!P)return;

/* ---------- state ---------- */
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}};
let ov,logEl,curEl,histEl,permEl,inp,conf,gen=0,busy=false;
const CC=()=>LS('tosPhoneCC')||'91';
const hist=()=>{try{return JSON.parse(LS('tosPhoneHist')||'[]');}catch(e){return[];}};
function addHist(a,status){const h=hist();h.unshift({ts:Date.now(),app:a.app,action:a.action,target:a.target,status});LS('tosPhoneHist',JSON.stringify(h.slice(0,30)));renderHist();}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function log(msg,cls){if(!logEl)return;const d=document.createElement('div');d.className='l '+(cls||'');d.textContent=msg;logEl.appendChild(d);logEl.scrollTop=logEl.scrollHeight;}
function say(t){try{const V=window.__rxVoice;if(V&&V.speakAny)V.speakAny(t);}catch(e){}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function renderHist(){if(!histEl)return;const h=hist();histEl.innerHTML=h.length?h.slice(0,8).map(x=>`<div class="hh"><b>${esc(LABEL[x.app]||x.app)}</b> · ${esc(x.action)}${x.target?' · '+esc(x.target):''}<span>${esc(x.status)} · ${new Date(x.ts).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span></div>`).join(''):'<div class="hh">No actions yet.</div>';}
async function renderPerms(){if(!permEl)return;let s;try{s=await P.status();}catch(e){permEl.textContent='Could not read permission status.';return;}
  const row=(label,ok,btn,id)=>`<div class="pr"><span>${label}</span><b class="${ok?'ok':'no'}">${ok?'On':'Off'}</b>${ok?'':`<button data-p="${id}">${btn}</button>`}</div>`;
  permEl.innerHTML=row('Microphone',s.mic,'Allow','mic')+row('Contacts',s.contacts,'Allow','contacts')+row('Accessibility (needed to tap Send)',s.accessibilityEnabled&&s.accessibilityConnected,'Open settings','acc')
    +row('Notifications',s.notifications,'Allow','notif')+row('Background service',s.background,'App settings','bg')
    +`<div class="pr"><span>Apps found</span><small>${Object.keys(s.apps).filter(k=>s.apps[k]).map(k=>LABEL[k]).join(', ')||'none'}</small></div>`;
  permEl.querySelectorAll('button').forEach(b=>b.onclick=async()=>{const id=b.dataset.p;try{
    if(id==='mic')await P.requestMic();else if(id==='contacts')await P.requestContacts();else if(id==='acc')await P.openAccessibilitySettings();
    else if(id==='notif'){const L=Capacitor.Plugins.LocalNotifications;if(L)await L.requestPermissions();else await P.openAppSettings();}else await P.openAppSettings();}catch(e){}
    setTimeout(renderPerms,1200);});}

/* ---------- confirmation ---------- */
function confirmBox(rows,okText){return new Promise(res=>{conf.innerHTML='<div class="cb"><div class="ct">Please confirm</div>'+rows.map(r=>`<div class="cr"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')
  +`<div class="cbtn"><button class="go">${esc(okText)}</button><button class="no">Cancel</button></div></div>`;conf.hidden=false;
  const done=v=>{conf.hidden=true;conf.innerHTML='';res(v);};conf.querySelector('.go').onclick=()=>done(true);conf.querySelector('.no').onclick=()=>done(false);conf._abort=()=>done(false);});}
function chooser(list){return new Promise(res=>{conf.innerHTML='<div class="cb"><div class="ct">Which contact?</div>'+list.map((c,i)=>`<button class="pick" data-i="${i}">${esc(c.name)}<small>${esc(c.number)}</small></button>`).join('')+'<div class="cbtn"><button class="no">Cancel</button></div></div>';
  conf.hidden=false;const done=v=>{conf.hidden=true;conf.innerHTML='';res(v);};conf.querySelectorAll('.pick').forEach(b=>b.onclick=()=>done(list[+b.dataset.i]));conf.querySelector('.no').onclick=()=>done(null);conf._abort=()=>done(null);});}

const ERR={not_installed:a=>`${LABEL[a]||a} is not installed on this phone.`,contacts_permission:()=>'Contacts permission is off. Allow it in the permission list.',accessibility_off:()=>'Accessibility permission is off. Turn on "Ruoxi Phone Control" in Accessibility settings.',
  whatsapp_not_in_front:()=>'WhatsApp is not on screen, so nothing was sent.',message_not_in_box:()=>'The prepared message is not in the chat box, so nothing was sent.',send_button_not_found:()=>'Could not find the Send button, so nothing was sent.',
  draft_expired:()=>'The draft expired (2 min). Nothing was sent.',cancelled:()=>'Stopped. Nothing was sent.',not_found:()=>'That item is not visible on screen.',tap_failed:()=>'Tap did not work.'};
const errText=(r,a)=>(ERR[r.code]?ERR[r.code](a):'Failed: '+r.code+(r.detail?' ('+r.detail+')':''));

/* ---------- execution ---------- */
async function pickContact(name,my){
  log('Searching contacts for "'+name+'"…');
  const r=await P.findContacts({name,cc:CC()});if(my!==gen)return null;
  if(!r.ok)throw r;
  const list=r.contacts||[];
  if(!list.length)throw {code:'contact_not_found',detail:name};
  const exact=list.filter(c=>c.name.toLowerCase()===name.toLowerCase());
  const cand=exact.length?exact:list;
  if(cand.length===1&&(exact.length===1||list.length===1)){log('Contact identified: '+cand[0].name,'ok');return cand[0];}
  log(cand.length+' matches. Choose the right one.','warn');
  const c=await chooser(cand);if(!c)throw {code:'cancelled'};return c;}

async function run(a,my){
  curEl.textContent=LABEL[a.app]||a.app;
  if(a.action==='open_app'){log('Opening '+LABEL[a.app]+'…');const r=await P.openApp({app:a.app});if(!r.ok)throw r;log(LABEL[a.app]+' opened.','ok');return 'opened';}
  if(a.action==='search'){log('Searching "'+a.target+'" in '+LABEL[a.app]+'…');const r=await P.search({app:a.app,query:a.target});if(!r.ok)throw r;log('Results opened in '+LABEL[a.app]+'.','ok');return 'opened';}
  if(a.action==='search_contact'){const c=await pickContact(a.target,my);if(!c)return 'cancelled';log('Opening WhatsApp…');await P.openApp({app:'whatsapp'});log('Opened WhatsApp. Search for '+c.name+' there.','ok');return 'opened';}
  if(a.action==='call'){const c=await pickContact(a.target,my);if(!c)return 'cancelled';
    if(!await confirmBox([['Action','Open dialer'],['Contact',c.name],['Number',c.number]],'Open dialer'))throw {code:'cancelled'};
    const r=await P.dial({number:c.number});if(!r.ok)throw r;log('Dialer opened. Press the call button yourself.','ok');return 'dialer_opened';}
  if(a.action==='read_screen'){if(!await confirmBox([['Action','Read the visible screen text'],['Note','Passwords and codes are skipped']],'Read'))throw {code:'cancelled'};
    const r=await P.readScreen();if(!r.ok)throw r;log('On screen ('+r.package+'):');(r.texts||[]).slice(0,25).forEach(x=>log('· '+x));return 'read';}
  if(a.action==='scroll'){const r=await P.scroll({dir:a.params.dir});if(!r.ok)throw r;log('Scrolled '+a.params.dir+'.','ok');return 'scrolled';}
  if(a.action==='back'){const r=await P.back();if(!r.ok)throw r;log('Went back.','ok');return 'back';}
  if(a.action==='tap'){if(!await confirmBox([['Action','Tap on screen'],['Item',a.target]],'Tap'))throw {code:'cancelled'};const r=await P.tap({text:a.target});if(!r.ok)throw r;log('Tapped "'+a.target+'".','ok');return 'tapped';}
  if(a.action==='send_message'||a.action==='draft_message'){
    const s=await P.status();if(!s.apps.whatsapp)throw {code:'not_installed',detail:'whatsapp'};
    if(!s.contacts)throw {code:'contacts_permission'};
    const c=await pickContact(a.target,my);if(!c)return 'cancelled';
    log('Preparing message in WhatsApp…');
    const d=await P.whatsappDraft({wa:c.wa,name:c.name,message:a.params.message});if(!d.ok)throw d;
    await sleep(2200);if(my!==gen)throw {code:'cancelled'};
    let chk={};try{chk=await P.whatsappCheck();}catch(e){}
    const title=chk.title||'';
    if(chk.accessibility===false)log('Accessibility is off: I cannot verify the chat or tap Send.','warn');
    else if(title)log('Chat title on screen: '+title,title.toLowerCase().includes(c.name.split(' ')[0].toLowerCase())||title.replace(/\D/g,'').endsWith(c.wa.slice(-8))?'ok':'warn');
    if(chk.accessibility&&!chk.messageInBox)log('Message box could not be confirmed.','warn');
    if(a.action==='draft_message'){log('Message prepared in WhatsApp. Not sent.','ok');return 'drafted';}
    if(!chk.accessibility){log('Message is typed in WhatsApp. Turn on Accessibility to let Ruoxi tap Send, or press Send yourself. Nothing was sent by Ruoxi.','warn');return 'drafted_manual';}
    const ok=await confirmBox([['Recipient',c.name+' ('+c.number+')'],['Application','WhatsApp'],['Message',a.params.message]],'Confirm & Send');
    if(!ok||my!==gen){await P.stop();throw {code:'cancelled'};}
    log('Sending…');const r=await P.whatsappSend({confirmed:true});if(!r.ok)throw r;
    log(r.verified?'Send tapped and the message is visible in the chat. (Not a delivery receipt.)':'Send tapped, but I could not see the message in the chat. Please check WhatsApp.',r.verified?'ok':'warn');
    return r.verified?'sent_visible':'sent_unverified';}
  throw {code:'unsupported_action',detail:a.action};}

async function exec(text){
  if(busy){log('Another command is running. Press Stop first.','warn');return;}
  const a=parse(text);
  if(!a){log('I did not understand that. Try: "open WhatsApp", "send Rahul a message saying I will be late", "open Chrome and search bitcoin price".','warn');return;}
  if(a.action==='cancel'){stopAll();return;}
  busy=true;const my=++gen;logEl.innerHTML='';log('You: '+(a.params.message?text.replace(a.params.message,'…'):text));
  log('Plan: '+LABEL[a.app]+' → '+a.action+(a.target?' → '+a.target:'')+' (risk '+a.risk+(a.confirm?', needs confirmation':'')+')');
  let st='failed';
  try{st=await run(a,my);a.status=st;say(st==='cancelled'?'Cancelled.':'Done.');}
  catch(e){a.status='failed';const msg=e&&e.code==='contact_not_found'?'Contact "'+e.detail+'" not found.':errText(e||{code:'error'},a.app);log(msg,'err');say(msg);st=(e&&e.code)||'failed';}
  finally{busy=false;curEl.textContent='—';addHist(a,st);}
}
function stopAll(){gen++;busy=false;try{P.stop();}catch(e){}if(conf&&conf._abort)conf._abort();log('Stopped. Nothing is running.','warn');curEl.textContent='—';}

/* ---------- UI ---------- */
const CSS=`#rxp .rxph{position:absolute;inset:0;z-index:62!important;display:flex;flex-direction:column;background:#fff8fd;color:#3a2a5c;border-radius:inherit;overflow:hidden;font-size:13px}
#rxp .rxph[hidden]{display:none}#rxp .rxph .ph{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(90deg,#f1e2ff,#ffe3f1);font-weight:800}
#rxp .rxph .ph .t{flex:1}#rxp .rxph .ph button{border:0;border-radius:10px;padding:7px 10px;font-weight:700;cursor:pointer}
#rxp .rxph .stop{background:#e5484d;color:#fff}#rxp .rxph .cl{background:#fff;color:#6b4a9c}
#rxp .rxph .bd{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:10px}
#rxp .rxph .cur{font-size:12px;color:#7a5aa8}#rxp .rxph .cur b{color:#3a2a5c}
#rxp .rxph .row{display:flex;gap:6px}#rxp .rxph input{flex:1;min-width:0;border:1px solid #d8c4f0;border-radius:10px;padding:10px;font-size:14px;background:#fff;color:#3a2a5c}
#rxp .rxph .row button{border:0;border-radius:10px;padding:0 12px;background:#8f5be8;color:#fff;font-weight:700}
#rxp .rxph .log{background:#fff;border:1px solid #eadcf8;border-radius:10px;padding:8px;min-height:90px;max-height:170px;overflow:auto}
#rxp .rxph .l{padding:2px 0}#rxp .rxph .l.ok{color:#17803d}#rxp .rxph .l.warn{color:#a76400}#rxp .rxph .l.err{color:#c62828;font-weight:700}
#rxp .rxph h4{margin:0 0 4px;font-size:12px;letter-spacing:.04em;color:#7a5aa8}
#rxp .rxph .pr{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid #f0e6fa}#rxp .rxph .pr span{flex:1}
#rxp .rxph .pr b.ok{color:#17803d}#rxp .rxph .pr b.no{color:#c62828}#rxp .rxph .pr button{border:0;border-radius:8px;padding:4px 8px;background:#efe3ff;color:#5a2fa8}
#rxp .rxph .hh{padding:3px 0;border-bottom:1px solid #f4ecfb}#rxp .rxph .hh span{display:block;font-size:11px;color:#8d79ad}
#rxp .rxph .cf{position:absolute;inset:0;background:#2a1a4acc;display:flex;align-items:center;justify-content:center;padding:18px;z-index:3}#rxp .rxph .cf[hidden]{display:none}
#rxp .rxph .cb{background:#fff;border-radius:14px;padding:14px;width:100%;max-width:340px}#rxp .rxph .ct{font-weight:800;margin-bottom:8px}
#rxp .rxph .cr{display:flex;flex-direction:column;padding:5px 0;border-bottom:1px solid #f0e6fa}#rxp .rxph .cr span{font-size:11px;color:#8d79ad}#rxp .rxph .cr b{word-break:break-word}
#rxp .rxph .cbtn{display:flex;gap:8px;margin-top:12px}#rxp .rxph .cbtn button{flex:1;border:0;border-radius:10px;padding:11px;font-weight:800}
#rxp .rxph .cbtn .go{background:#17803d;color:#fff}#rxp .rxph .cbtn .no{background:#eee;color:#444}
#rxp .rxph .pick{display:block;width:100%;text-align:left;border:1px solid #e2d3f5;background:#faf5ff;border-radius:10px;padding:9px;margin:4px 0;font-weight:700}#rxp .rxph .pick small{display:block;font-weight:400;color:#7a5aa8}`;
let rec=null;
function mic(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){log('Voice input is not available.','warn');return;}
  if(rec){try{rec.abort();}catch(e){}rec=null;return;}
  const r=new SR();rec=r;r.lang=LS('tosPhoneLang')||'en-IN';r.interimResults=true;let fin='';
  r.onresult=e=>{let it='';for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)fin+=x[0].transcript+' ';else it+=x[0].transcript;}inp.value=(fin+it).trim();};
  r.onerror=e=>{if(e&&e.error==='not-allowed')log('Microphone permission is off.','err');};
  r.onend=()=>{rec=null;ov.querySelector('.mb').textContent='🎙';if(fin.trim()){inp.value=fin.trim();exec(fin.trim());}};
  ov.querySelector('.mb').textContent='⏺';log('Listening…');try{r.start();}catch(e){rec=null;}}
function mount(){const panel=document.getElementById('rxp');if(!panel||panel.querySelector('.rxph'))return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  ov=document.createElement('div');ov.className='rxph';ov.hidden=true;
  ov.innerHTML=`<div class="ph"><span class="t">AI PHONE CONTROL</span><button class="stop" type="button">■ Stop</button><button class="cl" type="button">✕</button></div>
  <div class="bd"><div class="cur">Current app: <b class="ca">—</b></div>
  <div class="row"><button class="mb" type="button" aria-label="Voice command">🎙</button><input type="text" placeholder="e.g. open WhatsApp" autocomplete="off"><button class="rn" type="button">Run</button></div>
  <div class="log"></div><div><h4>PERMISSIONS</h4><div class="perm"></div></div><div><h4>HISTORY (this phone only)</h4><div class="hist"></div></div></div><div class="cf" hidden></div>`;
  panel.appendChild(ov);logEl=ov.querySelector('.log');curEl=ov.querySelector('.ca');histEl=ov.querySelector('.hist');permEl=ov.querySelector('.perm');inp=ov.querySelector('input');conf=ov.querySelector('.cf');
  ov.querySelector('.cl').onclick=()=>{ov.hidden=true;};ov.querySelector('.stop').onclick=stopAll;ov.querySelector('.mb').onclick=mic;
  const go=()=>{const v=inp.value.trim();if(v){inp.value='';exec(v);}};ov.querySelector('.rn').onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go();};
  const b=document.createElement('button');b.type='button';b.className='rxmic';b.id='rxPhoneBtn';b.title='AI Phone Control';b.setAttribute('aria-label','AI Phone Control');b.textContent='📱';
  b.onclick=()=>{ov.hidden=false;renderPerms();renderHist();};
  const h=panel.querySelector('.rxh'),f=panel.querySelector('#rxFull');if(h&&f)h.insertBefore(b,f);else if(h)h.appendChild(b);
  log('Say or type a command. Messages are only sent after you press Confirm.');}
const t=setInterval(()=>{if(document.getElementById('rxp')){clearInterval(t);mount();}},400);setTimeout(()=>clearInterval(t),30000);
})();
