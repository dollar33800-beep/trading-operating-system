/* RUOXI AI PHONE CONTROL (Android app only).
   Pipeline: command (Hindi/Hinglish/English) -> normalisation + contact resolution (this file) -> task text
   -> MagicPhone engine (native: AppRuntime -> Agent -> Gateway/Policy -> PhoneService) -> reported state.
   This file does NOT execute anything on the phone: all taps/typing happen in the vendored MagicPhone engine,
   behind its policy and approval gates. Sending a message needs the Confirm button here AND the engine's own checks.
   In a normal browser this module does nothing. */
(function(){
'use strict';
const APPS={whatsapp:/\bwhats\s?app\b|व्हाट्सएप|वॉट्सऐप/i,telegram:/\btelegram\b|टेलीग्राम/i,instagram:/\binstagram\b|इंस्टाग्राम/i,chrome:/\bchrome\b|\bbrowser\b|क्रोम/i,
  gmail:/\bgmail\b|\be-?mail\b/i,maps:/\b(google\s)?maps?\b|मैप/i,youtube:/\byou\s?tube\b|यूट्यूब/i,dialer:/\b(dialer|phone app|dial pad)\b/i,settings:/\bsettings?\b|सेटिंग/i};
const LABEL={whatsapp:'WhatsApp',telegram:'Telegram',instagram:'Instagram',chrome:'Chrome',gmail:'Gmail',maps:'Google Maps',youtube:'YouTube',dialer:'Phone',settings:'Settings'};
const clean=s=>String(s||'').replace(/^[\s"'“”]+|[\s"'“”.]+$/g,'').trim();
function appOf(t){for(const k in APPS)if(APPS[k].test(t))return k;return null;}
const mk=(app,action,target,params,risk,confirm)=>({app,action,target:target||'',params:params||{},risk,confirm:!!confirm,status:'planned'});

/* ---- Hindi / Hinglish support ---- */
const STOP=new Set(('mera meri mere main mujhe mujhko apna apne please plz zara jara ab abhi phir fir aur and then the a an to ko par pe pr on in me mein se ke ka ki '
 +'open kholo khol karo kar do dena bhejo bhej likho send message msg text whatsapp whats app kholdo chalu '
 +'मेरा मेरी मेरे मुझे अब अभी फिर और को पर में से के का की खोलो खोल करो कर दो भेजो लिखो मैसेज संदेश व्हाट्सएप वॉट्सऐप').split(/\s+/));
const SEARCHW=/(search|sarch|serch|सर्च|खोजो|खोज|dhundo|dhoondo|khojo)/i;
const OPENW=/\b(open|launch|start|kholo|khol\s?do|khol|chalu)\b|खोलो|खोल|चालू/i;
function cleanName(raw){const toks=clean(raw).split(/\s+/).map(x=>x.replace(/[,.;:!?]/g,'')).filter(x=>x&&!STOP.has(x.toLowerCase()));return toks.slice(-2).join(' ');}
const DEV={'अ':'a','आ':'a','इ':'i','ई':'i','उ':'u','ऊ':'u','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऋ':'ri','ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','े':'e','ै':'ai','ो':'o','ौ':'au','ं':'n','ँ':'n','ः':'h','्':'',
 'क':'k','ख':'kh','ग':'g','घ':'gh','च':'ch','छ':'chh','ज':'j','झ':'jh','ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n','त':'t','थ':'th','द':'d','ध':'dh','न':'n','प':'p','फ':'f','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','व':'v','श':'sh','ष':'sh','स':'s','ह':'h','ळ':'l'};
function translit(w){if(!/[\u0900-\u097F]/.test(w))return w;let o='';const a=[...w];
  for(let i=0;i<a.length;i++){const c=a[i],n=a[i+1],v=DEV[c];if(v===undefined){o+=c;continue;}
    o+=v;const isCons=/[क-हळ]/.test(c);if(isCons&&n&&!/[ािीुूेैोौंँः्ऀ-ं]/.test(n)&&n!==undefined&&/[क-हळ]/.test(n))o+='a';}
  return o.replace(/aa+/g,'a');}
const HONOR=new Set('bhai bhaiya bhaiyya bhaiji bhau ji sir madam mam didi dada dadu uncle aunty auntie mama mami chacha chachi papa mummy bhabhi sahab saheb भाई भैया भाईजी जी सर मैडम दीदी दादा अंकल आंटी मामा चाचा पापा भाभी साहब'.split(/\s+/));
function nameVariants(n){const base=String(n||'').trim();const out=[];const add=x=>{x=String(x||'').trim();if(x.length>=2&&!out.some(y=>y.toLowerCase()===x.toLowerCase()))out.push(x);};
  const toks=base.split(/\s+/).filter(Boolean),core=toks.filter(t=>!HONOR.has(t.toLowerCase()));
  add(base);if(core.length&&core.length!==toks.length)add(core.join(' '));
  const lat=x=>{const l=translit(x).toLowerCase();return l;};
  [base,core.join(' ')].forEach(x=>{const l=lat(x);if(l&&l!==x.toLowerCase())add(l);});
  /* loosest fallbacks last: each remaining word, and a shortened spelling (Devanagari names) */
  core.forEach(t=>{add(t);const l=lat(t);add(l);if(/[\u0900-\u097F]/.test(t)){if(l.length>4)add(l.slice(0,-1));if(l.length>5)add(l.slice(0,-2));}});
  return out;}
const MSGW='(?:message|मैसेज|msg|संदेश|text|massage|mesej)';
/* "<name> ko ... <message>" in any word order, e.g. "whatsapp par message karo Rahul ko hii" */
const CMDLEAD=/^(?:(?:whats\s?app|व्हाट्सएप|वॉट्सऐप|par|pe|पर|message|msg|massage|mesej|text|मैसेज|संदेश|send|bhej\s?do|bhejo|भेज दो|भेजो|kar\s?do|karo|कर दो|करो|likh\s?do|likho|लिखो|kari|kare|karen|kro|kr\s?do|ki|कि|that)(?=\s|$|[:,-])[\s:,-]*)+/i;
const CMDTAIL=/(?:^|\s+)(?:(?:message\s+|msg\s+|मैसेज\s+)?(?:bhej\s?do|bhejo|bhej dena|भेज दो|भेजो|send(?:\s+(?:karo|kar do))?))$/i;
const NAMESTOP=new Set([...STOP,'or','और','whatsapp','kholkar','khol','massage','mesej','karke','jakar','ja','jaake','ek','एक']);
function toKo(t){
  if(!/(message|msg|massage|mesej|मैसेज|संदेश|bhej|भेज|likh|लिख|\bsend\b)/i.test(t)||/(call|कॉल)/i.test(t))return null;
  const w=t.split(/\s+/),i=w.findIndex(x=>/^(ko|को)$/i.test(x));if(i<1)return null;
  const name=[];for(let j=i-1;j>=0&&name.length<2;j--){const x=w[j].replace(/[,.;:!?]/g,'');if(!x||NAMESTOP.has(x.toLowerCase()))break;name.unshift(x);}
  if(!name.length)return null;
  const noSend=/(mat\s+bhej|na\s+bhej|don'?t send|draft|मत\s+भेज)/i.test(t);
  const msg=clean(w.slice(i+1).join(' ').replace(/\s*(?:lekin|but)?\s*(?:mat\s+bhej\w*|na\s+bhej\w*|मत\s+भेज\S*|don'?t send)\s*$/i,'').replace(CMDLEAD,'').replace(CMDTAIL,''));
  return mk('whatsapp',noSend?'draft_message':'send_message',name.join(' '),{message:msg},noSend?'medium':'high',!noSend);}
function parseHindi(t){let m;
  {const k=toKo(t);if(k)return k;}
  if(/(cancel|रद्द|radd|रोक|ruk|band)\b.*|(pichh?la|पिछला).*(cancel|रद्द)/i.test(t)&&/(cancel|रद्द|radd|ruk|रुक|रोक|band|बंद)/i.test(t)&&t.length<40)return mk('ruoxi','cancel','',{},'low',false);
  const mm=t.match(new RegExp('((?:\\S+\\s+){0,3}\\S+?)\\s+(?:को|ko)\\s+(?:(?:whats\\s?app|व्हाट्सएप|वॉट्सऐप)\\s+(?:par|पर|pe)\\s+)?'+MSGW+'\\s*(.*)$','i'));
  if(mm){const name=cleanName(mm[1]);if(name){let rest=clean(mm[2]||'');const noSend=/(mat\s+bhej|na\s+bhej|don'?t send|draft|मत\s+भेज)/i.test(rest);
      rest=rest.replace(/^(?:(?:bhejo|भेजो|bhej do|भेज दो|karo|करो|likho|लिखो|send|do)\s*)+/i,'').replace(/^(?:ki|कि|that|:|-|saying)\s*/i,'');
      rest=clean(rest.replace(/\s*(?:lekin|but|par)?\s*(?:mat\s+bhej\w*|मत\s+भेज\w*|don'?t send)\s*$/i,''));
      return mk('whatsapp',noSend?'draft_message':'send_message',name,{message:rest},noSend?'medium':'high',!noSend);}}
  if((m=t.match(/(.+?)\s+(?:को|ko)\s+(?:call|कॉल|phone|फोन|फ़ोन)(?=\s|$)/i))){const n=cleanName(m[1]);if(n)return mk('dialer','call',n,{},'medium',true);}
  if(/(स्क्रीन|screen).*(समझा|बता|पढ़|padh|samjha|bata|dikha)|(समझा|बता|पढ़|samjha|bata).*(स्क्रीन|screen)/i.test(t))return mk('screen','read_screen','',{},'medium',true);
  const a=appOf(t);
  if(a&&['chrome','youtube','maps'].includes(a)&&SEARCHW.test(t)){
    let q=t.replace(/[,]/g,' ').replace(APPS[a],' ').replace(SEARCHW,' ').replace(OPENW,' ').replace(/\b(karo|kar|do|par|pe|on|in|me|mein|aur|and|ki|ka|ke|for|mujhe|dikhao|dikha|batao|show|me|please)\b|करो|कर|पर|में|और|की|का|के|मुझे|दिखाओ|बताओ/gi,' ');
    q=clean(q.replace(/\s+/g,' '));if(q)return mk(a,'search',q,{},'low',false);}
  return null;}

/* "Hey Zarvic, ..." / "Zarvic, ..." is an address, not part of the command. */
const NAME=/^\s*(?:(?:hey|hi|ok|okay)\s+)?(?:zarvic|zarvik|zarvis|ruoxi|ज़ार्विक|जार्विक)(?=[\s,.!]|$)[\s,.!]*/i;
const unname=t=>String(t||'').replace(NAME,'');
const HUSH=/^\s*(?:stop|stop speaking|stop talking|chup|chup ho jao|chup raho|चुप|चुप हो जाओ)\s*[.!।]*\s*$/i;

/* "mujhe kal subah 8 baje remind karna" -> {at, hour, minute, alarm, title}. Returns null unless a clock time is given. */
function reminder(text,now){const t=unname(text);if(!/(remind|reminder|alarm|yaad\s?dila|याद\s?दिला|अलार्म|रिमाइंड)/i.test(t))return null;
  const m=t.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?\b|p\.?m\.?\b|baje|बजे|o'?clock)/i)||t.match(/\bat\s+(\d{1,2})(?:[:.](\d{2}))?()/i);if(!m)return null;
  let h=+m[1];const min=+(m[2]||0),u=(m[3]||'').toLowerCase().replace(/\./g,'');if(h>23||min>59)return null;
  const am=u==='am'||/(subah|savere|morning|सुबह|सवेरे)/i.test(t),pm=u==='pm'||/(shaam|sham|evening|dopahar|afternoon|raat|night|शाम|दोपहर|रात)/i.test(t);
  if(pm&&h<12&&!(h<5&&/(raat|night|रात)/i.test(t)))h+=12;else if((am||(pm&&h===12&&/(raat|night|रात)/i.test(t)))&&h===12)h=0;
  const n=now||new Date(),at=new Date(n);at.setHours(h,min,0,0);
  const day=/(parso|परसों|day after tomorrow)/i.test(t)?2:/(\bkal\b|कल|tomorrow)/i.test(t)?1:0;
  if(day)at.setDate(at.getDate()+day);else if(at<=n){if(!am&&!pm&&h<12&&new Date(at.getTime()+432e5)>n){h+=12;at.setHours(h);}else at.setDate(at.getDate()+1);}
  return{at:at.getTime(),hour:h,minute:min,alarm:at-n<=864e5,title:t.slice(0,80)};}

/* split a spoken request into ordered steps ("X aur phir Y") */
function split(t){return String(t).split(/\s*(?:,?\s*(?:and then|aur phir|और फिर|phir|फिर|then|uske baad|उसके बाद)\s+)/i).map(clean).filter(Boolean);}
const spell=t=>String(t||'').replace(/\bcrome\b/gi,'chrome').replace(/\b(sarch|serch)\b/gi,'search');
function plan(text){const parts=split(spell(unname(text)));const out=[];
  for(const p of parts){const a=parse(p);if(a)out.push(a);else if(parts.length>1){/* unknown step: keep the plan honest */ out.push(mk('unknown','unknown',p,{},'low',false));}}
  /* "Chrome kholo aur phir X search karo" is one search in Chrome */
  for(let i=out.length-2;i>=0;i--){const x=out[i],y=out[i+1];
    if(x.action==='open_app'&&['chrome','youtube','maps'].includes(x.app)&&y.action==='unknown'&&SEARCHW.test(y.target)){
      const q=clean(y.target.replace(SEARCHW,' ').replace(/(^|\s)(karo|kar do|करो|for)(?=\s|$)/gi,' ').replace(/\s+/g,' '));
      if(q)out.splice(i,2,mk(x.app,'search',q,{},'low',false));}}
  /* "open WhatsApp ... message Rahul" is one step: drop a bare open_app that precedes a message to the same app */
  return out.filter((a,i)=>!(a.action==='open_app'&&out[i+1]&&out[i+1].app===a.app&&/message$/.test(out[i+1].action)));}

/* ---- which commands may skip the agent? Only simple, fully understood ones. ---- */
const URLW=/(?:^|\s)((?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|ai|in|co|dev|app|gov|edu|cn)(?:\/[^\s,]*)?)(?=[\s,.!?]|$)/i;
const FILLER=/(^|\s)(the|app|एप|ऐप्प|एप्प|ko|karo|kar|do|please|plz|zara|mera|meri|my|phone|me|mein|par|pe|on|in|को|करो|कर|दो|में|पर|मेरा|ऐप)(?=\s|$)/gi;
const DIRECT=new Set(['send_message','draft_message','search_contact','call','read_screen','scroll','back','tap','cancel']);
function bareOpen(text,app){return !clean(unname(text).replace(APPS[app],' ').replace(new RegExp(OPENW.source,'gi'),' ').replace(FILLER,' ').replace(/[,.!?।]/g,' '));}
function route(text){
  const t=spell(unname(text)),news=/(news|\bnew\b|khabar|खबर|न्यूज|समाचार)/i.test(t)&&/(padh|पढ़|suna|सुना|batao|bata\s?do|बताओ|read|tell)/i.test(t)&&/(chrome|क्रोम|google|गूगल|search|सर्च)/i.test(t);
  if(news){const q=clean(t.replace(APPS.chrome,' ').replace(/\bgoogle\b|गूगल/gi,' ').replace(/(^|\s)(search|सर्च|karke|karo|kar|do|par|pe|ki|ka|की|का|पर|करके|करो|padh\w*|पढ़\S*|suna\w*|सुना\S*|batao|bata|बताओ|ke|के|aur|और|and|read|tell|me|mujhe|मुझे|ye|yeh|ये|new|it|out|loud)(?=\s|$|[,.])/gi,' ').replace(/[,.!?।]/g,' ').replace(/\s+/g,' ').replace(/^(news|khabar)$/i,'today'))||'today';
    const topic=/(news|khabar|खबर|न्यूज|समाचार)/i.test(q)?q:q+' news';
    return{mode:'agent',url:FIND.chrome+encodeURIComponent(topic)+'&tbm=nws',query:topic,news:true};}
  const steps=plan(t),known=steps.length&&steps.every(x=>x.action!=='unknown');
  if(steps.length===1&&known){const a=steps[0];
    if(DIRECT.has(a.action))return{mode:'steps',steps};
    if(a.action==='open_app'&&bareOpen(t,a.app))return{mode:'steps',steps};
    if(a.action==='search'&&a.app!=='chrome')return{mode:'steps',steps};
    if(a.action==='search')return{mode:'agent',url:FIND.chrome+encodeURIComponent(a.target),query:a.target};}
  else if(known&&steps.every(x=>DIRECT.has(x.action)||(x.action==='open_app'&&bareOpen(split(t)[0],x.app))))return{mode:'steps',steps};
  /* everything else is one goal for the agent loop, with the whole command kept together */
  const u=t.match(URLW);if(u)return{mode:'agent',url:/^https?:/i.test(u[1])?u[1]:'https://'+u[1]};
  if(steps.length===1&&steps[0].action==='open_app'&&steps[0].app==='chrome'){
    const q=clean(t.replace(APPS.chrome,' ').replace(new RegExp(OPENW.source,'gi'),' ').replace(FILLER,' ').replace(/[,.!?।]/g,' ').replace(/\s+/g,' '));
    if(q)return{mode:'agent',url:FIND.chrome+encodeURIComponent(q),query:q};}
  const s=steps.find(x=>x.action==='search'&&x.app==='chrome');
  return s?{mode:'agent',url:FIND.chrome+encodeURIComponent(s.target),query:s.target}:{mode:'agent'};}

/* ---- open any installed app by its spoken name, in Latin or Devanagari ---- */
const OPENV=/(^|\s)(open|opan|kholo|kholiye|khol\s?do|khol|chalu\s?karo|launch|start|ओपन|ओपेन|खोलो|खोलिए|खोलें|खोल\s?दो|खोल|चालू\s?करो)(?=\s|[.!?।,]|$)/i;
const NOISE=new Set(('open opan kholo kholiye khol chalu launch start karo kar do de app application ko the please plz zara jara mera meri mere my ek phone me mein '
 +'ओपन ओपेन खोलो खोलिए खोलें खोल चालू करो कर दो दे एप ऐप एप्प ऐप्प को मेरा मेरी मेरे एक फोन फ़ोन में ज़रा जरा प्लीज').split(/\s+/));
/* "open X" and nothing else -> the app name; otherwise ''. */
function openTarget(text){const t=spell(unname(text));if(!OPENV.test(t))return '';
  const rest=clean(t).replace(/[,.!?।]/g,' ').split(/\s+/).filter(w=>w&&!NOISE.has(w.toLowerCase()));
  if(!rest.length||rest.length>3||rest.some(w=>/^(aur|and|और|phir|फिर|search|सर्च|order|ऑर्डर|trades?|positions?|charts?|market|news|settings? of|accounts?|journal|dashboard)$/i.test(w)))return '';
  return rest.join(' ');}
/* consonant skeleton: "जोमैटो" -> jomaito -> jmt  ==  "Zomato" -> jmt */
const skel=s=>translit(String(s)).toLowerCase().replace(/[^a-z0-9 ]/g,'').split(/\s+/).map(w=>translit(w)).join('').replace(/ph/g,'f').replace(/z/g,'j').replace(/w/g,'v').replace(/ck|q/g,'k').replace(/c(?!h)/g,'k').replace(/(?!^)[aeiouy]/g,'').replace(/(.)\1+/g,'$1');
function devSkel(s){return skel(String(s).split(/\s+/).map(translit).join(' '));}
function matchApp(apps,name){const plain=x=>String(x).toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g,'');
  const want=plain(name),k=devSkel(name),list=apps||[];
  const pick=f=>{const h=list.filter(a=>f(plain(a.label),devSkel(a.label))).sort((a,b)=>a.label.length-b.label.length);return h[0]||null;};
  return pick(l=>l===want)||pick((l,s)=>s===k&&k.length>1)||pick(l=>want.length>2&&l.startsWith(want))||pick((l,s)=>k.length>2&&s.startsWith(k));}
/* Any installed app named inside a longer command: "PhonePe me balance dekho", "Ola kholo aur cab search karo". */
const AFTER=/^(app|एप|ऐप|एप्प|ऐप्प|me|mein|main|par|pe|में|पर|kholo|kholkar|khol|open|खोलो|खोलकर|खोल|ओपन)$/i;
function appIn(apps,text){const w=clean(spell(unname(text))).replace(/[,.!?।]/g,' ').split(/\s+/).filter(Boolean);
  for(const n of [3,2,1])for(let i=0;i+n<=w.length;i++){
    if(!(AFTER.test(w[i+n]||'')||OPENV.test(w[i-1]||'')))continue;
    const name=w.slice(i,i+n).join(' ');if(NOISE.has(name.toLowerCase()))continue;
    const a=matchApp(apps,name),k=devSkel(name);
    if(a&&k.length>1&&devSkel(a.label)===k&&!/^(trading ?os)$/i.test(a.label))return a;}
  return null;}
/* "like par 10 baar tap karo" -> {times, label, center} */
const NUMW={do:2,teen:3,char:4,paanch:5,panch:5,das:10,bees:20,two:2,three:3,five:5,ten:10,twenty:20,'दो':2,'तीन':3,'चार':4,'पांच':5,'पाँच':5,'दस':10,'बीस':20};
function tapSpec(text){const t=spell(unname(text));
  if(!/(\btap\b|\btep\b|\btype?\s?kar|\bclick\b|\bpress\b|\bdaba|टैप|टेप|क्लिक|दबा)/i.test(t))return null;
  const m=t.match(/(\d{1,3}|[a-z]+|[\u0900-\u097F]+)\s*(?:baar|bar|times|बार|दफा)(?=\s|$|[.!?।,])/i);if(!m)return null;
  const times=/^\d+$/.test(m[1])?+m[1]:NUMW[m[1].toLowerCase()];if(!times)return null;
  const drop=new Set(('tap tep click press karo kar do daba dabao dabaye on par pe per this is us it isko ise iss yah ye yeh wahan yahan lagatar lagataar continuously me mein ko button baar '
   +'टैप टेप क्लिक करो कर दो दबाओ दबा दबाएं पर पे इस उस इसे इसको यह ये वहां यहां लगातार में को बटन').split(/\s+/));
  const rest=clean(t.replace(m[0],' ')).replace(/[,.!?।]/g,' ').split(/\s+/).filter(w=>w&&!drop.has(w.toLowerCase()));
  const label=rest.join(' '),center=/^(beech|bich|center|centre|middle|screen|बीच|सेंटर|स्क्रीन)(\s+(screen|स्क्रीन))?$/i.test(label);
  return{times,label:center?'':label,center};}

/* ---- command -> structured action (rule based, deterministic, testable) ---- */
function parse(text){
  const t=clean(text);if(!t)return null;
  {const h=parseHindi(t);if(h)return h;}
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
  if((m=t.match(/^(?:send|bhej(?:o|na)?|write)\s+(?:a\s+)?(?:whats\s?app\s+)?(?:message|msg|text)\s+to\s+(.+)$/i)))return mk('whatsapp',noSend?'draft_message':'send_message',clean(m[1]),{message:''},'high',!noSend);
  if(a&&/\b(open|launch|start|kholo|khol do|chalu)\b|^.{0,24}$/i.test(t))return mk(a,'open_app','',{},'low',false);
  return null;
}

const N=window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform();

const P=N&&Capacitor.Plugins&&Capacitor.Plugins.MagicPhone;
window.__rxPhone={appIn,openTarget,matchApp,tapSpec,spell,route,exec,reminder,unname,HUSH,parse,plan,translit,nameVariants,native:!!P,engine:'magicphone'};
if(!P)return;

const SUPA='https://cstjossqfapqituscmcz.supabase.co';
const ENDPOINT=SUPA+'/functions/v1/tos-llm/';
const PKG={whatsapp:'com.whatsapp',telegram:'org.telegram.messenger',instagram:'com.instagram.android',chrome:'com.android.chrome',gmail:'com.google.android.gm',
  maps:'com.google.android.apps.maps',youtube:'com.google.android.youtube',dialer:'com.google.android.dialer',contacts:'com.google.android.contacts',settings:'com.android.settings'};
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ERR={provider_required:'AI model not connected yet. Sign in, then try again.',accessibility_missing:'Trading OS accessibility is OFF. Turn it on in Setup.',
  sign_in_required:'Please sign in to Ruoxi first.',models_failed:'Could not load models (network or AI gateway problem).',invalid_profile:'AI provider settings are invalid.',
  empty_task:'Empty command.',network:'Network problem.',unsupported_model_setting:'That model is not available.'};
const errText=c=>ERR[c]||(/invalid/.test(String(c))?'Free AI model ye kaam samajh nahi paya. Chhota, seedha command bolein.':'Engine error: '+c);
let ov,logEl,histEl,permEl,inp,conf,st={},last={},busyTask=false,gen=0,shownApproval='',modelChecked=false,pausedBtn,statEl,rec=null;

let appList=[];
async function loadApps(){if(!P.apps)return appList;try{appList=(await P.apps()).apps||appList;}catch(e){}return appList;}
let outcome='',waiting=false,lastApp='',lastAt=0;
const used=a=>{lastApp=a;lastAt=Date.now();},recent=()=>lastApp&&Date.now()-lastAt<3e5?lastApp:'';
function log(msg,cls){if(cls)outcome=msg;if(!logEl)return;const d=document.createElement('div');d.className='l '+(cls||'');d.textContent=msg;logEl.appendChild(d);while(logEl.children.length>60)logEl.firstChild.remove();logEl.scrollTop=logEl.scrollHeight;}
function say(t){try{const V=window.__rxVoice;if(V&&V.speakAny)V.speakAny(t);}catch(e){}}
const tasks=()=>{try{return JSON.parse(LS('tosPhoneTasks')||'[]');}catch(e){return[];}};
function addTask(text,status){const h=tasks();h.unshift({ts:Date.now(),text,status});LS('tosPhoneTasks',JSON.stringify(h.slice(0,30)));}

/* ---------- live engine state (pushed from native) ---------- */
P.addListener('state',s=>{last=s||{};render();onApproval();});
async function refresh(){try{last=await P.status();}catch(e){last={};}render();return last;}
function render(){if(!statEl)return;const s=last||{};const acts=s.actions||[];const la=acts[acts.length-1];
  const badge={IDLE:'Idle',PLANNING:'Planning…',ACTING:'Acting…',WAITING_APPROVAL:'Waiting for your approval',WAITING_USER:'Needs your answer',PAUSED:'Paused',FAILED:'Failed',COMPLETED:'Completed (engine report)',STOPPED:'Stopped',INTERRUPTED:'Interrupted'}[s.state]||s.state||'—';
  statEl.innerHTML=`<div class="sr"><span>Engine</span><b>${esc(badge)}</b></div>
   <div class="sr"><span>Current app</span><b>${esc(la?la.app:'—')}</b></div>
   <div class="sr"><span>Task</span><b>${esc(st.task||'—')}</b></div>
   <div class="sr"><span>Current action</span><b>${esc(s.tool||(la?la.op+' · '+la.status:'—'))}</b></div>
   ${s.question?`<div class="sr q"><span>Engine asks</span><b>${esc(s.question)}</b></div>`:''}
   ${s.error?`<div class="sr e"><span>Error</span><b>${esc(errText(s.error))}</b></div>`:''}
   <div class="steps">${acts.slice(-6).map(a=>`<div>${esc(a.op)} · ${esc(a.app)||'—'} <i>${esc(a.status)}</i></div>`).join('')}</div>`;
  if(pausedBtn)pausedBtn.textContent=s.state==='PAUSED'?'▶ Resume':'⏸ Pause';
}

/* ---------- confirmation / chooser dialogs ---------- */
function dlg(html,wire){try{P.front&&P.front().catch(()=>{});}catch(e){}if(ov)ov.hidden=false;return new Promise(res=>{conf.innerHTML=html;conf.hidden=false;const done=v=>{conf.hidden=true;conf.innerHTML='';conf._abort=null;res(v);};conf._abort=()=>done(null);wire(conf,done);});}
function confirmBox(title,rows,okText){return dlg('<div class="cb"><div class="ct">'+esc(title)+'</div>'+rows.map(r=>`<div class="cr"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')
  +'<div class="cbtn"><button class="no">Cancel</button><button class="go">'+esc(okText||'Confirm')+'</button></div></div>',(c,d)=>{c.querySelector('.go').onclick=()=>d(true);c.querySelector('.no').onclick=()=>d(false);});}
function chooser(title,list){return dlg('<div class="cb"><div class="ct">'+esc(title)+'</div>'+list.map((c,i)=>`<button class="pick" data-i="${i}">${esc(c.name)}<small>${esc(c.number||'')}</small></button>`).join('')+'<div class="cbtn"><button class="no">Cancel</button></div></div>',
  (c,d)=>{c.querySelectorAll('.pick').forEach(b=>b.onclick=()=>d(list[+b.dataset.i]));c.querySelector('.no').onclick=()=>d(null);});}
function askText(title,hint){return dlg(`<div class="cb"><div class="ct">${esc(title)}</div><input class="at" type="text" placeholder="${esc(hint||'')}" autocomplete="off"><div class="cbtn"><button class="no">Cancel</button><button class="go">OK</button></div></div>`,
  (c,d)=>{const i=c.querySelector('.at');c.querySelector('.go').onclick=()=>d(i.value.trim()||null);c.querySelector('.no').onclick=()=>d(null);setTimeout(()=>i.focus(),50);});}

/* the engine's own approval gate (exact action, expiring). Allow/Deny goes straight back to the engine. */
async function onApproval(){const a=last&&last.approval;if(!a||a.id===shownApproval)return;shownApproval=a.id;showPanel();
  const ok=await confirmBox('Phone action needs your approval',[['App',a.app||'—'],['Action',a.op],['Text',a.text||'—'],['Target element',a.node||'—']],'Allow once');
  try{await P.approve({yes:ok===true});}catch(e){}log(ok===true?'You allowed: '+a.op+' '+(a.app||''):'You denied: '+a.op,ok===true?'ok':'warn');}

/* ---------- setup: permissions, AI gateway, allowed apps ---------- */
async function renderPerms(){if(!permEl)return;const s=await refresh();
  const row=(l,ok,b,id)=>`<div class="pr"><span>${l}</span><b class="${ok?'ok':'no'}">${ok?'On':'Off'}</b>${ok?'':`<button data-p="${id}">${b}</button>`}</div>`;
  permEl.innerHTML=row('Accessibility (Trading OS)',s.accessibility,'Open settings','acc')
   +(s.accessibility?'':'<div class="hint">Settings → Accessibility → Downloaded apps → <b>Trading OS</b> → On. If it is greyed out (Android 13+): App info → ⋮ → <b>Allow restricted settings</b>, then retry.</div>')
   +row('Microphone',s.mic,'Allow','mic')+row('Contacts (to resolve names)',s.contacts,'Allow','contacts')+row('Notifications',s.notifications,'Allow','notif')
   +row('All apps control',s.allowAllApps,'Allow','apps')
   +`<div class="pr"><span>AI model (automatic)</span><b class="${s.profileReady?'ok':'no'}">${s.profileReady?esc(s.model):'Not connected yet'}</b></div>`
   +`<div class="hint">System Settings and permission screens stay manual. Untested apps may not work.<br><b>App version: ${esc(s.appVersion||'old — update the APK')}</b></div>`;
  permEl.querySelectorAll('button[data-p]').forEach(b=>b.onclick=async()=>{const id=b.dataset.p;try{
    if(id==='mic')await P.requestMic();else if(id==='contacts')await P.requestContacts();else if(id==='acc')await P.openAccessibilitySettings();
    else if(id==='notif'){const L=Capacitor.Plugins.LocalNotifications;if(L)await L.requestPermissions();else await P.openAppSettings();}
    else if(id==='apps')await askAllApps();}catch(e){log('Setup step failed: '+(e&&e.message||e),'err');}
    setTimeout(renderPerms,1200);});
  render();}
/* One consent screen for everything. Android still requires the user to flip the accessibility switch. */
async function askAllApps(){
  const go=await confirmBox('Allow Ruoxi to control all apps?',[['What it can do','Read the screen, tap and type in any app, without asking again for each action'],['Privacy','Screen text is sent to the cloud AI model'],['Risk','It can make mistakes, including in trading, banking or chat apps. Press Stop or turn Accessibility off any time.']],'Allow');
  LS('tosPhoneSetup','1');
  if(go)await P.setAllowAll({enabled:true});
  return go===true;}
async function firstRun(){
  if(LS('tosPhoneSetup'))return;
  showPanel();
  try{if(!await askAllApps())return;
    try{await P.requestMic();}catch(e){}
    try{await P.requestContacts();}catch(e){}
    try{const L=Capacitor.Plugins.LocalNotifications;if(L)await L.requestPermissions();}catch(e){}
    const s=await refresh();if(!s.accessibility)await P.openAccessibilitySettings();
  }catch(e){log('Setup failed (update the app to the latest APK).','err');}}
/* Connect the AI model in the background; waits for sign-in for up to 2 minutes. */
async function autoConnect(){for(let i=0;i<24;i++){if(await sessionToken()){try{if(await ensureProvider(true))renderPerms();}catch(e){}return;}await new Promise(z=>setTimeout(z,5000));}}
async function sessionToken(){try{const c=window.__cloud&&window.__cloud.sb();if(!c)return '';const r=await c.auth.getSession();return(r&&r.data&&r.data.session&&r.data.session.access_token)||'';}catch(e){return '';}}
/* The bearer is the user's short-lived Ruoxi sign-in token. It goes into the engine's Android-Keystore vault; no provider API key exists on the phone or in the repo. */
async function ensureProvider(verbose){
  const key=await sessionToken();if(!key){if(verbose)log(errText('sign_in_required'),'err');return false;}
  let s=await P.status();
  const model=s.model||LS('tosPhoneModel')||'';
  let r=await P.configure({endpoint:ENDPOINT,model,key});if(!r.ok){if(verbose)log(errText(r.code),'err');return false;}
  if(modelChecked&&model)return true;
  /* check once per app start that the saved model still exists; otherwise take an available one */
  await P.discoverModels();await new Promise(z=>setTimeout(z,300));await refresh();
  for(let i=0;i<30&&(last.modelsLoading||(!(last.models&&last.models.length)&&!last.modelsError));i++){await new Promise(z=>setTimeout(z,500));await refresh();}
  const ms=last.models||[];
  if(last.modelsError||!ms.length){if(model)return true;if(verbose)log(errText(last.modelsError||'models_failed'),'err');return false;}
  /* GPT-6 Luna (listed only for the owner account) is the primary model; others keep a free model */
  const luna=ms.find(m=>m==='openai/gpt-6-luna');
  if(!ms.includes(model)||(luna&&model!==luna)){const pick=luna||ms.find(m=>/solar-mini/.test(m))||ms[0];r=await P.selectModel({id:pick});if(!r.ok){if(verbose)log(errText(r.code),'err');return false;}LS('tosPhoneModel',pick);log('Model connected: '+pick,'ok');}
  modelChecked=true;
  return true;}

/* ---------- task execution: always through the MagicPhone engine ---------- */
async function runEngine(task,label){
  if(!await ensureProvider(true))throw new Error('provider');
  st.task=label||task;render();
  const r=await P.run({task});if(!r.ok){log(errText(r.code),'err');const e=new Error(r.code);e.code=r.code;throw e;}
  const t0=Date.now();let seen=false;const g=gen;
  for(;;){await new Promise(z=>setTimeout(z,400));if(g!==gen)return{state:'STOPPED'};
    const s=last||{};if(s.busy)seen=true;
    if(seen&&s.state==='WAITING_USER')return{state:s.state,msg:lastAgentText(s)};
    if(seen&&!s.busy)return{state:s.state,error:s.error,notice:s.notice,msg:lastAgentText(s)};
    if(!seen&&Date.now()-t0>8000&&!s.busy)return{state:s.state,error:s.error||s.notice||'not_started',msg:lastAgentText(s)};
    if(Date.now()-t0>600000){await P.stop();return{state:'FAILED',error:'timeout'};}}}
function lastAgentText(s){const m=(s.messages||[]).filter(x=>x.role!=='user');return m.length?m[m.length-1].text:'';}
function report(label,o){const ok=o.state==='COMPLETED';
  if(ok){log('Engine finished: '+label+(o.msg?' — "'+o.msg.slice(0,220)+'"':'')+'  (engine report; check your screen)','ok');}
  else if(o.state==='STOPPED')log('Stopped: '+label,'warn');else log('Not completed: '+label+' — '+errText(o.error||o.state),'err');
  addTask(label,ok?'completed (engine report)':(o.state==='STOPPED'?'stopped':'failed: '+(o.error||o.state)));renderHist();return ok;}

const RULES=' Work only in the named app. Never send, pay, buy, delete, post, transfer money or place a trade unless the task text explicitly says to. If something is ambiguous or a screen looks unexpected, stop and ask. At the end, state exactly what you saw on screen.';
const LABEL2={whatsapp:'WhatsApp',telegram:'Telegram',instagram:'Instagram',chrome:'Chrome',gmail:'Gmail',maps:'Google Maps',youtube:'YouTube',dialer:'the Phone app',settings:'Android Settings'};

const AGENT_RULES=' Do not ask the user about things you can decide yourself. Complete the WHOLE goal: opening an app or a page is never completion. After each action check the new screen; if it did not work, try one other safe way. Reading, scrolling, searching and opening links need no confirmation. Never send, pay, buy, delete, post, transfer money or trade unless the goal explicitly asks. For an order: search, pick, add to cart and open checkout on your own, then ASK the user, telling the item, quantity, total amount and address, and press the final Place order or Pay button only after the user says yes. If several items match, ASK which one. When a step fails, never stop at the first failure and do not rely on one method: (1) tap the field first, then type into the field that appears; (2) use what is already on screen, such as a recent search, a suggestion or a category tile with the same word (for paneer dishes tap "Paneer"); (3) use another search box, menu or filter; (4) scroll; (5) press Back and try again. Only after at least three different ways fail, ASK the user for one specific, simple help, saying what you see and what they should do or say. Never enter passwords or OTPs. Do not invent anything. Finish only when the asked result is visible, then answer in the language of the goal: what you did, what you found (name the websites you actually read), and anything left undone.';
const SENSITIVE=/(send|bhej|भेज|message|मैसेज|\bpay\b|buy|kharid|delete|remove|hata|\bpost\b|transfer|order|trade|\bcall\b|submit|download|डाउनलोड|fill|bharo)/i;
const STUCK=/(नहीं हो|नहीं हुआ|नहीं कर|नहीं मिल|सका|सकी|nahi ho|nahi hua|nahi kar|nahi mil|nhi ho|saka|saki|could not|couldn.t|unable|failed|not (be )?(activat|dispatch|complet|found))/i;
const NOREDO=/(send|bhej|भेज|message|मैसेज|\bpay\b|transfer|trade|\bcall\b|कॉल|delete|हटा|post)/i;
const RETRYABLE=/invalid|inference|stream|network|not_started/i;
const BROWSE=/(google|गूगल|browser|ब्राउज़र|web\s?site|वेबसाइट|https?:\/\/|\b[a-z0-9-]+\.(?:com|org|net|io|ai|in)\b)/i;
const ASKS=/(open|kholo|khol|खोल|search|सर्च|research|रिसर्च|read|summar|padh|पढ़|visit)/i;

/* Agent loop: the engine observes the screen, GPT-6 Luna picks the next action, the engine runs it, repeat. */
async function runAgent(goal,r){
  log('⏳ Running: '+goal);
  /* find the named app on the phone and open it first, then work inside it */
  let inApp='',pkg='';
  if(!r.url&&P.openApp){const a=appIn(await loadApps(),goal);if(a){try{if((await P.openApp({pkg:a.pkg})).ok){pkg=a.pkg;inApp=' The app "'+a.label+'" (package '+a.pkg+') has just been opened; do the goal inside it, using its search if needed.';used(a.label);log(a.label+' khol diya, ab kaam kar rahi hoon…');}}catch(e){}}}
  if(r.url){window.location.href=r.url;await new Promise(z=>setTimeout(z,2500));}
  const task=(r.news?'Read the top 5 headlines on this news results page and tell each one in a short sentence with its source. ':'')+'Goal from the user: "'+goal+'".'+(r.url?' The browser was just asked to open '+r.url+(r.query?' (Google results for "'+r.query+'"). Read the results, open the most relevant pages, and summarise with their names.':'. Wait for the page, read it and do what the goal asks.'):'')+inApp+AGENT_RULES;
  const g=gen;let o=await runEngine(task,goal);
  const bad=x=>x.state!=='STOPPED'&&(x.state!=='COMPLETED'||!x.msg);
  if(bad(o)&&g===gen&&!SENSITIVE.test(goal)&&RETRYABLE.test(o.error||'')){log('Pehli koshish fail hui ('+o.error+'). Ek baar aur…','warn');
    o=await runEngine(task+' An earlier attempt failed part way; check the current screen first.',goal);}
  /* Still stuck inside the app: close it, open it fresh and try another way, once. Never for messages or money. */
  const stuck=x=>x.state==='FAILED'||(x.state==='WAITING_USER'&&STUCK.test(x.msg||''));
  if(pkg&&g===gen&&stuck(o)&&!NOREDO.test(goal)){log('Atak gayi. App band karke dobara khol rahi hoon, doosra tarika try karungi…','warn');
    try{if(o.state==='WAITING_USER')await P.stop();if((await P.openApp({pkg,restart:true})).ok){await new Promise(z=>setTimeout(z,2500));await refresh();
      if(g===gen)o=await runEngine(task+' An earlier attempt got stuck: "'+String(o.msg||o.error||'').slice(0,300)+'". The app was restarted. Use a DIFFERENT method this time. Check the cart before adding, so nothing is added twice.',goal);}}catch(e){}}
  if(g!==gen)return false;
  /* Stay inside the app the user asked for; come forward only for a question or a research answer. */
  if(o.state==='WAITING_USER'||r.news||r.url){try{await P.front();}catch(e){}}
  waiting=o.state==='WAITING_USER';
  if(o.state==='WAITING_USER'){const q=o.msg||'Agent ko aapka jawab chahiye.';log('❓ '+q,'warn');addTask(goal,'needs your answer');renderHist();return false;}
  if(o.state==='STOPPED'){log('Stopped: '+goal,'warn');addTask(goal,'stopped');renderHist();return false;}
  if(!bad(o)){log('✅ '+o.msg,'ok');addTask(goal,'completed (engine report)');renderHist();return true;}
  const why=o.error?errText(o.error):'koi result nahi mila ('+(o.state||'unknown')+')';
  log('❌ Poora nahi hua: '+why+(o.msg?' — '+o.msg:''),'err');addTask(goal,'failed: '+(o.error||o.state));renderHist();return false;}

/* match the START of a word in the contact name, never letters in the middle ("or" must not match "Doctor") */
function nameHit(contact,q){const want=translit(q).toLowerCase().split(/\s+/);const have=String(contact).toLowerCase().split(/[\s._()-]+/).map(translit);
  return want.every(x=>have.some(h=>h.startsWith(x)));}
async function lookup(name){for(const v of nameVariants(name)){const r=await P.findContacts({name:v});
    const hits=((r.ok&&r.contacts)||[]).filter(c=>nameHit(c.name,v));
    if(hits.length){const seen=new Set();return hits.filter(c=>{const k=c.name.toLowerCase()+String(c.number).replace(/\D/g,'').slice(-10);return !seen.has(k)&&seen.add(k);});}}
  return [];}
async function resolveContact(name,app){
  const s=await P.status();
  if(!s.contacts){try{await P.requestContacts();}catch(e){}const s2=await P.status();if(!s2.contacts){log('Contacts permission is off — using the name as spoken.','warn');return{name};}}
  const found=await lookup(name);
  if(!found.length)return{name,missing:true};
  const pick=found.length===1?found[0]:await chooser('"'+name+'" naam ke '+found.length+' contact hain. Kise?',found);if(!pick)return null;
  const same=found.filter(c=>c.name.toLowerCase()===pick.name.toLowerCase()).length>1;
  return{name:pick.name,number:pick.number,tail:same?String(pick.number).replace(/\D/g,'').slice(-4):''};}
/* WhatsApp's own link: opens the chat (or WhatsApp's contact list) with the text already typed. */
function waLink(number,message){let d=String(number||'').replace(/\D/g,'').replace(/^0+/,'');if(d.length===10)d='91'+d;
  return 'whatsapp://send?'+(d?'phone='+d+'&':'')+'text='+encodeURIComponent(message);}

/* Common commands need no AI: Android opens them from a link. */
const HOME={whatsapp:'whatsapp://send',telegram:'tg://',instagram:'instagram://app',chrome:'https://www.google.com/',youtube:'https://www.youtube.com/',maps:'geo:0,0',gmail:'mailto:',dialer:'tel:'};
const FIND={chrome:'https://www.google.com/search?q=',youtube:'https://www.youtube.com/results?search_query=',maps:'geo:0,0?q='};
function directLink(a){if(a.action==='open_app')return HOME[a.app]||'';
  if(a.action==='search'&&FIND[a.app])return FIND[a.app]+encodeURIComponent(a.target);return '';}
const WA_NAME={'com.whatsapp':'WhatsApp','com.whatsapp.w4b':'WhatsApp Business'};
/* Sends without any tap. Returns null on an older APK that cannot, so the caller only opens the chat. */
async function autoSend(c,msg){let apps;try{apps=(await P.whatsappApps()).apps||[];}catch(e){return null;}
  if(!apps.length){log('Phone me WhatsApp nahi mila.','err');return false;}
  let app=apps[0];
  if(apps.length>1){const pick=await chooser('Kis WhatsApp se bhejun?',apps.map(p=>({name:WA_NAME[p],number:'',app:p})));if(!pick)return false;app=pick.app;}
  let d=String(c.number||'').replace(/\D/g,'').replace(/^0+/,'');if(d.length===10)d='91'+d;
  const r=await P.sendWhatsApp({app,number:d,message:msg});
  const who=c.name;
  if(r.ok){log('Ho gaya, '+who+' ko message bhej diya.','ok');addTask('WhatsApp: '+who,'sent');renderHist();return true;}
  const why={unverified:'Send dabaya, par pakka nahi ki gaya. WhatsApp me dekh lein.',device_locked:'Phone lock hai, message nahi bheja.',accessibility_missing:ERR.accessibility_missing}[r.code]||'Message nahi bheja gaya: chat ya Send button nahi mila.';
  log(why,'err');addTask('WhatsApp: '+who,r.code);renderHist();return false;}
async function doStep(a,original){
  const app=LABEL2[a.app]||a.app;
  if(a.action==='cancel'){stopAll();return true;}
  const link=directLink(a);
  if(link){window.location.href=link;const label=a.action==='search'?'Search "'+a.target+'" in '+app:'Open '+app;log(label,'ok');addTask(label,'opened');renderHist();
    await new Promise(z=>setTimeout(z,1200));return true;}
  if(a.action==='send_message'||a.action==='draft_message'){
    const c=await resolveContact(a.target,a.app);if(!c){log('Cancelled — no contact chosen.','warn');addTask('message to '+a.target,'cancelled');renderHist();return false;}
    const msg=a.params.message||await askText(c.name+' ko kya message bhejna hai?','Message');if(!msg)return false;
    if(a.action==='send_message'&&!c.missing&&c.number){const done=await autoSend(c,msg);if(done!==null)return done;}
    window.location.href=waLink(c.missing?'':c.number,msg);
    log(c.missing?'"'+c.name+'" phone contacts me nahi mila. WhatsApp ki list me chuniye, phir Send dabaiye.':c.name+' ki chat me message likh diya. Send aap dabaiye.','ok');
    addTask('WhatsApp: '+c.name,'opened in WhatsApp (not sent by app)');renderHist();return true;}
  if(a.action==='search_contact'){const c=await resolveContact(a.target,a.app);if(!c)return false;
    return report('Search '+c.name,await runEngine('Open WhatsApp and use its search to find "'+c.name+'". Show the results and stop. Do not open a chat or send anything.'+RULES,'Search '+c.name));}
  if(a.action==='open_app')return report('Open '+app,await runEngine('Open '+app+' and stop once it is on screen.'+RULES,'Open '+app));
  if(a.action==='search')return report('Search in '+app,await runEngine('Open '+app+' and search for "'+a.target+'". Stop when results are shown.'+RULES,'Search "'+a.target+'" in '+app));
  if(a.action==='call'){const c=/^[+\d][\d\s-]{2,}$/.test(a.target)?{number:a.target,name:a.target}:await resolveContact(a.target,'dialer');if(!c)return false;
    if(c.missing){log('"'+c.name+'" contacts me nahi mila.','warn');return false;}
    const num=String(c.number||'').replace(/[^\d+]/g,'');
    try{const r=await P.placeCall({number:num});if(r.ok){log(c.name+' ko call laga di.','ok');addTask('Call '+c.name,'calling');renderHist();return true;}}catch(e){}
    window.location.href='tel:'+num;
    log(c.name+' ka number dialer me daal diya. Call button aap dabaiye.','ok');addTask('Call '+c.name,'dialer opened');renderHist();return true;}
  if(a.action==='read_screen')return report('Read screen',await runEngine('Describe what is currently on the screen in 2-3 sentences. Do not tap anything.'+RULES,'Read screen'));
  if(a.action==='scroll')return report('Scroll '+(a.params.dir||'down'),await runEngine('Scroll '+(a.params.dir||'down')+' once on the current screen.'+RULES,'Scroll'));
  if(a.action==='back')return report('Back',await runEngine('Press the system Back action once.'+RULES,'Back'));
  if(a.action==='tap')return report('Tap '+a.target,await runEngine('Tap the on-screen element labelled "'+a.target+'" if it is visible, otherwise report that it is not visible.'+RULES,'Tap '+a.target));
  /* anything the rule-based normaliser does not recognise goes to the engine's planner as-is, with transliterated hints */
  const hint=/[\u0900-\u097F]/.test(original)?' (Devanagari transliterated: "'+original.split(/\s+/).map(translit).join(' ')+'")':'';
  return report(original,await runEngine('The user said (Hindi/Hinglish/English): "'+original+'"'+hint+'. Do this on the phone.'+RULES,original));}

const TAPWHY={not_found:'Screen par wo button nahi mila.',risky:'Pay, order, send ya delete wale button par lagataar tap nahi karungi.',protected:'Is screen par tap nahi kar sakti. Jis app me tap karna hai wo khol lein.',app_changed:'App badal gayi, isliye ruk gayi.',stopped:'Rok diya.',device_locked:'Phone lock hai.',busy:'Pehle wale tap abhi chal rahe hain.',bad_input:'Ek se pachaas baar tak bol sakte hain.',accessibility_missing:ERR.accessibility_missing};
async function repeatTap(s){
  if(!P.tapRepeat)return'Iske liye nayi APK (1.6.0) install karni hogi.';
  if(!s.label&&!s.center)return'Kis par tap karun? Button ka naam boliye, jaise "Like par 10 baar tap karo", ya bolein "beech me 10 baar tap karo".';
  const r=await P.tapRepeat({label:s.label,center:s.center,times:s.times});
  return r.ok?r.count+' baar tap kar diya.':(TAPWHY[r.code]||'Tap nahi ho paya.')+(r.count?' ('+r.count+' baar hua.)':'');}
/* Instant open without the AI. Returns '' when the app is not found, so the agent loop can try. */
async function quickOpen(name){if(!P.apps||!P.openApp)return'';
  try{const a=matchApp(await loadApps(),name);if(!a)return'';const r=await P.openApp({pkg:a.pkg});if(!r.ok)return'';used(a.label);return a.label+' khol diya.';}catch(e){return'';}}
function quick(t,msg,ok){log(msg,ok?'ok':'warn');addTask(t,ok?'done':'not done');renderHist();tell(msg);return msg;}

async function exec(text){
  let t=unname(text).trim();if(!t)return;
  const rm=reminder(t);
  if(rm){showPanel();log('› '+t);try{await P.front();}catch(e){}
    let ok=false;try{ok=(await P.remind(rm)).ok;}catch(e){}
    const when=new Date(rm.at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
    log(!ok?'Reminder set nahi hua (latest APK aur clock/calendar app chahiye).':rm.alarm?'Alarm set kiya: '+when:'Calendar khola hai ('+when+'), Save aap dabaiye.',ok?'ok':'err');
    if(ok){addTask('Reminder '+when,rm.alarm?'alarm set':'calendar opened');renderHist();}tell(outcome);return outcome;}
  const tap=tapSpec(t),name=openTarget(t);
  if(tap||name){log('› '+t);
    if(waiting||busyTask){stopAll();}
    if(tap){let m='';try{m=await repeatTap(tap);}catch(e){m='Tap nahi ho paya.';}return quick(t,m,/kar diya/.test(m));}
    const m=await quickOpen(name);if(m)return quick(t,m,true);}
  const reply=waiting&&ANSWER.test(t);waiting=false;
  if(!reply&&recent()&&FOLLOW.test(t)&&!APPWORD.test(t))t=recent()+' app me: '+t;
  const m=t.match(APPWORD);if(m)used(m[0]);
  const old=busyTask,g=++gen;busyTask=true;outcome='';showPanel();log('› '+t);
  if(old){log('Pichla kaam rok kar naya shuru kar rahi hoon.');if(conf&&conf._abort)conf._abort();}
  if(!reply&&(old||(last&&last.state==='WAITING_USER'))){try{await P.stop();}catch(e){}
    for(let i=0;i<10;i++){await new Promise(z=>setTimeout(z,300));await refresh();if(!last.busy)break;}if(g!==gen)return;}
  try{const s=await refresh();
    if(!s.accessibility){log(errText('accessibility_missing'),'err');await renderPerms();return;}
    if(!s.allowAllApps&&!(s.allowedApps||[]).length){const go=await confirmBox('Allow Ruoxi to control apps?',[['Apps','WhatsApp, Telegram, Instagram, Chrome, Gmail, Maps, YouTube, Phone, Contacts, Settings'],['Safety','Sending, calls and sensitive screens still need your approval. You can press Stop any time.']],'Allow');
      if(!go){log('App control not allowed.','warn');return;}await P.setApps({packages:Object.values(PKG),allowed:true});}
    /* a yes / a choice continues the waiting task instead of starting a new one */
    const r=reply?{mode:'agent'}:route(t);
    if(reply){const o=await runEngine(t,t);if(g!==gen)return;waiting=o.state==='WAITING_USER';if(waiting)try{await P.front();}catch(e){}
      log((waiting?'❓ ':o.state==='COMPLETED'?'✅ ':'❌ ')+(o.msg||errText(o.error||o.state)),waiting?'warn':o.state==='COMPLETED'?'ok':'err');return;}
    if(r.mode==='agent'){await runAgent(t,r);return;}
    const list=r.steps;
    for(const a of list){if(g!==gen)break;const ok=await doStep(a.action==='unknown'||a.action==='free'?{app:'',action:'free',target:a.target||t,params:{}}:a,a.target&&a.action==='unknown'?a.target:t);if(!ok){if(list.length>1)log('Remaining steps skipped.','warn');break;}}
  }catch(e){if(e&&e.message!=='provider'&&!e.code)log('Failed: '+(e.message||e),'err');}
  finally{if(g===gen){busyTask=false;st.task='';render();tell(outcome);}return g===gen?outcome:'';}}
/* Put the real result into the Ruoxi chat, after her first short reply. */
function tell(msg){if(!msg)return;setTimeout(()=>{try{window.__rxAPI&&window.__rxAPI.tell&&window.__rxAPI.tell(msg);}catch(e){}},1500);}
function stopAll(){waiting=false;gen++;busyTask=false;try{P.stop();}catch(e){}if(conf&&conf._abort)conf._abort();log('Stopped. Nothing is running.','warn');st.task='';render();}
function showPanel(){try{const A=window.__rxAPI;if(A&&A.open&&!(A.isOpen&&A.isOpen()))A.open(true);}catch(e){}if(ov)ov.hidden=false;renderPerms();renderHist();}
async function renderHist(){if(!histEl)return;let eng=[];try{const r=await P.history();eng=(r&&r.items)||[];}catch(e){}
  const h=tasks();histEl.innerHTML='<h4 class="h2">TASKS</h4>'+(h.length?h.slice(0,8).map(x=>`<div class="hh">${esc(x.text)}<span>${esc(x.status)} · ${new Date(x.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span></div>`).join(''):'<div class="hh">No tasks yet.</div>')
   +'<h4 class="h2">ENGINE ACTION LOG</h4>'+(eng.length?eng.slice(-8).reverse().map(x=>`<div class="hh">${esc(x.op)} · ${esc(x.app)||'—'}<span>${esc(x.status)}</span></div>`).join(''):'<div class="hh">Empty.</div>');}

/* ---------- route Ruoxi chat / voice commands to the engine (Android app only) ---------- */
const APPWORD=/(zomato|ज़?ोमैटो|जोमेटो|swiggy|स्विगी|blinkit|ब्लिंकिट|zepto|ज़ेप्टो|जेप्टो|amazon|अमेज़?न|flipkart|फ्लिपकार्ट|meesho|मीशो)/i;
const ORDERISH=/(order|ऑर्डर|आर्डर|\bcart\b|कार्ट)/i,TRADEISH=/(trade|trading|position|chart|market|lot\b|stop\s?loss|buy order|sell)/i;
const FOLLOW=/(search|sarch|सर्च|order|ऑर्डर|आर्डर|cart|कार्ट|add\s|tap|टैप|click|क्लिक|scroll|स्क्रॉल|select|चुनो)/i;
const ANSWER=/^\s*(haan?|ha|yes|ok|okay|confirm|theek|thik|sahi|kar\s?do|order\s?kar\s?do|nahi|nhi|no|mat|cancel|pehla|pahla|doosra|dusra|teesra|first|second|third|\d+|हां|हाँ|जी|ठीक|सही|कर दो|नहीं|मत|पहला|दूसरा|तीसरा)(?=\s|[.!?।,]|$)/i;
const isPhone=t=>(!TRADEISH.test(t)&&!!appIn(appList,t))||!!tapSpec(t)||!!openTarget(t)||APPWORD.test(t)||(ORDERISH.test(t)&&!TRADEISH.test(t))||(!!recent()&&FOLLOW.test(t)&&!TRADEISH.test(t))||(waiting&&ANSWER.test(t))||PHONEISH.test(t)||(BROWSE.test(t)&&ASKS.test(t))||!!reminder(t);
const PHONEISH=/(whats\s?app|व्हाट्सएप|वॉट्सऐप|telegram|टेलीग्राम|instagram|इंस्टाग्राम|chrome|क्रोम|gmail|dialer|youtube|यूट्यूब)|(को|ko)\s+(message|मैसेज|msg|संदेश|call|कॉल)|^(call|dial)\s|स्क्रीन.*(समझा|बता)|screen.*(samjha|bata|padh)|^(scroll|go back)\b/i;
(function hook(){const S=window.__rxSite;if(!S||!S.run||S.__phoneHooked)return;const orig=S.run;S.__phoneHooked=true;
  S.run=async function(text,opts){try{const t=spell(unname(text));
      if(HUSH.test(t)){try{window.__rxVoice&&window.__rxVoice.stopSpeakAny();}catch(e){}stopAll();return{handled:true,say:''};}
      if(isPhone(t)&&ov&&logEl&&conf){if(opts&&opts.before){try{await opts.before();}catch(e){}}
        return job(t);}
      if(asked&&NOMORE.test(t)){asked=false;return{handled:true,say:'Theek hai. Zarurat ho to bulana.'};}}catch(e){}
    const R=await orig.apply(this,arguments);
    try{const t=spell(unname(text));if(!(R&&R.handled)&&openAny(t)&&ov&&logEl&&conf){if(opts&&opts.before){try{await opts.before();}catch(e){}}return job(t);}}catch(e){}
    return R;};})();
const NOMORE=/^\s*(nahi|nahin|nhi|no|nope|kuch nahi|kuch nhi|no thanks|नहीं|कुछ नहीं)\s*[.!।]*\s*$/i;
const openAny=t=>t.split(/\s+/).length<=7&&OPENV.test(t)&&!/(trade|position|chart|market|news|setting of|account)/i.test(t);
let asked=false;
/* A voice caller sets R.claimed and speaks R.done itself; otherwise the result is spoken here. */
function job(t){const R={handled:true,say:'Kar rahi hoon…',claimed:false};
  R.done=exec(t).then(m=>{asked=!!m;if(m&&!R.claimed)say(m.slice(0,900));return m||'';});return R;}

/* ---------- UI ---------- */
const CSS=`#rxp .rxph{position:absolute;inset:0;z-index:62!important;display:flex;flex-direction:column;background:#fff8fd;color:#3a2a5c;border-radius:inherit;overflow:hidden;font-size:13px}
#rxp .rxph[hidden]{display:none}#rxp .rxph .ph{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(90deg,#f1e2ff,#ffe3f1);font-weight:800}
#rxp .rxph .ph .t{flex:1}#rxp .rxph .ph button{border:0;border-radius:10px;padding:7px 10px;font-weight:700;cursor:pointer}
#rxp .rxph .stop{background:#e5484d;color:#fff}#rxp .rxph .cl{background:#fff;color:#6b4a9c}#rxp .rxph .pz{background:#fff;color:#6b4a9c}
#rxp .rxph .bd{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:10px}
#rxp .rxph .rxst{flex:none;background:#fff;border:1px solid #eadcf8;border-radius:10px;padding:8px}
#rxp .rxph .sr{display:flex;gap:8px;padding:2px 0}#rxp .rxph .sr span{width:96px;color:#8d79ad;flex:none}#rxp .rxph .sr b{word-break:break-word}
#rxp .rxph .sr.e b{color:#c62828}#rxp .rxph .sr.q b{color:#a76400}#rxp .rxph .steps{font-size:11px;color:#6b4a9c;margin-top:4px}#rxp .rxph .steps i{color:#8d79ad}
#rxp .rxph .row{display:flex;gap:6px}#rxp .rxph input{flex:1;min-width:0;border:1px solid #d8c4f0;border-radius:10px;padding:10px;font-size:14px;background:#fff;color:#3a2a5c}
#rxp .rxph .row button{border:0;border-radius:10px;padding:0 12px;background:#8f5be8;color:#fff;font-weight:700}
#rxp .rxph .log{background:#fff;border:1px solid #eadcf8;border-radius:10px;padding:8px;min-height:90px;max-height:170px;overflow:auto}
#rxp .rxph .l{padding:2px 0}#rxp .rxph .l.ok{color:#17803d}#rxp .rxph .l.warn{color:#a76400}#rxp .rxph .l.err{color:#c62828;font-weight:700}
#rxp .rxph h4{margin:0 0 4px;font-size:12px;letter-spacing:.04em;color:#7a5aa8}#rxp .rxph h4.h2{margin-top:6px}
#rxp .rxph .pr{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid #f0e6fa}#rxp .rxph .pr span{flex:1}#rxp .rxph .pr select{max-width:150px;font-size:12px}
#rxp .rxph .pr b.ok{color:#17803d}#rxp .rxph .pr b.no{color:#c62828}#rxp .rxph .pr button{border:0;border-radius:8px;padding:4px 8px;background:#efe3ff;color:#5a2fa8}
#rxp .rxph .hint{font-size:11px;color:#8d79ad;padding:4px 0}
#rxp .rxph .hh{padding:3px 0;border-bottom:1px solid #f4ecfb}#rxp .rxph .hh span{display:block;font-size:11px;color:#8d79ad}
#rxp .rxph .cf{position:absolute;inset:0;background:#2a1a4acc;display:flex;align-items:center;justify-content:center;padding:18px;z-index:3}#rxp .rxph .cf[hidden]{display:none}
#rxp .rxph .cb{max-height:100%;overflow:auto;background:#fff;border-radius:14px;padding:14px;width:100%;max-width:340px}#rxp .rxph .ct{font-weight:800;margin-bottom:8px}
#rxp .rxph .cr{display:flex;flex-direction:column;padding:5px 0;border-bottom:1px solid #f0e6fa}#rxp .rxph .cr span{font-size:11px;color:#8d79ad}#rxp .rxph .cr b{word-break:break-word}
#rxp .rxph .cbtn{display:flex;gap:8px;margin-top:12px}#rxp .rxph .cbtn button{flex:1;border:0;border-radius:10px;padding:11px;font-weight:800}
#rxp .rxph .cbtn .go{background:#17803d;color:#fff}#rxp .rxph .cbtn .no{background:#eee;color:#444}
#rxp .rxph .pick{display:block;width:100%;text-align:left;border:1px solid #e2d3f5;background:#faf5ff;border-radius:10px;padding:9px;margin:4px 0;font-weight:700}#rxp .rxph .pick small{display:block;font-weight:400;color:#7a5aa8}`;
function mic(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){log('Voice input is not available.','warn');return;}
  if(rec){try{rec.abort();}catch(e){}rec=null;return;}
  const r=new SR();rec=r;r.lang=LS('tosPhoneLang')||'en-IN';r.interimResults=true;let fin='';
  r.onresult=e=>{let it='';for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)fin+=x[0].transcript+' ';else it+=x[0].transcript;}inp.value=(fin+it).trim();};
  r.onerror=e=>{if(e&&e.error==='not-allowed')log('Microphone permission is off.','err');};
  r.onend=()=>{rec=null;ov.querySelector('.mb').textContent='🎙';if(fin.trim()){inp.value='';job(fin.trim());}};
  ov.querySelector('.mb').textContent='⏺';log('Listening…');try{r.start();}catch(e){rec=null;}}
function mount(){const panel=document.getElementById('rxp');if(!panel||panel.querySelector('.rxph'))return;
  const sty=document.createElement('style');sty.textContent=CSS;document.head.appendChild(sty);
  ov=document.createElement('div');ov.className='rxph';ov.hidden=true;
  ov.innerHTML=`<div class="ph"><span class="t">AI PHONE CONTROL</span><button class="pz" type="button">⏸ Pause</button><button class="stop" type="button">■ Stop</button><button class="cl" type="button">✕</button></div>
  <div class="bd"><div class="rxst"></div>
  <div class="row"><button class="mb" type="button" aria-label="Voice command">🎙</button><input type="text" placeholder="e.g. WhatsApp kholo / Rahul ko message bhejo ki main late hoon" autocomplete="off"><button class="rn" type="button">Run</button></div>
  <div class="log"></div><div><h4>SETUP &amp; PERMISSIONS</h4><div class="perm"></div></div><div><h4>HISTORY (this phone only)</h4><div class="hist"></div></div></div><div class="cf" hidden></div>`;
  panel.appendChild(ov);logEl=ov.querySelector('.log');statEl=ov.querySelector('.rxst');histEl=ov.querySelector('.hist');permEl=ov.querySelector('.perm');inp=ov.querySelector('input');conf=ov.querySelector('.cf');pausedBtn=ov.querySelector('.pz');
  ov.querySelector('.cl').onclick=()=>{ov.hidden=true;};ov.querySelector('.stop').onclick=stopAll;ov.querySelector('.mb').onclick=mic;
  pausedBtn.onclick=async()=>{if(last.state==='PAUSED')await P.resume();else await P.pause();};
  const go=()=>{const v=inp.value.trim();if(v){inp.value='';job(v);}};ov.querySelector('.rn').onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go();};
  const b=document.createElement('button');b.type='button';b.className='rxmic';b.id='rxPhoneBtn';b.title='AI Phone Control';b.setAttribute('aria-label','AI Phone Control');b.textContent='📱';
  b.onclick=()=>showPanel();
  const h=panel.querySelector('.rxh'),f=panel.querySelector('#rxFull');if(h&&f)h.insertBefore(b,f);else if(h)h.appendChild(b);
  log('Engine: MagicPhone (real accessibility engine). Say or type a command. Messages are only sent after you press Send.');refresh().then(firstRun);autoConnect();loadApps();document.addEventListener&&document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadApps();});}
const t=setInterval(()=>{if(document.getElementById('rxp')){clearInterval(t);mount();}},400);setTimeout(()=>clearInterval(t),30000);
})();
