/* node tests/agent_flow.mjs — runs the real ruoxi-phone.js against a FAKE phone plugin (no device, no AI). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../ruoxi-phone.js',import.meta.url),'utf8');
const logs=[],opened=[],said=[],runs=[],sent=[],store={};
function el(){const kids={};const e={hidden:false,value:'',dataset:{},style:{},children:[],classList:{add(){},remove(){},toggle(){}},
  set innerHTML(v){},get innerHTML(){return'';},set textContent(v){e._t=v;},get textContent(){return e._t||'';},
  querySelector(s){if(s==='.rxph')return null;return kids[s]||(kids[s]=el());},querySelectorAll(){return[];},
  appendChild(c){if(c.className&&String(c.className).startsWith('l '))logs.push(c.textContent);return c;},insertBefore(){},setAttribute(){},remove(){},scrollTop:0,scrollHeight:0,focus(){}};return e;}
const panel=el();
const document={getElementById:(i)=>i==='rxp'?panel:null,createElement:el,head:el(),addEventListener(){}};
let listener,script=[];
const P={addListener:(n,f)=>{if(n==='state')listener=f;},front:async()=>({}),
  status:async()=>({accessibility:true,allowAllApps:true,contacts:true,mic:true,model:'openai/gpt-6-luna',models:['openai/gpt-6-luna'],messages:[],actions:[]}),
  configure:async()=>({ok:true}),discoverModels:async()=>({}),selectModel:async()=>({ok:true}),history:async()=>({items:[]}),setAllowAll:async()=>({}),setApps:async()=>({}),
  findContacts:async()=>({ok:true,contacts:[{name:'Rahul',number:'+919800000000'}]}),whatsappApps:async()=>({apps:['com.whatsapp']}),
  sendWhatsApp:async(x)=>{sent.push(x);return{ok:false,code:'not_found'};},stop:async()=>({}),
  run:async({task})=>{runs.push(task);const o=script.shift()||{state:'COMPLETED',msg:'Opened the API docs on openrouter.ai.'};
    setTimeout(()=>listener({busy:true,state:'ACTING',messages:[]}),50);
    setTimeout(()=>listener({busy:false,state:o.state,error:o.error,messages:o.msg?[{role:'assistant',text:o.msg}]:[]}),900);return{ok:true};}};
const told=[];const site={run:async()=>({handled:false})};const window={__rxSite:site,__rxAPI:{tell:(t)=>told.push(t),open(){},isOpen:()=>true},Capacitor:{isNativePlatform:()=>true,Plugins:{MagicPhone:P}},location:{set href(v){opened.push(v);},get href(){return'https://x/';}},
  __cloud:{sb:()=>({auth:{getSession:async()=>({data:{session:{access_token:'t'}}})}})},__rxVoice:{speakAny:(t)=>said.push(t)}};
const ls={getItem:(k)=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);}};
new Function('window','localStorage','document','Capacitor',src)(window,ls,document,window.Capacitor);
await new Promise(z=>setTimeout(z,900));
const {exec,route}=window.__rxPhone;
const reset=(s=[])=>{logs.length=opened.length=said.length=runs.length=sent.length=0;script=s;};
const mode=(t)=>route(t).mode;

/* routing: only simple commands skip the agent */
for(const t of ['WhatsApp kholo','Chrome kholo','YouTube kholo aur phir lofi search karo','Zarvic, send Rahul a WhatsApp message saying I will arrive in 20 minutes','Zarvic, Rahul ko WhatsApp par message bhejo ki main 20 minute mein aa raha hoon','call Rahul'])assert.equal(mode(t),'steps',t);
for(const t of ['Zarvic, search Google for the latest AI models','Open Chrome and search for OpenRouter API documentation','Open Chrome and search for today\'s XAUUSD news, then explain the important findings','open openrouter.ai and summarize it','WhatsApp kholo aur Rahul ke last message ka summary batao'])assert.equal(mode(t),'agent',t);

reset();await exec('Zarvic, open Chrome and search for OpenRouter API documentation');
assert.match(opened[0],/google\.com\/search\?q=.*OpenRouter/i);assert.equal(runs.length,1);assert.match(runs[0],/never completion/);

