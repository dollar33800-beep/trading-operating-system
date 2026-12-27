/* RUOXI BOARD: full-screen teaching whiteboard / blackboard.
   Everything is vector shapes (so Undo/Redo/Save work). Diagrams are built from a fixed library of lessons and revealed
   step by step while Ruoxi explains. The student can draw on the same board at any time. */
(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s);
const W=1000;                         /* logical width; height follows the screen */
const THEMES={white:{bg:'#ffffff',ink:'#1b2233',grid:'rgba(0,0,0,.05)',up:'#12a36b',dn:'#e5484d',acc:'#6a5cff',mut:'#7a8499'},
              black:{bg:'#10131c',ink:'#f2f4fa',grid:'rgba(255,255,255,.06)',up:'#34e0a1',dn:'#ff6b6b',acc:'#a79bff',mut:'#8b95ad'}};
const PEN=['ink','#e5484d','#12a36b','#3b82f6','#f5a524','#a855f7'];
const st={theme:'white',tool:'pen',color:'ink',w:4,shapes:[],redo:[],cur:null,open:false,run:0,cap:'',onClose:null,speak:null};
let root,cv,cx,sc=1,H=600,raf=0;
const css=`#rxBoard{position:fixed;inset:0;z-index:2147482000;display:none;flex-direction:column;font:600 13px system-ui,-apple-system,sans-serif;touch-action:none}
#rxBoard.on{display:flex}#rxBoard .bar{display:flex;gap:6px;align-items:center;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:8px 10px;background:rgba(127,127,140,.14);backdrop-filter:blur(10px);border-bottom:1px solid rgba(127,127,140,.25)}
#rxBoard button{flex:none;font:inherit;white-space:nowrap;border:1px solid rgba(127,127,140,.4);background:rgba(255,255,255,.75);color:#1b2233;border-radius:10px;padding:7px 10px;min-height:36px}
#rxBoard.black button{background:rgba(255,255,255,.1);color:#f2f4fa}
#rxBoard button.on{background:#6a5cff;color:#fff;border-color:#6a5cff}
#rxBoard .sw{width:26px;height:26px;border-radius:50%;padding:0;min-height:0;border:2px solid rgba(127,127,140,.5)}#rxBoard .sw.on{outline:3px solid #6a5cff;outline-offset:1px}
#rxBoard canvas{flex:1;width:100%;min-height:0;display:block}
#rxBoard .cap{padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(127,127,140,.14);backdrop-filter:blur(10px);border-top:1px solid rgba(127,127,140,.25);display:flex;gap:10px;align-items:center}
#rxBoard .cap span{flex:1;font-weight:600;line-height:1.35;max-height:5.4em;overflow:auto}#rxBoard.white .cap span,#rxBoard.white .bar{color:#1b2233}#rxBoard.black .cap span,#rxBoard.black .bar{color:#f2f4fa}
#rxBoard.white .bar,#rxBoard.white .cap{background:#eef0f7}#rxBoard.black .bar,#rxBoard.black .cap{background:#1a1f2e}#rxBoard input[type=range]{width:70px;flex:none}`;
function build(){if(root)return;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  root=document.createElement('div');root.id='rxBoard';root.className='white';
  root.innerHTML=`<div class="bar"><b>Board</b><button data-th="white" class="on">Whiteboard</button><button data-th="black">Blackboard</button>
  ${['pen','eraser','line','rect','circle','arrow','text'].map(t=>`<button data-t="${t}"${t==='pen'?' class="on"':''}>${({pen:'Pen',eraser:'Eraser',line:'Line',rect:'Box',circle:'Circle',arrow:'Arrow',text:'Text'})[t]}</button>`).join('')}
  ${PEN.map((c,i)=>`<button class="sw${i?'':' on'}" data-c="${c}" style="background:${c==='ink'?'#1b2233':c}" aria-label="Colour ${i+1}"></button>`).join('')}
  <input type="range" min="2" max="14" value="4" id="bW" aria-label="Pen thickness">
  <button id="bUn">Undo</button><button id="bRe">Redo</button><button id="bCl">Clear</button><button id="bSv">Save lesson</button><button id="bDl">Download image</button><button id="bX" style="margin-left:auto">Close</button></div>
  <canvas></canvas><div class="cap"><span id="bCap">Ruoxi yahan step by step samjhayegi. Tum bhi kahin bhi draw kar sakte ho.</span><button id="bRp">Replay</button></div>`;
  document.body.appendChild(root);cv=$('canvas',root);cx=cv.getContext('2d');
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.th){setTheme(b.dataset.th);return;}
    if(b.dataset.t){st.tool=b.dataset.t;root.querySelectorAll('[data-t]').forEach(x=>x.classList.toggle('on',x===b));return;}
    if(b.dataset.c){st.color=b.dataset.c;root.querySelectorAll('.sw').forEach(x=>x.classList.toggle('on',x===b));return;}
    if(b.id==='bUn'){if(st.shapes.length){st.redo.push(st.shapes.pop());paint();}}
    else if(b.id==='bRe'){if(st.redo.length){st.shapes.push(st.redo.pop());paint();}}
    else if(b.id==='bCl'){st.run++;st.shapes=[];st.redo=[];paint();}
    else if(b.id==='bSv')save();else if(b.id==='bDl')download();else if(b.id==='bX')close();
    else if(b.id==='bRp'&&st.last)play(st.last,{speak:st.speak});});
  $('#bW',root).oninput=e=>{st.w=+e.target.value;};
  new ResizeObserver(size).observe(root);
  cv.addEventListener('pointerdown',pd);cv.addEventListener('pointermove',pm);cv.addEventListener('pointerup',pu);cv.addEventListener('pointercancel',pu);}
