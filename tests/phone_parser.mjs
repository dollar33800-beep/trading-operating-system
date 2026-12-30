// Runs the Ruoxi phone-control command parser (no device needed). Usage: node tests/phone_parser.mjs
import fs from 'fs';import vm from 'vm';
const w={};w.window=w;w.document={};w.Capacitor=undefined;
vm.createContext(w);vm.runInContext(fs.readFileSync(new URL('../ruoxi-phone.js',import.meta.url),'utf8'),w);
const parse=w.__rxPhone.parse;let fail=0;
const T=(txt,exp)=>{const a=parse(txt)||{};const got={app:a.app,action:a.action,target:a.target,msg:a.params&&a.params.message,confirm:a.confirm};
  const ok=Object.keys(exp).every(k=>got[k]===exp[k]);if(!ok){fail++;console.log('FAIL',txt,JSON.stringify(got),'expected',JSON.stringify(exp));}else console.log('ok  ',txt);};
T('Open WhatsApp',{app:'whatsapp',action:'open_app'});
T('Send Rahul a message: Hello, how are you?',{app:'whatsapp',action:'send_message',target:'Rahul',msg:'Hello, how are you?',confirm:true});
T('open WhatsApp and send Rahul a message saying I will arrive in 10 minutes',{app:'whatsapp',action:'send_message',target:'Rahul',msg:'I will arrive in 10 minutes',confirm:true});
T('Open WhatsApp and search Priya',{app:'whatsapp',action:'search_contact',target:'Priya'});
T("Write this message to Amit but don't send it: see you soon",{app:'whatsapp',action:'draft_message',target:'Amit',msg:'see you soon'});
T('Open Chrome and search for Bitcoin price',{app:'chrome',action:'search',target:'Bitcoin price'});
T('Open YouTube and search for trading tutorials',{app:'youtube',action:'search',target:'trading tutorials'});
T('Open Google Maps and search for the nearest hospital',{app:'maps',action:'search',target:'the nearest hospital'});
T('Open Instagram',{app:'instagram',action:'open_app'});
T('open telegram',{app:'telegram',action:'open_app'});
T('call Rahul',{app:'dialer',action:'call',target:'Rahul',confirm:true});
T('scroll down',{action:'scroll'});T('go back',{action:'back'});T('cancel',{action:'cancel'});T('stop',{action:'cancel'});
T('read the screen',{action:'read_screen',confirm:true});
T('tap on Settings',{action:'tap',target:'Settings'});
// Hindi / Hinglish / multi-step
const plan=w.__rxPhone.plan;
const TP=(txt,exp)=>{const a=plan(txt);const g=a.map(x=>x.app+':'+x.action+':'+x.target+(x.params.message!==undefined?':'+x.params.message:'')).join(' | ');
  if(g!==exp){fail++;console.log('FAIL',txt,'\n   got     ',g,'\n   expected',exp);}else console.log('ok  ',txt);};
TP('मेरा व्हाट्सएप खोलो राजेंद्र को मैसेज करो','whatsapp:send_message:राजेंद्र:');
TP('WhatsApp kholo','whatsapp:open_app:');
TP('Rahul ko message bhejo ki main ghar pahunch gaya hoon','whatsapp:send_message:Rahul:main ghar pahunch gaya hoon');
TP('Chrome open karo aur Bitcoin ki latest price search karo','chrome:search:Bitcoin latest price');
TP('YouTube par FVG trading tutorial search karo','youtube:search:FVG trading tutorial');
TP('Rahul ko call karo','dialer:call:Rahul');
TP('राजेंद्र को कॉल करो','dialer:call:राजेंद्र');
TP('abhi jo screen khuli hai use samjhao','screen:read_screen:');
TP('pichhla action cancel karo','ruoxi:cancel:');
TP('WhatsApp kholo, Rahul ko message bhejo ki main 20 minute late ho jaunga aur phir mujhe Chrome par BTC price search karo','whatsapp:send_message:Rahul:main 20 minute late ho jaunga | chrome:search:BTC price');
TP('Amit ko message likho ki see you soon lekin mat bhejna','whatsapp:draft_message:Amit:see you soon');
const tl=w.__rxPhone.nameVariants('राजेंद्र');console.log('variants',tl.join(','));if(!tl.some(x=>x.startsWith('rajendr')||x.startsWith('rajend'))){fail++;console.log('FAIL translit');}
console.log(parse('what is the weather')===null?'ok   unknown -> null':'FAIL unknown');if(parse('what is the weather')!==null)fail++;
console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
