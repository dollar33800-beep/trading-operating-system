/* RUOXI CLASSROOM: a live teaching screen. Candles are formed tick by tick on a chalkboard chart while Ruoxi explains and draws
   zones, lines and marks at the right moment. Two kinds of scenes: (1) teaching examples with built (not real) prices, clearly
   labelled, and (2) real-chart replays built from the candles of the site's own chart by ruoxi-learn.js. The student can pause,
   interrupt with a question (voice or text), draw on the board, replay or move on. */
(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const E=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------------- candle builders for teaching examples ---------------- */
let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
const K=(body,up,dn,gap)=>({body,up:up==null?.25:up,dn:dn==null?.25:dn,gap:gap||0});
function seq(start,items){seed=11;let p=start;const out=[],idx={};
  for(const it of items){
    if(typeof it==='string'){idx[it]=out.length;continue;}
    if(it.to!=null){const n=it.n,t0=p,step=(it.to-t0)/n;let prev=p;for(let j=1;j<=n;j++){let tgt=j===n?it.to:t0+step*j+(rnd()-.5)*Math.abs(step)*.9;if(j===n)tgt=it.to;const o=prev,c=tgt,h=Math.max(o,c)+.12+rnd()*.35,l=Math.min(o,c)-.12-rnd()*.35;out.push({o,h,l,c});prev=c;}p=prev;}
    else{const o=p+it.gap,c=o+it.body,h=Math.max(o,c)+it.up,l=Math.min(o,c)-it.dn;out.push({o,h,l,c});p=c;}}
  return{candles:out,idx};}
/* ---------------- scenes (teaching examples) ---------------- */
const G='g',R='r',B='b',Y='y',P='p';
const SC={};
function def(key,title,start,items,beats,ask){const b=seq(start,items);SC[key]={title,candles:b.candles,idx:b.idx,beats,ask,real:false};}
const I=(s,t)=>s.idx[t];
def('candle_anatomy','Candle kaise banti hai',100,[K(3,.8,.9),K(-2.4,.9,.7)],[
 {to:1,slow:1,say:'Dekho, ek candle live ban rahi hai. Price ek jagah se shuru hui, ye Open hai. Phir price upar neeche hilti rahi, aur ek jagah aakar period band hua, ye Close hai.'},
 {ops:[S=>S.ohlc(0)],say:'Close open se upar hai, isliye ye green, yaani bullish candle hai. Patli lines ko wick kehte hain. Upar wali wick High hai, neeche wali Low. Ye us period ki sabse upar aur sabse neeche ki price hai.'},
 {to:2,slow:1,say:'Ab doosri candle ban rahi hai. Is baar price upar gayi, par wapas neeche aakar open se neeche band hui.'},
 {ops:[S=>S.ohlc(1)],say:'Close open se neeche hai, isliye ye red, yaani bearish candle hai. Bullish ka matlab buyers jeete, bearish ka matlab sellers jeete. Ek candle ek time period ki poori kahani hoti hai, chahe wo 1 minute ki ho ya 1 din ki.'}],
 'Batao, agar close open se neeche ho to candle kaisi hogi?');
SC.bull_bear_candle=SC.candle_anatomy;
def('doji','Doji',100,[{to:106,n:6},'a',K(.05,1.3,1.3),'d',K(-2.6,.3,.4),'c',{to:101.5,n:4}],[
 {to:'a',ms:520,say:'Pehle ek strong uptrend dekho. Candle dar candle price upar ja rahi hai, matlab buyers control me hain.',ops:[S=>S.hl(0,5,G,'Buyers ka control')]},
 {to:'d',slow:1,say:'Ab ek candle ban rahi hai jisme price upar gayi, neeche gayi, par phir wapas lagbhag wahin band hui jahan shuru hui thi.',ops:[]},
 {ops:[S=>S.mark(S.i('a'),'down','Doji',Y)],say:'Ye Doji hai. Open aur close lagbhag same, body bahut chhoti. Buyers aur sellers dono ne zor lagaya par koi jeeta nahi. Ye jhijhak, yaani indecision dikhata hai.'},
 {to:'c',slow:1,say:'Ab agli candle dekho. Ye neeche band hui, yaani sellers ne control liya.',ops:[S=>S.mark(S.i('d'),'down','Confirmation',R)]},
 {to:null,say:'Isliye Doji akela signal nahi hota. Agla candle confirmation deta hai. Agar agli candle phir upar chali jaati, to Doji ka koi matlab nahi nikalta. Pattern kabhi guaranteed nahi hota.',ops:[]},
 {to:'end',ms:420,say:''}],
 'Doji ke baad confirmation kyun zaroori hai?');
def('hammer','Hammer',112,[{to:103,n:7},'a',K(.5,.2,2.9),'h',K(2.3,.3,.3),'c',{to:109,n:3}],[
 {to:'a',ms:500,say:'Pehle ek downtrend. Price lagatar neeche ja rahi hai, sellers ka control hai.',ops:[S=>S.hl(0,6,R,'Downtrend')]},
 {to:'h',slow:1,say:'Ab ek candle ban rahi hai. Sellers ne price bahut neeche dhakel di, lekin buyers ne use wapas upar kheench liya.'},
 {ops:[S=>S.mark(S.i('a'),'up','Hammer',Y),S=>S.hline(S.hi('a'),Y,'Hammer ka High')],say:'Ye Hammer hai. Chhoti body upar, aur lambi neeche ki wick, kam se kam body ka do guna. Lambi wick batati hai ki neeche buyers aaye.'},
 {to:'c',slow:1,say:'Ab confirmation dekho. Agli candle Hammer ke High ke upar band hui, yaani buyers ne pakad banayi.',ops:[S=>S.mark(S.i('h'),'up','Confirmation',G)]},
 {to:'end',ms:420,say:'Ye reversal ka ek possible signal hai, guarantee nahi. Support ke paas ho to zyada bharosemand hota hai. Agar confirmation nahi aata aur price phir neeche band hoti hai, to Hammer fail ho gaya.'}],
 'Hammer me lambi wick kis taraf hoti hai, aur kyun?');
def('shooting_star','Shooting Star',100,[{to:109,n:7},'a',K(-.4,2.9,.1),'h',K(-2.3,.3,.3),'c',{to:103,n:3}],[
 {to:'a',ms:500,say:'Pehle ek uptrend. Price upar ja rahi hai, buyers mazboot dikhte hain.',ops:[S=>S.hl(0,6,G,'Uptrend')]},
 {to:'h',slow:1,say:'Ab ek candle me price bahut upar gayi, par sellers ne use wapas neeche la diya.'},
 {ops:[S=>S.mark(S.i('a'),'down','Shooting Star',Y)],say:'Ye Shooting Star hai. Lambi upper wick aur chhoti body neeche. Matlab buyers upar tak gaye par tik nahi paye.'},
 {to:'c',slow:1,say:'Agli candle neeche band hui, ye confirmation hai.',ops:[S=>S.mark(S.i('h'),'down','Confirmation',R)]},
 {to:'end',ms:420,say:'Ye bearish reversal ka possible signal hai, par bina confirmation ke ise mat maano. Aur ye bhi fail ho sakta hai.'}],
 'Shooting Star aur Hammer me kya difference hai?');
def('engulfing','Engulfing pattern',112,[{to:104,n:6},K(-.9,.25,.25),'e1',K(2.7,.3,.2),'e2',{to:109,n:4},K(.9,.25,.25),'f1',K(-2.8,.2,.3),'f2',{to:105,n:3}],[
 {to:'e1',ms:520,say:'Downtrend me pehle ek chhoti red candle aati hai.',ops:[S=>S.hl(0,5,R,'Downtrend')]},
 {to:'e2',slow:1,say:'Ab ek badi green candle ban rahi hai, jo pichhli red candle ki poori body ko dhak leti hai.',ops:[]},
 {ops:[S=>S.box(S.i('e1')-1,S.i('e1'),S.lo(S.i('e1')),S.hi(S.i('e1')),Y,'Bullish Engulfing')],say:'Isse Bullish Engulfing kehte hain. Buyers ne ek hi candle me sellers ka poora kaam mita diya. Ye possible reversal hai.'},
 {to:'f2',slow:1,say:'Ab upar ke trend me iska ulta dekho. Chhoti green candle, phir ek badi red candle jo use dhak leti hai.',ops:[S=>S.box(S.i('f1')-1,S.i('f1'),S.lo(S.i('f1')),S.hi(S.i('f1')),Y,'Bearish Engulfing')]},
 {to:'end',ms:420,say:'Ye dono tab zyada kaam ke hote hain jab trend ke end me aur support ya resistance ke paas bante hain. Bich market me ye aksar jhoothe nikalte hain.'}],
 'Engulfing me bigger candle kya kar rahi hoti hai?');
def('morning_star','Morning Star',114,[{to:106,n:5},K(-2.5,.3,.3),'a',K(-.3,.35,.35,-.5),'b',K(2.9,.3,.2),'c',{to:112,n:3}],[
 {to:'a',ms:520,say:'Downtrend ke end me pehle ek badi red candle aati hai. Sellers abhi bhi strong dikhte hain.'},
 {to:'b',slow:1,say:'Phir ek chhoti candle, jo neeche gap ke saath khulti hai. Yahan sellers thakne lage hain.',ops:[S=>S.mark(S.i('b')-1,'up','Star',Y)]},
 {to:'c',slow:1,say:'Aur phir ek badi green candle, jo pehli red candle ke andar tak band hoti hai.'},
 {ops:[S=>S.box(5,7,Math.min(S.lo(5),S.lo(6),S.lo(7)),Math.max(S.hi(5),S.hi(6),S.hi(7)),Y,'Morning Star')],say:'Ye teen candles milkar Morning Star banati hain, ek possible bullish reversal. Iska ulta, upar ke trend me, Evening Star kehlata hai.'},
 {to:'end',ms:420,say:'Dhyan rahe, teen candle ka pattern bhi guaranteed nahi hai. Support ya volume ka saath ho to behtar mana jata hai.'}],
 'Morning Star me teesri candle kaisi honi chahiye?');
def('support_resistance','Support aur Resistance',103,[{to:100,n:5},'t1',{to:106,n:6},'r1',{to:100.3,n:6},'t2',{to:106.2,n:6},'r2',{to:100.1,n:6},'t3',{to:106,n:5},'r3',{to:109,n:5}],[
 {to:'t1',ms:520,say:'Price live chal rahi hai. Dekho, ye neeche girke ek jagah ruki.',ops:[S=>S.mark(S.i('t1')-1,'up','Ruki',G)]},
 {to:'r1',ms:520,say:'Phir upar gayi aur ek jagah aakar ruk gayi.',ops:[S=>S.mark(S.i('r1')-1,'down','Ruki',R)]},
 {to:'t2',ms:520,say:'Phir neeche aayi, aur lagbhag usi neeche wali jagah par phir ruk gayi. Ab ye do touch ho gaye.',ops:[S=>S.mark(S.i('t2')-1,'up','Phir ruki',G),S=>S.zone(99.4,100.9,G,'Support zone',0)]},
 {to:'r2',ms:520,say:'Upar bhi price usi jagah ke paas phir palat gayi.',ops:[S=>S.mark(S.i('r2')-1,'down','Phir palti',R),S=>S.zone(105.6,106.7,R,'Resistance zone',0)]},
 {to:'t3',ms:520,say:'Teesri baar neeche aayi, aur wahi zone phir kaam kar gaya.',ops:[S=>S.mark(S.i('t3')-1,'up','Teesri baar',G)]},
 {say:'Neeche ka zone jahan buyers baar baar aate hain, Support hai. Upar ka zone jahan sellers aate hain, Resistance. Dhyan rakho, ye ek zone hota hai, ek line nahi, kyunki price thodi upar neeche hoti hai.'},
 {to:'end',ms:520,say:'Aur dekho, aakhir me price ne resistance tod diya. Matlab koi level guaranteed nahi hota. Jitni baar level test hota hai, utna maza yaad rakho, par wo toot bhi sakta hai.',ops:[S=>S.hl(S.i('r3'),S.n()-1,Y,'Breakout')]}],
 'Support aur resistance zone kyun hote hain, line kyun nahi?');
def('trendline','Trendline',100,[{to:104.5,n:5},{to:102.5,n:3},'l1',{to:108.5,n:5},{to:105.5,n:3},'l2',{to:112.5,n:5},{to:109,n:3},'l3',{to:117,n:5},'top',{to:108,n:6}],[
 {to:'l1',ms:520,say:'Uptrend me price upar jaati hai, thoda girti hai, phir upar jaati hai. Ye pehla neeche ka swing low hai.',ops:[S=>S.dot(S.i('l1')-1,S.lo(S.i('l1')-1),B,'Low 1')]},
 {to:'l2',ms:520,say:'Phir agla swing low pichhle se upar bana. Ise higher low kehte hain.',ops:[S=>S.dot(S.i('l2')-1,S.lo(S.i('l2')-1),B,'Low 2')]},
 {to:'l3',ms:520,say:'Aur teesra low aur upar bana.',ops:[S=>S.dot(S.i('l3')-1,S.lo(S.i('l3')-1),B,'Low 3')]},
 {ops:[S=>S.tline(S.i('l1')-1,S.lo(S.i('l1')-1),S.i('l3')-1,S.lo(S.i('l3')-1),B,'Uptrend line')],say:'In lows ko jod do to trendline ban jaati hai. Dhyan rahe, trendline hamesha swing lows ya highs par lagti hai, candle ki body par nahi. Teen touch ho to line zyada bharosemand hoti hai.'},
 {to:'top',ms:520,say:'Price is line ke upar chalti rahi, matlab trend abhi zinda hai.'},
 {to:'end',ms:520,say:'Aur dekho, jab price line ko neeche todkar band hui, to trend kamzor pad gaya. Par kabhi kabhi ye false break bhi hota hai, isliye retest aur confirmation dekhna chahiye.'}],
 'Trendline kahan lagti hai: candle ki body par ya swing points par?');
def('breakout_retest','Breakout aur Retest',100,[{to:104.8,n:5},'a',{to:102,n:3},{to:104.9,n:5},{to:102.3,n:3},{to:105,n:5},'b',K(2.5,.2,.3),K(1.8,.2,.3),'c',{to:105.5,n:3},K(-.3,.1,.6),'d',{to:111,n:6}],[
 {to:'b',ms:520,say:'Price baar baar ek resistance ke neeche ruk rahi hai.',ops:[S=>S.zone(104.7,105.5,R,'Resistance',0)]},
 {to:'c',slow:1,say:'Ab ek badi candle us zone ke upar band hoti hai. Ye breakout hai.',ops:[S=>S.mark(S.i('b'),'up','Breakout',G)]},
 {to:'d',ms:520,say:'Ab dekho, price wapas us purane resistance tak aati hai. Ise retest kehte hain.',ops:[S=>S.mark(S.i('d')-1,'up','Retest',Y)]},
 {say:'Ye role reversal hai. Purana resistance ab support ban gaya. Buyers wahan se wapas aa gaye.'},
 {to:'end',ms:520,say:'Aur price aage badh gayi. Par agar retest ke baad price wapas zone ke andar band ho jaati, to wo fake breakout hota. Isliye sirf ek candle par bharosa mat karo.'}],
 'Retest ke baad purana resistance kya ban jata hai?');
def('market_structure','Market Structure',100,[{to:106,n:5},'h1',{to:103,n:3},'l1',{to:110,n:5},'h2',{to:107,n:3},'l2',{to:114,n:5},'h3',{to:110,n:3},'l3',{to:104,n:6}],[
 {to:'h1',ms:520,say:'Price upar gayi aur ek high bana.',ops:[]},
 {to:'l1',ms:520,say:'Phir thodi girkar ek low bana.',ops:[S=>S.dot(S.i('l1')-1,S.lo(S.i('l1')-1),B,'Low')]},
 {to:'h2',ms:520,say:'Is baar high pichhle high se upar gaya. Ye Higher High hai.',ops:[S=>S.text(S.i('h2')-1,S.hi(S.i('h2')-1)+1,'HH',G)]},
 {to:'l2',ms:520,say:'Aur pullback ka low bhi pichhle low se upar. Ye Higher Low hai.',ops:[S=>S.text(S.i('l2')-1,S.lo(S.i('l2')-1)-1.2,'HL',G)]},
 {to:'l3',ms:520,say:'Ye HH aur HL ka silsila uptrend ki pehchaan hai. Ek aur HH aur HL bana.',ops:[S=>S.text(S.i('h3')-1,S.hi(S.i('h3')-1)+1,'HH',G),S=>S.text(S.i('l3')-1,S.lo(S.i('l3')-1)-1.2,'HL',G),S=>S.hline(S.lo(S.i('l3')-1),Y,'Last Higher Low')]},
 {to:'end',ms:520,say:'Ab price ne pichhla Higher Low todkar neeche band kiya. Ye structure ka badalna hai. Agar ye trend ke khilaf hota hai to ise CHoCH, yaani Change of Character kehte hain. Agar trend ki direction me level tootta hai to BOS, yaani Break of Structure.',ops:[S=>S.text(S.n()-4,S.lo(S.i('l3')-1)-2.5,'CHoCH',R)]}],
 'HH aur HL milkar kaun sa trend dikhate hain?');
def('order_block','Order Block',108,[{to:101,n:6},K(-.7,.15,.2),'ob',K(3.3,.2,.2),K(2.5,.2,.2),'disp',{to:113,n:3},{to:101.4,n:6},'ret',{to:112,n:5}],[
 {to:'ob',ms:520,say:'Price gir rahi thi. Ye aakhri chhoti red candle dekho, jiske baad kuch badalne wala hai.',ops:[S=>S.mark(S.i('ob')-1,'up','Last red candle',Y)]},
 {to:'disp',slow:1,say:'Ab achanak ek tez, badi upar ki move aayi. Ise displacement kehte hain. Bade players ne yahan se khareedna shuru kiya.'},
 {ops:[S=>S.zone(S.lo(S.i('ob')-1),S.hi(S.i('ob')-1),Y,'Order Block',S.i('ob')-1)],say:'Us move se pehle wali aakhri red candle ka area Bullish Order Block maana jata hai. Wahan bade orders ho sakte hain.'},
 {to:'ret',ms:520,say:'Dekho, price baad me wapas us zone tak aayi.',ops:[]},
 {to:'end',ms:520,say:'Aur wahan se upar chali gayi. Kabhi kabhi aisa hota hai, par ye guaranteed nahi. Agar price zone ke neeche band ho jaye, to order block fail hai.'}],
 'Order block kaun si candle ka area hota hai?');
def('fvg','Fair Value Gap',100,[{to:102.2,n:4},K(.6,.2,.3),'a',K(4,.2,.1),'b',K(1.2,.6,.3),'c',{to:109,n:3},'d',{to:104.5,n:4},'f',{to:111,n:5}],[
 {to:'a',ms:520,say:'Tin candles ka ek set dekhte hain. Pehli candle chhoti green hai.',ops:[]},
 {to:'b',slow:1,say:'Doosri candle bahut badi aur tezi se upar gayi.',ops:[]},
 {to:'c',slow:1,say:'Teesri candle upar band hui.'},
 {ops:[S=>S.box(S.i('a')-1,S.n()-1,S.hi(S.i('a')-1),S.lo(S.i('c')-1),B,'FVG')],say:'Pehli candle ke High aur teesri candle ke Low ke beech ek khali jagah rah gayi. Is par kam trading hui. Ise Fair Value Gap, yaani FVG kehte hain.'},
 {to:'f',ms:520,say:'Dekho, price wapas us gap me aa gayi.'},
 {to:'end',ms:520,say:'Aur wahan se upar chali gayi. Price aksar is gap ko bharne wapas aati hai. Par har gap nahi bharta, isliye confirmation ke saath use karte hain.'}],
 'FVG kis jagah ko kehte hain?');
def('liquidity_sweep','Liquidity Sweep',100,[{to:105,n:4},K(0,.3,.3),'e1',{to:102.8,n:3},{to:105,n:3},K(0,.3,.3),'e2',{to:103.5,n:2},K(-.2,2.5,.4),'sw',{to:99,n:6}],[
 {to:'e1',ms:520,say:'Price ek high bana ke wapas aayi.',ops:[]},
 {to:'e2',ms:520,say:'Phir wapas usi level ke paas aayi aur phir ruk gayi. Ye do lagbhag barabar high hain, yaani equal highs.',ops:[S=>S.hline(105.35,P,'Equal highs')]},
 {say:'Aise levels ke upar bahut traders ke stop loss rehte hain. Isi ko liquidity kehte hain.'},
 {to:'sw',slow:1,say:'Ab dekho, price ek tez wick se us level ke upar gayi, stops pakad liye, par candle wapas neeche band hui.',ops:[S=>S.mark(S.i('sw')-1,'down','Sweep',R)]},
 {to:'end',ms:520,say:'Isse liquidity sweep kehte hain. Uske baad price neeche gayi. Par ye sirf ek possibility hai, har sweep ke baad aisa nahi hota. Aage ka structure dekhna zaroori hai.'}],
 'Equal highs ke upar kya hota hai?');
def('fibonacci','Fibonacci Retracement',100,[{to:112,n:8},'hi',{to:104.6,n:6},'rt',{to:116,n:6}],[
 {to:'hi',ms:520,say:'Pehle ek saaf upar ki move lo, swing low se swing high tak.',ops:[S=>S.dot(0,S.lo(0),B,'Swing low'),S=>S.dot(S.i('hi')-1,S.hi(S.i('hi')-1),B,'Swing high')]},
 {ops:[S=>S.fib(0,S.lo(0),S.i('hi')-1,S.hi(S.i('hi')-1))],say:'In dono ke beech Fibonacci levels lagate hain: 23.6, 38.2, 50, 61.8 aur 78.6 percent. Ye wo jagah hain jahan pullback aksar ruk sakta hai.'},
 {to:'rt',ms:520,say:'Ab pullback ho raha hai. Dekho price kahan tak girti hai.'},
 {to:'end',ms:520,say:'Price 61.8 percent ke paas ruki aur wapas upar gayi. Ye levels bhi guaranteed nahi hain, inhe support ya resistance aur candle confirmation ke saath use karte hain.'}],
 'Pullback aksar kin levels par ruk sakta hai?');
def('double_top','Double Top',100,[{to:108,n:6},'t1',{to:103.5,n:4},'v',{to:108,n:4},'t2',{to:104.5,n:3},K(-2.3,.2,.3),'brk',{to:98,n:5}],[
 {to:'t1',ms:520,say:'Price upar gayi aur ek high banaya.',ops:[]},
 {to:'v',ms:520,say:'Phir girkar ek low bana.',ops:[]},
 {to:'t2',ms:520,say:'Phir wapas usi high ke paas gayi, par usse paar nahi kar payi.',ops:[S=>S.hline(S.hi(S.i('t1')-1),R,'Dono top'),]},
 {ops:[S=>S.hline(S.lo(S.i('v')-1),B,'Neckline')],say:'Ye Double Top hai. Beech ke low ko neckline kehte hain.'},
 {to:'end',ms:520,say:'Jab price neckline ke neeche close hoti hai tab pattern confirm maana jata hai, aur phir price neeche gayi. Agar neckline nahi tootti, to pattern fail hai.'}],
 'Double Top kab confirm maana jata hai?');
def('head_shoulders','Head and Shoulders',100,[{to:106,n:5},'ls',{to:102.5,n:3},'n1',{to:110,n:5},'hd',{to:102.5,n:4},'n2',{to:106,n:4},'rs',{to:99.5,n:5},'brk',{to:95,n:4}],[
 {to:'ls',ms:520,say:'Pehle left shoulder banta hai.',ops:[]},
 {to:'hd',ms:520,say:'Phir price usse bhi upar gayi, ye Head hai.',ops:[]},
 {to:'rs',ms:520,say:'Phir price wapas upar gayi, par head se neeche rukkar. Ye Right Shoulder hai.'},
 {ops:[S=>S.seg(S.i('n1')-1,S.lo(S.i('n1')-1),S.i('n2')-1,S.lo(S.i('n2')-1),B,'Neckline')],say:'Dono shoulders ke neeche ke lows jodkar neckline banti hai.'},
 {to:'end',ms:520,say:'Neckline ke neeche close hone par pattern confirm mana jata hai. Aur price neeche gayi. Inverse Head and Shoulders iska ulta hota hai. Dono pattern fail bhi ho sakte hain.'}],
 'Head and Shoulders me neckline kahan hoti hai?');
def('bull_flag','Bull Flag',100,[{to:112,n:5},'p',{to:109.8,n:7},'f',K(3.3,.2,.2),{to:118,n:3}],[
 {to:'p',ms:520,say:'Pehle ek tez upar ki move aati hai, ise flagpole kehte hain.',ops:[S=>S.hl(0,S.i('p')-1,G,'Flagpole')]},
 {to:'f',ms:520,say:'Phir price chhote, halke neeche ke channel me rukti hai. Ye flag hai. Aksar yahan volume kam hota hai.',ops:[]},
 {ops:[S=>S.seg(S.i('p'),S.hi(S.i('p')),S.i('f')-1,S.hi(S.i('f')-1),B,''),S=>S.seg(S.i('p'),S.lo(S.i('p')),S.i('f')-1,S.lo(S.i('f')-1),B,'Flag')],say:'Flag ki upar aur neeche ki lines parallel hoti hain.'},
 {to:'end',ms:520,say:'Flag ke upar breakout hua aur trend aage chala. Par agar flag ke neeche close ho jaye to setup fail hai.'}],
 'Flagpole kise kehte hain?');
def('triangle','Triangle pattern',100,[{to:110,n:3},'a',{to:102,n:3},'b',{to:108.5,n:3},'c',{to:103.2,n:3},'d',{to:107.2,n:3},'e',{to:104.2,n:3},'f',{to:106.3,n:2},K(2.5,.2,.3),{to:112.5,n:3}],[
 {to:'d',ms:520,say:'Dekho, price ke highs neeche aa rahe hain aur lows upar. Range dheere dheere sikud rahi hai.',ops:[]},
 {ops:[S=>S.seg(S.i('a')-1,S.hi(S.i('a')-1),S.i('c')-1,S.hi(S.i('c')-1),R,'Resistance line'),S=>S.seg(S.i('b')-1,S.lo(S.i('b')-1),S.i('d')-1,S.lo(S.i('d')-1),G,'Support line')],say:'Highs ko jodo to ek neeche ki line, lows ko jodo to ek upar ki line. Dono line ek doosre ki taraf aa rahi hain. Ye Symmetrical Triangle hai.'},
 {to:'f',ms:520,say:'Price aur kasti ja rahi hai. Jitna triangle ka kona paas aata hai, utna jaldi koi direction chunegi.'},
 {to:'end',ms:520,say:'Is baar breakout upar hua. Par breakout kis taraf hoga ye pehle se pakka nahi hota, isliye breakout aur retest ka intezaar karte hain.'}],
 'Triangle me range kyun sikudti hai?');
def('risk_reward','Risk to Reward',100,[{to:104,n:6},{to:102.5,n:3},'e',{to:106.2,n:5},{to:105.4,n:2}],[
 {to:'e',ms:520,say:'Ye sirf ek example chart hai, trade ki salah nahi. Maan lo yahan se entry ka idea hai.',ops:[S=>S.hline(S.c(S.i('e')-1),B,'Entry')]},
 {ops:[S=>S.box(S.i('e')-1,S.n()-1,100.8,S.c(S.i('e')-1),R,'Risk')],say:'Pehle risk sochte hain. Stop loss wo level hai jahan tumhara idea galat sabit hota hai. Entry se stop loss ka distance tumhara risk hai.'},
 {ops:[S=>S.box(S.i('e')-1,S.n()-1,S.c(S.i('e')-1),106,G,'Reward')],say:'Take profit target hai. Agar risk 1.7 hai aur reward 3.5 hai, to risk to reward lagbhag 1 ke saamne 2 hua. Matlab ek rupaya risk karke do rupaye kamane ka plan.'},
 {to:'end',ms:520,say:'Ye ratio accha structure hai, par koi bhi ratio profit ki guarantee nahi deta. Aur position size aisa rakho ki ek trade me tumhara risk bahut chhota rahe.'}],
 'Risk to reward 1:2 ka matlab kya hai?');
const SYLLABUS=['candle_anatomy','support_resistance','trendline','breakout_retest','market_structure','doji','hammer','engulfing','order_block','fvg','liquidity_sweep','fibonacci','risk_reward'];
/* ---------------- state ---------------- */
const st={open:false,theme:'black',scene:null,cands:[],shown:0,fc:null,anns:[],clock:0,paused:false,run:0,hi:null,lo:null,draw:false,strokes:[],col:'#ffd54a',mode:'syl',pos:0,speed:1,lastTopic:null,askWait:false};
let root,cv,cx,dc,dx,W=360,H=640,raf=0,last=0,rec=null;
const css=`#rxCls{position:fixed;inset:0;z-index:2147482500;display:none;flex-direction:column;font:500 14px/1.4 system-ui,-apple-system,sans-serif;color:#eef2ea;background:#0f1a17}
#rxCls.on{display:flex}#rxCls.white{background:#f4f1e8;color:#1c2330}#rxCls canvas{position:absolute;inset:0;width:100%;height:100%}#rxCls #clsD{z-index:2;pointer-events:none}#rxCls.dr #clsD{pointer-events:auto;touch-action:none}
#rxCls .top{position:relative;z-index:3;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;background:linear-gradient(#0f1a17ee,#0f1a1700)}#rxCls.white .top{background:linear-gradient(#f4f1e8ee,#f4f1e800)}
#rxCls .ttl{flex:0 0 100%;min-width:0;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#rxCls #clsB{flex:0 0 100%;opacity:.75;font-size:11px;line-height:1.25}
#rxCls button{font:inherit;font-size:13px;border:1px solid rgba(180,190,170,.4);background:rgba(120,140,120,.22);color:inherit;border-radius:11px;padding:7px 10px;min-height:34px;white-space:nowrap}#rxCls button.pri{background:#6a5cff;border-color:#6a5cff;color:#fff}
#rxCls .btns{display:flex;gap:5px;flex-wrap:wrap}#rxCls .sp{flex:1}
#rxCls .db{position:relative;z-index:3;display:none;gap:6px;padding:4px 10px;overflow-x:auto}#rxCls.dr .db{display:flex}#rxCls .db i{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #fff8;cursor:pointer}
#rxCls .bot{position:relative;z-index:3;margin-top:auto;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(#0f1a1700,#0f1a17f2 28%)}#rxCls.white .bot{background:linear-gradient(#f4f1e800,#f4f1e8f2 28%)}
#rxCls .tc{display:flex;gap:10px;align-items:flex-start}#rxCls .av{flex:none;width:58px;height:58px;border-radius:50%;overflow:hidden;border:3px solid #ff9ad0;box-shadow:0 0 0 0 #ff9ad088}#rxCls .av img{width:100%;height:100%;object-fit:cover}#rxCls.talk .av{animation:clsp 1.1s infinite}
@keyframes clsp{0%{box-shadow:0 0 0 0 #ff9ad0aa}100%{box-shadow:0 0 0 14px #ff9ad000}}
#rxCls .cap{flex:1;min-width:0;background:rgba(10,18,15,.78);color:#f1f5ee;border-radius:14px;padding:9px 12px;max-height:7.2em;overflow:auto;font-size:14px;line-height:1.38}#rxCls.white .cap{background:rgba(255,255,255,.9);color:#1c2330;border:1px solid #cfc8b5}
#rxCls .act{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 2px}#rxCls .in{display:flex;gap:6px;margin-top:6px}#rxCls .in input{flex:1;min-width:0;border-radius:12px;border:1px solid rgba(180,190,170,.45);background:rgba(10,18,15,.6);color:#fff;padding:9px 11px;font:inherit}#rxCls.white .in input{background:#fff;color:#1c2330}`;
function build(){if(root)return;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);root=document.createElement('div');root.id='rxCls';
  root.innerHTML=`<canvas id="clsC"></canvas><canvas id="clsD"></canvas>
  <div class="top"><b id="clsT" class="ttl">Class</b><div class="btns"><button id="clsP">Pause</button><button id="clsR">Replay</button><button id="clsDr">Draw</button><button id="clsTh">Light</button><button id="clsX">Close</button></div><small id="clsB"></small></div>
  <div class="db">${['#ffd54a','#ff6b6b','#34e0a1','#5ec8ff','#ffffff','#c9a0ff'].map(c=>`<i data-c="${c}" style="background:${c}"></i>`).join('')}<button id="clsU">Undo</button><button id="clsCl">Clear</button><button id="clsEr">Eraser</button><button id="clsSv">Save image</button></div>
  <div class="bot"><div class="tc"><div class="av"><img src="ruoxi-avatar.jpg" alt=""></div><div class="cap" id="clsCap">…</div></div><div class="act" id="clsAct"></div><div class="in"><input id="clsIn" placeholder="Beech me kuch bhi pucho…" autocomplete="off"><button id="clsMic">Mic</button><button class="pri" id="clsSend">Pucho</button></div></div>`;
  document.body.appendChild(root);cv=$('#clsC');cx=cv.getContext('2d');dc=$('#clsD');dx=dc.getContext('2d');
  root.addEventListener('click',onClick);$('#clsIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input();}});
  new ResizeObserver(size).observe(root);
  let down=false;dc.addEventListener('pointerdown',e=>{if(!st.draw)return;e.preventDefault();down=true;dc.setPointerCapture(e.pointerId);const r=dc.getBoundingClientRect();st.strokes.push({c:st.era?'__e':st.col,pts:[[e.clientX-r.left,e.clientY-r.top]]});});
  dc.addEventListener('pointermove',e=>{if(!down)return;const r=dc.getBoundingClientRect();st.strokes[st.strokes.length-1].pts.push([e.clientX-r.left,e.clientY-r.top]);paintD();});
  const up=()=>{down=false;};dc.addEventListener('pointerup',up);dc.addEventListener('pointercancel',up);}
function size(){if(!cv)return;const r=root.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(r.width<10)return;W=r.width;H=r.height;for(const c of[cv,dc]){c.width=Math.round(W*d);c.height=Math.round(H*d);}st.d=d;paintD();}
function paintD(){if(!dx)return;dx.setTransform(st.d,0,0,st.d,0,0);dx.clearRect(0,0,W,H);dx.lineCap='round';dx.lineJoin='round';for(const s of st.strokes){dx.globalCompositeOperation=s.c==='__e'?'destination-out':'source-over';dx.strokeStyle=s.c==='__e'?'#000':s.c;dx.lineWidth=s.c==='__e'?22:4;dx.beginPath();s.pts.forEach((p,i)=>i?dx.lineTo(p[0],p[1]):dx.moveTo(p[0],p[1]));if(s.pts.length===1)dx.lineTo(s.pts[0][0]+.1,s.pts[0][1]);dx.stroke();}dx.globalCompositeOperation='source-over';}
/* ---------------- chart rendering ---------------- */
const TH={black:{bg:'#0f1a17',grid:'rgba(220,235,215,.07)',txt:'#cfe0cc',up:'#34e0a1',dn:'#ff6b6b',ink:'#eef2ea'},white:{bg:'#f4f1e8',grid:'rgba(40,50,60,.09)',txt:'#4a5568',up:'#0f9d6b',dn:'#d64550',ink:'#1c2330'}};
const COLS={g:'#34e0a1',r:'#ff6b6b',b:'#5ec8ff',y:'#ffd54a',p:'#c9a0ff'};const colr=c=>COLS[c]||c||'#ffd54a';
function lay(){const bt=$('.bot',root),tp=$('.top',root);const top=(tp?tp.offsetHeight:50)+6,bot=H-(bt?bt.offsetHeight:190)-10,rs=st.anns.some(a=>a.k==='rsi');return{l:10,r:W-58,t:top,b:Math.max(top+120,bot-(rs?84:0)),pane:rs?bot:0};}
function smaArr(cs,n){const o=[];for(let i=0;i<cs.length;i++){if(i<n-1){o.push(null);continue;}let s=0;for(let j=i-n+1;j<=i;j++)s+=cs[j].c;o.push(s/n);}return o;}
function emaArr(cs,n){const o=[],k=2/(n+1);let e=null;for(let i=0;i<cs.length;i++){e=e==null?cs[i].c:cs[i].c*k+e*(1-k);o.push(i<n-1?null:e);}return o;}
function rsiArr(cs,n){n=n||14;const o=[];let ag=0,al=0;for(let i=0;i<cs.length;i++){if(i===0){o.push(null);continue;}const d=cs[i].c-cs[i-1].c,g=Math.max(0,d),l=Math.max(0,-d);if(i<=n){ag+=g/n;al+=l/n;o.push(i===n?(al===0?100:100-100/(1+ag/al)):null);}else{ag=(ag*(n-1)+g)/n;al=(al*(n-1)+l)/n;o.push(al===0?100:100-100/(1+ag/al));}}return o;}
function fmt(p){return Math.abs(p)>=1000?p.toFixed(1):Math.abs(p)>=100?p.toFixed(2):Math.abs(p)>=10?p.toFixed(2):p.toFixed(3);}
function cand(i){if(i<st.shown)return st.cands[i];if(st.fc&&st.fc.i===i)return st.fc.cur;return null;}
function render(ts){raf=requestAnimationFrame(render);if(!st.open)return;const dt=Math.min(60,ts-(last||ts));last=ts;if(!st.paused){st.clock+=dt;tickForm(dt);}
  const T=TH[st.theme],L=lay(),n=Math.max(st.cands.length,12),cw=Math.max(5,Math.min(34,(L.r-L.l)/(n+2))),X=i=>L.l+(i+.8)*cw;
  cx.setTransform(st.d,0,0,st.d,0,0);cx.fillStyle=T.bg;cx.fillRect(0,0,W,H);
  /* price range */
  let hi=-1e18,lo=1e18;const vis=[];for(let i=0;i<=st.shown;i++){const c=cand(i);if(c){vis.push(c);hi=Math.max(hi,c.h);lo=Math.min(lo,c.l);}}
  if(!vis.length){hi=101;lo=99;}for(const a of st.anns){if(a.hi!=null)hi=Math.max(hi,a.hi);if(a.lo!=null)lo=Math.min(lo,a.lo);}
  const pad=(hi-lo)*.14+.4;hi+=pad;lo-=pad;if(st.hi==null){st.hi=hi;st.lo=lo;}else{st.hi+=(hi-st.hi)*.1;st.lo+=(lo-st.lo)*.1;}
  const Y=p=>L.t+(st.hi-p)/(st.hi-st.lo)*(L.b-L.t);
  cx.strokeStyle=T.grid;cx.lineWidth=1;cx.fillStyle=T.txt;cx.font='11px ui-monospace,monospace';cx.textAlign='left';cx.textBaseline='middle';
  const rg=st.hi-st.lo,stp=Math.pow(10,Math.floor(Math.log10(rg/4)));let sp=stp;if(rg/sp>8)sp*=2;if(rg/sp>8)sp*=2.5;
  cx.beginPath();for(let p=Math.ceil(st.lo/sp)*sp;p<st.hi;p+=sp){const y=Math.round(Y(p))+.5;cx.moveTo(L.l,y);cx.lineTo(L.r,y);}cx.stroke();
  if(!st.scene||!st.scene.abstract)for(let p=Math.ceil(st.lo/sp)*sp;p<st.hi;p+=sp)cx.fillText(fmt(p),L.r+5,Y(p));
  /* candles */
  const bw=Math.max(2,cw*.62);for(let i=0;i<=st.shown;i++){const c=cand(i);if(!c)continue;const up=c.c>=c.o,col=up?T.up:T.dn,x=X(i);cx.strokeStyle=col;cx.fillStyle=col;cx.lineWidth=Math.max(1.2,cw*.12);cx.beginPath();cx.moveTo(x,Y(c.h));cx.lineTo(x,Y(c.l));cx.stroke();const t=Y(Math.max(c.o,c.c)),h=Math.max(1.5,Math.abs(Y(c.o)-Y(c.c)));cx.fillRect(x-bw/2,t,bw,h);}
  /* live price tag */
  const lc=cand(st.fc?st.fc.i:st.shown-1);if(lc){const y=Y(lc.c),up=lc.c>=lc.o;cx.setLineDash([4,4]);cx.strokeStyle=up?T.up:T.dn;cx.lineWidth=1;cx.beginPath();cx.moveTo(L.l,y);cx.lineTo(L.r,y);cx.stroke();cx.setLineDash([]);cx.fillStyle=up?T.up:T.dn;cx.fillRect(L.r+2,y-9,54,18);cx.fillStyle=st.theme==='black'?'#06110d':'#fff';cx.font='600 11px ui-monospace,monospace';if(!st.scene||!st.scene.abstract)cx.fillText(fmt(lc.c),L.r+5,y);
    if(st.fc){cx.fillStyle=T.dn;cx.globalAlpha=.5+.5*Math.sin(st.clock/180);cx.beginPath();cx.arc(L.l+8,L.t+10,4,0,7);cx.fill();cx.globalAlpha=1;cx.fillStyle=T.txt;cx.font='700 11px system-ui';cx.fillText('LIVE',L.l+16,L.t+10);}}
  /* annotations */
  cx.save();cx.beginPath();cx.rect(L.l,L.t-4,L.r-L.l+4,L.b-L.t+8);cx.clip();
  for(const a of st.anns){const p=Math.min(1,(st.clock-a.born)/520),col=colr(a.col);cx.strokeStyle=col;cx.fillStyle=col;cx.lineWidth=2;cx.font='700 12px system-ui,sans-serif';cx.textBaseline='middle';
    const lab=(t,x,y,al)=>{if(!t)return;cx.globalAlpha=p;cx.textAlign=al||'left';cx.fillStyle=col;cx.fillText(t,x,y);cx.globalAlpha=1;};
    if(a.k==='zone'){const x0=a.i0==null?L.l:Math.max(L.l,X(a.i0)-cw/2),y1=Y(a.hi),y2=Y(a.lo);cx.globalAlpha=.17*p;cx.fillRect(x0,y1,L.r-x0,y2-y1);cx.globalAlpha=.9*p;cx.setLineDash([6,4]);cx.strokeRect(x0,y1,(L.r-x0)*p,Math.max(1,y2-y1));cx.setLineDash([]);cx.globalAlpha=1;lab(a.label,x0+6,y1+11);}
    else if(a.k==='hline'){const y=Y(a.p),x0=a.i0==null?L.l:X(a.i0);cx.setLineDash([6,4]);cx.beginPath();cx.moveTo(x0,y);cx.lineTo(x0+(L.r-x0)*p,y);cx.stroke();cx.setLineDash([]);lab(a.label,L.l+6,y-8);}
    else if(a.k==='tline'){const x1=X(a.i1),y1=Y(a.p1),x2=X(a.i2),y2=Y(a.p2),s=(y2-y1)/((x2-x1)||1),xe=a.ext===false?x2:L.r;cx.beginPath();cx.moveTo(x1,y1);cx.lineTo(x1+(xe-x1)*p,y1+(xe-x1)*p*s);cx.stroke();lab(a.label,x2+4,y2+(a.below?16:-12));}
    else if(a.k==='seg'){const x1=X(a.i1),y1=Y(a.p1),x2=X(a.i2),y2=Y(a.p2);cx.beginPath();cx.moveTo(x1,y1);cx.lineTo(x1+(x2-x1)*p,y1+(y2-y1)*p);cx.stroke();lab(a.label,(x1+x2)/2,(y1+y2)/2-11,'center');}
    else if(a.k==='box'){const x1=X(a.i1)-cw/2,x2=X(a.i2)+cw/2,y1=Y(a.hi),y2=Y(a.lo);cx.globalAlpha=.15*p;cx.fillRect(x1,y1,x2-x1,y2-y1);cx.globalAlpha=.95*p;cx.strokeRect(x1,y1,x2-x1,y2-y1);cx.globalAlpha=1;lab(a.label,x1+4,y1-9);}
    else if(a.k==='mark'){const c=st.cands[a.i]||cand(a.i);if(!c)continue;const x=X(a.i),d=a.dir==='up'?1:-1,y=a.dir==='up'?Y(c.l)+8:Y(c.h)-8,off=(1-p)*10;cx.globalAlpha=p;cx.beginPath();cx.moveTo(x,y+d*off);cx.lineTo(x-7,y+d*(off+13));cx.lineTo(x+7,y+d*(off+13));cx.closePath();cx.fill();cx.globalAlpha=1;lab(a.label,x,y+d*30,'center');}
    else if(a.k==='dot'){const x=X(a.i),y=Y(a.p);cx.globalAlpha=p;cx.beginPath();cx.arc(x,y,5*p+1,0,7);cx.fill();cx.globalAlpha=1;lab(a.label,x,y+(a.up?-14:15),'center');}
    else if(a.k==='text'){lab(a.label,X(a.i),Y(a.p),'center');}
    else if(a.k==='hl'){const x1=X(a.i1)-cw/2,x2=X(a.i2)+cw/2;cx.globalAlpha=(.1+.06*Math.sin(st.clock/260))*p;cx.fillRect(x1,L.t,x2-x1,L.b-L.t);cx.globalAlpha=1;lab(a.label,(x1+x2)/2,L.t+12,'center');}
    else if(a.k==='fib'){const hi2=Math.max(a.p1,a.p2),lo2=Math.min(a.p1,a.p2),up=a.p2>a.p1,x0=X(a.i1);[0,.236,.382,.5,.618,.786,1].forEach(r=>{const pr=up?a.p2-r*(a.p2-a.p1):a.p2+r*(a.p1-a.p2),y=Y(pr);cx.globalAlpha=.85*p;cx.setLineDash([5,4]);cx.beginPath();cx.moveTo(x0,y);cx.lineTo(L.r,y);cx.stroke();cx.setLineDash([]);cx.globalAlpha=1;lab((r*100).toFixed(1)+'%',L.r-4,y-8,'right');});}
    else if(a.k==='ma'){const arr=a.ema?emaArr(st.cands,a.n):smaArr(st.cands,a.n),m=Math.max(0,st.shown-1);cx.globalAlpha=p;cx.beginPath();let f=false,lx=0,ly=0;for(let i=0;i<=m;i++){if(arr[i]==null)continue;const x=X(i),y=Y(arr[i]);if(!f){cx.moveTo(x,y);f=true;}else cx.lineTo(x,y);lx=x;ly=y;}cx.stroke();cx.globalAlpha=1;if(f)lab(a.label||('MA '+a.n),Math.min(lx,L.r-60),ly-10,'left');}
    else if(a.k==='bb'){const arr=smaArr(st.cands,20),m=Math.max(0,st.shown-1),up=[],dn=[];for(let i=0;i<st.cands.length;i++){if(arr[i]==null){up.push(null);dn.push(null);continue;}let v=0;for(let j=i-19;j<=i;j++)v+=Math.pow(st.cands[j].c-arr[i],2);const sd=Math.sqrt(v/20);up.push(arr[i]+2*sd);dn.push(arr[i]-2*sd);}
      cx.globalAlpha=p;[up,arr,dn].forEach((s,k)=>{cx.setLineDash(k===1?[4,4]:[]);cx.beginPath();let f=false;for(let i=0;i<=m;i++){if(s[i]==null)continue;if(!f){cx.moveTo(X(i),Y(s[i]));f=true;}else cx.lineTo(X(i),Y(s[i]));}cx.stroke();});cx.setLineDash([]);cx.globalAlpha=1;lab('Bollinger Bands',L.l+6,L.t+26);}
    else if(a.k==='rsi'){}
    else if(a.k==='ohlc'){const c=st.cands[a.i];if(!c)continue;const x=X(a.i)+bw/2+6;[['Open',c.o],['High',c.h],['Low',c.l],['Close',c.c]].forEach(([n,v],k)=>{const y=Y(v);cx.globalAlpha=p;cx.beginPath();cx.moveTo(X(a.i)+bw/2,y);cx.lineTo(x+22,y);cx.stroke();cx.globalAlpha=1;lab(n,x+26,y+((n==='Close'&&c.c<c.o)||(n==='Open'&&c.c>=c.o)?7:-7));});}}
  cx.restore();
  if(L.pane){const y0=L.b+14,y1=L.pane,rs=rsiArr(st.cands,14),m=Math.max(0,st.shown-1),R=v=>y1-(v/100)*(y1-y0);cx.strokeStyle=T.grid;cx.lineWidth=1;cx.setLineDash([3,4]);[30,70].forEach(v=>{cx.beginPath();cx.moveTo(L.l,R(v));cx.lineTo(L.r,R(v));cx.stroke();});cx.setLineDash([]);cx.fillStyle=T.txt;cx.font='11px ui-monospace,monospace';cx.textAlign='left';cx.fillText('RSI 14',L.l+4,y0+6);cx.fillText('70',L.r+5,R(70));cx.fillText('30',L.r+5,R(30));
    const ra=st.anns.find(a=>a.k==='rsi'),pp=ra?Math.min(1,(st.clock-ra.born)/520):1;cx.strokeStyle=colr('p');cx.lineWidth=2;cx.globalAlpha=pp;cx.beginPath();let f=false;for(let i=0;i<=m;i++){if(rs[i]==null)continue;if(!f){cx.moveTo(X(i),R(rs[i]));f=true;}else cx.lineTo(X(i),R(rs[i]));}cx.stroke();cx.globalAlpha=1;}
  if(!st.cands.length){cx.fillStyle=T.txt;cx.textAlign='center';cx.font='600 15px system-ui';cx.fillText('Class shuru ho rahi hai…',W/2,H/2);}
  cx.textAlign='left';
}
/* live candle formation */
function startForm(i,dur){const c=st.cands[i],bull=c.c>=c.o,pts=[[0,c.o]];const wps=bull?[c.l,c.h]:[c.h,c.l];const j=()=>(rnd()-.5)*(c.h-c.l)*.18;
  pts.push([.12,c.o+j()]);pts.push([.3,wps[0]]);pts.push([.42,(wps[0]+wps[1])/2+j()]);pts.push([.62,wps[1]]);pts.push([.78,(wps[1]+c.c)/2+j()]);pts.push([.9,c.c+j()*.4]);pts.push([1,c.c]);
  return new Promise(res=>{st.fc={i,t:0,dur,pts,cur:{o:c.o,h:c.o,l:c.o,c:c.o},done:res};});}
function tickForm(dt){const f=st.fc;if(!f)return;f.t=Math.min(1,f.t+dt/f.dur);let p=f.pts[f.pts.length-1][1];for(let k=1;k<f.pts.length;k++){if(f.t<=f.pts[k][0]){const a=f.pts[k-1],b=f.pts[k],u=(f.t-a[0])/((b[0]-a[0])||1);p=a[1]+(b[1]-a[1])*u;break;}}
  const c=f.cur;c.c=p;c.h=Math.max(c.h,p);c.l=Math.min(c.l,p);if(f.t>=1){const r=st.cands[f.i];f.cur.h=r.h;f.cur.l=r.l;f.cur.c=r.c;st.fc=null;st.shown=f.i+1;f.done();}}
/* ---------------- speech + scene engine ---------------- */
const V=()=>window.__rxVoice;let spGen=0;
function speak(t,sp){const my=++spGen;setCap(t);if(!t)return Promise.resolve();root.classList.add('talk');const done=()=>{if(my===spGen)root.classList.remove('talk');};
  const v=V();if(v&&v.speakAny)return v.speakAny(sp||t,{rate:.84,pitch:1.02,gap:260}).then(done);return sleep(Math.max(1500,t.length*70)).then(done);}
async function speakLines(arr){for(const l of arr){await speak(l);await sleep(180);}}
function spPause(on){const v=V();if(v&&v.pauseAny)v.pauseAny(on);else try{on?speechSynthesis.pause():speechSynthesis.resume();}catch(e){}}
function stopSpeak(){spGen++;root.classList.remove('talk');const v=V();if(v&&v.stopSpeakAny)v.stopSpeakAny();else try{speechSynthesis.cancel();}catch(e){}}
function setCap(t){const c=$('#clsCap');if(c)c.textContent=t;}
async function gate(my){while(st.paused&&my===st.run)await sleep(90);}
const api=()=>({n:()=>st.cands.length,i:t=>st.scene.idx[t],hi:t=>st.cands[typeof t==='string'?st.scene.idx[t]:t].h,lo:t=>st.cands[typeof t==='string'?st.scene.idx[t]:t].l,o:t=>st.cands[typeof t==='string'?st.scene.idx[t]:t].o,c:t=>st.cands[typeof t==='string'?st.scene.idx[t]:t].c,
  zone:(lo,hi,col,label,i0)=>add({k:'zone',lo,hi,col,label,i0}),hline:(p,col,label,i0)=>add({k:'hline',p,col,label,i0,lo:p,hi:p}),tline:(i1,p1,i2,p2,col,label)=>add({k:'tline',i1,p1,i2,p2,col,label,lo:Math.min(p1,p2),hi:Math.max(p1,p2)}),seg:(i1,p1,i2,p2,col,label)=>add({k:'seg',i1,p1,i2,p2,col,label,lo:Math.min(p1,p2),hi:Math.max(p1,p2)}),
  box:(i1,i2,lo,hi,col,label)=>add({k:'box',i1,i2,lo,hi,col,label}),mark:(i,dir,label,col)=>add({k:'mark',i,dir,label,col}),dot:(i,p,col,label)=>add({k:'dot',i,p,col,label,lo:p,hi:p}),text:(i,p,label,col)=>add({k:'text',i,p,label,col,lo:p,hi:p}),hl:(i1,i2,col,label)=>add({k:'hl',i1,i2,col,label}),fib:(i1,p1,i2,p2)=>add({k:'fib',i1,p1,i2,p2,col:'y',lo:Math.min(p1,p2),hi:Math.max(p1,p2)}),ohlc:i=>add({k:'ohlc',i,col:'y'}),ma:(n,col,label,ema)=>add({k:'ma',n,col,label,ema}),bb:()=>add({k:'bb',n:20,col:'b'}),rsi:()=>add({k:'rsi',col:'p'}),clear:()=>{st.anns=[];}});
function add(a){a.born=st.clock;st.anns.push(a);}
async function runScene(sc,from){const my=++st.run;stopSpeak();st.scene=sc;st.cands=sc.candles;st.shown=0;st.fc=null;st.anns=[];st.hi=null;st.paused=false;$('#clsP').textContent='Pause';st.askWait=false;
  $('#clsT').textContent=sc.title;$('#clsB').textContent=sc.badge||(sc.real?'':'Teaching example: yahan ki prices banai hui hain, real market nahi.');hideAct();
  const S=api();
  for(const b of sc.beats){if(my!==st.run)return;await gate(my);
    const tgt=b.to==='end'?st.cands.length:typeof b.to==='string'?sc.idx[b.to]:(b.to==null?st.shown:b.to);
    const sp=b.say?speak(b.say):Promise.resolve();
    while(st.shown<tgt){const i=st.shown;await startForm(i,(b.slow?2800:(b.ms||620))/(st.speed||1));if(my!==st.run)return;await gate(my);}
    for(const op of(b.ops||[])){try{op(S);}catch(e){}await sleep(300);if(my!==st.run)return;}
    await sp;if(my!==st.run)return;await gate(my);await sleep(350);}
  if(my!==st.run)return;endScene(sc);}
function endScene(sc){st.askWait=true;const q=sc.ask||'Samajh aaya? Koi sawal ho to pucho.';const n=nextKey();
  const real=!sc.real&&sc.key&&window.__rxLearn&&window.__rxLearn.realKind&&window.__rxLearn.realKind(sc.key);
  speak(q+(n?' Ya bolo aage, to main agla topic dikhaungi.':'')+(real?' Chaho to isi ko real chart par bhi dikha sakti hu.':''));
  act([['Samajh aaya, aage','next',1],['Dobara dikhao','replay'],['Dheere dikhao','slow'],['Samajh nahi aaya','confuse'],...(real?[['Real chart par dikhao','real']]:[])]);}
const nextKey=()=>{if(st.mode!=='syl'||!st.syl)return null;return st.syl[st.pos+1]||null;};
function act(list){const a=$('#clsAct');a.innerHTML=list.map(([t,k,p])=>`<button data-a="${k}" class="${p?'pri':''}">${t}</button>`).join('');}
function hideAct(){const a=$('#clsAct');if(a)a.innerHTML='';}

/* ---------------- AI-made scenes for any topic (candles + drawing steps made by the teacher AI, animated here) ---------------- */
const num=v=>typeof v==='number'&&isFinite(v);
function fromSpec(sp,title){const cs=[],idx={};let p=num(+sp.start)&&+sp.start>0?+sp.start:100;
  for(const it of(sp.candles||[])){if(cs.length>=70)break;
    if(it&&it.to!=null&&num(+it.to)){const to=Math.max(1,+it.to),n=Math.max(1,Math.min(24,Math.round(+it.n||4))),step=(to-p)/n,sz=Math.max(.15,Math.abs(to-p)/n*.7);let prev=p;for(let j=1;j<=n&&cs.length<70;j++){const tg=j===n?to:p+step*j+(rnd()-.5)*Math.abs(step)*.9,o=prev,cl=tg,h=Math.max(o,cl)+.1+rnd()*sz*.6,l=Math.min(o,cl)-.1-rnd()*sz*.6;cs.push({o,h,l,c:cl});prev=cl;}p=to;}
    else if(it&&num(+it.o)&&num(+it.c)){const o=+it.o,cl=+it.c,h=Math.max(num(+it.h)?+it.h:0,o,cl),l=Math.min(num(+it.l)?+it.l:1e9,o,cl);cs.push({o,h,l,c:cl});p=cl;}
    else continue;
    if(it.tag)idx[String(it.tag).slice(0,12)]=cs.length-1;}
  if(cs.length<3)throw new Error('few candles');
  const ix=t=>t==null?null:(idx[t]!=null?idx[t]:(Number.isInteger(+t)&&+t>=0&&+t<cs.length?+t:null));
  const val=(at,v)=>{if(num(+v)&&v!==''&&v!==null)return +v;const c=cs[ix(at)];if(!c)return null;const m={high:'h',low:'l',open:'o',close:'c'}[v];return m?c[m]:c.c;};
  const COL=c=>['g','r','b','y','p'].includes(c)?c:'y',lb=s=>String(s==null?'':s).slice(0,34);
  const mk=o=>{if(!o||typeof o!=='object')return null;const a=ix(o.at),a2=ix(o.at2),col=COL(o.col),label=lb(o.label);
    switch(o.op){
      case'hline':{const v=val(o.at,o.p);return num(v)?S=>S.hline(v,col,label):null;}
      case'zone':return num(+o.lo)&&num(+o.hi)?S=>S.zone(Math.min(+o.lo,+o.hi),Math.max(+o.lo,+o.hi),col,label,a):null;
      case'mark':return a!=null?S=>S.mark(a,o.dir==='down'?'down':'up',label,col):null;
      case'dot':{const v=val(o.at,o.p);return a!=null&&num(v)?S=>S.dot(a,v,col,label):null;}
      case'tline':case'seg':{const v1=val(o.at,o.p),v2=val(o.at2,o.p2);if(a==null||a2==null||!num(v1)||!num(v2))return null;return o.op==='tline'?S=>S.tline(a,v1,a2,v2,col,label):S=>S.seg(a,v1,a2,v2,col,label);}
      case'box':{if(a==null)return null;const b2=a2==null?a:a2,sl=cs.slice(Math.min(a,b2),Math.max(a,b2)+1);const lo=num(+o.lo)?+o.lo:Math.min(...sl.map(x=>x.l)),hi=num(+o.hi)?+o.hi:Math.max(...sl.map(x=>x.h));return S=>S.box(Math.min(a,b2),Math.max(a,b2),lo,hi,col,label);}
      case'text':{const v=val(o.at,o.p);return a!=null&&num(v)?S=>S.text(a,v,label,col):null;}
      case'hl':return a!=null&&a2!=null?S=>S.hl(Math.min(a,a2),Math.max(a,a2),col,label):null;
      case'fib':{const v1=val(o.at,o.p),v2=val(o.at2,o.p2);return a!=null&&a2!=null&&num(v1)&&num(v2)?S=>S.fib(a,v1,a2,v2):null;}
      case'ma':return S=>S.ma(Math.max(2,Math.min(60,Math.round(+o.n||20))),col==='y'?'b':col,label,!!o.ema);
      case'bb':return S=>S.bb();
      case'rsi':return cs.length>=20?S=>S.rsi():null;}
    return null;};
  const beats=[];let tot=0;
  for(const b of(sp.beats||[]).slice(0,10)){let to=b.to==='end'||b.to==null?'end':(ix(b.to)!=null?ix(b.to)+1:(num(+b.to)?Math.max(0,Math.min(cs.length,Math.round(+b.to))):'end'));
    const ops=[];for(const o of(b.ops||[]).slice(0,8)){if(tot>=16)break;const f=mk(o);if(f){ops.push(f);tot++;}}
    const say=String(b.say||'').replace(/[\u0000-\u001f]/g,' ').slice(0,420);if(!say&&!ops.length)continue;beats.push({to,say,ops});}
  if(!beats.length)throw new Error('no beats');
  beats[beats.length-1].to='end';
  return{title:String(sp.title||title||'Live lesson').slice(0,60),candles:cs,idx,beats,ask:String(sp.ask||'').slice(0,200)||'Samajh aaya? Koi sawal ho to pucho.',real:false,gen:true};}
const SCK='rxSc2:';
function cacheGet(t){try{const j=JSON.parse(localStorage.getItem(SCK+t.toLowerCase().trim())||'null');return j;}catch(e){return null;}}
function cacheSet(t,spec){try{const k=SCK+t.toLowerCase().trim();localStorage.setItem(k,JSON.stringify(spec));let ix=JSON.parse(localStorage.getItem('rxSc2idx')||'[]').filter(x=>x!==k);ix.push(k);while(ix.length>24)localStorage.removeItem(ix.shift());localStorage.setItem('rxSc2idx',JSON.stringify(ix));}catch(e){}}
const pre={};
async function getSpec(t){const c=cacheGet(t);if(c)return c;if(pre[t])return pre[t];const L=window.__rxLearn;if(!L||!L.sceneSpec)throw new Error('no teacher');const pr=L.sceneSpec(t).then(s=>{cacheSet(t,s);return s;});pre[t]=pr;pr.catch(()=>{delete pre[t];});return pr;}
function prefetch(){const n=nextKey();if(n&&!(n.key&&SC[n.key])&&!cacheGet(n.title)&&!pre[n.title])getSpec(n.title).catch(()=>{});}
async function genTopic(title,o){o=o||{};open();const my=++st.run;stopSpeak();hideAct();st.paused=false;st.scene={title,key:'gen:'+title,candles:[],idx:{},beats:[]};st.cands=[];st.shown=0;st.fc=null;st.anns=[];st.hi=null;st.lastTopic=title;st.strokes=[];paintD();
  $('#clsT').textContent=title;$('#clsB').textContent='Ruoxi is topic ka live chart taiyaar kar rahi hai…';
  if(!o.silent)speak('Ek second, main '+title+' ka live chart taiyaar karti hu.');else setCap('Live chart taiyaar ho raha hai…');
  let sc=null;try{sc=fromSpec(await getSpec(title),title);}catch(e){sc=null;}
  if(my!==st.run)return;
  if(!sc){stopSpeak();const L=window.__rxLearn;await speak('Abhi is topic ka live chart nahi ban paya. Main isse shabdon me samjhati hu.');let r=null;try{r=await L.ask('Mujhe '+title+' sikhao',null);}catch(e){}if(my!==st.run)return;await speak(r&&r.say?r.say:'Thodi der baad dobara try karo, main phir se live chart banaungi.');if(my!==st.run)return;act([['Dobara koshish karo','retry:'+title],...(nextKey()?[['Agla topic','next']]:[])]);return;}
  st.speed=1;runScene({...sc,key:'gen:'+title});prefetch();}
const itemKey=it=>it&&it.key&&SC[it.key]?it.key:null;
function playItem(it){if(!it)return;const k=itemKey(it);if(k){st.speed=1;st.lastTopic=k;st.strokes=[];paintD();open();runScene({...SC[k],key:k});prefetch();}else genTopic(it.title,{silent:true});}
function buildSyl(){const L=window.__rxLearn,items=[{title:SC.candle_anatomy.title,key:'candle_anatomy'}],used=new Set(['candle_anatomy']);
  if(L&&L.MODS)for(const m of L.MODS)for(const l of m.l){const b=l.board||l[1],ti=l.t||l[0];if(!ti||b==='candle_anatomy')continue;let key=null;if(b&&SC[b]&&!used.has(b)){key=b;used.add(b);}items.push({title:ti,key,mod:m.t});}
  else for(const k of SYLLABUS.slice(1))items.push({title:SC[k].title,key:k});
  return items;}
/* ---------------- controls ---------------- */
async function onClick(e){const b=e.target.closest('button,[data-c]');if(!b)return;const id=b.id;
  if(b.dataset.c){st.col=b.dataset.c;st.era=false;return;}
  if(id==='clsX')close();else if(id==='clsP'){st.paused=!st.paused;b.textContent=st.paused?'Play':'Pause';spPause(st.paused);}
  else if(id==='clsR')replay(1);else if(id==='clsTh'){st.theme=st.theme==='black'?'white':'black';root.classList.toggle('white',st.theme==='white');b.textContent=st.theme==='black'?'Light':'Dark';}
  else if(id==='clsDr'){st.draw=!st.draw;root.classList.toggle('dr',st.draw);b.classList.toggle('pri',st.draw);}
  else if(id==='clsU'){st.strokes.pop();paintD();}else if(id==='clsCl'){st.strokes=[];paintD();}else if(id==='clsEr'){st.era=!st.era;b.classList.toggle('pri',st.era);}else if(id==='clsSv')save();
  else if(id==='clsSend')input();else if(id==='clsMic')mic();
  else if(b.dataset.a)action(b.dataset.a);}
function save(){const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const x=c.getContext('2d');x.drawImage(cv,0,0);x.drawImage(dc,0,0);const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='ruoxi-class.png';a.click();}
function replay(sp){if(!st.scene)return;st.speed=sp||1;runScene(st.scene);}
async function action(k){if(k==='next'){try{const L=window.__rxLearn;if(L&&L.done&&st.scene&&st.scene.key)L.done(st.scene.key);}catch(e){}gotoNext();}else if(k==='replay')replay(1);else if(k==='slow')replay(.55);
  else if(k==='restart')study();else if(k==='confuse')confused();else if(k==='real'){const L=window.__rxLearn;if(L&&L.playReal)L.playReal(st.scene.key);}}
function gotoNext(){const n=nextKey();if(n){st.pos++;playItem(n);}else{stopSpeak();speak('Ye is sequence ka aakhri topic tha. Ab tum kuch bhi pooch sakte ho, ya koi topic bolo, jaise Fibonacci ya order block.');act([['Dobara shuru se','restart']]);}}


/* ---------------- motivation: a different Japanese / Chinese proverb + story every time ---------------- */
/* [script, roman, reading for the Hindi voice (Devanagari, approximate), language, meaning, lines (7-8)] */
const QT=[
['塵も積もれば山となる','Chiri mo tsumoreba yama to naru','चिरी मो त्सुमोरेबा यामा तो नारु','Japani','Chhoti chhoti cheezein judte judte pahaad ban jaati hain.',[
'Roz sirf ek percent behtar hone ki baat chhoti lagti hai.','Par ganit dekho. Roz ek percent behtar hote ho, to ek saal me lagbhag adtees guna behtar ho jaate ho.','Ye kahavat yahi sikhati hai.','Ek candle samajhna chhota kaam lagta hai.','Par roz ek candle, ek pattern, ek galti se seekh, ye sab judkar ek din tumhe bada trader banata hai.','Aaj ka din chhota lag sakta hai.','Magar jo roz thoda karta hai, wo ek din sabko peeche chhod deta hai.','Isliye ghabrao mat. Ek kadam aur, ek candle aur. Tum theek raste par ho.']],
['七転び八起き','Nana korobi, ya oki','नाना कोरोबी, या ओकी','Japani','Saat baar giro to aath baar utho.',[
'Japan me Daruma naam ki ek gudiya hoti hai, jiska neeche ka hissa gol aur bhaari hota hai.','Tum use kitni bhi baar dhakka do, wo gir kar phir seedhi khadi ho jaati hai.','Ye gudiya Bodhidharma naam ke Zen guru ki yaad se judi maani jaati hai.','Kaha jaata hai ki unhone bahut saalon tak dhairya se dhyaan lagaya.','Japan me log nayi shuruaat par Daruma kharidte hain, aur ek aankh me rang bharkar ek sankalp lete hain.','Jab sankalp poora ho jaata hai, tab doosri aankh bhi bhar di jaati hai.','Seekh ye hai ki girna haar nahi hai. Gir kar na uthna haar hai.','Aaj ek concept samajh nahi aaya, to koi baat nahi. Hum phir uthenge aur phir seekhenge.']],
['愚公移山','Yu Gong yi shan','यू गोंग यी शान','Chini','Yu Gong ne pahaad hataya.',[
'Ye China ki sabse mashhoor kahaniyon me se ek hai.','Yu Gong naam ke ek boodhe aadmi ka ghar do bade pahaadon ke peeche tha, aur raasta bahut lamba tha.','Usne apne bete aur pote ke saath milkar pahaad ki mitti tokariyon me bhar bharkar door pheknna shuru kiya.','Gaon ka ek samajhdaar aadmi hans pada aur bola, tum to boodhe ho, ye kaam kabhi poora nahi hoga.','Yu Gong ne shaanti se kaha, main nahi rahunga to mere bete rahenge, phir unke bete rahenge. Par pahaad to badhta nahi.','Kahani kehti hai ki uski lagan dekhkar devta bhi prabhavit hue, aur unhone pahaad hata diye.','Seekh ye hai ki bada kaam bhi roz ki chhoti mehnat se poora hota hai.','Trading seekhna bhi ek pahaad hai, aur hum use tokri tokri hataenge.']],
['失敗は成功のもと','Shippai wa seiko no moto','शिप्पाई वा सेइको नो मोतो','Japani','Galti hi safalta ki jad hai.',[
'Kaha jaata hai ki Thomas Edison ne bijli ka bulb banane me hazaaron koshishein kin.','Ek patrakaar ne unse poochha, kya aapko itni baar fail hone par bura nahi laga.','Edison ne kaha, maine fail nahi kiya, maine hazaar tareeke seekhe jo kaam nahi karte.','Sachchai ye hai ki alag alag kitabon me ginti alag milti hai, par seekh wahi rehti hai.','Har galat koshish ek raasta band karti hai aur sahi raasta saaf karti hai.','Trading me bhi galti se seekhne wala hi aage badhta hai.','Isliye jab kuch samajh na aaye, to ise haar mat maano.','Ye bas wo ek tareeka hai jo abhi kaam nahi kiya, aur hum doosra tareeka dekhte hain.']],
['千里の道も一歩から','Senri no michi mo ippo kara','सेन्री नो मिची मो इप्पो कारा','Japani','Hazaar meel ka safar bhi ek kadam se shuru hota hai.',[
'Ye soch China ke daarshanik Laozi se aayi, aur Japan me bhi bahut maani jaati hai.','Jab koi bahut bada lakshya dekhta hai, to pehle dar jaata hai.','Par safar kabhi poora ek saath nahi hota.','Wo ek ek kadam se hota hai.','Tumhara kadam aaj ye ek concept hai.','Ise samajh lo, phir agla, phir agla.','Kuch hi dinon me tum peeche mudkar dekhoge ki kitna aage aa gaye.']],
['継続は力なり','Keizoku wa chikara nari','केइज़ोकु वा चिकारा नारी','Japani','Lagatar karte rehna hi sabse badi taakat hai.',[
'Japan me ye kahavat bachche bachche ko sikhayi jaati hai.','Talent shuru me kaam aata hai, par aage ki daud lagatar abhyas jeet-ta hai.','Jo roz thoda padhta hai, wo hafte me bahut aage nikal jaata hai.','Trading me bhi wahi jeet-ta hai jo bina ruke seekhta hai.','Roz chhota abhyas, roz chhota review.','Aaj thoda dheere ho to chalega, par rukna nahi hai.','Tum roz aate rahoge to main roz sikhati rahungi.']],
['水滴石穿','Shui di shi chuan','शुइ दी शी छुआन','Chini','Paani ki boondein patthar me chhed kar deti hain.',[
'Ye Chini kahavat bahut purani hai.','Ek boond paani ka koi asar nahi dikhta.','Par wahi boond saalon tak ek hi jagah girti rahe, to kathor patthar me bhi chhed kar deti hai.','Boond me taakat nahi hoti, uska lagatar girna taakat hai.','Mushkil topic bhi isi tarah dheere dheere khulta hai.','Aaj tumne ek boond daali, kal doosri daalenge.','Ek din ye patthar bhi tumhare liye raasta ban jayega.']],
['初心忘るべからず','Shoshin wasuru bekarazu','शोशिन वासुरु बेकारज़ु','Japani','Shuruaat ka jazba kabhi mat bhoolo.',[
'Ye baat Zeami Motokiyo naam ke Japani natak kalakar se jodi jaati hai.','Iska matlab hai ki shuruaat ka seekhne wala dil hamesha saath rakho.','Shuru me hum har cheez par sawal poochte hain, aur wahi sawal hamein tez seekhate hain.','Jo khud ko sab kuch jaanne wala maan leta hai, wo seekhna band kar deta hai.','Isliye sawal poochne se kabhi mat sharmao.','Jitna aasan sawal, utna pakki neev.','Tum jo bhi puchhna chaho, main sabr se samjhaungi.']],
['千里之行，始于足下','Qian li zhi xing, shi yu zu xia','छ्येन ली ज़ी शिंग, शी यू ज़ू शिया','Chini','Hazaar meel ka safar pair ke neeche ke kadam se shuru hota hai.',[
'Ye Laozi ki mashhoor baat hai, jo Dao De Jing me milti hai.','Kisi bhi bade kaam ki shuruaat bahut chhoti hoti hai.','Aaj tum thak gaye ho, ya confuse ho, ye bhi us safar ka ek hissa hai.','Safar me rukna theek hai, par wapas lautna zaroori nahi.','Thoda saans lo, phir ek kadam.','Main yahi hoon, tumhare saath chalungi.','Chalo, ek baar aur dekhte hain, is baar aur dheere.']]];
let qi=-1;try{qi=parseInt(localStorage.getItem('rxQI')||'-1',10);}catch(e){}
function nextQuote(){qi=(qi+1)%QT.length;try{localStorage.setItem('rxQI',String(qi));}catch(e){}return QT[qi];}
async function motivate(){const q=nextQuote();
  await speak(q[0]+'\n'+q[1],q[2]);await sleep(500);
  await speak('Ye '+q[3]+' kahavat hai. Iska matlab: '+q[4]);await sleep(400);
  await speakLines(q[5]);}
async function confused(){const L=window.__rxLearn;st.paused=false;const my=++st.run;stopSpeak();hideAct();try{await motivate();}catch(e){}if(my!==st.run)return;if(L&&L.explainAgain){setCap('Ruoxi simple tarike se soch rahi hai…');const t=await L.explainAgain(st.scene);if(my!==st.run)return;await speak(t);}if(my!==st.run)return;replay(.55);}
function input(){const i=$('#clsIn'),t=(i.value||'').trim();if(!t)return;i.value='';handleInput(t);}
async function handleInput(t){const lo=t.toLowerCase();
  if(/((samajh|samjh|samaj) (nahi|nhi)|(nahi|nhi) (samjha|samjhi|samajh)|समझ (में )?नहीं|not clear|confus|i don'?t understand)/i.test(t)){confused();return;}
  if(/^(aage|next|agla|chalo|haan|ha|yes|ok|theek|samajh aa gaya|samajh aaya)\b/.test(lo)&&st.askWait){gotoNext();return;}
  if(/(dobara|replay|phir se|once more)/.test(lo)){replay(1);return;}if(/(dheere|slow)/.test(lo)){replay(.55);return;}
  if(/^(ruko|pause|stop$|ek minute)/.test(lo)){st.paused=true;$('#clsP').textContent='Play';spPause(true);return;}if(/^(chalo|resume|play|continue)/.test(lo)&&st.paused){st.paused=false;$('#clsP').textContent='Pause';spPause(false);return;}
  {const L0=window.__rxLearn;if(/((trading|market|stock|share market).{0,25}(study|padh|sikh|seekh|learn)|(study|padhai|padhna).{0,25}(trading|market))/i.test(t)){study();return;}
   if(/(sikhao|sikha do|sikhna|seekhna|samjhao|samjha do|dikhao|padhao|teach|show me|explain|shuru|start|kya hota|kya hoti|kya hai|what is|what are|batao|bata do|सिखाओ|समझाओ|दिखाओ|बताओ|क्या है|क्या होता|क्या होती)/i.test(t)&&!/\b(isko|ise|iska|isme|yahi|yahin|is candle|is chart|is scene|yeh wala|ye wala)\b/i.test(t)&&L0&&L0.topicOf){const tp=L0.topicOf(t);if(tp){if(tp.key&&SC[tp.key]){st.mode='one';play(tp.key);}else playTopic(tp.title);return;}}}
  stopSpeak();const wasPaused=st.paused;st.paused=true;hideAct();setCap('Ruoxi soch rahi hai…');
  const L=window.__rxLearn;let ans='Abhi teacher AI se baat nahi ho pa rahi.';let board=null;try{if(L&&L.ask){const r=await L.ask(t,st.scene);ans=r.say;board=r.board;}}catch(e){ans='Teacher abhi busy hai, thodi der baad pucho.';}
  st.paused=wasPaused;await speak(ans);
  if(board&&board!==st.scene.key&&SC[board]){act([['Is topic ka live class dikhao','topic:'+board,1],['Wapas pichhla','replay']]);st.pendingTopic=board;}else act([['Pichhla dobara dikhao','replay'],['Aage chalo','next'],['Dheere dikhao','slow']]);}
function mic(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){setCap('Is browser me voice input nahi hai. Neeche type karke pucho.');return;}
  if(rec){try{rec.stop();}catch(e){}return;}stopSpeak();st.paused=true;$('#clsP').textContent='Play';const m=$('#clsMic');m.textContent='Sun rahi hu…';m.classList.add('pri');rec=new SR();rec.lang=(window.__rxLangPref||'hi-IN');rec.interimResults=false;rec.maxAlternatives=1;let got='';
  rec.onresult=e=>{got=(e.results[0]&&e.results[0][0]&&e.results[0][0].transcript)||'';};rec.onerror=()=>{};rec.onend=()=>{rec=null;m.textContent='Mic';m.classList.remove('pri');st.paused=false;$('#clsP').textContent='Pause';if(got){const fx=window.__rxAPI&&window.__rxAPI.fix?window.__rxAPI.fix(got):got;handleInput(fx);}};try{rec.start();}catch(e){rec=null;m.textContent='Mic';}}
/* act buttons that carry topic keys */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#clsAct [data-a^="topic:"],#clsAct [data-a^="retry:"]');if(b){const a=b.dataset.a;if(a.startsWith('retry:'))genTopic(a.slice(6));else{st.mode='one';play(a.slice(6));}}});
/* ---------------- public API ---------------- */
function open(){build();if(!st.open){try{const v=V();if(v&&v.state&&v.state()!=='off')v.close();}catch(e){}st.open=true;root.classList.add('on');root.classList.toggle('white',st.theme==='white');size();last=0;if(!raf)raf=requestAnimationFrame(render);}}
function close(){if(!root)return;st.run++;stopSpeak();st.open=false;root.classList.remove('on');cancelAnimationFrame(raf);raf=0;if(rec){try{rec.abort();}catch(e){}rec=null;}}
function play(key,o){o=o||{};const sc=SC[key];if(!sc)return false;open();if(!o.keep){st.mode=o.mode||'one';st.pos=Math.max(0,SYLLABUS.indexOf(key));}else{st.pos=Math.max(0,SYLLABUS.indexOf(key));}st.speed=1;st.lastTopic=key;st.strokes=[];paintD();runScene({...sc,key});return true;}
function playScene(sc){open();st.mode='one';st.speed=1;runScene(sc);}
function study(){st.mode='syl';st.syl=buildSyl();st.pos=0;open();st.strokes=[];paintD();const sc={...SC.candle_anatomy,key:'candle_anatomy'};const first={to:0,say:'Chalo, aaj hum trading ek ek step karke seekhte hain. Main tumhe live candles bana ke dikhaungi aur saath me samjhaungi. Tum beech me kabhi bhi kuch bhi pooch sakte ho, ya koi bhi topic bol sakte ho, jaise liquidity ya RSI. Sabse pehle dekhte hain ki ek candle kya hoti hai.'};runScene({...sc,beats:[first,...sc.beats]});prefetch();}
function playTopic(title){st.mode='one';genTopic(String(title).slice(0,200));}
window.__rxClass={play,playScene,study,playTopic,open,close,isOpen:()=>st.open,has:k=>!!SC[k],title:k=>SC[k]&&SC[k].title,topics:()=>Object.keys(SC),syllabus:SYLLABUS,state:st,ask:handleInput,speakCap:setCap};
})();
