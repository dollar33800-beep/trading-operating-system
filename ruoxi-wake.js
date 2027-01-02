/* "Hey Zarvic" / "Hey Ruoxi" (Android app only). The native service hears the wake word and the command;
   this file sends the command to the same router typed commands use and speaks with Ruoxi's existing voice. */
(function(){
'use strict';
const C=window.Capacitor,P=C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.RuoxiWake;
if(!P)return;
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}};
let btn,sel,note,turn=0;
const stopVoice=()=>{try{window.__rxVoice&&window.__rxVoice.stopSpeakAny();}catch(e){}};
async function handle(text){const my=++turn;let out='';
  try{let R=null;if(window.__rxSite)R=await window.__rxSite.run(text,{});
    if(R&&R.handled&&R.done){R.claimed=true;window.__rxVoice&&window.__rxVoice.speakAny(R.say);
      const m=await R.done;if(my!==turn)return;out=m?m.slice(0,900)+' Aur koi kaam hai?':'';}
    else if(R&&R.handled)out=String(R.say||'').replace(/\u200b/g,'');
    else if(window.__rxAPI)out=await window.__rxAPI.ask(text)||'';
    if(my!==turn)return;
    if(out&&window.__rxVoice)window.__rxVoice.speakAny(out);
  }catch(e){}
  if(my===turn)setTimeout(()=>{if(my===turn)P.done();},300);}
P.addListener('voice',e=>{
  if(e.type==='interrupt'||e.type==='wake'){turn++;stopVoice();}
  if(e.type==='command')handle(e.text);
  if(e.type==='stop'){turn++;stopVoice();}
  if(e.type==='off'){LS('tosWake','0');paint(false);}
  if(note){const t={wake:'Haan, boliye…',listening:'Sun rahi hoon…',partial:e.text,command:'“'+e.text+'”',stop:'Ruk gayi.',idle:'"Hey Zarvic" boliye',error:e.text}[e.type];if(t!==undefined)note.textContent=t;}
});
function paint(on){if(btn)btn.textContent=on?'Turn off':'Turn on';if(note&&!on)note.textContent='Off';}
async function start(){const r=await P.start({sensitivity:Number(LS('tosWakeSens')||1),continuous:LS('tosWakeCont')!=='0'});
  if(!r.ok){note.textContent=r.code==='mic_permission'?'Pehle Microphone allow karein':'Start nahi ho paya';return;}
  LS('tosWake','1');paint(true);note.textContent='"Hey Zarvic" boliye';share();}
/* Trading OS on screen with voice chat open: that chat listens. Anywhere else: the background service listens. */
const chatOpen=()=>!!(window.__rxVoice&&window.__rxVoice.state&&window.__rxVoice.state()!=='off');
let held=false;
function share(){if(!P.pause)return;const hold=!document.hidden&&chatOpen();if(hold===held)return;held=hold;(hold?P.pause():P.resume()).catch(()=>{held=!hold;});}
document.addEventListener('visibilitychange',share);setInterval(share,1000);
function mount(body){const d=document.createElement('div');
  d.innerHTML='<h4>HEY ZARVIC (WAKE WORD)</h4><div class="pr"><span class="wn">Off</span><select class="ws"><option value="0">Low</option><option value="1">Medium</option><option value="2">High</option></select><button type="button"></button></div><div class="hint">Mic stays on and uses extra battery. The wake word is checked on the phone; the command after it may use Google speech recognition. After "Hey Zarvic" it keeps listening, also in other apps, until you say "bas".</div>';
  body.insertBefore(d,body.firstChild);note=d.querySelector('.wn');btn=d.querySelector('button');sel=d.querySelector('.ws');
  sel.value=LS('tosWakeSens')||'1';sel.onchange=()=>{LS('tosWakeSens',sel.value);if(LS('tosWake')==='1')start();};
  btn.onclick=async()=>{const s=await P.status();if(s.running){await P.stop();LS('tosWake','0');paint(false);}else await start();};
  paint(false);if(LS('tosWake')!=='0')start();}
const t=setInterval(()=>{const b=document.querySelector('#rxp .rxph .bd');if(b){clearInterval(t);mount(b);}},500);setTimeout(()=>clearInterval(t),30000);
})();
