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

/* ---- speech recognition: Android SpeechRecognizer (the WebView one stops as soon as the app is in the background) ---- */
let active=0,mt=null;
const mute=on=>{try{P.beepMute({on}).catch(()=>{});}catch(e){}};
const rel=()=>{active=Math.max(0,active-1);clearTimeout(mt);if(!active)mt=setTimeout(()=>{if(!active)mute(false);},2500);};
let owner=null;
class NativeSR{
  constructor(){this.lang='en-US';this.interimResults=true;this.continuous=false;this.maxAlternatives=1;this._l={};this._on=false;
    this.onresult=this.onerror=this.onend=this.onstart=null;}
  addEventListener(t,f){(this._l[t]=this._l[t]||[]).push(f);}
  removeEventListener(t,f){this._l[t]=(this._l[t]||[]).filter(x=>x!==f);}
  _emit(t,e){e=e||{};e.type=t;const h=this['on'+t];if(typeof h==='function'){try{h.call(this,e);}catch(x){}}
    (this._l[t]||[]).slice().forEach(f=>{try{f.call(this,e);}catch(x){}});}
  _finish(emitEnd){if(!this._on)return;this._on=false;if(owner===this)owner=null;rel();if(emitEnd)this._emit('end');}
  start(){if(this._on)throw new Error('InvalidStateError');
    if(owner&&owner!==this)owner._finish(false);
    clearTimeout(mt);if(!active)mute(true);active++;this._on=true;owner=this;
    P.listen({lang:this.lang||'en-US'}).catch(()=>{if(owner===this){this._emit('error',{error:'aborted'});this._finish(true);}});
    this._emit('start');}
  stop(){if(this._on)P.stopListen().catch(()=>{});}
  abort(){if(!this._on)return;P.cancelListen().catch(()=>{});this._finish(true);}
}
P.addListener('sr',e=>{const o=owner;if(!o)return;
  if(e.type==='partial'||e.type==='final'){const alt=[{transcript:e.text||'',confidence:e.type==='final'?0.9:0.5}];alt.isFinal=e.type==='final';
    o._emit('result',{resultIndex:0,results:[alt]});}
  else if(e.type==='error'){o._emit('error',{error:e.text});}
  else if(e.type==='end'){o._finish(true);}});
try{Object.defineProperty(window,'SpeechRecognition',{value:NativeSR,configurable:true,writable:true});
    Object.defineProperty(window,'webkitSpeechRecognition',{value:NativeSR,configurable:true,writable:true});}
catch(e){window.SpeechRecognition=window.webkitSpeechRecognition=NativeSR;}
/* the native recognizer owns the microphone: the WebView's own audio capture (barge-in level meter) would compete with it */
try{const md=navigator.mediaDevices;if(md&&md.getUserMedia){const g=md.getUserMedia.bind(md);
  md.getUserMedia=c=>(c&&c.audio&&!c.video)?Promise.reject(new DOMException('Handled natively in the app','NotAllowedError')):g(c);}}catch(e){}
window.addEventListener('pagehide',()=>mute(false));

/* ---- tell the app when Ruoxi voice chat is on, so the status-bar icon says "Ruoxi is listening" ---- */
let lastV=null;
setInterval(()=>{try{const V=window.__rxVoice;if(!V||!V.state)return;const on=V.state()!=='off';if(on!==lastV){lastV=on;P.voiceState({on}).catch(()=>{});}}catch(e){}},1000);
})();
