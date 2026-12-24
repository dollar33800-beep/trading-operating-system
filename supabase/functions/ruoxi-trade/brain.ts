// @ts-nocheck
/* Indicator subset of the shared trading engine: only what Ruoxi needs to read trend state (no strategies, no orders). */
export const Brain=(()=>{
  const FEE=0.0005,SLIP=0.0002,KZ=[[7,10],[12,15]];
  const ema=(v,p)=>{const k=2/(p+1),o=new Array(v.length);let e=v[0];for(let i=0;i<v.length;i++){e=i?v[i]*k+e*(1-k):v[0];o[i]=e;}return o;};
  const sma=(v,p)=>{const o=new Array(v.length);let s=0;for(let i=0;i<v.length;i++){s+=v[i];if(i>=p)s-=v[i-p];o[i]=s/Math.min(i+1,p);}return o;};
  function rsi(c,p){const n=c.length,o=new Array(n).fill(50);if(n<=p)return o;let g=0,l=0;for(let i=1;i<=p;i++){const d=c[i]-c[i-1];d>0?g+=d:l-=d;}g/=p;l/=p;o[p]=l===0?100:100-100/(1+g/l);
    for(let i=p+1;i<n;i++){const d=c[i]-c[i-1];g=(g*(p-1)+(d>0?d:0))/p;l=(l*(p-1)+(d<0?-d:0))/p;o[i]=l===0?100:100-100/(1+g/l);}return o;}
  function atr(h,l,c,p){const n=c.length,o=new Array(n).fill(0),tr=[h[0]-l[0]];for(let i=1;i<n;i++)tr.push(Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1])));
    let a=0;for(let i=0;i<n;i++){if(i<p){a+=tr[i];o[i]=a/(i+1);}else{if(i===p)a=a/p;a=(a*(p-1)+tr[i])/p;o[i]=a;}}return o;}
  function adxCalc(h,l,c,p){const n=c.length,adx=new Array(n).fill(0),pdi=new Array(n).fill(0),mdi=new Array(n).fill(0),dx=new Array(n).fill(0);let t=0,pp=0,mm=0,av=0;
    for(let i=1;i<n;i++){const up=h[i]-h[i-1],dn=l[i-1]-l[i],pd=up>dn&&up>0?up:0,md=dn>up&&dn>0?dn:0,tr=Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));
      if(i<=p){t+=tr;pp+=pd;mm+=md;}else{t=t-t/p+tr;pp=pp-pp/p+pd;mm=mm-mm/p+md;}
      if(i>=p){const a=t?100*pp/t:0,b=t?100*mm/t:0;pdi[i]=a;mdi[i]=b;dx[i]=a+b?100*Math.abs(a-b)/(a+b):0;
        if(i===2*p-1){let s=0;for(let j=p;j<=2*p-1;j++)s+=dx[j];av=s/p;adx[i]=av;}else if(i>2*p-1){av=(av*(p-1)+dx[i])/p;adx[i]=av;}}}
    return{adx,pdi,mdi};}
  function bollinger(c,p,k){const n=c.length,u=[],m=[],d=[],w=[];for(let i=0;i<n;i++){const a=Math.max(0,i-p+1);let s=0;for(let j=a;j<=i;j++)s+=c[j];const mu=s/(i-a+1);let q=0;for(let j=a;j<=i;j++)q+=(c[j]-mu)**2;const sd=Math.sqrt(q/(i-a+1));m.push(mu);u.push(mu+k*sd);d.push(mu-k*sd);w.push(mu?2*k*sd/mu:0);}return{u,m,d,w};}
  const pct=(a,i,w)=>{let n=0,k=0;for(let j=Math.max(0,i-w+1);j<=i;j++){n++;if(a[j]<=a[i])k++;}return n?k/n:.5;};
  const hi=(a,i,n)=>{let m=-Infinity;for(let j=Math.max(0,i-n);j<i;j++)if(a[j]>m)m=a[j];return m;};
  const lo=(a,i,n)=>{let m=Infinity;for(let j=Math.max(0,i-n);j<i;j++)if(a[j]<m)m=a[j];return m;};
  function prepare(cd){const n=cd.length,P={n,t:cd.map(k=>k.t),o:cd.map(k=>k.o),h:cd.map(k=>k.h),l:cd.map(k=>k.l),c:cd.map(k=>k.c),v:cd.map(k=>k.v),tb:cd.map(k=>k.tb||0)};
    const c=P.c;P.e9=ema(c,9);P.e20=ema(c,20);P.e21=ema(c,21);P.e50=ema(c,50);P.e55=ema(c,55);P.e200=ema(c,200);P.s5=sma(c,5);P.s200=sma(c,200);
    P.rsi=rsi(c,14);P.rsi2=rsi(c,2);P.atr=atr(P.h,P.l,c,14);P.atrp=P.atr.map((a,i)=>a/(c[i]||1));
    const A=adxCalc(P.h,P.l,c,14);P.adx=A.adx;P.pdi=A.pdi;P.mdi=A.mdi;const B=bollinger(c,20,2);P.bbU=B.u;P.bbM=B.m;P.bbL=B.d;P.bbw=B.w;
    P.mh=(()=>{const e12=ema(c,12),e26=ema(c,26),mm=e12.map((x,i)=>x-e26[i]),sg=ema(mm,9);return mm.map((x,i)=>x-sg[i]);})();
    P.vs=sma(P.v,20);const K=3;P.K=K;P.swH=new Array(n).fill(false);P.swL=new Array(n).fill(false);
    for(let j=K;j<n-K;j++){let a=true,b=true;for(let q=1;q<=K;q++){if(P.h[j]<=P.h[j-q]||P.h[j]<P.h[j+q])a=false;if(P.l[j]>=P.l[j-q]||P.l[j]>P.l[j+q])b=false;}P.swH[j]=a;P.swL[j]=b;}
    return P;}
  function htfBiasArr(P){return P.c.map((c,i)=>P.e50[i]>P.e200[i]&&c>P.e50[i]?1:P.e50[i]<P.e200[i]&&c<P.e50[i]?-1:0);}
  return{prepare,htfBiasArr};
})();
