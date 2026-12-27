/* Ruoxi site control: she can open pages, press buttons, type into search boxes and open people on Social,
   with a visible arrow that shows what she is doing. Works from voice or from typed chat.
   Trades are NOT done here (those still go through the plan + Confirm flow). */
(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CSS=`
#rxPtr{position:fixed;left:0;top:0;z-index:2147483600;pointer-events:none;transform:translate(-100px,-100px);transition:transform .75s cubic-bezier(.22,.8,.25,1);filter:drop-shadow(0 4px 10px #7b4bd855)}
#rxPtr svg{width:34px;height:34px;display:block}
#rxPtr b{position:absolute;left:30px;top:22px;white-space:nowrap;background:linear-gradient(135deg,#8d5cf6,#ff7bb8);color:#fff;font:700 12px/1 system-ui,sans-serif;padding:6px 10px;border-radius:999px;box-shadow:0 4px 14px #8d5cf655}
#rxPtr.tap svg{animation:rxptap .35s ease}
@keyframes rxptap{50%{transform:scale(.78)}}
.rxring{position:fixed;z-index:2147483590;pointer-events:none;border-radius:14px;border:3px solid #ff7bb8;box-shadow:0 0 0 4px #8d5cf633,0 0 24px #ff7bb888;animation:rxring 1.5s ease-out forwards}
@keyframes rxring{0%{opacity:0;transform:scale(1.12)}15%{opacity:1}70%{opacity:1;transform:scale(1)}100%{opacity:0}}
.rxrip{position:fixed;z-index:2147483595;pointer-events:none;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:#ff7bb899;animation:rxrip .6s ease-out forwards}
@keyframes rxrip{to{transform:scale(3.2);opacity:0}}`;
let ptr=null,lastPerson=null,lastCard=null;
function ensure(){if(ptr)return;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  ptr=document.createElement('div');ptr.id='rxPtr';ptr.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 2l17 8.2-7.2 2.3L10.4 20z" fill="#fff" stroke="#8d5cf6" stroke-width="1.6" stroke-linejoin="round"/></svg><b></b>';document.body.appendChild(ptr);}
function vis(el){if(!el||!el.getClientRects().length)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2||r.right<0||r.left>innerWidth+50||r.left<-3000)return false;const cs=getComputedStyle(el);return cs.visibility!=='hidden'&&cs.display!=='none'&&cs.opacity!=='0';}
async function point(el,label){ensure();if(!el)return;try{el.scrollIntoView({block:'center',inline:'center',behavior:'smooth'});}catch(e){}await sleep(520);
  const r=el.getBoundingClientRect(),x=Math.max(8,Math.min(innerWidth-12,r.left+Math.min(r.width/2,60))),y=Math.max(8,Math.min(innerHeight-12,r.top+r.height/2));
  if(label)ptr.querySelector('b').textContent=label;ptr.style.transform=`translate(${x-6}px,${y-4}px)`;await sleep(820);
  const g=document.createElement('div');g.className='rxring';Object.assign(g.style,{left:r.left-5+'px',top:r.top-5+'px',width:r.width+10+'px',height:r.height+10+'px'});document.body.appendChild(g);setTimeout(()=>g.remove(),1600);return{x,y};}
async function tap(el,label){const p=await point(el,label);if(!p)return;ptr.classList.add('tap');const d=document.createElement('div');d.className='rxrip';d.style.left=p.x+'px';d.style.top=p.y+'px';document.body.appendChild(d);setTimeout(()=>{d.remove();ptr.classList.remove('tap');},650);await sleep(260);
  try{if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='SELECT')el.focus();else el.click();}catch(e){}await sleep(250);}
async function typeInto(el,text,label){await tap(el,label||'Typing…');const set=Object.getOwnPropertyDescriptor(el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set;
  set.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));let s='';for(const ch of text){s+=ch;set.call(el,s);el.dispatchEvent(new Event('input',{bubbles:true}));await sleep(45);}el.dispatchEvent(new Event('change',{bubbles:true}));await sleep(450);}
function hidePtr(){if(ptr)setTimeout(()=>{ptr.style.transform='translate(-100px,-100px)';},1800);}

/* ---------- language helpers ---------- */
const langOf=t=>/[\u3040-\u30ff]/.test(t)?'ja':/[\u4e00-\u9fff]/.test(t)?'zh':/[\u0900-\u097F]/.test(t)?'hi':'en';
const M={open:{en:n=>`Opening ${n}.`,hi:n=>`${n} खोल रही हूँ।`,ja:n=>`${n}を開きます。`,zh:n=>`正在打开${n}。`},
  done:{en:'Done.',hi:'हो गया।',ja:'できました。',zh:'好了。'},
  nope:{en:n=>`I could not find ${n} on this screen.`,hi:n=>`मुझे इस स्क्रीन पर ${n} नहीं मिला।`,ja:n=>`この画面で${n}が見つかりませんでした。`,zh:n=>`在这个屏幕上没找到${n}。`}};
const T=(k,l,a)=>{const v=M[k][l]||M[k].en;return typeof v==='function'?v(a):v;};
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u3040-\u30ff\u4e00-\u9fff ]+/g,' ').replace(/\s+/g,' ').trim();