reset();await exec('Open Chrome and search for XAUUSD news, then explain the important findings');
assert.equal(runs.length,1);assert.match(runs[0],/explain the important findings/);

reset();await exec('open openrouter.ai and summarize it');assert.equal(opened[0],'https://openrouter.ai');assert.equal(runs.length,1);

/* failure: a read-only goal is retried once, then reported honestly */
reset([{state:'FAILED',error:'stream_interrupted'},{state:'FAILED',error:'stream_interrupted'}]);await exec('open openrouter.ai and summarize it');
assert.equal(runs.length,2);assert.ok(logs.some(l=>l.startsWith('❌')));assert.ok(!logs.some(l=>l.startsWith('✅')));
reset([{state:'FAILED',error:'network'},{state:'COMPLETED',msg:'Summary.'}]);await exec('open openrouter.ai and summarize it');assert.equal(runs.length,2);assert.ok(logs.some(l=>l.startsWith('✅')));
/* "completed" with nothing to show is not success */
reset([{state:'COMPLETED'},{state:'COMPLETED'}]);await exec('open openrouter.ai and summarize it');assert.ok(logs.some(l=>l.startsWith('❌')));
/* goals that change something are never retried */
reset([{state:'FAILED',error:'network'}]);await exec('openrouter.ai open karke form fill karke submit karo');assert.equal(runs.length,1);

/* WhatsApp: exact text and recipient reach the native sender; a failure is not reported as sent */
reset();await exec('Zarvic, send Rahul a WhatsApp message saying I will arrive in 20 minutes');
assert.deepEqual(sent,[{app:'com.whatsapp',number:'919800000000',message:'I will arrive in 20 minutes'}]);
assert.ok(logs.some(l=>/nahi bheja/.test(l)));assert.ok(!logs.some(l=>/bhej diya/.test(l)));
/* a draft is never sent */
reset();await exec('Rahul ko WhatsApp par message bhejo ki hello lekin mat bhejna');assert.equal(sent.length,0);assert.match(opened[0],/^whatsapp:\/\/send\?phone=919800000000&text=hello/);
/* from the user's screenshots: a stuck Chrome task must not swallow the next command */
assert.equal(route('Chrome par trading chart kholo').mode,'agent');assert.match(route('Chrome par trading chart kholo').url,/search\?q=trading%20chart$/);
const cmd='WhatsApp kholo or captain ko message Kari kese ho';
assert.deepEqual(route(cmd).steps.map(a=>[a.action,a.target,a.params.message]),[['send_message','captain','kese ho']]);
P.findContacts=async()=>({ok:true,contacts:[{name:'Captain',number:'+919811111111'}]});
P.sendWhatsApp=async(x)=>{sent.push(x);return{ok:true};};
reset();told.length=0;
const realRun=P.run;
P.run=async({task})=>{runs.push(task);setTimeout(()=>listener({busy:true,state:'ACTING',messages:[]}),50);
  setTimeout(()=>listener({busy:true,state:'WAITING_USER',messages:[{role:'assistant',text:'Which chart?'}]}),600);return{ok:true};};
let stops=0;P.stop=async()=>{stops++;listener({busy:false,state:'STOPPED',messages:[]});};
await exec('Chrome par trading chart kholo');await new Promise(z=>setTimeout(z,1700));
assert.ok(told.at(-1).includes('Which chart?'),'agent question reaches the chat');
await exec(cmd);await new Promise(z=>setTimeout(z,1700));
assert.equal(stops,1);assert.deepEqual(sent,[{app:'com.whatsapp',number:'919811111111',message:'kese ho'}]);assert.match(told.at(-1),/bhej diya/);
/* a command given while a task is still running replaces it */
reset();stops=0;P.run=async({task})=>{runs.push(task);setTimeout(()=>listener({busy:true,state:'ACTING',messages:[]}),50);return{ok:true};};
const first=exec('open openrouter.ai and summarize it');await new Promise(z=>setTimeout(z,3500));
await exec(cmd);await first;assert.equal(stops,1);assert.equal(sent.length,1);
/* news read aloud, any app by name, result handed to the voice layer */
const n=route('crome par gold ki new sarch karke padh ke sunao');assert.equal(n.mode,'agent');assert.ok(n.news);assert.match(n.url,/search\?q=gold.*news&tbm=nws$/);
P.run=async({task})=>{runs.push(task);setTimeout(()=>listener({busy:true,state:'ACTING',messages:[]}),50);
  setTimeout(()=>listener({busy:false,state:'COMPLETED',messages:[{role:'assistant',text:'Gold headlines: one, two.'}]}),600);return{ok:true};};