function size(){if(!cv)return;const r=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(r.width<10)return;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);sc=r.width/W;H=r.height/sc;st.d=d;st.oy=Math.max(0,(H-560)/2-30);paint();}
function setTheme(t){st.theme=t;root.className=(st.open?'on ':'')+t;root.querySelectorAll('[data-th]').forEach(x=>x.classList.toggle('on',x.dataset.th===t));paint();}
const col=c=>c==='ink'?THEMES[st.theme].ink:(THEMES[st.theme][c]||c);
const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/sc,(e.clientY-r.top)/sc];};
function pd(e){if(!st.open)return;e.preventDefault();cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);const[x,y]=pt(e);
  if(st.tool==='text'){const s=prompt('Text likho:');if(s){st.shapes.push({k:'text',x,y,s,c:st.color,w:st.w,p:1});st.redo=[];paint();}return;}
  st.cur={k:st.tool,c:st.tool==='eraser'?'__bg':st.color,w:st.tool==='eraser'?st.w*4:st.w,pts:[[x,y]],p:1};}
function pm(e){if(!st.cur)return;const q=pt(e);if(st.cur.k==='pen'||st.cur.k==='eraser')st.cur.pts.push(q);else st.cur.pts[1]=q;paint();}
function pu(){if(!st.cur)return;if(st.cur.pts.length>1||st.cur.k==='pen')st.shapes.push(st.cur);st.cur=null;st.redo=[];paint();}
/* ---- drawing ---- */
function drawShape(s){const p=s.p==null?1:s.p;if(p<=0)return;const c=s.c==='__bg'?THEMES[st.theme].bg:col(s.c);cx.strokeStyle=c;cx.fillStyle=c;cx.lineWidth=s.w||3;cx.lineCap='round';cx.lineJoin='round';cx.setLineDash(s.dash?[10,8]:[]);
  const L=(a,b,q)=>[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q];
  if(s.k==='pen'||s.k==='eraser'||s.k==='poly'){const pts=s.pts;if(!pts.length)return;cx.beginPath();cx.moveTo(pts[0][0],pts[0][1]);
    if(pts.length===1)cx.lineTo(pts[0][0]+.1,pts[0][1]);const n=pts.length-1;for(let i=1;i<=n;i++){const f=p*n;if(i-1>=f)break;const q=Math.min(1,f-(i-1));const e=L(pts[i-1],pts[i],q);cx.lineTo(e[0],e[1]);}cx.stroke();}
  else if(s.k==='line'||s.k==='arrow'){const a=s.pts[0],b=s.pts[1]||a,e=L(a,b,p);cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(e[0],e[1]);cx.stroke();
    if(s.k==='arrow'&&p>.9){const an=Math.atan2(b[1]-a[1],b[0]-a[0]),h=14+(s.w||3)*1.5;cx.setLineDash([]);cx.beginPath();cx.moveTo(b[0],b[1]);cx.lineTo(b[0]-h*Math.cos(an-.45),b[1]-h*Math.sin(an-.45));cx.moveTo(b[0],b[1]);cx.lineTo(b[0]-h*Math.cos(an+.45),b[1]-h*Math.sin(an+.45));cx.stroke();}}
  else if(s.k==='rect'){const a=s.pts[0],b=s.pts[1]||a;if(s.fill){cx.globalAlpha=.16*p;cx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);cx.globalAlpha=1;}cx.strokeRect(a[0],a[1],(b[0]-a[0])*Math.min(1,p*1.4),(b[1]-a[1])*Math.min(1,p*1.4));}
  else if(s.k==='circle'){const a=s.pts[0],b=s.pts[1]||a;cx.beginPath();cx.ellipse((a[0]+b[0])/2,(a[1]+b[1])/2,Math.abs(b[0]-a[0])/2||1,Math.abs(b[1]-a[1])/2||1,0,0,Math.PI*2*p);cx.stroke();}
  else if(s.k==='candle'){const[x,o,h,l,cl]=s.v,up=cl>=o,cc=col(up?'up':'dn'),Y=v=>PY(v),w=s.cw||34;cx.strokeStyle=cc;cx.fillStyle=cc;cx.lineWidth=4;
    const q=Math.min(1,p*1.6);cx.beginPath();cx.moveTo(x,Y(l));cx.lineTo(x,Y(l)+(Y(h)-Y(l))*q);cx.stroke();
    const top=Math.min(Y(o),Y(cl)),bh=Math.max(3,Math.abs(Y(o)-Y(cl)));cx.globalAlpha=Math.min(1,p*1.5);cx.fillRect(x-w/2,top,w,bh*Math.min(1,.3+p));cx.globalAlpha=1;}
  else if(s.k==='zone'){const y1=PY(s.v[0]),y2=PY(s.v[1]),x1=s.x1||60,x2=s.x2||940;cx.globalAlpha=.18*p;cx.fillRect(x1,Math.min(y1,y2),(x2-x1)*Math.min(1,p*1.5),Math.abs(y2-y1));cx.globalAlpha=1;cx.strokeStyle=c;cx.lineWidth=2;cx.setLineDash([8,6]);cx.strokeRect(x1,Math.min(y1,y2),(x2-x1)*Math.min(1,p*1.5),Math.abs(y2-y1));}
  else if(s.k==='text'){cx.globalAlpha=Math.min(1,p*1.6);cx.font=`700 ${(s.fs||Math.max(18,(s.w||4)*5))*(s.lib?1.45:1)}px system-ui,sans-serif`;cx.textAlign=s.al||'left';cx.textBaseline='middle';cx.fillText(s.s,s.x,s.y);cx.globalAlpha=1;}
  else if(s.k==='dot'){cx.beginPath();cx.arc(s.x,s.y,s.r||7,0,Math.PI*2*p);cx.fill();}
  cx.setLineDash([]);}