/* ---------- pages ---------- */
const PAGES=[
 {id:'home',n:'Home',a:['home','dashboard','trading floor','होम','ホーム','首页','主页']},
 {id:'market',n:'Market',a:['market','markets','terminal','मार्केट','マーケット','市场','行情']},
 {id:'news',n:'News',a:['news','khabar','samachar','समाचार','खबर','ख़बर','ニュース','新闻','新聞']},
 {id:'social',n:'Social',a:['social','sosial','sosil','sosile','social media','सोशल','ソーシャル','社交']},
 {id:'video',n:'Video',a:['video','videos','वीडियो','ビデオ','動画','视频','視頻']},
 {id:'platform',n:'Platform',a:['platform','broker','brokers','broker intelligence','प्लेटफॉर्म','ब्रोकर']},
 {id:'reels',n:'Reels',a:['reels','reel','रील','リール']}];
const curPage=()=>document.body.dataset.page||'home';
function pageIn(t){const n=' '+norm(t)+' ';for(const p of PAGES)for(const a of p.a){const k=norm(a);if(/[\u0900-\u097F\u3040-\u30ff\u4e00-\u9fff]/.test(k)?t.includes(a):n.includes(' '+k+' ')||(k.length>=4&&n.includes(' '+k)))return p;}
  if(/\bsos\w*\s*(me|m)?\w*/.test(n))return PAGES[3];return null;}
async function goPage(p){if(curPage()===p.id)return;const b=$$(`#tabs button[data-p="${p.id}"],#side button[data-p="${p.id}"]`).find(vis);
  if(b)await tap(b,p.n);else{ensure();if(window.__setPage)window.__setPage(p.id);await sleep(450);}await sleep(500);}

/* ---------- social people ---------- */
const ALIAS={trump:['trump','ट्रंप','ट्रम्प','特朗普','トランプ'],musk:['musk','मस्क','एलोन','इलोन','एलन','elon','马斯克','マスク'],modi:['modi','मोदी'],biden:['biden','बाइडेन'],putin:['putin','पुतिन'],vance:['vance','वेंस'],warsh:['warsh'],bezos:['bezos','बेजोस'],zuckerberg:['zuckerberg','जकरबर्ग'],gates:['bill gates']};
const STOPN=/^(page|home|news|market|social|video|platform|reels|open|chart|post|posts|trade|history|account|search|show|latest|first|will|john|james|chris|mark|paul|michael)$/;
function personIn(t){const S=window.__social;if(!S||!S.PEOPLE)return null;const n=' '+norm(t)+' ';let best=null,bs=0;
  for(const p of S.PEOPLE){const nm=norm(p.name);let s=0;if(n.includes(' '+nm+' '))s=4;
    else{const toks=nm.split(' ').filter(w=>w.length>=4&&!STOPN.test(w));for(const w of toks)if(n.includes(' '+w+' ')||n.includes(' '+w))s=Math.max(s,2.2);
      const last=nm.split(' ').pop();for(const [k,al] of Object.entries(ALIAS))if(last===k||nm.includes(k))for(const a of al)if(t.toLowerCase().includes(a))s=Math.max(s,3);}
    if(p.x&&n.includes(' '+norm(p.x)+' '))s=Math.max(s,3.5);if(s>bs){bs=s;best=p;}}
  return bs>=2?best:null;}
async function showPerson(p,l){const pg=PAGES[3];await goPage(pg);const tab=$('#scTabs button[data-t=ppl]');if(tab&&!tab.classList.contains('on'))await tap(tab,'People');
  const q=$('#scPQ');if(q)await typeInto(q,p.name,'Searching');await sleep(350);
  const row=$$('#scPList .sc-pr').find(r=>norm(r.textContent).includes(norm(p.name)));if(row){await point(row,p.name);}
  lastPerson=p;return l==='hi'?`यह रहा ${p.name} का अकाउंट। ${p.role}।`:l==='ja'?`${p.name}さんのアカウントです。`:l==='zh'?`这是${p.name}的账号。`:`Here is ${p.name}'s account. ${p.role}.`;}
async function showPosts(p,l){const pg=PAGES[3];await goPage(pg);const tab=$('#scTabs button[data-t=all]');if(tab&&!tab.classList.contains('on'))await tap(tab,'All posts');
  const sb=$('#scSort button[data-s=latest]');if(sb&&!sb.classList.contains('on'))await tap(sb,'Latest');
  const q=$('#scQ');if(q)await typeInto(q,p.name,'Searching');
  let card=null;for(let i=0;i<14&&!card;i++){card=$('#scList .sc-card');if(!card){if(i===3){const rf=$('#scRef');if(rf)await tap(rf,'Refresh');}await sleep(600);}}
  lastPerson=p;
  if(!card)return l==='hi'?`${p.name} की कोई नई पोस्ट अभी नहीं मिली।`:l==='ja'?`${p.name}さんの新しい投稿は見つかりませんでした。`:l==='zh'?`没有找到${p.name}的新帖子。`:`I could not find a recent post from ${p.name} right now.`;
  await point(card,'Latest post');lastCard=card;const tx=(card.querySelector('.sc-tx')||{}).textContent||'',ago=(card.querySelector('.nw-tm')||{}).textContent||'';
  const short=tx.replace(/\s+/g,' ').trim().slice(0,230);
  return l==='hi'?`${p.name} की सबसे नई पोस्ट, ${ago} पहले: ${short}`:l==='ja'?`${p.name}さんの最新の投稿、${ago}前です。${short}`:l==='zh'?`${p.name}的最新帖子，${ago}前：${short}`:`${p.name}'s latest post, ${ago} ago: ${short}`;}