await new Promise(z=>setTimeout(z,100));
/* a voice caller gets the final result once and speaks it itself */
reset();let R=await site.run('Zarvic, crome par gold ki new sarch karke padh ke sunao');assert.ok(R.handled);R.claimed=true;assert.match(await R.done,/Gold headlines/);assert.equal(said.length,0);
/* a typed caller is spoken to once */
reset();R=await site.run('open openrouter.ai and summarize it');await R.done;assert.equal(said.length,1);
assert.equal((await site.run('nahi')).say.startsWith('Theek hai'),true);
/* any installed app by name goes to the phone; site commands stay with the site */
reset();R=await site.run('Spotify kholo');assert.ok(R.handled);R.claimed=true;await R.done;assert.equal(runs.length,1);
assert.equal((await site.run('open my trades')).handled,false);
/* named app: found on the phone, opened natively, then worked in; the app is not pushed behind Trading OS */
P.run=realRun;const calls=[];P.apps=async()=>({apps:[{label:'Blinkit',pkg:'com.grofers.customerapp'},{label:'Zomato',pkg:'com.application.zomato'}]});
P.openApp=async(x)=>{calls.push('open '+x.pkg);return{ok:true};};P.front=async()=>{calls.push('front');return{};};
P.tapRepeat=async(x)=>{calls.push('tap '+x.label+' '+x.times);return{ok:true,code:'done',count:x.times};};
reset();await exec('जोमैटो एप ओपन करो');assert.deepEqual(calls,['open com.application.zomato']);assert.equal(runs.length,0);
calls.length=0;reset([{state:'WAITING_USER',msg:'Amul doodh 1L, total 72 rupaye. Order kar doon?'}]);await exec('blinkit kholo aur doodh order karo');
assert.deepEqual(calls,['open com.grofers.customerapp','front']);assert.match(runs[0],/has just been opened/);assert.match(runs[0],/only after the user says yes/);
/* "haan" answers the waiting task: same task, not a new one */
calls.length=0;reset([{state:'COMPLETED',msg:'Order placed.'}]);R=await site.run('haan order kar do');assert.ok(R.handled);R.claimed=true;assert.match(await R.done,/Order placed/);assert.deepEqual(runs,['haan order kar do']);
calls.length=0;reset();await exec('like par 10 baar tap karo');assert.deepEqual(calls,['tap like 10']);assert.equal(runs.length,0);
/* stuck inside an app: restart it once and try another way */
calls.length=0;P.openApp=async(x)=>{calls.push('open'+(x.restart?' fresh':''));return{ok:true};};
reset([{state:'WAITING_USER',msg:'सर्च फ़ील्ड सक्रिय नहीं हो सका।'},{state:'WAITING_USER',msg:'Paneer butter masala 249 rupaye. Order kar doon?'}]);
await exec('zomato par mutter paneer order karo');assert.deepEqual(calls.filter(c=>c!=='front'),['open','open fresh']);assert.equal(runs.length,2);assert.match(runs[1],/DIFFERENT method/);
/* an ordinary question is not "stuck" */
calls.length=0;reset([{state:'WAITING_USER',msg:'Kaunsa restaurant chahiye?'}]);await exec('nahi');reset([{state:'WAITING_USER',msg:'Kaunsa restaurant chahiye?'}]);calls.length=0;await exec('zomato par biryani order karo');assert.equal(runs.length,1);
console.log('AGENT FLOW ALL PASSED');process.exit(0);