const PY=v=>520-v*4.4;
function paint(){if(!cx)return;const T=THEMES[st.theme],d=st.d||1;cx.setTransform(1,0,0,1,0,0);cx.fillStyle=T.bg;cx.fillRect(0,0,cv.width,cv.height);
  cx.setTransform(sc*d,0,0,sc*d,0,0);cx.strokeStyle=T.grid;cx.lineWidth=1;cx.beginPath();for(let x=0;x<=W;x+=50){cx.moveTo(x,0);cx.lineTo(x,H);}for(let y=0;y<=H;y+=50){cx.moveTo(0,y);cx.lineTo(W,y);}cx.stroke();
  for(const s of st.shapes){if(s.lib){cx.save();cx.translate(0,st.oy||0);drawShape(s);cx.restore();}else drawShape(s);}if(st.cur)drawShape(st.cur);}
function tween(s,ms){return new Promise(res=>{const t0=performance.now();s.p=0;const f=t=>{s.p=Math.min(1,(t-t0)/ms);paint();s.p<1?requestAnimationFrame(f):res();};requestAnimationFrame(f);});}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* ---- diagram library: each lesson = list of steps {say, draw:[shapes]} ---- */
const C=(i,o,h,l,c,x0)=>({k:'candle',v:[(x0||150)+i*75,o,h,l,c]});
const T=(x,y,s,c,fs,al)=>({k:'text',x,y,s,c:c||'ink',fs:fs||24,al:al||'left',w:4});
const LN=(a,b,c,w,d)=>({k:'line',pts:[a,b],c:c||'acc',w:w||4,dash:d});
const AR=(a,b,c,w)=>({k:'arrow',pts:[a,b],c:c||'acc',w:w||4});
const ZN=(a,b,c,x1,x2)=>({k:'zone',v:[a,b],c:c||'acc',x1,x2});
const PL=(pts,c,w)=>({k:'poly',pts,c:c||'acc',w:w||4});
const DOT=(x,y,c,r)=>({k:'dot',x,y,c:c||'acc',r:r||8});
const cx0=i=>150+i*75;
const LIB={
 candle_anatomy:{title:'Candle kaise bante hain',steps:[
  {say:'Ek candle ek time period ki kahani hai. Pehle ek green, yaani bullish candle banate hain.',draw:[C(0,40,70,32,62,200),T(110,60,'Bullish: price upar gaya','up',22)]},
  {say:'Neeche ka hissa Open hai, yahan se period shuru hua. Upar ka hissa Close hai, yahan band hua. Close open se upar hai, isliye green.',draw:[T(250,PY(40),'Open','ink',22),T(250,PY(62),'Close','ink',22),LN([225,PY(40)],[245,PY(40)],'mut',2),LN([225,PY(62)],[245,PY(62)],'mut',2)]},
  {say:'Patli line ko wick ya shadow kehte hain. Upar ki wick High hai aur neeche ki wick Low hai. Ye us period ki sabse upar aur sabse neeche ki price dikhati hain.',draw:[T(250,PY(70),'High','ink',22),T(250,PY(32),'Low','ink',22)]},
  {say:'Ab red, yaani bearish candle. Isme Close open se neeche hota hai, matlab sellers jeete.',draw:[C(0,70,76,36,44,650),T(560,60,'Bearish: price neeche gaya','dn',22),T(700,PY(70),'Open','ink',22),T(700,PY(44),'Close','ink',22)]}]},
 bull_bear_candle:{alias:'candle_anatomy'},
 doji:{title:'Doji',steps:[
  {say:'Pehle ek strong uptrend dekho, jisme buyers control me hain.',draw:[C(0,20,32,18,30),C(1,30,44,28,42),C(2,42,56,40,54),C(3,54,68,52,66)]},
  {say:'Ab Doji aata hai. Isme open aur close lagbhag same hote hain, body bahut chhoti. Matlab buyers aur sellers dono ne zor lagaya, par koi jeeta nahi.',draw:[C(4,66,78,56,66.5),T(cx0(4),PY(82),'Doji','acc',22,'center')]},
  {say:'Doji akela reversal ki guarantee nahi hai. Ye sirf hesitation, yaani jhijhak dikhata hai. Agle candle ka confirmation dekhna padta hai.',draw:[C(5,66,68,50,52),AR([cx0(5)+50,PY(60)],[cx0(5)+10,PY(54)],'dn',3),T(cx0(5)-10,PY(40),'Confirmation candle','dn',20,'center')]}]},
 hammer:{title:'Hammer',steps:[
  {say:'Downtrend chal raha hai. Price lagatar neeche ja rahi hai.',draw:[C(0,80,84,70,72),C(1,72,74,60,62),C(2,62,64,50,52),C(3,52,54,40,42)]},
  {say:'Phir Hammer banta hai. Chhoti body upar, aur lambi neeche ki wick, kam se kam body ka do guna. Sellers ne price neeche dhakeli, par buyers ne wapas upar kheench li.',draw:[C(4,42,46,22,45),T(cx0(4),PY(15),'Hammer','acc',22,'center'),AR([cx0(4)+45,PY(24)],[cx0(4)+8,PY(30)],'acc',3)]},
  {say:'Ye reversal ka ek signal ho sakta hai, par tabhi jab agla candle upar band ho. Support ke paas ho to zyada meaning rakhta hai. Aur ye fail bhi ho sakta hai.',draw:[C(5,45,60,44,58),T(cx0(5),PY(66),'Confirmation','up',20,'center')]}]},
 shooting_star:{title:'Shooting Star',steps:[
  {say:'Uptrend ke top par dekho.',draw:[C(0,20,32,18,30),C(1,30,44,28,42),C(2,42,56,40,54),C(3,54,68,52,66)]},
  {say:'Shooting Star me lambi upper wick hoti hai aur body neeche. Buyers ne price upar dhakeli par sellers ne wapas neeche la di.',draw:[C(4,66,92,64,68),T(cx0(4),PY(96),'Shooting Star','acc',22,'center')]},
  {say:'Agar agla candle neeche band ho to sellers ka control dikhta hai. Bina confirmation ke ise akela signal mat samjho.',draw:[C(5,66,68,48,50),T(cx0(5),PY(40),'Confirmation','dn',20,'center')]}]},
 engulfing:{title:'Engulfing',steps:[
  {say:'Bullish Engulfing me pehle ek chhota red candle aata hai.',draw:[C(0,60,64,50,52,250)]},
  {say:'Phir ek bada green candle aata hai jo pichhle candle ki poori body ko dhak leta hai, yaani engulf karta hai. Ye buyers ka strong aana dikhata hai.',draw:[C(1,50,72,48,70,250)]},
  {say:'Bearish Engulfing iska ulta hai. Chhota green candle, phir bada red candle jo use dhak le. Dono ko trend ke end me aur support ya resistance ke paas dekhna zyada kaam ka hota hai.',draw:[C(0,40,46,36,44,620),C(1,46,48,22,24,620),T(660,PY(14),'Bearish Engulfing','dn',22)]}]},
 morning_star:{title:'Morning Star',steps:[
  {say:'Pehla candle ek bada red candle hai, downtrend ka.',draw:[C(0,75,78,45,48,300)]},
  {say:'Doosra candle chhota hai, gap ke saath neeche. Yahan sellers thak rahe hain.',draw:[C(1,44,48,36,40,300)]},
  {say:'Teesra candle bada green hai jo pehle candle ke andar tak band hota hai. Ye Morning Star hai, ek possible bullish reversal. Evening Star iska ulta hota hai, top par.',draw:[C(2,42,72,40,70,300),T(375,PY(85),'Morning Star','acc',22,'center')]}]},
 support_resistance:{title:'Support aur Resistance',steps:[
  {say:'Ye price ka ek chart hai. Dekho price kahan kahan se palat rahi hai.',draw:[PL([[100,PY(40)],[220,PY(60)],[300,PY(48)],[420,PY(66)],[520,PY(42)],[640,PY(62)],[740,PY(41)],[860,PY(58)]],'ink',4)]},
  {say:'Neeche ek jagah hai jahan price baar baar rukkar upar gayi. Wahan buyers aaye the. Ise Support kehte hain.',draw:[ZN(38,43,'up'),T(70,PY(33),'Support zone','up',22),DOT(520,PY(42),'up'),DOT(740,PY(41),'up'),DOT(100,PY(40),'up')]},
  {say:'Upar ek jagah hai jahan price baar baar rukkar neeche gayi. Wahan sellers aaye the. Ise Resistance kehte hain.',draw:[ZN(64,68,'dn'),T(70,PY(75),'Resistance zone','dn',22),DOT(420,PY(66),'dn'),DOT(640,PY(62),'dn')]},
  {say:'Yaad rakho, ye ek line nahi, ek zone hota hai. Aur koi bhi level guaranteed floor ya ceiling nahi hai. Price ise tod bhi sakti hai.',draw:[T(500,PY(54),'Zone, line nahi','acc',24,'center')]}]},
 trendline:{title:'Trendline',steps:[
  {say:'Uptrend me price higher highs aur higher lows banati hai. Pehle swing lows pe dhyan do.',draw:[PL([[100,PY(20)],[200,PY(45)],[280,PY(30)],[380,PY(58)],[460,PY(42)],[560,PY(72)],[640,PY(56)],[760,PY(86)]],'ink',4),DOT(100,PY(20),'up'),DOT(280,PY(30),'up'),DOT(460,PY(42),'up'),DOT(640,PY(56),'up')]},
  {say:'Trendline un lows ko jodkar banti hai. Kam se kam do points chahiye, teen ho to line zyada reliable hoti hai.',draw:[LN([80,PY(16)],[800,PY(66)],'up',4)]},
  {say:'Jab price is line ko neeche todkar band hoti hai, to trend kamzor pad sakta hai. Par kabhi kabhi ye false break bhi hota hai, isliye retest aur confirmation dekho.',draw:[T(780,PY(76),'Break = alert, signal nahi','dn',20,'right')]}]},
 breakout_retest:{title:'Breakout aur Retest',steps:[
  {say:'Price ek resistance ke neeche kai baar rukti hai.',draw:[ZN(66,69,'dn',60,940),PL([[100,PY(50)],[200,PY(67)],[290,PY(55)],[400,PY(68)],[490,PY(56)]],'ink',4),T(80,PY(74),'Resistance','dn',22)]},
  {say:'Phir price resistance ke upar band hoti hai. Ye breakout hai.',draw:[PL([[490,PY(56)],[570,PY(78)]],'ink',4),AR([600,PY(82)],[620,PY(88)],'up',4),T(630,PY(92),'Breakout','up',22)]},
  {say:'Aksar price wapas us purane resistance tak aati hai. Ise retest kehte hain. Resistance ab support ban sakta hai. Ise role reversal kehte hain.',draw:[PL([[570,PY(78)],[660,PY(69)],[740,PY(90)]],'ink',4),DOT(660,PY(69),'acc'),T(690,PY(60),'Retest','acc',22)]},
  {say:'Agar price wapas zone ke andar band ho jaye to ye fake breakout tha. Isliye sirf ek candle par bharosa mat karo.',draw:[]}]},
 market_structure:{title:'Market Structure',steps:[
  {say:'Uptrend me price higher high aur higher low banati hai. Ye HH aur HL hain.',draw:[PL([[100,PY(15)],[190,PY(40)],[260,PY(28)],[360,PY(58)],[430,PY(44)],[540,PY(78)]],'ink',4),T(190,PY(46),'HH','up',24,'center'),T(260,PY(22),'HL','up',24,'center'),T(360,PY(64),'HH','up',24,'center'),T(430,PY(38),'HL','up',24,'center')]},
  {say:'Jab price pichhla swing low todkar band hoti hai, to structure badalne lagta hai. Pehle tode gaye level ko BOS kehte hain jab wo trend ki direction me ho, aur CHoCH jab wo trend ke khilaf ho.',draw:[PL([[540,PY(78)],[620,PY(55)],[700,PY(66)],[790,PY(36)]],'ink',4),LN([430,PY(44)],[860,PY(44)],'dn',3,true),T(860,PY(50),'HL toota = CHoCH','dn',20,'right'),DOT(790,PY(36),'dn')]}]},
 order_block:{title:'Order Block',steps:[
  {say:'Order block aisi jagah hai jahan bade players ne order lagaye hote hain. Sabse pehle ek chhota red candle dekho jo ek down move ke end me hai.',draw:[C(0,60,63,50,52,260),C(1,52,55,44,46,260),C(2,46,49,38,41,260)]},
  {say:'Uske baad price tezi se upar jaati hai, ek bada displacement. Wo last red candle bullish order block maana jata hai.',draw:[C(3,41,70,40,68,260),C(4,68,92,66,90,260),ZN(38,49,'acc',230,700),T(480,PY(30),'Order block','acc',22)]},
  {say:'Jab price wapas is zone me aati hai, to kabhi kabhi yahan se react karti hai. Par ye guaranteed nahi, aur agar zone ke neeche band ho jaye to block fail hai.',draw:[PL([[700,PY(95)],[730,PY(70)],[760,PY(46)]],'ink',3)]}]},
 fvg:{title:'Fair Value Gap',steps:[
  {say:'Teen candles dekho. Beech wala candle bahut bada hai aur tezi se upar gaya.',draw:[C(0,40,48,36,46,300),C(1,46,84,45,82,300),C(2,82,92,60,90,300)]},
  {say:'Pehle candle ka high aur teesre candle ka low ke beech ek khali jagah hai. Yahan kam trading hui, isliye ise Fair Value Gap, yaani FVG kehte hain.',draw:[ZN(48,60,'acc',280,760),T(540,PY(54),'FVG','acc',24,'center')]},
  {say:'Price aksar is gap ko bharne wapas aati hai. Par har gap nahi bharta, isliye ise confirmation ke saath use karte hain.',draw:[PL([[610,PY(92)],[650,PY(70)],[690,PY(54)]],'ink',3)]}]},
 liquidity_sweep:{title:'Liquidity Sweep',steps:[
  {say:'Price do baar lagbhag same high par rukti hai. Ye equal highs hain. Inke upar bahut stop losses rehte hain, yaani liquidity.',draw:[PL([[100,PY(40)],[200,PY(68)],[280,PY(50)],[380,PY(68.5)],[460,PY(48)]],'ink',4),LN([80,PY(68.5)],[900,PY(68.5)],'dn',3,true),T(900,PY(74),'Equal highs','dn',20,'right')]},
  {say:'Phir price ek tez wick se us high ke upar jaati hai aur stops ko pakad leti hai, par candle wapas neeche band hoti hai. Ye liquidity sweep hai.',draw:[C(5,50,80,48,55,330),T(cx0(5,330),PY(86),'Sweep','acc',22,'center')]},
  {say:'Sweep ke baad price neeche ja sakti hai, par ye bhi sirf ek possibility hai. Aage ka structure dekhna zaroori hai.',draw:[AR([700,PY(60)],[780,PY(36)],'dn',4)]}]},
 fibonacci:{title:'Fibonacci Retracement',steps:[
  {say:'Pehle ek clear upar ki move lo, swing low se swing high tak.',draw:[LN([120,PY(15)],[500,PY(90)],'ink',4),DOT(120,PY(15),'up'),DOT(500,PY(90),'up'),T(100,PY(8),'Swing low','up',20),T(480,PY(97),'Swing high','up',20)]},
  {say:'Ab in dono ke beech levels nikalte hain: 38.2, 50, 61.8 aur 78.6 percent. Ye wo jagah hain jahan pullback aksar ruk sakta hai.',draw:[...[0.382,0.5,0.618,0.786].map(f=>LN([120,PY(90-75*f)],[900,PY(90-75*f)],'acc',2,true)),...[['38.2%',.382],['50%',.5],['61.8%',.618],['78.6%',.786]].map(([s,f])=>T(910,PY(90-75*f),s,'acc',18,'right'))]},
  {say:'Ye levels bhi guaranteed nahi hain. Inhe support ya resistance aur candle confirmation ke saath use karte hain.',draw:[PL([[500,PY(90)],[600,PY(62)],[680,PY(80)]],'ink',3)]}]},
 double_top:{title:'Double Top',steps:[
  {say:'Price ek high banati hai, phir thoda girti hai.',draw:[PL([[100,PY(20)],[250,PY(75)],[380,PY(48)]],'ink',4)]},
  {say:'Phir wapas usi high ke paas jaati hai par usse paar nahi kar paati. Ye do top, yaani Double Top hai.',draw:[PL([[380,PY(48)],[520,PY(75)]],'ink',4),LN([200,PY(75)],[620,PY(75)],'dn',3,true),T(620,PY(81),'Dono top lagbhag barabar','dn',20)]},
  {say:'Beech ke low, yaani neckline, ke neeche band hone par pattern confirm mana jata hai. Agar neckline nahi tuti, to pattern fail hai.',draw:[PL([[520,PY(75)],[620,PY(48)],[720,PY(28)]],'ink',4),LN([300,PY(48)],[800,PY(48)],'acc',3),T(800,PY(54),'Neckline','acc',20,'right')]}]},
 head_shoulders:{title:'Head and Shoulders',steps:[
  {say:'Pehle left shoulder banta hai, phir usse upar ek head, phir right shoulder jo head se neeche hota hai.',draw:[PL([[80,PY(15)],[190,PY(55)],[270,PY(35)],[420,PY(85)],[560,PY(35)],[670,PY(55)],[780,PY(25)]],'ink',4),T(190,PY(62),'Left shoulder','mut',18,'center'),T(420,PY(92),'Head','mut',20,'center'),T(670,PY(62),'Right shoulder','mut',18,'center')]},
  {say:'Dono shoulders ke neeche ke lows ko jodkar neckline banti hai.',draw:[LN([150,PY(35)],[760,PY(35)],'acc',3),T(770,PY(41),'Neckline','acc',20)]},
  {say:'Neckline ke neeche close hone par pattern confirm mana jata hai. Inverse Head and Shoulders iska ulta hai. Dono pattern fail bhi ho sakte hain.',draw:[AR([700,PY(34)],[760,PY(12)],'dn',4)]}]},
 bull_flag:{title:'Bull Flag',steps:[
  {say:'Pehle ek tez upar ki move aati hai, jise flagpole kehte hain.',draw:[LN([120,PY(15)],[300,PY(78)],'up',6),T(100,PY(45),'Flagpole','up',20,'right')]},
  {say:'Phir price chhote se neeche ki taraf jhukte channel me rukti hai, ye flag hai. Volume aksar kam hota hai.',draw:[LN([300,PY(78)],[520,PY(62)],'ink',3),LN([300,PY(66)],[520,PY(50)],'ink',3),T(410,PY(85),'Flag','ink',20,'center')]},
  {say:'Flag ke upar breakout par continuation ho sakta hai. Par agar flag ke neeche close ho gaya to setup fail hai.',draw:[AR([540,PY(56)],[700,PY(92)],'up',5)]}]},
 triangle:{title:'Triangle',steps:[
  {say:'Triangle me price ki range dheere dheere sikudti hai.',draw:[LN([100,PY(80)],[700,PY(55)],'dn',3),LN([100,PY(20)],[700,PY(50)],'up',3),PL([[100,PY(78)],[180,PY(22)],[260,PY(70)],[340,PY(30)],[420,PY(62)],[500,PY(38)],[580,PY(56)],[650,PY(46)]],'ink',3)]},
  {say:'Ascending triangle me upar flat resistance aur neeche upar chadhta support hota hai. Descending me ulta. Symmetrical me dono lines ek doosre ki taraf aati hain.',draw:[]},
  {say:'Breakout kis taraf hoga ye pehle se pakka nahi hota. Isliye breakout aur retest ka intezaar karte hain.',draw:[AR([700,PY(52)],[820,PY(80)],'up',4),AR([700,PY(52)],[820,PY(24)],'dn',4)]}]},
 risk_reward:{title:'Risk to Reward',steps:[
  {say:'Har trade me pehle ye socho ki tum kitna risk le rahe ho. Entry yahan hai.',draw:[LN([100,PY(50)],[900,PY(50)],'acc',4),T(110,PY(55),'Entry','acc',22)]},
  {say:'Stop Loss wo level hai jahan idea galat sabit hota hai. Risk entry aur stop loss ka distance hai.',draw:[LN([100,PY(35)],[900,PY(35)],'dn',4),T(110,PY(30),'Stop Loss','dn',22),ZN(35,50,'dn',100,900)]},
  {say:'Take Profit target hai. Agar risk 1 hai aur reward 2 hai, to risk reward 1 ratio 2 hota hai. Ye accha structure hai, par koi bhi ratio profit ki guarantee nahi deta. Position size aise rakho ki ek trade me tumhara risk chhota rahe.',draw:[LN([100,PY(80)],[900,PY(80)],'up',4),T(110,PY(85),'Take Profit','up',22),ZN(50,80,'up',100,900),T(700,PY(65),'Reward = 2R','up',24)]}]}
};
for(const k in LIB){const a=LIB[k].alias;if(a)LIB[k]=LIB[a];}
function norm(s){return JSON.parse(JSON.stringify(s));}
async function play(topic,o){o=o||{};const L=LIB[topic];if(!L)return false;st.last=topic;st.speak=o.speak||st.speak;open();const my=++st.run;st.shapes=[];st.redo=[];paint();
  const cap=$('#bCap',root);
  for(const step of L.steps){if(my!==st.run)return true;cap.textContent=step.say;
    const sp=st.speak?st.speak(step.say):Promise.resolve();
    for(const s0 of step.draw){if(my!==st.run)return true;const s=norm(s0);s.lib=1;s.p=0;st.shapes.push(s);await tween(s,s.k==='candle'?650:550);await wait(120);}
    await Promise.race([sp,wait(60000)]);if(my!==st.run)return true;await wait(st.speak?500:Math.max(1500,step.say.length*45));}
  cap.textContent='Samajh aaya? Tum isi board par khud draw karke dikha sakte ho, ya pooch lo.';
  if(o.done)o.done();return true;}