/* ---------- generic click by what is written on a control ---------- */
function labelOf(el){return norm(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||el.value||'');}
function findControl(q){const want=norm(q);if(!want)return null;const els=$$('button,a[href],[role=button],summary,input[type=button],input[type=submit],.nw-c,[data-p],[data-t]').filter(el=>vis(el)&&!el.closest('#rxp,#rxDock'));
  let best=null,bs=0;for(const el of els){const t=labelOf(el);if(!t||t.length>60)continue;let s=0;if(t===want)s=1;else if(t.includes(want)||want.includes(t))s=.55+.4*Math.min(t.length,want.length)/Math.max(t.length,want.length);else{const a=new Set(t.split(' ')),b=want.split(' ');const ov=b.filter(w=>a.has(w)).length;s=ov/Math.max(b.length,a.size)*.8;}
    if(s>bs){bs=s;best=el;}}return bs>=.6?{el:best,score:bs}:null;}
function searchBox(){const pg=$(`#pg${({home:'Home',market:'Home',news:'News',social:'Social',video:'Video',platform:'Plat'})[curPage()]||'Home'}`)||document;
  return $$('input[type=search],input[placeholder*="earch" i]',pg).find(vis)||$$('input[type=search]').find(vis);}

/* ---------- market helpers ---------- */
const MT={pos:/open (trades|positions)|my positions|चालू|खुले/,man:/my trades|trade history|trading history|history|हिस्ट्री|इतिहास|履歴|历史|歷史/,bot:/ai bot|bot trades|auto trader trades|बॉट/,strat:/strateg/,dec:/ai log|decision/};
const MTN={pos:'Open trades',man:'My trades',bot:'AI bot',strat:'Strategies',dec:'AI log'};
const TRADEW=/\b(long|short|buy|sell|sl|tp|stop ?loss|take ?profit|trailing|leverage|qty|quantity|lot|breakeven)\b|लॉन्ग|शॉर्ट/i;

