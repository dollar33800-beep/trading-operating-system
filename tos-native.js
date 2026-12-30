/* Android app only (Capacitor): replaces the unreliable WebView speechSynthesis with Android's TextToSpeech and
   removes the repeated microphone start/stop beeps of speech recognition. Does nothing in a normal browser. */
(function(){
'use strict';
const C=window.Capacitor;
let P=null;try{P=C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.TosAudio;}catch(e){}
if(!P)return;

/* ---- text to speech ---- */
const cur={};let seq=0,paused=null;
function fire(id,type){const u=cur[id];if(!u)return;delete cur[id];
  try{if(type==='end'){shim.speaking=Object.keys(cur).length>0;u.onend&&u.onend({});}else{u.onerror&&u.onerror({error:'synthesis-failed'});}}catch(e){}}
P.addListener('tts',e=>fire(e.id,e.type));
function send(u,id){P.speak({id,text:String(u.text||''),lang:u.lang||'en-US',pitch:Number(u.pitch)||1,rate:Number(u.rate)||1}).catch(()=>fire(id,'error'));}
const shim={speaking:false,pending:false,paused:false,onvoiceschanged:null,
  getVoices(){return[];},
  speak(u){const id=String(++seq);cur[id]=u;shim.speaking=true;send(u,id);},
  cancel(){const ids=Object.keys(cur);P.stop().catch(()=>{});paused=null;shim.paused=false;
    ids.forEach(id=>{const u=cur[id];delete cur[id];try{u.onerror&&u.onerror({error:'canceled'});}catch(e){}});shim.speaking=false;},
  pause(){const ids=Object.keys(cur);if(!ids.length)return;shim.paused=true;paused=ids.map(id=>cur[id]);ids.forEach(id=>delete cur[id]);P.stop().catch(()=>{});},
  resume(){if(!paused)return;const l=paused;paused=null;shim.paused=false;l.forEach(u=>shim.speak(u));}};
try{Object.defineProperty(window,'speechSynthesis',{value:shim,configurable:true,writable:true});}catch(e){try{window.speechSynthesis=shim;}catch(e2){}}
if(typeof window.SpeechSynthesisUtterance!=='function'){window.SpeechSynthesisUtterance=function(t){this.text=t||'';this.lang='';this.pitch=1;this.rate=1;this.volume=1;};}

/* ---- speech recognition: fewer restarts + silence the system beeps while it is active ---- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SR&&SR.prototype){
  let active=0,t=null;
  const mute=on=>{try{P.beepMute({on}).catch(()=>{});}catch(e){}};
  const release=()=>{active=Math.max(0,active-1);clearTimeout(t);if(!active)t=setTimeout(()=>{if(!active)mute(false);},2500);};
  const start=SR.prototype.start;
  SR.prototype.start=function(){
    clearTimeout(t);if(!active)mute(true);active++;
    let done=false;const fin=()=>{if(done)return;done=true;release();};
    this.addEventListener('end',fin);this.addEventListener('error',fin);
    try{this.continuous=true;}catch(e){}
    try{return start.apply(this,arguments);}catch(e){fin();throw e;}};
  /* never leave the phone muted if the app/page goes away */
  window.addEventListener('pagehide',()=>mute(false));
}

/* ---- tell the app when Ruoxi voice chat is on, so the status-bar icon says "Ruoxi is listening" ---- */
let lastV=null;
setInterval(()=>{try{const V=window.__rxVoice;if(!V||!V.state)return;const on=V.state()!=='off';if(on!==lastV){lastV=on;P.voiceState({on}).catch(()=>{});}}catch(e){}},1000);
})();