function open(){build();if(!st.open){st.open=true;root.className='on '+st.theme;setTimeout(size,30);}}
function close(){if(!root)return;st.run++;st.open=false;root.className=st.theme;if(window.speechSynthesis)try{speechSynthesis.cancel();}catch(e){}if(st.onClose)st.onClose();}
function snap(){const c=document.createElement('canvas');c.width=1000;c.height=Math.round(H);const o=cx,w=cv,d=st.d,s=sc;const x2=c.getContext('2d');
  const sv={cx:cx,cv:cv,d:st.d,sc:sc};cx=x2;cv=c;st.d=1;sc=1;paint();const url=c.toDataURL('image/png');cx=sv.cx;cv=sv.cv;st.d=sv.d;sc=sv.sc;paint();return url;}
function download(){const a=document.createElement('a');a.href=snap();a.download='ruoxi-lesson.png';a.click();}
function save(){let n=0;try{const k='rxLessons',l=JSON.parse(localStorage.getItem(k)||'[]');l.unshift({t:Date.now(),topic:st.last||'free drawing',theme:st.theme,shapes:st.shapes.map(s=>({...s,p:1})),h:H});localStorage.setItem(k,JSON.stringify(l.slice(0,15)));n=l.length;}catch(e){}
  $('#bCap',root).textContent=n?'Lesson save ho gaya (is device par, '+n+' saved).':'Save nahi ho paya, storage band hai. Download image use karo.';}
function loadSaved(i){let l=[];try{l=JSON.parse(localStorage.getItem('rxLessons')||'[]');}catch(e){}const x=l[i||0];if(!x)return false;open();st.theme=x.theme;setTheme(x.theme);st.shapes=x.shapes;paint();return true;}
window.__rxBoard={play,open,close,topics:()=>Object.keys(LIB).filter(k=>!LIB[k].alias),has:t=>!!LIB[t],title:t=>LIB[t]&&LIB[t].title,isOpen:()=>st.open,loadSaved,state:st,setOnClose:f=>{st.onClose=f;}};
})();