/* ---------- planner: text -> async action, or null ---------- */
function plan(text){const raw=String(text||'').trim();if(!raw)return null;const t=norm(raw),l=langOf(raw);
  const OPEN=/\b(open|show|go|goto|take|navigate|visit|switch|launch|kholo|khol|kholna|dikhao|dikha|jao|jaao|chalo|le chalo|le jao|pe|par)\b|खोल|दिखा|जाओ|जाइए|चलो|打开|去|显示|開|表示|移動|行って/i.test(raw);
  const POST=/\b(post|posts|tweet|tweets|statement|latest|newest|new|naya|nayi|naye|recent)\b|पोस्ट|नई|नया|最新|投稿|帖子|ツイート/i.test(raw);
  const ACCT=/\b(account|profile|id|handle|page)\b|अकाउंट|प्रोफाइल|アカウント|账号|账户|賬號/i.test(raw);
  const person=personIn(raw);
  const pg=pageIn(raw);
  const hist=/trading history|trade history|history|trade log|हिस्ट्री|इतिहास|履歴|历史|歷史/i.test(raw);
  if(TRADEW.test(raw)&&!hist&&!pg)return null;
  /* scroll / back / refresh / theme */
  if(/\b(scroll|neeche|niche|upar|ऊपर|नीचे|下|上)\b|स्क्रॉल|スクロール|滚动/i.test(raw)){const up=/\b(up|upar|top)\b|ऊपर|上/i.test(raw)&&!/\b(down|neeche|niche)\b|नीचे|下/i.test(raw);
    return async()=>{ensure();window.scrollBy({top:(up?-1:1)*innerHeight*.75,behavior:'smooth'});await sleep(700);return T('done',l);};}
  if(/\b(dark|light)\s*(mode|theme)\b|\btheme\b|थीम|डार्क मोड|ライトモード|ダークモード|深色|浅色/i.test(raw))return async()=>{const b=$$('[data-theme-toggle]').find(vis);if(!b)return T('nope',l,'the theme button');await tap(b,'Theme');return T('done',l);};
  if(/\b(refresh|reload)\b|रिफ्रेश|更新|リロード/i.test(raw)&&!person)return async()=>{const b=$('#scRef,#nwRef,#vdRef');if(b&&vis(b)){await tap(b,'Refresh');return T('done',l);}location.reload();return T('done',l);};
  /* social: person account / latest post */
  if(person&&(POST||/\b(search|find|khojo|dhundo)\b|खोज|ढूंढ|探し|搜索/i.test(raw)))return async()=>showPosts(person,l);
  if(person&&(ACCT||OPEN||pg))return async()=>showPerson(person,l);
  if(!person&&lastPerson&&POST&&/\b(his|her|uski|uska|unki|unka|उसकी|उसका|उनकी|他的|她的|彼の|彼女の|new|latest|नई)\b/i.test(raw)&&!pg)return async()=>showPosts(lastPerson,l);
  if(lastCard&&/\b(open|kholo|khol)\b.*\b(it|post|link|isse|use)\b|इसे खोल|उसे खोल/i.test(raw)&&!pg){return async()=>{const a=lastCard.querySelector('.sc-tx a');if(!a)return T('nope',l,'that post');await point(a,'Opening post');window.open(a.href,'_blank','noopener');return T('done',l);};}
  /* history / trade book tabs / home trade log */
  if(hist||(pg&&pg.id==='market'&&Object.values(MT).some(r=>r.test(raw)))){
    if(/trade log|ट्रेड लॉग/i.test(raw))return async()=>{await goPage(PAGES[0]);const el=$('#hvLog');if(!el)return T('nope',l,'the trade log');await point(el,'Trade log');return T('open',l,'the trade log');};
    let key='man';for(const [k,r] of Object.entries(MT))if(k!=='man'&&r.test(raw))key=k;if(/terminal/i.test(raw))key='term';
    return async()=>{await goPage(PAGES[1]);
      if(key==='term'){const b=$('#tmOpen');if(b&&vis(b)){await tap(b,'Terminal');await sleep(900);const h=$('#tmNav button[data-p=hist]');if(h)await tap(h,'History');return T('open',l,'the terminal history');}}
      const b=$(`#tbTabs button[data-t=${key}]`);if(!b)return T('nope',l,'the trade book');await tap(b,MTN[key]);return T('open',l,MTN[key]);};}
  /* chart symbol / timeframe */
  const sym=/\b(btc|bitcoin|eth|ethereum|sol|solana|bnb|xrp|ada|doge|link|avax|dot|ltc|trx|matic|pol)\b/i.exec(raw);
  if(sym&&/\b(chart|candles?|graph|चार्ट)\b|图表|チャート/i.test(raw)&&!TRADEW.test(raw))return async()=>{const MAP={bitcoin:'btc',ethereum:'eth',solana:'sol'};const base=(MAP[sym[1].toLowerCase()]||sym[1]).toUpperCase();
    await goPage(PAGES[1]);const sel=$('#symSel');if(!sel)return T('nope',l,'the symbol list');const opt=[...sel.options].find(o=>o.value.toUpperCase().startsWith(base)||o.textContent.toUpperCase().startsWith(base));if(!opt)return T('nope',l,base);
    await point(sel,base);sel.value=opt.value;sel.dispatchEvent(new Event('change',{bubbles:true}));await sleep(500);return T('open',l,base+' chart');};
  const tf=/\b(1|3|5|15|30)\s*(m|min|minute|minutes)\b|\b(1|2|4|6|12)\s*(h|hr|hour|hours)\b|\b(daily|1d|day|weekly|1w)\b/i.exec(raw);
  if(tf&&/\b(timeframe|time frame|candle|chart|tf)\b|टाइमफ्रेम/i.test(raw))return async()=>{let want;const s=tf[0].toLowerCase().replace(/\s+/g,'');if(/^\d+(m|min)/.test(s))want=parseInt(s)+'m';else if(/^\d+(h|hr|hour)/.test(s))want=parseInt(s)+'h';else if(/^(w|1w|weekly)/.test(s))want='1w';else want='1d';
    await goPage(PAGES[1]);const b=$$('#tfs button').find(x=>x.textContent.trim().toLowerCase()===want);if(!b)return T('nope',l,want);await tap(b,want.toUpperCase());return T('open',l,want+' timeframe');};
  /* search on a page */
  const sm=/\b(search|find|khojo|khoj|dhundo|dhoondo|look for)\b\s*(?:for\s+)?(.+)/i.exec(raw)||/(?:खोजो|ढूंढो|搜索|検索|探して)\s*(.+)/.exec(raw);
  if(sm){let q=(sm[2]||sm[1]).replace(/\b(on|in|at|me|mein|par|pe)\s+(news|video|videos|social|home|market)\b.*$/i,'').replace(/\b(videos?|news)\b\s*$/i,'').trim();
    if(q.length>=2)return async()=>{if(pg&&curPage()!==pg.id)await goPage(pg);const box=searchBox();if(!box)return T('nope',l,'a search box');await typeInto(box,q,'Searching');return T('done',l);};}
  /* videos by category / play first */
  if(pg&&pg.id==='video'&&/\b(play|chalao|chala)\b|चलाओ|再生|播放/i.test(raw))return async()=>{await goPage(pg);const c=$$('#vdGrid .vd-card').find(vis);if(!c)return T('nope',l,'a video');await tap(c,'Playing');return T('done',l);};
  /* explicit click / press */
  const cm=/\b(click|tap|press|dabao|daba|dabana|select|choose)\b\s+(?:on\s+)?(?:the\s+)?(.+)/i.exec(raw)||/(.+?)\s*(?:दबाओ|क्लिक करो|दबाइए)/.exec(raw);
  if(cm){const label=(cm[2]||cm[1]).replace(/\b(button|tab|chip)\b/ig,'').trim();return async()=>{const f=findControl(label);if(!f)return T('nope',l,label);await tap(f.el,labelOf(f.el).slice(0,24)||'Click');return T('done',l);};}
  /* plain page navigation */
  if(pg&&(OPEN||t.split(' ').length<=2)){const sub=$$('#tbTabs button').length&&pg.id==='market';return async()=>{await goPage(pg);return T('open',l,pg.n);};}
  /* "open X" where X is the text of a button on this screen */
  if(OPEN){const label=t.replace(/\b(open|show|go to|goto|take me to|navigate to|visit|kholo|khol do|khol|dikhao|jao|please|the|to|me|ko)\b/g,' ').replace(/\s+/g,' ').trim();
    if(label.length>=3&&!TRADEW.test(raw)){const f=findControl(label);if(f&&f.score>=.85)return async()=>{await tap(f.el,labelOf(f.el).slice(0,24));return T('done',l);};}}
  return null;}


