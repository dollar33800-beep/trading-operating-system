// Open-by-name and repeated-tap parsing from the real ruoxi-phone.js
import fs from 'node:fs';
const window={};new Function('window','document','localStorage',fs.readFileSync(new URL('../ruoxi-phone.js',import.meta.url),'utf8'))(window,{getElementById:()=>null},{});
const P=window.__rxPhone;let bad=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)bad++;console.log(ok?'ok  ':'FAIL',n,ok?'':JSON.stringify(a));};
const apps=['Zomato','Blinkit','Swiggy','WhatsApp','WhatsApp Business','YouTube','Camera','Paytm','Amazon','Zepto','Settings','Chrome'].map(l=>({label:l,pkg:l}));
for(const[s,w]of[['जोमैटो एप ओपन करो','Zomato'],['Zomato app open karo','Zomato'],['blinkit kholo','Blinkit'],['ब्लिंकिट खोलो','Blinkit'],['Hey Zarvic, स्विगी खोल दो','Swiggy'],['अमेज़न खोलो','Amazon'],['ज़ेप्टो ओपन करो','Zepto'],['whatsapp kholo','WhatsApp'],['यूट्यूब ओपन करो','YouTube'],['camera open karo','Camera']])
  eq(s,P.matchApp(apps,P.openTarget(s))?.label,w);
for(const s of['blinkit kholo aur doodh search karo','chart open karo','kal mausam kaisa hai','abc xyz kholo'])eq('no direct open: '+s,P.matchApp(apps,P.openTarget(s)),null);
eq('10 taps this',P.tapSpec('is par lagataar 10 baar tep karo'),{times:10,label:'',center:false});
eq('10 taps like',P.tapSpec('like par 10 baar tap karo'),{times:10,label:'like',center:false});
eq('hindi center',P.tapSpec('बीच में दस बार टैप करो'),{times:10,label:'',center:true});
eq('not a tap',P.tapSpec('10 baje alarm lagao'),null);
const more=[...apps,...['PhonePe','Ola','Google Pay','Flipkart','Clock','Files'].map(l=>({label:l,pkg:l}))];
for(const[s,w]of[['PhonePe me balance dekho','PhonePe'],['ola kholo aur cab search karo','Ola'],['blinkit par doodh search karo','Blinkit'],['जोमैटो में बिरयानी सर्च करो','Zomato'],['google pay kholo aur history dikhao','Google Pay'],['flipkart app me mobile dhundo','Flipkart']])
  eq(s,P.appIn(more,s)?.label,w);
for(const s of['kal mausam kaisa hai','mujhe ek kahani sunao','aaj market me kya hua','file ke baare me batao'])eq('no app: '+s,P.appIn(more,s),null);
process.exit(bad?1:0);
