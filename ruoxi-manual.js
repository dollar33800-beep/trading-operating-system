/* RUOXI: control of the user's MANUAL paper account (Market terminal). Runs in the browser, because that account lives in this
   browser (and syncs to the cloud). Parsing/validation uses the same engine as the cloud Auto Trader (ruoxi-engine.js).
   Nothing is executed from a chat message alone: plan() only previews, run() is called only when the user taps Confirm.
   Trailing stop and the trend-watch rule for manual trades run inside the page, so they work while the page is open. */
(function(){
'use strict';
const B=()=>window.__tosManual;
const L=()=>{try{const b=B();return b?{rx:b.rx()}:null;}catch(e){return null;}};
const R=()=>window.RxTrade;
const ready=()=>{const l=L();return !!(l&&l.rx&&R()&&l.rx.mode()==='local');};
const fp=x=>R().fp(x),base=s=>String(s).replace('USDT','');
const sgn=n=>(n>=0?'+':'-')+Math.abs(n).toFixed(2);
const tag=p=>base(p.sym)+' '+(p.side>0?'LONG':'SHORT');
const pageS=()=>{try{const b=B();return b?{pf:b.pf()}:null;}catch(e){return null;}};
const MAXP=20;

/* build a bot-shaped state from the manual account so the shared engine can parse / validate / preview */
async function snapshot(withAtr,extra){
  const rx=L().rx,raw=rx.pos(),pf=(pageS()||{}).pf,px={};
  for(const s of R().SYMS){const v=rx.last(s);if(v>0)px[s]=v;}
  const atr={};
  if(withAtr){const need=new Set([...raw.map(p=>p.sym),...(extra||[])]);
    await Promise.all([...need].map(async s=>{try{atr[s]=await rx.atr(s);}catch(e){}}));}
  const pos=raw.map(p=>{const a=atr[p.sym]||0,sd=p.sl?Math.abs(p.entry-p.sl):a*1.5;
    return{id:p.id,sym:p.sym,side:p.side,qty:p.qty,qty0:p.qty,entry:p.entry,sl:p.sl||0,tp:p.tp||0,fee:p.fee||0,opened:p.opened,atr0:p.atr0||a,r0:sd,peak:p.peak||p.entry,
      trail:p.trail?{...p.trail}:null,guard:p.guard?{...p.guard}:null,manual:true,noPartial:true,risk:sd*p.qty,pnlAcc:0,feeAcc:0,sid:'manual',strategy:'Manual',trader:'You'};});
  const ST={mg:true,cash:pf?pf.cash:20000,realized:0,nid:1e9,evn:0,pos,trades:[],strat:{},stats:{n:0,w:0,gp:0,gl:0,pnl:0},rk:{sk:0,pause:0,today:0},px,cool:{},ev:[]};
  return{ST,px,atr};}

/* ---------- small local intents ---------- */
const FAQ=/((can|could|will) you|kya (tum|aap|ruoxi)|tum|aap|ruoxi).{0,40}\b(trade|trading|order|close|open)\b.{0,30}(kar (sak|pa|sakti|sakte|paogi|paoge|sakta)|\?|can|able)|\b(trade|order)s?\b.{0,25}\b(kar sakti|kar sakte|kar paogi|kar sakta|kar pati)\b|what can you (do|control)|tum kya kya kar/i;
const LIST=/(\b(show|list|dikha|dikhao|dikhana|batao|bata do|status)\b[^.?!]{0,30}\b(open )?(trades?|positions?)\b)|(\b(meri|mere|my)\b[^.?!]{0,25}\b(open )?(trades?|positions?)\b[^.?!]{0,25}\b(kya|kaisi|kaise|hai|status|dikha|batao|kitne)\b)|(\bopen (trades?|positions?)\b[^.?!]{0,25}\b(dikha|show|list|batao|kitne|kya)\b)|(\bkitne (trades?|positions?)\b)/i;
const MODIFY=/\b(close|exit|band|bund|kaat|sl|tp|stop|take|trail|trailing|watch|nazar|najar|monitor|breakeven|hold)\b/i;
const OPENW=/\b(open|khol|kholo|naya|new|enter|place|buy|sell|long|short|lagao|laga do|lagado)\b/i;
const NOUNOPEN=/\bopen\s+(trades?|positions?|orders?)\b|\bmy open\b|\bcurrent open\b/i;
const TRADEDO=/\btrade\b[^.?!]{0,20}\b(kar|karo|kardo|kar do|lagao|laga do|chalu|start)\b/i;

function capsText(){return '## ✅ Yes, I can manage your trades\nI work on your **manual account** in the Market section (simulated money). Say it in plain words, in English or Hinglish:\n'
 +'- **Open:** “BTC long open karo”, “open short ETH sl 1.5% tp 3%”, “SOL long 500 USDT”\n'
 +'- **Close:** “close my losing trades”, “BTC band karo”, “close all”\n'
 +'- **Stop loss / take profit:** “BTC sl 64000”, “ETH tp 3300”, “stop loss to breakeven”\n'
 +'- **Trailing stop:** “trailing stop 1.5 ATR on BTC”\n'
 +'- **Watch:** “nazar rakho, agar trend badle to close kar dena”\n'
 +'- **Check:** “should I hold or exit BTC?”\n\n'
 +'## ⚡ Plan first, then Confirm\nI show the exact numbers first. The trade runs only after you tap **Confirm**. For the AI Auto Trader account, add “auto trader” to your message.';}

function listText(){const rx=L().rx,raw=rx.pos(),pf=(pageS()||{}).pf;
  if(!raw.length)return '## 📭 No open manual trades\nYou have no open trades in the Market section right now. Say for example “BTC long open karo” and I will prepare one.';
  let t='## 📋 Your manual trades\n';
  if(pf)t+='Free cash **'+fp(pf.cash)+' USDT**'+(isFinite(pf.upl)?' · open P&L '+sgn(pf.upl)+' USDT':'')+'\n\n';
  for(const p of raw){const px=rx.last(p.sym)||p.entry,pl=(px-p.entry)*p.qty*p.side;
    t+='## '+(p.side>0?'🟢':'🔴')+' '+tag(p)+'\n'+'Entry '+fp(p.entry)+' · now '+fp(px)+' · P&L '+sgn(pl)+' USDT\n'
      +'SL '+(p.sl?fp(p.sl):'none')+' · TP '+(p.tp?fp(p.tp):'none')+(p.trail?' · trailing ON':'')+(p.guard&&p.guard.on?' · watching':'')+'\n';}
  return t;}

/* ---------- trade check (HOLD / REVIEW / EXIT CANDIDATE) ---------- */
async function review(ST,syms){
  const rx=L().rx;let ps=ST.pos;if(syms.length)ps=ps.filter(p=>syms.includes(p.sym));
  if(!ST.pos.length)return '## 📭 No open positions\nYou have no open manual trades to check.';
  if(!ps.length)return '## 📭 No '+syms.map(base).join(', ')+' position\nYou do not have an open trade on that coin.';
  let out='## 🧭 Trade check\n';
  for(const p of ps){let ts;try{ts=await rx.review(p.sym,p.side);}catch(e){out+='## ⚠️ '+tag(p)+'\nCould not read live candles right now. Try again in a moment.\n';continue;}
    const px=ST.px[p.sym]||p.entry,pl=(px-p.entry)*p.qty*p.side,rr=p.sl?pl/(Math.abs(p.entry-p.sl)*p.qty):null,v=R().verdict(ts);
    out+='\n## '+(p.side>0?'🟢':'🔴')+' '+tag(p)+'\nEntry '+fp(p.entry)+' · now '+fp(px)+' · P&L '+sgn(pl)+' USDT'+(rr!=null?' ('+(rr>=0?'+':'')+rr.toFixed(2)+'R)':'')+'\n'
      +'**Verdict: '+v+'** ('+ts.against+' of '+ts.total+' signals are against this trade)\n';
    if(ts.agrees.length)out+='## ✅ Confirmed (from live candles)\n'+ts.agrees.map(x=>'- '+x+' agrees with the trade').join('\n')+'\n';
    if(ts.why.length)out+='## ⚠️ Against the trade\n'+ts.why.map(x=>'- '+x+' is against it').join('\n')+'\n';
    out+='## 💭 Possible interpretation\n- '+(v==='HOLD'?'Most signals still support the trade.':v==='REVIEW'?'Conditions have started to shift; consider tightening the stop.':'The trend picture has turned against the trade; the original idea may no longer hold.')+' This is a rule-based reading, not a prediction.\n';}
  return out;}

/* ---------- plan (preview only) ---------- */
async function plan(text){
  if(!ready())return null;
  const t=String(text||'').slice(0,400);
  if(FAQ.test(t)&&!MODIFY.test(t.replace(/\b(close|open)\b(?= (a |the )?trade)/gi,'')))return{reply:capsText(),scope:'manual'};
  const syms=R().symbolsIn(t);
  /* open request without coin / direction: ask */
  if(!syms.length&&(OPENW.test(t)||TRADEDO.test(t))&&!NOUNOPEN.test(t)&&!/\b(close|exit|band|bund|kaat|sl|tp|stop|trail|watch|nazar|najar|hold)\b/i.test(t)&&!LIST.test(t)){
    return{reply:'## ❓ Which coin and direction?\nTell me the coin and whether to go **long (buy)** or **short (sell)**. For example: “BTC long”, “ETH short sl 1.5% tp 3%”, “SOL long 500 USDT”.',ask:{text:t},chips:['BTC long','BTC short','ETH long','ETH short','SOL long','BNB long'],scope:'manual'};}
  if(LIST.test(t)&&!MODIFY.test(t))return{reply:listText(),scope:'manual'};
  const q=await snapshot(false);
  const r=R().parseCommand(t,q.ST,q.px,false);
  if(!r.handled)return null;
  if(r.reply&&/No open positions/.test(r.reply))return{reply:r.reply,auto:true,scope:'manual'};   /* nothing open here: let the Auto Trader account try */
  if(r.reply)return{reply:r.reply,ask:/Which (trade|direction)|One coin/.test(r.reply)?{text:t}:null,scope:'manual'};
  if(r.review){const f=await snapshot(true,[]);return{reply:await review(f.ST,r.syms||[]),scope:'manual'};}
  if(!r.steps||!r.steps.length)return null;
  if(r.steps.some(s=>s.t==='kill'))return{reply:'## 🔒 Emergency stop\nThe emergency stop is an admin control for the AI Auto Trader. Your manual account is always under your own control.',scope:'manual'};
  const need=r.steps.filter(s=>s.t==='open').map(s=>s.sym);
  const f=await snapshot(true,need);
  const d=R().dryRun(f.ST,r.steps,f.px,Date.now(),{atr:f.atr,risk:.01,max:MAXP});
  const lines=d.lines.map(l=>(l.ok?'✅ ':'⚠️ ')+l.text);
  if(!d.any)return{reply:'## ⚠️ Cannot do this\n'+lines.join('\n')+'\n\nNothing was changed.',scope:'manual'};
  const flagsUsed=r.steps.some(s=>s.t==='trail'||s.t==='trail_new'||s.t==='guard'&&s.on);
  const reply='## ⚡ Plan: '+(r.title||'Trade update')+'\n'+lines.join('\n')+(d.bad?'\n\nSome parts above cannot be done; only the ✅ parts will run.':'')
    +(flagsUsed?'\n\nℹ️ Trailing stop and watch run inside this page, so keep it open. Stop loss and take profit are also checked when you come back.':'')
    +'\n\n**Nothing has happened yet.** Tap Confirm to run it on your manual account, or Cancel.';
  return{reply,plan:{steps:r.steps,expires_at:new Date(Date.now()+5*60000).toISOString()},scope:'manual'};}

/* ---------- run (only after the user taps Confirm) ---------- */
async function run(pl){
  if(!ready())return{ok:false,reply:'## ⚠️ Not available\nManual trading is not available in this mode.'};
  if(Date.now()>new Date(pl.expires_at).getTime())return{ok:false,reply:'## ⌛ Plan expired\nPlease ask me again so I can use fresh prices.'};
  const api=B().api,rx=L().rx,need=pl.steps.filter(s=>s.t==='open').map(s=>s.sym);
  const f=await snapshot(true,need),ST=f.ST,out=[],o={atr:f.atr,risk:.01,max:MAXP},opened={};
  const real=id=>rx.pos().find(p=>p.id===id);
  const mirror=async(ps,kind)=>{ /* copy sl/tp/trail/guard from the previewed positions to the real ones */
    for(const p of ps){const rp=real(p.id)||real(opened[p.sym]);if(!rp)continue;
      if((p.sl||0)!==(rp.sl||0)||(p.tp||0)!==(rp.tp||0)){try{await api('/api/position/'+rp.id,{method:'PATCH',body:JSON.stringify({sl:p.sl||0,tp:p.tp||0})});}catch(e){out.push({ok:false,text:tag(p)+': '+(e.message||'could not update stop/target')});}}
      const fl={};if(JSON.stringify(p.trail||null)!==JSON.stringify(rp.trail||null)){fl.trail=p.trail||null;fl.peak=p.peak;fl.atr0=p.atr0;}
      if(JSON.stringify(p.guard||null)!==JSON.stringify(rp.guard||null))fl.guard=p.guard||null;
      if(Object.keys(fl).length)rx.flags(rp.id,fl);}};
  let changed=0;
  for(const st of pl.steps){
    try{
      if(st.t==='close'){for(const id of st.ids){const rp=real(id);if(!rp){out.push({ok:false,text:'That position is already closed.'});continue;}
          const r=await api('/api/position/'+id,{method:'DELETE'});changed++;
          out.push({ok:true,text:'Closed '+tag(rp)+' at '+fp(r.px)+': '+sgn(r.net)+' USDT (after fees)'});}continue;}
      if(st.t==='open'){const a=R().applyStep(ST,st,ST.px,Date.now(),o);if(!a.ok){a.lines.forEach(l=>out.push(l));continue;}
        const p=a.pos,qty=+p.qty.toPrecision(6);
        const r=await api('/api/order',{method:'POST',body:JSON.stringify({sym:p.sym,side:p.side>0?'BUY':'SELL',qty,sl:p.sl,tp:p.tp})});
        const ids=rx.pos().filter(x=>x.sym===p.sym).map(x=>x.id);opened[p.sym]=Math.max(...ids);changed++;
        rx.flags(opened[p.sym],{atr0:p.atr0,manual:true});
        out.push({ok:true,text:'Opened '+tag(p)+' at '+fp(r.order.px)+'  ·  SL '+fp(p.sl)+'  ·  TP '+fp(p.tp)+'  ·  qty '+qty+' (≈ '+fp(qty*r.order.px)+' USDT)'});continue;}
      if(st.t==='trail_new'){const pp=ST.pos.slice().reverse().find(x=>x.sym===st.sym&&x.id>=1e9);if(!pp||!opened[st.sym])continue;
        const a=R().applyStep(ST,{t:'trail',ids:[pp.id],pct:st.pct,atr:st.atr},ST.px,Date.now(),o);a.lines.forEach(l=>out.push(l));if(a.ok){await mirror([pp]);changed++;}continue;}
      /* sl / tp / trail / guard on existing positions */
      const a=R().applyStep(ST,st,ST.px,Date.now(),o);a.lines.forEach(l=>out.push(l));
      if(a.ok){await mirror(ST.pos.filter(p=>(st.ids||[]).includes(p.id)));changed++;}
    }catch(e){out.push({ok:false,text:(e&&e.message)||'Something went wrong with this step.'});}}
  try{window.dispatchEvent(new CustomEvent('rx-trade-done'));}catch(e){}
  try{B().refresh();}catch(e){}
  const reply=(changed?'## ✅ Done\n':'## ⚠️ Nothing changed\n')+out.map(l=>(l.ok?'✅ ':'⚠️ ')+l.text).join('\n')+(changed?'\n\nYou can see it in the Market section under Positions.':'');
  return{ok:true,changed,reply};}

window.__rxManual={ready,plan,run,list:listText,caps:capsText};
})();