/* ---------- in-app article reader (links open here, no popup needed) ---------- */
const RCSS=`#rxReader{position:fixed;inset:0;z-index:2147483300;background:linear-gradient(160deg,#fdf0ff,#eef0ff);display:flex;flex-direction:column;font-family:system-ui,sans-serif;color:#3a2a5c}
#rxReader header{display:flex;align-items:flex-start;gap:10px;padding:14px 14px 10px;border-bottom:1px solid #d9c9f3}
#rxReader header div{flex:1;min-width:0}#rxReader h2{margin:0;font:800 17px/1.3 system-ui;overflow-wrap:anywhere}#rxReader small{color:#8a72b3;font-weight:600}
#rxReader button.x{border:0;border-radius:50%;width:38px;height:38px;background:#fff;color:#6b4a9c;font-size:18px;box-shadow:0 2px 8px #b48be633;cursor:pointer;flex:none}
#rxReader .bd{flex:1;overflow:auto;padding:14px 16px 24px;-webkit-overflow-scrolling:touch}#rxReader p{margin:0 0 12px;font:500 15px/1.6 system-ui}
#rxReader .note{background:#fff3d6;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:13px}
#rxReader footer{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid #d9c9f3;display:flex;gap:10px;justify-content:center}
#rxReader a.op{background:linear-gradient(135deg,#8d5cf6,#ff7bb8);color:#fff;font-weight:800;padding:11px 18px;border-radius:999px;text-decoration:none}`;
let rdr=null;
async function openReader(url,label){const A=window.__rxAPI;lastUrl=url;lastUrlAt=Date.now();window.__rxSite.lastUrl=url;window.__rxSite.lastUrlAt=lastUrlAt;
  if(!rdr){const st=document.createElement('style');st.textContent=RCSS;document.head.appendChild(st);}
  if(rdr)rdr.remove();rdr=document.createElement('div');rdr.id='rxReader';
  const host=(()=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch(e){return'';}})();
  rdr.innerHTML=`<header><div><h2></h2><small></small></div><button class="x" type="button" aria-label="Close reader">✕</button></header><div class="bd"><p>Loading the article…</p></div><footer><a class="op" target="_blank" rel="noopener noreferrer">Open original ↗</a></footer>`;
  rdr.querySelector('h2').textContent=label||host;rdr.querySelector('small').textContent=host;rdr.querySelector('a.op').href=url;rdr.querySelector('.x').onclick=()=>{rdr.remove();rdr=null;};document.body.appendChild(rdr);
  const bd=rdr.querySelector('.bd');
  try{const res=await A.fn('ruoxi-read',{url,mode:'reader'});const j=await res.json();if(!res.ok)throw new Error(j.error||'HTTP '+res.status);
    rdr.querySelector('h2').textContent=j.title||label||host;bd.innerHTML='';
    if(j.partial||!j.paragraphs.length){const n=document.createElement('div');n.className='note';n.textContent='This site does not allow the full text to be read here. Tap "Open original" to read it on the site.';bd.appendChild(n);}
    if(j.description){const p=document.createElement('p');p.style.fontWeight='700';p.textContent=j.description;bd.appendChild(p);}
    j.paragraphs.forEach(t=>{const p=document.createElement('p');p.textContent=t;bd.appendChild(p);});
    return j.partial?'partial':'full';}
  catch(e){bd.innerHTML='';const n=document.createElement('div');n.className='note';n.textContent='Could not read this page here ('+String(e.message||e).slice(0,80)+'). Tap "Open original" below.';bd.appendChild(n);return'failed';}}
let lastUrl='',lastUrlAt=0;

/* ---------- AI agent: reads the visible screen, plans steps, performs them with the arrow ---------- */
const ROADMAP=`PAGES (nav bar tabs): Home, Market, News, Social, Video, Platform, Reels. A logged-out visitor sees only Home and a "Login / Register" button; other pages need login.
HOME: AI Trader room (AI Brain globe), live chart (symbol select + 15m/1H/4H/1D), my account/equity, Open positions, AI analysis, Strategy, "Trade log" (trade history table, 5 rows per page, Prev/Next/page-number buttons).
MARKET: trading terminal. Top tabs: Chart, Trade, Trade book, Analytics, AI Engine, Portfolio, Research, Auto Trader, Tools. Symbol select, timeframes 1m..1D, chart types Candles/Hollow/Line, indicators EMA/VWAP/Profile/Delta, Zoom in/out. "Open chart" opens the full MT5-style terminal (tabs Quotes, Chart, Trade, History; Back button). Trade book tabs: Open, My trades (my manual trade history), AI bot (AI trader trades), Strategies, AI log. "Auto trader settings" button.
NEWS: tabs News / Impact radar / Calendar; search box; category chips All, Crypto, Forex, India, US & Global, Commodities, Community; impact chips; Filters; Refresh news.
SOCIAL: tabs All / Following / People; chips Everyone, Business, Presidents & leaders; sort Top / Latest; search box (posts) and People search; Refresh. Each person row has a Follow button.
VIDEO: category chips (Market News, Crypto News, Forex News, Indian Market, Global Markets, Trading Education, Market Analysis), search box, Load more; tap a video card to play it.
PLATFORM: broker intelligence tabs Overview, Forex Brokers, Prop Firms, Funded Accounts, Trading Platforms, Compare.
REELS: tabs Trending/Latest/Discover, topic chips, Close.
ACCOUNT: header has "Toggle theme" (dark/light) and the "My account" chip (opens profile: Personal details, Account settings tab with Dark/Light, Sync now, Reset account, "Sign out", plus a "Logout" button on the details tab). To log out: open My account, then press Logout or Sign out. To log in: press "Login / Register" (auth screen with Login and Register tabs; fill the email box; the user must type the password themselves). Voice assistant Ruoxi lives in the floating button; ignore it.
Items of kind "section" are parts of the page without buttons: tapping one scrolls to it and points at it (use for "show me my trade log / open positions / account").
If the thing you need is not in CONTROLS, go to the page that has it (tap its nav control) and set more:true, then continue.`;
const SECTIONS=[['#hvRoom','AI Trader room (AI Brain)'],['#hvAcct','My account, balance and equity'],['#hvOpen','Open positions'],['#hvLog','Trade log (history)'],['#hvAna','AI analysis'],['#hvStrat','Strategy'],['#hvLevels','Support and resistance levels'],['#portfolio','Portfolio / account card'],['#chart','Chart card'],['#signals','AI signal engine'],['#tradebook','Trade book'],['#autobot','AI Auto Trader bot'],['#markets','Markets watchlist'],['#orderflow','Order book'],['#heatmap','Market heatmap'],['#corr','Correlation matrix']];
let CMD='';
const BLOCK=/(confirm|\bbuy\b|\bsell\b|\blong\b|\bshort\b|place order|close position|close all|cancel order|delete|remove account|withdraw|deposit|password|reset all|clear all)/i;
let SNAP=[];
function vis2(el){if(!el||!el.getClientRects().length)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2||r.left<-3000||r.left>9000)return false;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0)return false;for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden')return false;}return true;}
function labelOf2(el){let t=el.getAttribute('aria-label')||el.getAttribute('title')||el.placeholder||'';if(!t)t=(el.innerText||el.textContent||el.value||'');return t.replace(/\s+/g,' ').trim().slice(0,56);}
function snapshot(){SNAP=[];const rows=[];const skip=el=>el.closest('#rx,#rxp,#rxDock,#rxPtr,.rxring');
  const navSel=$$('#tabs button[data-p]').some(vis)?'#tabs button[data-p]':'#side button[data-p]';
  const add=(el,kind,lab)=>{if(SNAP.length>=130)return;SNAP.push(el);rows.push(`${SNAP.length-1}|${kind}|${lab}`);};
  $$(navSel).filter(vis2).forEach(b=>add(b,'nav',labelOf2(b)));
  const seen=new Set();let cards=0,vcards=0;
  $$('button,a[href],input,select,textarea,[role=button],[role=tab],.sc-pr,.sc-card,.vd-card,.nw-card,[data-t],[data-tf],[data-s]').forEach(el=>{
    if(seen.has(el)||skip(el)||!vis2(el)||el.matches(navSel))return;seen.add(el);const tg=el.tagName;
    if(tg==='INPUT'){if(/hidden|checkbox|radio/.test(el.type))return;add(el,(el.type==='search'||/search/i.test(el.placeholder))?'searchbox':'input',labelOf2(el)||el.name||el.id);return;}
    if(tg==='SELECT'){add(el,'select',(labelOf2(el)||el.id)+' ['+[...el.options].slice(0,14).map(o=>o.text.trim()).join(', ')+'] now='+(el.selectedOptions[0]?el.selectedOptions[0].text.trim():''));return;}
    if(tg==='TEXTAREA'){add(el,'input',labelOf2(el));return;}
    if(el.matches('.sc-card,.vd-card,.nw-card')){if(el.matches('.vd-card')?vcards++>=6:cards++>=6)return;add(el,'card',labelOf2(el).slice(0,70));return;}
    if(el.closest('.sc-card,.vd-card,.nw-card'))return;
    const lab=labelOf2(el);if(!lab&&!el.matches('.sc-pr'))return;add(el,el.matches('.sc-pr')?'person':tg==='A'?'link':'button'+(el.classList.contains('on')||el.getAttribute('aria-selected')==='true'?'*':''),lab);});
  SECTIONS.forEach(([sel,n])=>{const e=$(sel);if(e&&vis2(e)&&!skip(e))add(e,'section',n);});
  const uc=$('#userChip');if(uc&&vis2(uc)&&!seen.has(uc))add(uc,'button','My account (profile, settings, logout)');
  return rows.join('\n');}
async function pressEnter(el){for(const t of['keydown','keypress','keyup'])el.dispatchEvent(new KeyboardEvent(t,{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));const f=el.form;if(f&&f.requestSubmit)try{f.requestSubmit();}catch(e){}await sleep(300);}
async function doStep(st,log){const el=SNAP[+st.id];
  if(st.a==='scroll'){const d=st.d||'down';ensure();if(d==='top')scrollTo({top:0,behavior:'smooth'});else if(d==='bottom')scrollTo({top:document.body.scrollHeight,behavior:'smooth'});else scrollBy({top:(d==='up'?-1:1)*innerHeight*.75,behavior:'smooth'});await sleep(700);log.push('scrolled '+d);return;}
  if(st.a==='wait'){await sleep(1200);log.push('waited');return;}
  if(!el||!document.contains(el)||!vis2(el)){log.push(`id ${st.id} is no longer visible`);return;}
  const lab=labelOf2(el);
  if(st.a==='tap'){const lk=el.tagName==='A'?el:(el.closest&&el.closest('a[href]'))||(el.matches&&el.matches('.nw-card,.sc-card')?el.querySelector('a[href^=http]'):null);
    if(lk&&/^https?:/i.test(lk.href)){let ext=false;try{ext=new URL(lk.href).origin!==location.origin;}catch(e){}
      if(ext){const how=await (async()=>{await point(el,'Opening');return openReader(lk.href,lab.slice(0,80));})();log.push('opened the article in the reader ('+how+')');return;}}
    if(el.matches('[id^=hv],#portfolio,#chart,#signals,#tradebook,#autobot,#markets,#orderflow,#heatmap,#corr')&&!el.matches('button')){await point(el,lab.slice(0,24));log.push('showed '+lab);return;}
    const LO=/(log ?out|sign ?out)/i,LOC=/(log ?out|sign ?out|logout|लॉग ?आउट|लॉगआउट|साइन ?आउट|साइनआउट|ログアウト|サインアウト|退出登录|登出)/i;
    if(BLOCK.test(lab)&&!(LO.test(lab)&&LOC.test(CMD))&&!el.matches('#tabs button,#side button')){log.push(`refused to press "${lab}" (needs the user)`);return;}await tap(el,lab.slice(0,22)||'Tap');await sleep(500);log.push('tapped '+lab);return;}
  if(st.a==='type'){if(!/^(INPUT|TEXTAREA)$/.test(el.tagName)){log.push('not a text box: '+lab);return;}
    if(el.type==='password'){await point(el,'Type your password');log.push('PASSWORD: I never type passwords, please type it yourself');return;}await typeInto(el,String(st.text||'').slice(0,80),'Typing');if(st.enter)await pressEnter(el);await sleep(500);log.push(`typed "${st.text}" in ${lab}`);return;}
  if(st.a==='select'){if(el.tagName!=='SELECT'){log.push('not a select');return;}const v=norm(st.value);const o=[...el.options].find(o=>norm(o.text)===v||norm(o.value)===v)||[...el.options].find(o=>norm(o.text).includes(v)||norm(o.value).includes(v));
    if(!o){log.push('option not found: '+st.value);return;}await point(el,lab.slice(0,22));el.value=o.value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));await sleep(600);log.push('selected '+o.text);return;}
  log.push('unknown step');}
async function agent(text,opts){const A=window.__rxAPI;if(!A||!A.fn)return null;const done=[];let say='',started=false;
  for(let round=0;round<6;round++){
    const screen=snapshot();
    CMD=String(text);const msg=`SITE ROADMAP:\n${ROADMAP}\n\nCOMMAND: ${text}\nCURRENT PAGE: ${curPage()}\n${done.length?'DONE SO FAR: '+done.join('; ')+'\nContinue only what is still needed. If the command is already fulfilled, return steps [] and more false.\n':''}CONTROLS:\n${screen.slice(0,4300)}`;
    let r;try{const res=await A.fn('ruoxi-act',{message:msg});r=await res.json();}catch(e){return round?{say:say||'Done.'}:null;}
    const pl=r&&r.plan;if(pl&&pl.chat&&!round)return{chat:true};if(!pl||!Array.isArray(pl.steps))return round?{say:say||'Done.'}:null;
    if(pl.say)say=String(pl.say).slice(0,300);
    if(!pl.steps.length)break;
    if(!started){started=true;try{if(opts&&opts.before)await opts.before();}catch(e){}}
    for(const st of pl.steps.slice(0,6)){try{await doStep(st,done);}catch(e){done.push('step failed');}}
    if(!pl.more)break;await sleep(500);}
  hidePtr();return{say:say||'Done.',done};}

const UIHINT=/(open|go to|goto|take me|show|visit|switch|navigate|click|tap|press|scroll|search|find|look for|type|select|choose|filter|sort|play|close|back|refresh|reload|log ?in|log ?out|sign ?(in|out)|register|theme|dark|light|mode|page|tab|section|chart|history|log|news|social|video|reels|platform|market|home|profile|account|setting|kholo|khol|jao|jaao|chalo|dikha|dikhao|dekh|khojo|khoj|dhundo|dhoondo|badlo|band|dabao|karo|kar do|upar|neeche|wapas|खोल|जाओ|जाइए|दिखा|दिखाओ|खोज|ढूंढ|बदल|बंद|दबाओ|स्क्रॉल|सर्च|लॉग|開|見せ|検索|移動|ログ|戻|切り替|打开|显示|搜索|转到|返回|切换|退出|登录)/i;
const RDCSS=`.rx-reading{position:relative!important;outline:2px solid #8b7cff!important;box-shadow:0 0 0 6px rgba(139,124,255,.18),0 10px 40px rgba(139,124,255,.35)!important;transition:box-shadow .3s,outline .3s;overflow:hidden}
.rx-reading::after{content:"";position:absolute;left:0;right:0;height:46px;top:-46px;background:linear-gradient(180deg,transparent,rgba(139,124,255,.38),transparent);animation:rxscan 1.5s ease-in-out infinite;pointer-events:none}
@keyframes rxscan{to{top:100%}}
.rx-done{outline:2px solid #34c98f!important;box-shadow:0 0 0 5px rgba(52,201,143,.15)!important}
#rxRdChip{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483000;background:rgba(20,20,32,.92);color:#fff;border-radius:999px;padding:9px 16px 11px;font:600 13px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);min-width:210px;text-align:center;backdrop-filter:blur(8px)}
#rxRdChip i{display:block;height:3px;border-radius:3px;background:rgba(255,255,255,.2);margin-top:7px;overflow:hidden}
#rxRdChip i b{display:block;height:100%;width:0;background:linear-gradient(90deg,#8b7cff,#5ec8ff);transition:width .4s}`;
function chip(t,pct){let c=document.getElementById('rxRdChip');if(!document.getElementById('rxRdCss')){const st=document.createElement('style');st.id='rxRdCss';st.textContent=RDCSS;document.head.appendChild(st);}
  if(t===null){if(c)c.remove();return;}
  if(!c){c=document.createElement('div');c.id='rxRdChip';c.innerHTML='<span></span><i><b></b></i>';document.body.appendChild(c);}
  c.firstChild.textContent=t;c.querySelector('b').style.width=pct+'%';}
async function readPosts(raw){const dv=/[\u0900-\u097F]/.test(raw),IN=window.__rxIntent||{};
  chip(dv?'सोशल पेज खोल रही हूँ…':'Social page khol rahi hu…',8);
  await goPage(PAGES[3]);
  const tab=$('#scTabs button[data-t=all]');if(tab&&!tab.classList.contains('on'))await tap(tab,'All posts');
  const sb=$('#scSort button[data-s=latest]');if(sb&&!sb.classList.contains('on'))await tap(sb,'Latest');
  const q=$('#scQ');const per=personIn(raw);const topic=IN.topicWords?IN.topicWords(raw):'';const term=per?per.name:(topic.split(' ')[0]||'');
  const setQ=async v=>{if(!q)return;q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));if(v)await typeInto(q,v,'Searching '+v);};
  await setQ(term);let note='';
  const load=async()=>{let c=[];for(let i=0;i<14&&!c.length;i++){c=$$('#scList .sc-card');if(!c.length){if(i===3){const rf=$('#scRef');if(rf)await tap(rf,'Refresh');}await sleep(600);}}return c;};
  let cards=await load();
  if(!cards.length&&term){await setQ('');note=per?(dv?`${per.name} की कोई पोस्ट नहीं मिली, इसलिए सबसे नई पोस्ट पढ़ रही हूँ। `:`${per.name} ki koi post nahi mili, isliye sabse nayi posts padh rahi hu. `):(dv?`"${term}" से जुड़ी कोई पोस्ट नहीं मिली, इसलिए सबसे नई पोस्ट पढ़ रही हूँ। `:`"${term}" se juda koi post nahi mila, isliye sabse nayi posts padh rahi hu. `);cards=await load();}
  if(!cards.length){chip(null);return dv?'अभी Social पर कोई पोस्ट नहीं मिली। थोड़ी देर बाद फिर कोशिश करो।':'Social par abhi koi post nahi mili. Thodi der baad try karo.';}
  const use=cards.slice(0,3),rows=[];
  for(let i=0;i<use.length;i++){const c=use[i];chip((dv?'पोस्ट पढ़ रही हूँ ':'Post padh rahi hu ')+(i+1)+'/'+use.length+'…',15+i*25);
    c.scrollIntoView({behavior:'smooth',block:'center'});await sleep(450);c.classList.add('rx-reading');await point(c,'Reading post '+(i+1));await sleep(1500);
    c.classList.remove('rx-reading');c.classList.add('rx-done');
    const g=x=>((c.querySelector(x)||{}).textContent||'').replace(/\s+/g,' ').trim();const wb=c.querySelector('.sc-who b');
    rows.push({who:wb&&wb.firstChild?(wb.firstChild.textContent||'').trim():'',tx:g('.sc-tx').slice(0,500),ago:g('.nw-tm')});}
  lastCard=use[0];chip(dv?'समझ रही हूँ…':'Samajh rahi hu…',90);
  let out='';try{const r=await window.__rxAPI.fn('ruoxi-read',{mode:'posts',query:raw,topic,posts:rows});const j=await r.json().catch(()=>({}));if(r.ok&&j.explanation)out=j.explanation;}catch(e){}
  setTimeout(()=>{use.forEach(c=>c.classList.remove('rx-done'));},2500);chip(null);hidePtr();
  if(!out)out=(dv?'AI अभी व्यस्त है, पोस्ट ये हैं। ':'AI abhi busy hai, posts ye hain. ')+rows.map((r,i)=>`${['Pehli','Doosri','Teesri'][i]} post, ${r.who}: ${r.tx}.`).join(' ');
  return '\u200b\u200b'+note+out;}
async function run(text,opts){const raw=String(text||'');
  if(TRADEW.test(raw)&&!/\b(history|log|chart|search|news|video|page)\b/i.test(raw))return{handled:false};
  const IN=window.__rxIntent||{};
  if(window.__rxLearn&&window.__rxLearn.intent(raw))return{handled:false};
  if(IN.NEWSREAD&&IN.NEWSREAD.test(raw))return{handled:false};
  if(IN.POSTREAD&&IN.POSTREAD.test(raw)&&!(IN.NEWSW&&IN.NEWSW.test(raw))){try{if(opts&&opts.before)await opts.before();}catch(e){}let r='';try{r=await readPosts(raw);}catch(e){r='Posts padh nahi payi.';}hidePtr();return{handled:true,say:r};}
  if(!UIHINT.test(raw))return{handled:false};
  let a=null;try{a=await agent(raw,opts);}catch(e){a=null;}
  if(a&&a.chat)return{handled:false};
  if(a&&a.done&&a.done.length)return{handled:true,say:a.say};
  const p=plan(raw);if(!p){return a&&a.say?{handled:true,say:a.say}:{handled:false};}
  try{if(opts&&opts.before)await opts.before();}catch(e){}
  let say='';try{say=await p();}catch(e){say='Sorry, I could not do that.';}
  hidePtr();return{handled:true,say};}
window.__rxSite={plan,run,agent,snapshot,point,tap,typeInto,goPage,openReader,lastUrl:'',lastUrlAt:0};
})();
