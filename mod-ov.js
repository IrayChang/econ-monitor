mount('tpl-ov');
(function () {
const DS = window.ALL_DATA, DSK = 'overview', M = [];
document.getElementById('ovdt').textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).replace(',', '');
const SEM = {bad:'230,103,103', good:'25,158,112', cool:'57,135,229'};
function semHeat(v,cap,kind,amax){ if(v==null) return 'transparent'; const x=Math.max(-1,Math.min(1,v/cap)), a=(Math.abs(x)*(amax||0.5)).toFixed(3);
  const c = kind==='price' ? (x>=0?SEM.bad:SEM.cool) : kind==='inverse' ? (x>=0?SEM.bad:SEM.good) : (x>=0?SEM.good:SEM.bad);
  return `rgba(${c},${a})`; }
/* Oct 2025 shutdown: BLS skipped the month, and 3M/6M/YoY measures that look back over it stay blank into early 2026 */
const isShut = (m0,m1) => m0<='2026-03' && m1>='2025-10';
/* runs of the x axis where no plotted series has data: interior gaps always; edge gaps only when the shutdown explains them
   (other edge gaps are just the start of history). mOf maps an x value to 'YYYY-MM' (defaults to the app's month axis M). */
function gapRuns(T,has,mOf){ mOf=mOf||(t=>M[t]); const out=[]; let i=0;
  while(i<T.length){ if(has(T[i])){ i++; continue; } let j=i; while(j+1<T.length&&!has(T[j+1])) j++;
    const edge=i===0||j===T.length-1, all=edge&&i===0&&j===T.length-1; if(!all&&(!edge||isShut(mOf(T[i]),mOf(T[j])))) out.push([i,j]); i=j+1; }
  return out; }
function gapSvg(runs,T,X,top,bot,mOf,pts){ if(!runs.length||T.length<2) return ''; const half=(X(1)-X(0))/2;   // pts: line chart (x at the first/last point is the plot edge)
  return runs.map(([i,j])=>{ const x0=pts?Math.max(X(0),X(i)-half):X(i)-half, x1=pts?Math.min(X(T.length-1),X(j)+half):X(j)+half, w=x1-x0, shut=isShut(mOf(T[i]),mOf(T[j]));
    const lab = shut ? (w>=52?'停擺缺值':'停擺') : (w>=40?'無資料':'');
    return `<g class="gap" pointer-events="none"><rect x="${x0.toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${(bot-top).toFixed(1)}" class="gapr"/>${lab?`<text x="${(x0+w/2).toFixed(1)}" y="${top+11}" text-anchor="middle" class="axis gapt">${lab}</text>`:''}</g>`; }).join(''); }
/* robust axis domain: values beyond the IQR fences are clipped to the edge so one outlier can't flatten the rest */
function clipDom(vals,k){ const v=vals.filter(x=>x!=null).slice().sort((a,b)=>a-b); if(v.length<5) return [Math.min(0,...v),Math.max(0,...v)];
  const q=p=>{ const i=(v.length-1)*p, f=Math.floor(i); return v[f]+(v[Math.min(f+1,v.length-1)]-v[f])*(i-f); }, q1=q(.25), q3=q(.75), iqr=Math.max(q3-q1,1e-6), lo=q1-(k||2)*iqr, hi=q3+(k||2)*iqr;
  const inn=v.filter(x=>x>=lo&&x<=hi); return [Math.min(0,...inn),Math.max(0,...inn)]; }
/* ---------- UI kit for the ISM / S&P PMI / GDP apps (namespaced: each app destructures what it needs) ---------- */
const UI = (()=>{
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  // periods are 'YYYY-MM' (monthly) or 'YYYY-Qn' (quarterly)
  const isQ = s => s.charAt(5)==='Q';
  const lab = s => isQ(s) ? `${s.slice(5)} ${s.slice(2,4)}` : `${MON[+s.slice(5,7)-1]} ${s.slice(2,4)}`;
  const zh = s => isQ(s) ? `${s.slice(0,4)} 年第 ${s.slice(6)} 季` : `${s.slice(0,4)} 年 ${+s.slice(5,7)} 月`;
  const zhS = s => isQ(s) ? `Q${s.slice(6)}` : `${+s.slice(5,7)} 月`;
  const monthOf = s => isQ(s) ? `${s.slice(0,4)}-${String(+s.slice(6)*3).padStart(2,'0')}` : s;
  const dzh = s => s ? `${+s.slice(5,7)}/${+s.slice(8,10)}` : '—';
  const fx = (v,d=2) => { if(v==null||isNaN(v)) return '—'; const r=+(+v).toFixed(d); return (r===0?0:r).toFixed(d); };
  const sg = (v,d=2) => v==null||isNaN(v) ? '—' : (v>0?'+':v<0?'−':'') + fx(Math.abs(v),d);
  const pc = (v,d=2) => v==null||isNaN(v) ? '—' : sg(v,d)+'%';
  const un = (a,n) => { const o=Array(n).fill(null); if(!a) return o; if(Array.isArray(a)) return a.slice(); a.v.forEach((v,i)=>o[a.o+i]=v); return o; };
  const last = a => { for(let t=a.length-1;t>=0;t--) if(a[t]!=null) return t; return -1; };
  const col = v => v==null ? 'var(--dim)' : v>0 ? 'var(--good)' : v<0 ? 'var(--bad)' : 'var(--muted)';
  // diffusion indexes: distance from 50, colored by what a high reading means for that index
  const dcol = (v,kind) => v==null ? 'var(--dim)' : Math.abs(v-50)<1e-9 ? 'var(--muted)' : (kind==='price'||kind==='inverse') ? (v>50?'var(--bad)':kind==='price'?'var(--cool)':'var(--good)') : (v>50?'var(--good)':'var(--bad)');

  /* tooltip */
  const tip = () => $('#tip');
  function tipBox(title, sub, rows, foot){ return `<div class="tt">${title}</div>${sub?`<div class="ts">${sub}</div>`:''}<dl class="tg">${rows.filter(Boolean).map(([k,v,c])=>`<dt>${k}</dt><dd${c?` style="color:${c}"`:''}>${v}</dd>`).join('')}</dl>${foot?`<div class="tf">${foot}</div>`:''}`; }
  function showTip(e,html){ const t=tip(); t.innerHTML=html; t.hidden=false; const r=t.getBoundingClientRect(); let x=e.clientX+14, y=e.clientY+14; if(x+r.width>innerWidth-8) x=e.clientX-r.width-14; if(y+r.height>innerHeight-8) y=Math.max(8,e.clientY-r.height-14); t.style.left=x+'px'; t.style.top=y+'px'; }
  const hideTip = () => { tip().hidden=true; };

  /* scales and axes */
  function niceStep(span,n){ const raw=span/n; const mag=Math.pow(10,Math.floor(Math.log10(raw))); return [1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=raw); }
  function scale(vals,n,zero){ let lo=Math.min(...vals), hi=Math.max(...vals); if(zero){ lo=Math.min(0,lo); hi=Math.max(0,hi); } if(hi-lo<1e-9){ hi+=0.5; lo-=0.5; } const st=niceStep(hi-lo,n||5); return {lo:Math.floor(lo/st-1e-9)*st, hi:Math.ceil(hi/st+1e-9)*st, st}; }
  const dec = st => Number.isInteger(st) ? 0 : (st*10)%1===0 ? 1 : 2;
  function yAxis(W,P,H,sc,unit,zeroAt){ const Y=v=>P.t+(sc.hi-v)/(sc.hi-sc.lo)*(H-P.t-P.b); let s='';
    for(let v=sc.lo; v<=sc.hi+1e-9; v+=sc.st){ const tv=+v.toFixed(6); s+=`<line x1="${P.l}" x2="${W-P.r}" y1="${Y(tv)}" y2="${Y(tv)}" class="${Math.abs(tv-(zeroAt||0))<1e-9?'zero':'gridl'}"/><text x="${P.l-6}" y="${Y(tv)+3}" text-anchor="end" class="axis">${tv.toFixed(dec(sc.st))}${unit||''}</text>`; } return {Y,s}; }
  function xLab(T,X,y,P0){ let s=''; const n=T.length, every=Math.ceil(n/6), step=n>1?(X(n-1)-X(0))/(n-1):0;
    T.forEach((p,i)=>{ if((i%every===0 && (n-1-i)*step>=64) || i===n-1) s+=`<text x="${X(i)}" y="${y}" text-anchor="${i===n-1&&n>1?'end':'middle'}" class="axis">${lab(p)}</text>`; }); return s; }
  const hovEl = (P,W,H) => `<line class="hov hovL" x1="0" x2="0" y1="${P.t}" y2="${H-P.b}" visibility="hidden"/><rect class="hovR" x="${P.l}" y="${P.t}" width="${W-P.l-P.r}" height="${H-P.t-P.b}" fill="transparent"/>`;
  function hover(svg,T,X,cb){ const r=svg.querySelector('.hovR'), ln=svg.querySelector('.hovL'), vb=svg.viewBox.baseVal;
    r.onmousemove=e=>{ const b=svg.getBoundingClientRect(), x=(e.clientX-b.left)/b.width*vb.width; let bi=0,bd=1e9; T.forEach((_,i)=>{ const d=Math.abs(X(i)-x); if(d<bd){bd=d;bi=i;} });
      ln.setAttribute('x1',X(bi)); ln.setAttribute('x2',X(bi)); ln.setAttribute('visibility','visible'); showTip(e,cb(bi)); };
    r.onmouseleave=()=>{ ln.setAttribute('visibility','hidden'); hideTip(); }; }

  /* line chart. o: {P (period labels), T (indexes), lines:[{n,a,c,w,dash}], W,H, unit, d (decimals), refs:[{v,c,lab}], zero, title, tipT(t), legend el} */
  function lineChart(el,o){
    refit(el,()=>lineChart(el,o));
    const W=fitW(el,o.W||680), H=o.H||270, P={l:46,r:14,t:14,b:30}, T=o.T, per=o.P;
    const vals=o.lines.flatMap(l=>T.map(t=>l.a[t]).filter(v=>v!=null)).concat((o.refs||[]).map(r=>r.v));
    if(!o.lines.some(l=>T.some(t=>l.a[t]!=null))){ el.innerHTML='<div class="empty">這個區間沒有資料。</div>'; if(o.legend) o.legend.innerHTML=''; return; }
    const sc=scale(vals,6,o.zero), {Y,s:g}=yAxis(W,P,H,sc,o.unit,o.zeroAt), X=i=>T.length===1?(P.l+W-P.r)/2:P.l+i/(T.length-1)*(W-P.l-P.r);
    let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title||'')}">`+g+xLab(T.map(t=>per[t]),X,H-P.b+16)
      +gapSvg(gapRuns(T,t=>o.lines.some(l=>l.a[t]!=null),t=>monthOf(per[t])),T,X,P.t,H-P.b,t=>monthOf(per[t]),1);
    (o.refs||[]).forEach(r=>{ s+=`<line x1="${P.l}" x2="${W-P.r}" y1="${Y(r.v)}" y2="${Y(r.v)}" stroke="${r.c||'var(--cmd)'}" stroke-dasharray="5 4" stroke-width="1.1"/>${r.lab?`<text x="${P.l+6}" y="${Y(r.v)-5}" class="axis" style="fill:${r.c||'var(--cmd)'}">${esc(r.lab)}</text>`:''}`; });
    o.lines.forEach(l=>{ let d='',pen=false; T.forEach((t,i)=>{ const v=l.a[t]; if(v==null){pen=false;return;} d+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1); pen=true; });
      s+=`<path d="${d}" fill="none" stroke="${l.c}" stroke-width="${l.w||2}" ${l.dash?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`;
      const li=[...T].reverse().find(t=>l.a[t]!=null); if(li!=null&&!l.dash) s+=`<circle cx="${X(T.indexOf(li))}" cy="${Y(l.a[li])}" r="3.2" fill="${l.c}" stroke="var(--panel)" stroke-width="1.2"/>`; });
    if(o.extra) s+=o.extra(X,Y,P,W,H);
    s+=hovEl(P,W,H)+'</svg>'; el.innerHTML=s;
    hover(el.querySelector('svg'),T,X,i=>{ const t=T[i]; return o.tipT ? o.tipT(t) : tipBox(zh(per[t]),o.title,o.lines.map(l=>[l.n,l.a[t]==null?'—':fx(l.a[t],o.d??2)+(o.unit||''),l.c])); });
    if(o.legend) o.legend.innerHTML=o.lines.map(l=>{ const lt=[...T].reverse().find(t=>l.a[t]!=null); return `<span><i style="display:inline-block;width:16px;border-top:2.5px ${l.dash?'dashed':'solid'} ${l.c}"></i>${esc(l.n)} <b style="font-family:var(--f-data);font-weight:500">${lt==null?'—':fx(l.a[lt],o.d??2)+(o.unit||'')}</b></span>`; }).join('')+(o.legExtra||'');
  }

  /* bar chart: stacked (signed) or grouped. o: {P,T,series:[{n,a,c}],stack,total:{n,a,c},W,H,unit,d,title,tipT,ghost:{i,v,c,lab}} */
  function barChart(el,o){
    refit(el,()=>barChart(el,o));
    const W=fitW(el,o.W||760), H=o.H||300, P={l:46,r:14,t:16,b:30}, T=o.T, per=o.P, S=o.series;
    const vals=[0]; T.forEach(t=>{ if(o.stack){ let p=0,n=0; S.forEach(x=>{ const v=x.a[t]; if(v>0)p+=v; else if(v<0)n+=v; }); vals.push(p,n); } else S.forEach(x=>{ if(x.a[t]!=null) vals.push(x.a[t]); }); if(o.total&&o.total.a[t]!=null) vals.push(o.total.a[t]); });
    if(o.ghost) vals.push(o.ghost.v);
    const sc=scale(vals,6,true), {Y,s:g}=yAxis(W,P,H,sc,o.unit), n=T.length+(o.ghost?1:0), slot=(W-P.l-P.r)/n, X=i=>P.l+slot*(i+0.5);
    const bw=o.stack?Math.max(2,Math.min(34,slot*0.66)):Math.max(1.5,Math.min(14,slot*0.8/S.length));
    let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title||'')}">`+g+xLab(T.map(t=>per[t]).concat(o.ghost?[o.ghost.p]:[]),X,H-P.b+16)
      +gapSvg(gapRuns(T,t=>S.some(x=>x.a[t]!=null)||(o.total&&o.total.a[t]!=null),t=>monthOf(per[t])),T,X,P.t,H-P.b,t=>monthOf(per[t]));
    const rect=(x,y0,y1,c,extra)=>`<rect x="${x.toFixed(1)}" y="${Math.min(Y(y0),Y(y1)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0.5,Math.abs(Y(y1)-Y(y0))).toFixed(1)}" fill="${c}" ${extra||''}/>`;
    T.forEach((t,i)=>{ if(o.stack){ let p=0,q=0; S.forEach(x=>{ const v=x.a[t]; if(v==null||v===0) return; if(v>0){ s+=rect(X(i)-bw/2,p,p+v,x.c,'stroke="var(--panel)" stroke-width=".6"'); p+=v; } else { s+=rect(X(i)-bw/2,q,q+v,x.c,'stroke="var(--panel)" stroke-width=".6"'); q+=v; } }); }
      else S.forEach((x,k)=>{ const v=x.a[t]; if(v==null) return; s+=rect(X(i)-bw*S.length/2+k*bw,0,v,x.c,'fill-opacity=".9"'); }); });
    if(o.total){ let d='',pen=false; T.forEach((t,i)=>{ const v=o.total.a[t]; if(v==null){pen=false;return;} d+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1); pen=true; s+=`<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="${o.total.c}" stroke="var(--panel)" stroke-width="1"/>`; });
      s+=`<path d="${d}" fill="none" stroke="${o.total.c}" stroke-width="1.6" pointer-events="none"/>`; }
    if(o.ghost){ const gi=T.length, v=o.ghost.v; s+=`<rect x="${(X(gi)-bw/2).toFixed(1)}" y="${Math.min(Y(0),Y(v)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0.5,Math.abs(Y(v)-Y(0))).toFixed(1)}" fill="none" stroke="${o.ghost.c||'var(--fg)'}" stroke-dasharray="3 3"/><text x="${X(gi)}" y="${Y(Math.max(0,v))-6}" text-anchor="middle" class="axis" style="fill:var(--fg)">${esc(o.ghost.lab)}</text>`; }
    s+=hovEl(P,W,H)+'</svg>'; el.innerHTML=s;
    const T2=o.ghost?T.concat([null]):T;
    hover(el.querySelector('svg'),T2,X,i=>{ const t=T2[i]; if(t==null) return o.ghost.tip; return o.tipT ? o.tipT(t) : tipBox(zh(per[t]),o.title,S.map(x=>[x.n,x.a[t]==null?'—':sg(x.a[t],o.d??2)+(o.unit||''),x.c]).concat(o.total?[[o.total.n,o.total.a[t]==null?'—':sg(o.total.a[t],o.d??2)+(o.unit||''),o.total.c]]:[])); });
  }

  /* headline tile; k makes it a button that jumps to a chart */
  const key = (lab,zhn,big,color,rows,foot,k) => `<${k?'button type="button" data-k="'+k+'"':'div style="cursor:default"'} class="key"><span class="kn">${lab}<span>${zhn}</span></span><span class="kv" style="color:${color||'var(--fg)'}">${big}</span><span class="kr">${rows.filter(Boolean).map(r=>`<span>${r}</span>`).join('')}</span><span class="kl">${foot||'&nbsp;'}</span></${k?'button':'div'}>`;
  /* range buttons in the shared toolbar; state[k] holds the label, stored per dataset */
  function rangeBar(R,state,k,store,onChange){ $('#rng').innerHTML=R.map(([r])=>`<button type="button" data-r="${r}" aria-pressed="${state[k]===r}">${r}</button>`).join('');
    $('#rng').querySelectorAll('button').forEach(b=>b.onclick=()=>{ state[k]=b.dataset.r; try{ localStorage.setItem(store,state[k]); }catch(e){} onChange(); }); }
  function initRange(R,state,k,store){ try{ const r=localStorage.getItem(store); if(R.some(x=>x[0]===r)) state[k]=r; }catch(e){} }
  const segBind = (sel,state,k,fn) => { const w=$(sel); const sync=()=>w.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===state[k])); w.querySelectorAll('button').forEach(b=>b.onclick=()=>{ state[k]=b.dataset.v; sync(); fn(); }); sync(); };
  // streak: consecutive periods ending at t on the same side of the threshold
  const streak = (a,t,th) => { if(a[t]==null) return 0; const up=a[t]>th; let n=0; for(let i=t;i>=0&&a[i]!=null&&(a[i]>th)===up&&a[i]!==th;i--) n++; return up?n:-n; };
  // "highest since": first earlier period at or above (or below) the value
  const since = (a,t,per,hi) => { const v=a[t]; if(v==null) return ''; for(let i=t-1;i>=0;i--) if(a[i]!=null&&(hi?a[i]>=v:a[i]<=v)) return t-i>=3?`${hi?'最高':'最低'}自 ${zh(per[i])}`:''; return `${hi?'最高':'最低'}（資料起點以來）`; };
  return {$,esc,MON,isQ,lab,zh,zhS,monthOf,dzh,fx,sg,pc,un,last,col,dcol,tipBox,showTip,hideTip,niceStep,scale,yAxis,xLab,hovEl,hover,lineChart,barChart,key,rangeBar,initRange,segBind,streak,since};
})();

/* ---------- Overview app: trend-first dashboard across all datasets ---------- */
const {$,esc,zh,lab,dzh,fx,sg,un,last,tipBox,lineChart,rangeBar,initRange} = UI;
const META = DS[DSK].meta;
const TODAY = (()=>{ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();

/* ---------- common axes: months for monthly data, quarters for GDP ---------- */
const nextM = m => { let [y,mm]=m.split('-').map(Number); mm++; if(mm>12){ mm=1; y++; } return `${y}-${String(mm).padStart(2,'0')}`; };
const MO = (()=>{ const ends=Object.values(DS).filter(d=>d.hist&&d.hist.months&&d.hist.months.length).map(d=>d.hist.months.at(-1)).sort(); const o=[]; for(let m='2015-01'; m<=ends.at(-1); m=nextM(m)) o.push(m); return o; })();
const NM = MO.length, POS = new Map(MO.map((m,i)=>[m,i]));
const onMO = (months,arr) => { const o=Array(NM).fill(null); months.forEach((m,i)=>{ if(POS.has(m)&&arr[i]!=null) o[POS.get(m)]=arr[i]; }); return o; };
const ser = (ds,name,f) => { const d=DS[ds]; if(!d) return Array(NM).fill(null); const h=d.hist, s=h.series[name]; if(!s) return Array(NM).fill(null);
  const raw = f ? s[f] : (s.v && !Array.isArray(s.v) ? s.v : s); return onMO(h.months, un(raw,h.months.length)); };

/* ---------- transforms ---------- */
const yoyA = a => a.map((v,t)=>t>=12&&v!=null&&a[t-12]?(v/a[t-12]-1)*100:null);
const annA = (a,k) => a.map((v,t)=>t>=k&&v!=null&&a[t-k]?(Math.pow(v/a[t-k],12/k)-1)*100:null);
const ma = (a,k) => a.map((_,t)=>{ if(t<k-1) return null; let s=0; for(let i=t-k+1;i<=t;i++){ if(a[i]==null) return null; s+=a[i]; } return s/k; });
const diff = a => a.map((v,t)=>t>0&&v!=null&&a[t-1]!=null?v-a[t-1]:null);
const sub = (a,...bs) => a.map((v,t)=>v==null||bs.some(b=>b[t]==null)?null:bs.reduce((x,b)=>x-b[t],v));
// weekly claims → monthly average (weeks are labelled by their Saturday)
const claimsM = (()=>{ const p=DS.pulse; if(!p) return Array(NM).fill(null); const w=p.hist.weeks, a=un(p.hist.series.ICSA.v,w.length), acc={};
  w.forEach((d,i)=>{ if(a[i]==null) return; const m=d.slice(0,7); (acc[m]=acc[m]||[]).push(a[i]/1000); });
  return MO.map(m=>acc[m]&&acc[m].length>=3?acc[m].reduce((x,y)=>x+y,0)/acc[m].length:null); })();
// GDP is quarterly: own axis
const GQ = DS.gdp ? DS.gdp.hist.quarters : [], GS = k => DS.gdp ? un(DS.gdp.hist.series[k],GQ.length) : [];
const yoyQ = a => a.map((v,t)=>t>=4&&v!=null&&a[t-4]?(v/a[t-4]-1)*100:null);
const maQ = (a,k) => a.map((_,t)=>{ if(t<k-1) return null; let s=0; for(let i=t-k+1;i<=t;i++){ if(a[i]==null) return null; s+=a[i]; } return s/k; });

/* ---------- indicator table: the single rule set for direction, color and thresholds ----------
   fast = single-period reading (thin line); trend = smoothed line the page judges; good: +1 higher is better, -1 higher is worse;
   thr = minimum 6-month (GDP: 2-quarter) change in the trend line to call it rising/falling */
const CTRL = DS.retail ? (()=>{ const r=DS.retail.hist, g=k=>onMO(r.months,un(r.series[k].v,r.months.length)); return sub(g('RSXFS'),g('RSMVPD'),g('RSGASS'),g('RSBMGESD')); })() : Array(NM).fill(null);
const ismS = k => ser('ism',k), spg = k => ser('spgi',k);
// the next S&P Global release is the final reading when the flash month runs ahead of the final month, else the next flash
// (observation 0045: the Calendar called the 12/16 flash 終值 beside 初值 under 接下來看什麼)
const SPM = DS.spgi&&DS.spgi.meta||{}, SPFIN = !!(SPM.flash&&SPM.release&&SPM.flash>SPM.release), SPLAB = SPFIN?'終值':'初值';
const best = k => spg(k+':final').map((v,t)=>v??spg(k+':flash')[t]);
const NFPL = ser('nfp','CES0000000001'), NFPD = diff(NFPL);
const CPIC = ser('cpi','All items less food and energy','sa'), CPICn = ser('cpi','All items less food and energy','nsa');
const SHL = ser('cpi','Shelter','sa'), SHLn = ser('cpi','Shelter','nsa');
const PCEC = ser('pce','PCE excluding food and energy','sa');
const PPIC = ser('ppi','Final demand less foods, energy, and trade services','sa'), PPICn = ser('ppi','Final demand less foods, energy, and trade services','nsa');
const AHE = ser('nfp','CES0500000003'), UR = ser('nfp','UNRATE'), EPOP = ser('nfp','LNS12300060');
const ismCons = k => { const a=ismS(k+':cons'), v=ismS(k===`m`?'m:Manufacturing PMI':'s:Services PMI'); const t=last(v); return a[t]!=null?v[t]-a[t]:null; };
const spCons = () => { const a=spg('cmp:flash'), f=spg('cmp:flashFc'), t=last(a); return a[t]!=null&&f[t]!=null?a[t]-f[t]:null; };
const gdpCons = () => { const v=(DS.gdp&&DS.gdp.hist.vint[GQ[last(GS('gdp'))]])||[]; const x=v.slice().sort((a,b)=>a.d<b.d?-1:1).at(-1); return x&&x.f!=null?x.v-x.f:null; };

const GROUPS = [
  ['act','經濟活動','Activity'],['ms','製造／服務業','Manufacturing & services'],['ds','需求與供給','Demand & supply'],['inf','通膨','Inflation'],['emp','就業','Employment']];
const IND = [
  {g:'act',id:'gdp',n:'實質 GDP',src:'gdp',q:1,fast:GS('gdp'),trend:yoyQ(GS('rgdp')),fl:'季增年率',tl:'年增',u:'%',d:2,good:1,thr:0.5,ref:2,refl:'潛在約 2%',cons:gdpCons},
  {g:'act',id:'core',n:'核心 GDP（民間最終銷售）',src:'gdp',q:1,fast:GS('fspdp'),trend:maQ(GS('fspdp'),4),fl:'季增年率',tl:'4 季平均',u:'%',d:2,good:1,thr:0.5},
  {g:'act',id:'ctrl',n:'零售控制組（名目）',src:'retail',fast:annA(CTRL,3),trend:yoyA(CTRL),fl:'3M 年化',tl:'年增',u:'%',d:2,good:1,thr:1},
  {g:'ms',id:'ism_m',n:'ISM 製造業',src:'ism',fast:ismS('m:Manufacturing PMI'),trend:ma(ismS('m:Manufacturing PMI'),6),fl:'當月',tl:'6M 平均',u:'',d:2,good:1,thr:1,ref:50,refl:'50',cons:()=>ismCons('m')},
  {g:'ms',id:'ism_s',n:'ISM 服務業',src:'ism',fast:ismS('s:Services PMI'),trend:ma(ismS('s:Services PMI'),6),fl:'當月',tl:'6M 平均',u:'',d:2,good:1,thr:1,ref:50,refl:'50',cons:()=>ismCons('s')},
  {g:'ms',id:'sp_c',n:'S&P 綜合 PMI',src:'spgi',fast:best('cmp'),trend:ma(best('cmp'),6),fl:'當月（含初值）',tl:'6M 平均',u:'',d:2,good:1,thr:1,ref:50,refl:'50',cons:spCons},
  {g:'ds',id:'no_m',n:'需求：製造業新訂單',src:'ism',fast:ismS('m:New Orders'),trend:ma(ismS('m:New Orders'),6),fl:'當月',tl:'6M 平均',u:'',d:2,good:1,thr:1,ref:50,refl:'50'},
  {g:'ds',id:'no_s',n:'需求：服務業新訂單',src:'ism',fast:ismS('s:New Orders'),trend:ma(ismS('s:New Orders'),6),fl:'當月',tl:'6M 平均',u:'',d:2,good:1,thr:1,ref:50,refl:'50'},
  {g:'ds',id:'sd_m',n:'供給：供應商交貨（高＝變慢）',src:'ism',fast:ismS('m:Supplier Deliveries'),trend:ma(ismS('m:Supplier Deliveries'),6),fl:'當月',tl:'6M 平均',u:'',d:2,good:-1,thr:1,ref:50,refl:'50'},
  {g:'ds',id:'pr_m',n:'供給：製造業物價',src:'ism',fast:ismS('m:Prices'),trend:ma(ismS('m:Prices'),6),fl:'當月',tl:'6M 平均',u:'',d:2,good:-1,thr:1,ref:60,refl:'60 壓力偏高'},
  {g:'inf',id:'pce',n:'核心 PCE',src:'pce',fast:annA(PCEC,3),trend:yoyA(PCEC),fl:'3M 年化',tl:'年增',u:'%',d:2,good:-1,thr:0.2,ref:2,refl:'目標 2%',target:2},
  {g:'inf',id:'cpi',n:'核心 CPI',src:'cpi',fast:annA(CPIC,3),trend:yoyA(CPICn),fl:'3M 年化',tl:'年增',u:'%',d:2,good:-1,thr:0.2,ref:2,refl:'2%'},
  {g:'inf',id:'shl',n:'CPI 住房',src:'cpi',fast:annA(SHL,3),trend:yoyA(SHLn),fl:'3M 年化',tl:'年增',u:'%',d:2,good:-1,thr:0.2},
  {g:'inf',id:'ppi',n:'核心 PPI（不含食品能源貿易）',src:'ppi',fast:annA(PPIC,3),trend:yoyA(PPICn),fl:'3M 年化',tl:'年增',u:'%',d:2,good:-1,thr:0.2},
  {g:'emp',id:'ur',n:'失業率',src:'nfp',fast:UR,trend:ma(UR,3),fl:'當月',tl:'3M 平均',u:'%',d:2,good:-1,thr:0.2},
  {g:'emp',id:'nfp',n:'非農就業變動',src:'nfp',fast:NFPD,trend:ma(NFPD,6),fl:'當月',tl:'6M 平均',u:'k',d:0,good:1,thr:25,ref:0},
  {g:'emp',id:'icl',n:'初領失業金（月均）',src:'pulse',fast:claimsM,trend:ma(claimsM,6),fl:'月均',tl:'6M 平均',u:'k',d:0,good:-1,thr:10},
  {g:'emp',id:'ahe',n:'平均時薪年增',src:'nfp',fast:annA(AHE,3),trend:yoyA(AHE),fl:'3M 年化',tl:'年增',u:'%',d:2,good:0,thr:0.2},
  {g:'emp',id:'epop',n:'壯年就業人口比',src:'nfp',fast:EPOP,trend:ma(EPOP,3),fl:'當月',tl:'3M 平均',u:'%',d:2,good:1,thr:0.2},
];
const PER = ind => ind.q ? GQ : MO;

/* ---------- trend reading ---------- */
function read(ind){
  const tt=last(ind.trend), tf=last(ind.fast), lag=ind.q?2:6, P=PER(ind);
  let t0=tt-lag; while(t0>0&&ind.trend[t0]==null) t0--;
  const d=tt>=0&&t0>=0&&ind.trend[t0]!=null?ind.trend[tt]-ind.trend[t0]:null;
  const dir=d==null?null:Math.abs(d)<ind.thr?0:Math.sign(d);
  const gap=tf>=0&&tt>=0&&tf===tt?ind.fast[tf]-ind.trend[tt]:null;   // single period vs trend line, same period only
  const turn=gap==null?null:Math.abs(gap)<ind.thr?0:Math.sign(gap);
  return {tt,tf,d,dir,gap,turn,per:P[tf],perT:P[tt]};
}
// colour of a move: up on an indicator where higher is worse is red; wages (good 0) are neutral
const mc = (ind,sgn) => !sgn||!ind.good ? 'var(--muted)' : sgn*ind.good>0 ? 'var(--good)' : 'var(--bad)';
const val = (ind,v) => v==null ? '—' : (ind.u==='k'&&ind.id==='nfp' ? sg(v,0) : fx(v,ind.d))+(ind.u||'');
const dirLab = r => r.dir==null ? '—' : r.dir>0 ? '▲ 上升' : r.dir<0 ? '▼ 下降' : '■ 持平';
const turnLab = r => r.turn==null ? '—' : r.turn>0 ? '高於趨勢' : r.turn<0 ? '低於趨勢' : '貼近趨勢';

/* ---------- release calendar (dates from each dataset; CPI/PCE/PPI from BLS/BEA schedules) ---------- */
function calendar(){
  const g=(k,f)=>DS[k]&&DS[k].meta?f(DS[k].meta):null, items=[];
  const add=(d,n,src,ref,extra)=>{ if(d) items.push({d,n,src,ref,extra}); };
  add(g('gdp',m=>m.next.date),`GDP ${lab(DS.gdp.meta.next.q)} 初估`,'gdp',DS.gdp&&DS.gdp.meta.next.q,`預期 ${fx(DS.gdp.meta.next.cons)}% · GDPNow ${fx(DS.gdp.meta.nowcast.v)}%`);
  (META.cal||[]).forEach(c=>add(c.d,c.n,c.src,c.ref,c.note));
  add(g('ism',m=>m.next.m),'ISM 製造業','ism',null); add(g('ism',m=>m.next.s),'ISM 服務業','ism',null);
  add(g('spgi',m=>m.next.mfg),`S&P 製造業 PMI ${SPLAB}`,'spgi',null); add(g('spgi',m=>m.next.svc),`S&P 服務業／綜合 PMI ${SPLAB}`,'spgi',null);
  add(g('pulse',m=>m.adp_next&&m.adp_next[0]),'ADP 民間就業','pulse',null);
  add(g('nfp',m=>m.next),'非農就業報告','nfp',null); add(g('retail',m=>m.next),'零售銷售','retail',null);
  // weekly claims: every Thursday
  const d=new Date(TODAY+'T12:00:00'); d.setDate(d.getDate()+((4-d.getDay()+7)%7));
  for(let i=0;i<3;i++){ const s=d.toISOString().slice(0,10); add(s,'初領失業金','pulse',null); d.setDate(d.getDate()+7); }
  return items.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
}
// next release for an indicator; ISM services and the S&P composite come out later than the manufacturing reports
const nextOf=(cal,ind)=>{ const later=['ism_s','no_s','sp_c'].includes(ind.id); return cal.find(x=>x.src===ind.src&&x.d>=TODAY&&(!later||x.n.includes('服務業'))); };
function renderCal(){
  const it=calendar(), lim=new Date(TODAY+'T12:00:00'); lim.setDate(lim.getDate()+28); const end=lim.toISOString().slice(0,10);
  const rows=it.filter(x=>x.d<=end&&(x.d>=TODAY||(x.ref&&!have(x.src,x.ref))));
  let h=`<table><thead><tr><th>日期</th><th>公布</th><th>備註</th></tr></thead><tbody>`;
  rows.forEach(x=>{ const past=x.d<TODAY; h+=`<tr data-src="${x.src}" style="cursor:pointer"><td class="nm">${dzh(x.d)}${x.d===TODAY?' <span class="tag" style="background:var(--cmd);color:var(--amber-ink);padding:0 4px">今天</span>':''}</td><td class="nm">${esc(x.n)}</td><td class="nm" style="color:${past?'var(--cmd)':'var(--muted)'}">${past?'已公布，頁面待更新':esc(x.extra||'')}</td></tr>`; });
  $('#ocTbl').innerHTML=h+'</tbody></table>';
  $('#ocHint').textContent=`未來 4 週 · 今天 ${TODAY}`;
  $('#ocTbl').querySelectorAll('tr[data-src]').forEach(r=>r.onclick=()=>{ location.hash=r.dataset.src; });
}
// has the page already got this reference period? (quarters for GDP, months otherwise)
function have(src,ref){ const d=DS[src]; if(!d) return false; const per=d.hist.quarters||d.hist.months; return per.includes(ref) && (src!=='gdp' || un(d.hist.series.gdp,per.length)[per.indexOf(ref)]!=null); }

/* ---------- dashboard table ---------- */
function spark(ind){ const P=PER(ind), tt=last(ind.trend); if(tt<0) return ''; const n=ind.q?12:24, s=Math.max(0,tt-n+1), a=ind.trend.slice(s,tt+1), f=ind.fast.slice(s,tt+1);
  const vals=a.concat(f).filter(v=>v!=null); if(vals.length<2) return ''; let lo=Math.min(...vals), hi=Math.max(...vals); if(ind.ref!=null&&ind.ref>=lo-((hi-lo)*.3)&&ind.ref<=hi+((hi-lo)*.3)){ lo=Math.min(lo,ind.ref); hi=Math.max(hi,ind.ref); }
  const W=120,H=28,X=i=>2+i/(a.length-1)*(W-4),Y=v=>H-3-(v-lo)/((hi-lo)||1)*(H-6);
  const path=arr=>{ let d='',pen=false; arr.forEach((v,i)=>{ if(v==null){pen=false;return;} d+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1); pen=true; }); return d; };
  const r=read(ind);
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${ind.ref!=null&&ind.ref>=lo&&ind.ref<=hi?`<line x1="0" x2="${W}" y1="${Y(ind.ref)}" y2="${Y(ind.ref)}" stroke="var(--dim)" stroke-dasharray="2 2"/>`:''}<path d="${path(f)}" fill="none" stroke="var(--muted)" stroke-width="1" opacity=".55"/><path d="${path(a)}" fill="none" stroke="${mc(ind,r.dir)||'var(--fg)'}" stroke-width="2"/></svg>`; }
function renderTbl(){
  let h=`<thead><tr><th>指標</th><th>最新</th><th>期間</th><th>趨勢線</th><th>趨勢</th><th>變化</th><th>近期 vs 趨勢</th><th>與預期</th><th>基準</th><th>近 2 年</th><th>下次公布</th></tr></thead><tbody>`;
  const cal=calendar();
  GROUPS.forEach(([g,z,en])=>{ h+=`<tr class="hdr"><td class="nm" colspan="11"><span class="lab">${en} · ${z}</span></td></tr>`;
    IND.filter(i=>i.g===g).forEach(ind=>{ const r=read(ind), P=PER(ind), c=ind.cons?ind.cons():null, nx=nextOf(cal,ind);
      const tv=r.tt>=0?ind.trend[r.tt]:null;
      // heatmap (shared helpers in core.js): each value against the indicator's own pre-pandemic norm
      const tn=ind.good>0?'good':ind.good<0&&ind.g!=='inf'?'bad':'price', fv=ind.fast[r.tf];
      h+=`<tr data-src="${ind.src}" data-id="${ind.id}"><td class="nm">${esc(ind.n)}</td>${heatTd(`${val(ind,fv)} <span class="zh" style="font-size:10px;color:var(--dim)">${ind.fl}</span>`,heatZ(fv,heatStat(ind.fast,P,r.tf)),tn)}<td>${r.per?lab(r.per):'—'}</td>
        ${heatTd(`${val(ind,tv)} <span style="font-size:10px;color:var(--dim)">${ind.tl}</span>`,heatZ(tv,heatStat(ind.trend,P,r.tt)),tn)}<td style="color:${mc(ind,r.dir)}">${dirLab(r)}</td><td style="color:${mc(ind,r.dir)}">${r.d==null?'—':sg(r.d,ind.d)}</td>
        <td style="color:${mc(ind,r.turn)}">${turnLab(r)}</td><td style="color:${c==null?'var(--dim)':c>0?'var(--good)':c<0?'var(--bad)':'var(--muted)'}">${c==null?'—':sg(c,2)}</td>
        <td>${ind.target!=null&&tv!=null?`${sg(tv-ind.target,2)} vs ${ind.target}%`:ind.ref!=null?`${ind.ref}${ind.u==='%'?'%':''}`:'—'}</td><td>${spark(ind)}</td><td>${nx?dzh(nx.d):'—'}</td></tr>`; }); });
  $('#oTbl').innerHTML=h+'</tbody>';
  $('#oLg').innerHTML=heatLegend('good','「最新」與「趨勢線」欄位上色：綠＝對景氣有利、赭紅＝不利；通膨與時薪改用藍（低）與赭紅（高）。顏色深淺＝與該指標 2016–2019 年（疫情前）的平均相比，差距以平常的波動幅度衡量（約 2.5 倍時為滿色）。');
  $('#oTbl').querySelectorAll('tr[data-src]').forEach(r=>{ r.style.cursor='pointer'; r.onclick=()=>{ location.hash=r.dataset.src; }; });
}

/* ---------- small multiples ---------- */
const RANGES = [['1Y',12],['2Y',24],['3Y',36],['5Y',60],['MAX',null]];
const state = {range:'3Y'};   // Overview shows a fixed 3-year window
function idx(ind){ const k=RANGES.find(x=>x[0]===state.range)[1], tt=Math.max(last(ind.trend),last(ind.fast)), n=k==null?null:ind.q?Math.ceil(k/3):k;
  let s=n==null?0:Math.max(0,tt-n+1); if(n==null){ while(s<tt&&ind.trend[s]==null&&ind.fast[s]==null) s++; }
  const T=[]; for(let t=s;t<=tt;t++) T.push(t); return T; }
function renderGrid(){
  let h='';
  GROUPS.forEach(([g,z,en])=>{ h+=`<div class="ovg" id="ovg_${g}"><div class="ovgh">${en} <span>${z}</span></div><div class="ovgrid">`;
    IND.filter(i=>i.g===g).forEach(ind=>{ const r=read(ind); h+=`<div class="ovc" data-src="${ind.src}"><div class="ovch"><span class="ovn">${esc(ind.n)}</span><span class="ovd" style="color:${mc(ind,r.dir)}">${dirLab(r)}</span></div>
      <div class="ovcv"><b>${val(ind,ind.trend[r.tt])}</b><span>${ind.tl} · ${r.perT?lab(r.perT):''}</span><span>${ind.fl} ${val(ind,ind.fast[r.tf])}</span></div><div class="chartbox" id="ovc_${ind.id}"></div></div>`; });
    h+='</div></div>'; });
  $('#oGrid').innerHTML=h;
  IND.forEach(ind=>{ const el=$('#ovc_'+ind.id), r=read(ind);
    lineChart(el,{P:PER(ind),T:idx(ind),W:340,H:170,title:ind.n,d:ind.d,unit:ind.u==='%'?'%':'',zero:ind.ref===0,
      lines:[{n:ind.fl,a:ind.fast,c:'var(--muted)',w:1},{n:ind.tl,a:ind.trend,c:mc(ind,r.dir)==='var(--muted)'?'var(--fg)':mc(ind,r.dir),w:2.6}],
      refs:ind.ref!=null?[{v:ind.ref,c:'var(--cmd)',lab:ind.refl||''}]:[]}); });
  $('#oGrid').querySelectorAll('.ovch').forEach(x=>x.onclick=()=>{ location.hash=x.parentElement.dataset.src; });
}

/* ---------- summary: one line per area, biggest trend moves first ---------- */
function renderSum(){
  const o=[];
  GROUPS.forEach(([g,z])=>{ const L=IND.filter(i=>i.g===g).map(ind=>({ind,r:read(ind)})).filter(x=>x.r.tt>=0);
    const up=L.filter(x=>x.r.dir>0).length, dn=L.filter(x=>x.r.dir<0).length, fl=L.filter(x=>x.r.dir===0).length;
    const parts=L.sort((a,b)=>Math.abs((b.r.d||0)/b.ind.thr)-Math.abs((a.r.d||0)/a.ind.thr)).map(({ind,r})=>`${ind.n.replace(/（.*）/,'')} ${val(ind,ind.trend[r.tt])}<span style="color:${mc(ind,r.dir)}">（${r.dir>0?'↑':r.dir<0?'↓':'→'} ${r.d==null?'':sg(r.d,ind.d)}）</span>`);
    const turns=L.filter(x=>x.r.turn&&x.r.turn!==x.r.dir&&x.r.dir!=null).map(({ind,r})=>`${ind.n.replace(/（.*）/,'')}最新一期${r.turn>0?'高於':'低於'}趨勢`);
    o.push(`<b>${z}：</b>${up} 項上升、${dn} 項下降、${fl} 項持平。${parts.join('；')}。${turns.length?`<span style="color:var(--cmd)">留意轉折：${turns.join('、')}。</span>`:''}`); });
  const inf=read(IND.find(i=>i.id==='pce')), ur=read(IND.find(i=>i.id==='ur'));
  o.push(`<b>雙重使命一覽：</b>核心 PCE 趨勢 ${fx(IND.find(i=>i.id==='pce').trend[inf.tt])}%（距 2% 目標 ${sg(IND.find(i=>i.id==='pce').trend[inf.tt]-2,2)} 個百分點，${inf.dir>0?'仍在遠離':inf.dir<0?'正在接近':'沒有明顯變化'}）；失業率趨勢 ${fx(IND.find(i=>i.id==='ur').trend[ur.tt])}%（${ur.dir>0?'上升':ur.dir<0?'下降':'持平'}）。本頁只描述方向，不是預測或投資建議。`);
  $('#oSumList').innerHTML=o.map(s=>`<li>${s}</li>`).join('');
}

/* ---------- at a glance: one card per area, then headline indicator cards ---------- */
const AGENCY = {cpi:'BLS',ppi:'BLS',nfp:'BLS',pce:'BEA',gdp:'BEA',retail:'Census',ism:'ISM',spgi:'S&P Global',pulse:'DOL'};
const ICON = {up:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3l5 6H9.5v4h-3V9H3z" fill="currentColor"/></svg>',
  down:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13L3 7h3.5V3h3v4H13z" fill="currentColor"/></svg>',
  flat:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h9M8 4.5L11.5 8 8 11.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
// tone of a trend move under the page's rule set: bad / good / flat (wages and no-change count as flat)
const tone = (ind,r) => !r.dir||!ind.good ? 'flat' : r.dir*ind.good>0 ? 'good' : 'bad';
const TONE = {bad:'不利',good:'有利',flat:'持平'};
function renderVerd(){
  $('#oVerd').innerHTML=GROUPS.map(([g,z])=>{ const L=IND.filter(i=>i.g===g).map(ind=>tone(ind,read(ind))), n={bad:0,good:0,flat:0}; L.forEach(t=>n[t]++);
    const head=n.bad>n.good?'偏向不利':n.good>n.bad?'偏向有利':'大致持平';
    return `<button type="button" class="vd" data-g="${g}"><span class="t">${z}：${head}</span><span class="s">${L.length} 項中 ${n.bad} 項不利、${n.good} 項有利、${n.flat} 項持平</span>
      <span class="vbar" aria-hidden="true">${['bad','good','flat'].filter(k=>n[k]).map(k=>`<i class="${k}" style="flex:${n[k]}"></i>`).join('')}</span></button>`; }).join('');
  $('#oVerd').querySelectorAll('.vd').forEach(b=>b.onclick=()=>$('#ovg_'+b.dataset.g).scrollIntoView());
}
const KPI = ['gdp','ctrl','ism_m','ism_s','pce','cpi','shl','ppi','ur','nfp','icl','ahe'];
function renderKpi(){
  const cal=calendar();
  $('#oKpi').innerHTML=KPI.map(id=>{ const ind=IND.find(i=>i.id===id), r=read(ind), t=tone(ind,r), dk=r.dir>0?'up':r.dir<0?'down':'flat';
    const word=r.dir==null?'—':r.dir>0?'上升':r.dir<0?'下降':'持平', nx=nextOf(cal,ind), big=val(ind,ind.trend[r.tt]);
    const z=GROUPS.find(x=>x[0]===ind.g)[1], ch=r.d==null?'':`近 ${ind.q?'2 季':'6 個月'} ${sg(+r.d.toFixed(ind.d)||0,ind.d)}${ind.u==='k'?'k':''}`;
    return `<button type="button" class="kc" data-src="${ind.src}" aria-label="${esc(`${ind.n} ${ind.tl}${r.tt!==r.tf&&r.perT?'（'+lab(r.perT)+'）':''} ${big}，趨勢${word}，${TONE[t]}，${ch}`)}">
      <span class="kg">${z}</span><span class="kh"><span class="kn">${esc(ind.n.replace(/（.*）/,''))}</span><span class="ke">${ind.tl}${r.tt!==r.tf&&r.perT?' · '+lab(r.perT):''}</span></span>
      <span class="kbig">${big.replace(/(%|k)$/,'<i>$1</i>')}</span>
      <span class="kd ${t}">${ICON[dk]}<b>${word}</b><span>${ch}</span></span>
      <span class="ks">${ind.fl} ${val(ind,ind.fast[r.tf])} · ${r.per?lab(r.per):''}</span>
      ${spark(ind)}
      <span class="kf"><span>${AGENCY[ind.src]||''}</span><span>${nx?'下次 '+dzh(nx.d):''}</span></span></button>`; }).join('');
  $('#oKpi').querySelectorAll('.kc').forEach(b=>b.onclick=()=>{ location.hash=b.dataset.src; });
}
/* inflation trend: headline CPI, core CPI and core PCE y/y on one chart, with a table view */
const CPIn = ser('cpi','All items','nsa');
const INFL = [{n:'CPI',a:yoyA(CPIn),c:'var(--muted)',w:1.6},{n:'核心 CPI',a:yoyA(CPICn),c:'var(--up)',w:2,dash:1},{n:'核心 PCE',a:yoyA(PCEC),c:'var(--amber)',w:2.6}];
const inState = {r:'5Y', v:'c'};
function renderInfl(){
  const k=RANGES.find(x=>x[0]===inState.r)[1], tt=Math.max(...INFL.map(l=>last(l.a))); let s=k==null?0:Math.max(0,tt-k+1);
  while(s<tt&&INFL.every(l=>l.a[s]==null)) s++;
  const T=[]; for(let t=s;t<=tt;t++) T.push(t);
  $('#oInR').innerHTML=['2Y','5Y','MAX'].map(r=>`<button type="button" data-r="${r}" aria-pressed="${inState.r===r}">${r}</button>`).join('');
  $('#oInR').querySelectorAll('button').forEach(b=>b.onclick=()=>{ inState.r=b.dataset.r; renderInfl(); });
  $('#oInV').querySelectorAll('button').forEach(b=>{ b.setAttribute('aria-pressed',b.dataset.v===inState.v); b.onclick=()=>{ inState.v=b.dataset.v; renderInfl(); }; });
  $('#oInC').hidden=inState.v!=='c'; $('#oInTb').hidden=inState.v!=='t';
  lineChart($('#oInC'),{P:MO,T,W:760,H:300,title:'通膨年增率',d:2,unit:'%',lines:INFL,refs:[{v:2,c:'var(--cmd)',lab:'目標 2%'}],legend:$('#oInL')});
  const rows=T.slice(-Math.min(T.length,24)).reverse();
  $('#oInTb').innerHTML=`<table><thead><tr><th>月份</th>${INFL.map(l=>`<th>${l.n}</th>`).join('')}</tr></thead><tbody>${rows.map(t=>`<tr><td class="nm">${lab(MO[t])}</td>${INFL.map(l=>`<td>${l.a[t]==null?'—':fx(l.a[t],2)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function renderToolbar(){
  const lt=k=>{ const d=DS[k]; if(!d) return '—'; const p=d.hist.quarters?GQ[last(GS('gdp'))]:d.hist.months.at(-1); return lab(p); };
  $('#status').innerHTML=`資料截至：CPI <b>${lt('cpi')}</b> · PCE <b>${lt('pce')}</b> · NFP <b>${lt('nfp')}</b> · ISM <b>${lt('ism')}</b> · S&P <b>${lt('spgi')}</b> · 零售 <b>${lt('retail')}</b> · GDP <b>${lt('gdp')}</b>`;
}
/* ---------- status page: what came out this week, the four areas, what to watch next ---------- */
const X = window.OV_EXTRA || {}, addD = (s,n) => { const d=new Date(s+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const momA = a => a.map((v,t)=>t>0&&v!=null&&a[t-1]?(v/a[t-1]-1)*100:null);
const at = (a,t) => t>=0&&t<a.length?a[t]:null;
const IN = id => IND.find(i=>i.id===id);
const CPIA = ser('cpi','All items','sa'), PCEA = ser('pce','Personal consumption expenditures','sa'), PPIA = ser('ppi','Final demand','sa'), RET = ser('retail','RSAFS');
const ISMM = ismS('m:Manufacturing PMI'), ISMS = ismS('s:Services PMI'), ISMNO = ismS('m:New Orders');
const WK = DS.pulse ? DS.pulse.hist.weeks : [], ICSA = DS.pulse ? un(DS.pulse.hist.series.ICSA.v,WK.length) : [], IC4 = DS.pulse ? un(DS.pulse.hist.series.IC4WSA.v,WK.length) : [];
const pp = (v,d=2) => v==null?'—':`${sg(v,d)}%`, pct = (v,d=2) => v==null?'—':`${fx(v,d)}%`;
const mid = X.range && X.range.lo!=null ? (X.range.lo+X.range.hi)/2 : null;
// observation 0038: IORB moved after the last target-range day, so the range shown is the one before the meeting
const RN = X.range_note, rnText = RN ? `（${dzh(RN.iorb_date)} 起 IORB 由 ${fx(RN.iorb_from)}% 調為 ${fx(RN.iorb_to)}%，${RN.bp>0?'+':''}${RN.bp}bp${RN.meeting?`，反映 ${dzh(RN.meeting)} FOMC 會議的決定`:''}；區間資料尚未更新）` : '';
// one line of numbers for each release, read from the page's own datasets
function relFacts(src){
  const two = (a,lbl) => { const t=last(a); return t<0?'':`${lbl} ${pp(a[t])}（前期 ${pp(a[t-1])}）`; };
  if(src==='cpi') return [two(momA(CPIA),'CPI 月增'), two(momA(CPIC),'核心月增'), `核心 3 個月年化 ${pct(at(annA(CPIC,3),last(CPIC)))}`];
  if(src==='ppi') return [two(momA(PPIA),'PPI 月增'), two(momA(PPIC),'核心月增')];
  if(src==='pce') return [two(momA(PCEA),'PCE 月增'), two(momA(PCEC),'核心月增'), `核心年增 ${pct(at(yoyA(PCEC),last(PCEC)))}`];
  if(src==='nfp'){ const t=last(NFPD); return [`非農就業 ${sg(NFPD[t],0)}k（前月 ${sg(NFPD[t-1],0)}k）`, `失業率 ${pct(UR[last(UR)])}（前月 ${pct(UR[last(UR)-1])}）`, `時薪年增 ${pct(at(yoyA(AHE),last(AHE)))}`]; }
  if(src==='retail') return [two(momA(RET),'零售銷售月增'), two(momA(CTRL),'控制組月增')];
  if(src==='gdp'){ const g=GS('gdp'), c=GS('fspdp'), t=last(g); return [`實質 GDP ${lab(GQ[t])} 季增年率 ${pct(g[t])}（前季 ${pct(g[t-1])}）`, `核心 GDP ${pct(c[t])}`]; }
  if(src==='ism_m'){ const t=last(ISMM), c=ismCons('m'); return [`製造業 PMI ${fx(ISMM[t])}（前月 ${fx(ISMM[t-1])}）${c==null?'':cmpShown(c,0)===0?'，符合預期':`，比預期${c>0?'高':'低'} ${fx(Math.abs(c))}`}`, `新訂單 ${fx(ISMNO[last(ISMNO)])}`]; }
  if(src==='ism_s'){ const t=last(ISMS), c=ismCons('s'); return [`服務業 PMI ${fx(ISMS[t])}（前月 ${fx(ISMS[t-1])}）${c==null?'':cmpShown(c,0)===0?'，符合預期':`，比預期${c>0?'高':'低'} ${fx(Math.abs(c))}`}`]; }
  if(src==='claims'){ const t=last(ICSA); return [`初領失業金 ${fx(ICSA[t]/1000,0)}k（前週 ${fx(ICSA[t-1]/1000,0)}k）`, `4 週平均 ${fx(IC4[last(IC4)]/1000,0)}k`]; }
  return [];
}
const PAGE = {cpi:'cpi',ppi:'ppi',pce:'pce',nfp:'nfp',retail:'retail',gdp:'gdp',ism_m:'ism',ism_s:'ism',claims:'pulse'};
const TREND = {cpi:'cpi',ppi:'ppi',pce:'pce',nfp:'ur',retail:'ctrl',gdp:'gdp',ism_m:'ism_m',ism_s:'ism_s',claims:'icl'};
// releases with their dates: the official schedule for BLS / BEA / Census, the ISM's own dates, and Thursdays for claims
function releases(){
  const o=[];
  // arr: the data for this release are in. A scheduled date alone does not say so: from 00:00 Taipei on a release day until the
  // release-day run, the newest figures are still last month's (observation 0035), so a release counts as out only when its
  // dataset holds the period releases.json names in `check` (gdp: the quarter); dates and data come from the same refresh.
  (X.releases||[]).forEach(r=>{ const k=r.only.split(',')[0], ck=Object.entries(r.check||{});
    const bid=r.check&&r.check[k]?`${k}-${r.check[k]}`:null;   // the release brief for this release, if one was built
    o.push({d:r.d,n:r.n,src:k,arr:ck.length?ck.every(([s,p])=>have(s,p)):r.d<TODAY,brief:bid&&(X.briefs||[]).includes(bid)?bid:null}); });
  const pub=DS.ism&&DS.ism.meta.pub||{}, nx=DS.ism&&DS.ism.meta.next||{};
  [[pub.m,'ISM 製造業','ism_m',true],[pub.s,'ISM 服務業','ism_s',true],[nx.m,'ISM 製造業','ism_m',false],[nx.s,'ISM 服務業','ism_s',false]].forEach(([d,n,s,a])=>{ if(d) o.push({d,n,src:s,arr:a}); });
  const sp=DS.spgi&&DS.spgi.meta.next||{}; if(sp.cmp) o.push({d:sp.cmp,n:`S&P Global PMI ${SPLAB}`,src:'spgi',arr:false});
  // claims: the newest week's date is the one printed on the DOL release (a holiday moves it off Thursday), else five days after
  // the week; the following weeks are not in yet, whatever today's date
  if(WK.length){ const w=WK.at(-1), pb=DS.pulse.meta.pub; o.push({d:pb&&pb.week===w?pb.date:addD(w,5),n:'初領失業金',src:'claims',arr:true}); for(let k=1;k<=3;k++) o.push({d:addD(w,5+7*k),n:'初領失業金',src:'claims',arr:false}); }
  const seen=new Set(); return o.filter(x=>{ const key=x.d+x.src+x.arr; if(seen.has(key)) return false; seen.add(key); return true; }).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
}
function renderWeek(){
  const from=addD(TODAY,-7), rel=releases().filter(x=>x.arr&&x.d>from&&x.d<=TODAY&&relFacts(x.src).length);
  $('#oWkH').textContent=`${dzh(addD(from,1))}–${dzh(TODAY)} 公布。滑過一列看完整數字，點一列前往該頁或分析報告。`;
  $('#oWk').innerHTML=rel.length?rel.map(x=>{ const ind=IN(TREND[x.src]), r=ind?read(ind):null, tn=ind?tone(ind,r):'flat', dk=r&&r.dir>0?'up':r&&r.dir<0?'down':'flat';
    return `<a class="wkr" href="#${x.brief?'brief-'+x.brief:PAGE[x.src]}"><span class="wkd">${dzh(x.d)}</span><span class="wkn">${esc(x.n)}${x.brief?'<span class="wkb">分析報告 →</span>':''}</span><span class="wkf" title="${esc(relFacts(x.src).filter(Boolean).join('；'))}">${esc(relFacts(x.src).filter(Boolean)[0]||'')}</span>
      <span class="wkt ${tn}">${ICON[dk]}${ind?esc(ind.n.replace(/（.*）/,''))+' 趨勢'+(r.dir==null?'—':r.dir>0?'上升':r.dir<0?'下降':'持平'):''}</span></a>`; }).join('')
    : '<p class="note">過去 7 天沒有本站追蹤的數據公布。</p>';
}
// four areas: a state word from the page's trend rules, then the evidence it rests on
function renderStates(){
  const rd = id => { const ind=IN(id); return {ind, r:read(ind), tn:tone(ind,read(ind))}; };
  const trendV = x => x.ind.trend[x.r.tt], fastV = x => x.ind.fast[x.r.tf];
  const chg = x => x.r.d==null?'':`，近 ${x.ind.q?'2 季':'6 個月'} ${sg(x.r.d,x.ind.d)}${x.ind.u==='k'?'k':x.ind.u==='%'?' 個百分點':''}`;
  const cards=[];
  { const p=rd('pce'), c=rd('cpi'), hot=fastV(p)-trendV(p);
    // the 12-month trend first; when it is flat, the 3-month pace decides whether there is a short-term move
    const word=p.r.dir>0?'升溫':p.r.dir<0?'降溫':hot>0.2?'短期升溫':hot<-0.2?'短期降溫':'持平', tn=p.r.dir?p.tn:hot>0.2?'bad':hot<-0.2?'good':'flat';
    const lines=[`核心 PCE 年增 <b>${pct(trendV(p))}</b>，比 2% 目標高 ${fx(trendV(p)-2)} 個百分點${chg(p)}。`,
      `近 3 個月年化：核心 PCE ${pct(fastV(p))}、核心 CPI ${pct(fastV(c))}，${fastV(p)>trendV(p)+0.2?'快於過去一年，短期動能偏熱':fastV(p)<trendV(p)-0.2?'慢於過去一年，短期動能降溫':'與過去一年相近'}。`];
    if(X.trim||X.median) lines.push(`排除極端項目的底層通膨：${X.trim?`截尾平均 PCE ${pct(X.trim[1])}`:''}${X.trim&&X.median?'、':''}${X.median?`median CPI ${pct(X.median[1])}`:''}${X.trim&&trendV(p)-X.trim[1]>0.5?'，明顯低於核心，漲幅集中在少數項目':''}。`);
    if(X.supply&&X.supply.sup!=null&&X.supply.tot>X.supply.trend) lines.push(`聖路易聯儲估計，超出趨勢的核心通膨約 ${Math.round(X.supply.sup/(X.supply.tot-X.supply.trend)*100)}% 來自供給衝擊。`);
    // what FOMC participants say they watch (automation/fed_watch.json), with who cited it and when
    const W=(X.watch||[]).filter(w=>w.value!=null&&w.cites&&w.cites.length);
    if(W.length) lines.push('委員關注：'+W.map(w=>`${esc(w.short)} ${fx(w.value)}${w.unit}（${esc(w.cites[0].official)} ${dzh(w.cites[0].date)} 提到）`).join('、')+'。');
    cards.push({k:'通膨',word,tn,lines,href:'pce',big:pct(trendV(p)),bigLab:'核心 PCE 年增（目標 2%）',why:`近 3 個月年化 ${pct(fastV(p))}，${fastV(p)>trendV(p)+0.2?'快於':fastV(p)<trendV(p)-0.2?'慢於':'接近'}過去一年`}); }
  { const u=rd('ur'), n=rd('nfp'), c=rd('icl'), tones=[u.tn,n.tn,c.tn], bad=tones.filter(x=>x==='bad').length, good=tones.filter(x=>x==='good').length;
    const word=bad>good?'降溫':good>bad?'轉強':'穩定', tn=bad>good?'bad':good>bad?'good':'flat';
    cards.push({k:'就業',word,tn,href:'nfp',big:pct(trendV(u)),bigLab:'失業率（3 個月平均）',why:`非農 6 個月平均 ${sg(trendV(n),0)}k`,lines:[`失業率 3 個月平均 <b>${pct(trendV(u))}</b>${chg(u)}；最新一個月 ${pct(fastV(u))}。`,
      `非農就業 6 個月平均 ${sg(trendV(n),0)}k${chg(n)}；最新一個月 ${sg(fastV(n),0)}k。`,
      `初領失業金月均 ${fx(fastV(c),0)}k，6 個月平均 ${fx(trendV(c),0)}k${chg(c)}。`]}); }
  { const ids=['gdp','core','ctrl','ism_m','ism_s'].map(rd), bad=ids.filter(x=>x.tn==='bad').length, good=ids.filter(x=>x.tn==='good').length;
    const word=good>bad?'加速':bad>good?'放緩':'穩定', tn=good>bad?'good':bad>good?'bad':'flat', [g,cg,ct,im,is]=ids;
    cards.push({k:'成長',word,tn,href:'gdp',big:pct(trendV(g)),bigLab:'實質 GDP 年增',why:`ISM 製造業 ${fx(fastV(im))}、服務業 ${fx(fastV(is))}`,lines:[`實質 GDP 年增 <b>${pct(trendV(g))}</b>，${lab(GQ[g.r.tf])} 季增年率 ${pct(fastV(g))}；核心 GDP（民間最終銷售）4 季平均 ${pct(trendV(cg))}。`,
      `零售控制組 3 個月年化 ${pct(fastV(ct))}，年增 ${pct(trendV(ct))}${chg(ct)}。`,
      `ISM 製造業 ${fx(fastV(im))}、服務業 ${fx(fastV(is))}（50 以上為擴張）；6 個月平均 ${fx(trendV(im))} 與 ${fx(trendV(is))}。`]}); }
  { const p=rd('pce'), nx=(X.fomc||[]).find(m=>m.end>=TODAY), sme=X.sme&&X.sme.path.find(x=>nx&&x.d===nx.end);
    let word='—', tn='flat';
    if(sme&&mid!=null){ word=sme.p50>mid+0.1?'市場預期升息':sme.p50<mid-0.1?'市場預期降息':'市場預期不動'; }
    const lines=[`目標區間 <b>${fx(X.range.lo)}–${fx(X.range.hi)}%</b>${rnText}（中點 ${fx(mid)}%）；減去核心 PCE 年增，實質政策利率約 ${fx(mid-trendV(p))}%。`];
    if(nx) lines.push(`下次 FOMC ${dzh(nx.start)}–${dzh(nx.end)}${nx.sep?'，會公布新的經濟預測（SEP）':''}${sme?`。紐約聯儲 SME（${dzh(X.sme.release)} 調查）中位數預期會後 ${fx(sme.p50)}%`:''}。`);
    if(X.sep){ const j=X.sep.years.indexOf(TODAY.slice(0,4)); if(j>=0) lines.push(`最新 SEP（${dzh(X.sep.date)}）的 ${X.sep.years[j]} 年底利率中位數 ${fx(X.sep.ffr[j])}%，長期 ${fx(X.sep.ffr.at(-1))}%。`); }
    cards.push({k:'政策',word,tn,href:'policy',lines,big:`${fx(X.range.lo)}–${fx(X.range.hi)}%`,bigLab:'聯邦資金目標區間',why:nx?`下次 FOMC ${dzh(nx.end)}${sme?`，SME 預期會後 ${fx(sme.p50)}%`:''}`:''}); }
  // one glance per card: the state, one number, one reason; the evidence folds under 判斷依據
  $('#oSt').innerHTML=cards.map(c=>`<div class="stc"><a class="sth2" href="#${c.href}"><span class="stk">${c.k}</span><span class="stw ${c.tn}">${esc(c.word)}</span></a>`+
    `<span class="stbig">${esc(c.big||'')}</span><span class="stbl">${esc(c.bigLab||'')}</span><span class="stwhy">${esc(c.why||'')}</span>`+
    `<details class="stdet"><summary>判斷依據</summary><ul>${c.lines.map(l=>`<li>${l}</li>`).join('')}</ul></details></div>`).join('');
}
/* ---------- the dual mandate: where inflation and unemployment stand against the Fed's goals ---------- */
const WATCH = Object.fromEntries((X.watch||[]).map(w=>[w.id,w]));
const cite = w => w&&w.cites&&w.cites.length ? `<span class="who">${esc(w.cites[0].official)} ${dzh(w.cites[0].date)}</span>` : '';
const wrow = (id,lab) => { const w=WATCH[id]; if(!w||w.value==null) return ''; return `<li><span>${esc(lab||w.short)}</span><b>${fx(w.value)}${w.unit}</b>${w.cmp!=null?`<i>${esc(w.cmp_label)} ${fx(w.cmp)}${w.unit}</i>`:''}${cite(w)}</li>`; };
function renderMandate(){
  const P=IN('pce'), U=IN('ur'), pr=read(P), ur=read(U);
  const pi=P.trend[pr.tt], pi3=P.fast[pr.tf], u=U.fast[last(U.fast)], u3=U.trend[ur.tt];
  const ustar=X.sep&&X.sep.ur?X.sep.ur.at(-1):null, gp=pi-2, gu=ustar==null?null:u3-ustar;
  $('#oMv').innerHTML=`物價：核心 PCE 年增 <b>${pct(pi)}</b>，${cmpShown(gp,0)===0?'等於 2% 目標':`比 2% 目標${gp>0?'高':'低'} ${fx(Math.abs(gp))} 個百分點`}。就業：失業率 3 個月平均 <b>${pct(u3)}</b>`+
    (gu==null?'。':`，${cmpShown(gu,0)===0?`與 FOMC 對長期失業率的估計（${pct(ustar)}）相同`:`${gu<0?'低於':'高於'} FOMC 對長期失業率的估計（${pct(ustar)}）${fx(Math.abs(gu))} 個百分點`}。`)+
    (gu==null?'':` 以百分點計，目前離${Math.abs(gp)>Math.abs(gu)?'物價':'就業'}目標較遠。`);
  // price stability
  $('#oMp').innerHTML=`<h3>物價穩定 <span>目標：PCE 年增 2%</span></h3><div class="mbig ${gp>0.2?'bad':gp<-0.2?'cool':''}">${pct(pi)}<small>核心 PCE 年增 · ${lab(MO[pr.tt])}</small></div>`+
    `<ul class="mrows"><li><span>近 3 個月年化</span><b>${pct(pi3)}</b></li>${X.trim?`<li><span>截尾平均 PCE（達拉斯）</span><b>${pct(X.trim[1])}</b></li>`:''}`+
    wrow('pce_breadth_12m','通膨廣度（12 個月 >3% 項目占比）')+wrow('core_svc_ex_housing_pce','核心服務（不含住房）')+wrow('shelter_cpi','CPI 住房')+wrow('sce_1y','消費者 1 年通膨預期')+wrow('sce_5y','消費者 5 年通膨預期')+`</ul>`;
  // maximum employment
  const nfp=IN('nfp'), nr=read(nfp), icl=IN('icl'), cr=read(icl);
  $('#oMe').innerHTML=`<h3>充分就業 <span>參考：FOMC 長期失業率估計${ustar==null?'':' '+pct(ustar)}</span></h3><div class="mbig">${pct(u3)}<small>失業率（3 個月平均）· 最新一個月 ${pct(u)}</small></div>`+
    `<ul class="mrows"><li><span>非農就業 6 個月平均</span><b>${sg(nfp.trend[nr.tt],0)}k</b><i>最新 ${sg(nfp.fast[nr.tf],0)}k</i></li><li><span>初領失業金（月均）</span><b>${fx(icl.fast[cr.tf],0)}k</b></li>`+
    (X.diff&&X.diff[1]!=null?`<li><span>就業擴散指數（BLS，50＝增減各半）</span><b>${fx(X.diff[1])}</b><i>6 個月 ${fx(X.diff[3])}</i></li>`:'')+
    wrow('wages','平均時薪年增')+wrow('hpw','紐約聯儲 HPW 勞動市場緊度')+`</ul>`;
  // chart: the last 24 months as a path in (unemployment, core PCE) space, the goal, and the FOMC's projected path
  const el=$('#oMc'), pts=[];
  for(let t=0;t<MO.length;t++) if(P.trend[t]!=null&&U.fast[t]!=null) pts.push({t,x:U.fast[t],y:P.trend[t]});
  const path=pts.slice(-24), sep=X.sep?X.sep.years.map((y,j)=>({y,x:X.sep.ur[j],v:X.sep.core[j]})).filter(s=>s.y!=='Longer run'&&s.y>TODAY.slice(0,4)&&s.x!=null&&s.v!=null):[];   // years still ahead
  $('#oMcap').textContent=`過去 24 個月的位置（橫軸失業率、縱軸核心 PCE 年增；點越深越新），圓圈是目標，菱形是 FOMC ${X.sep?dzh(X.sep.date):''} 經濟預測中未來幾年的年底中位數，看 FOMC 預期怎麼回到目標。`;
  const draw=()=>{
    const W=Math.max(300,el.clientWidth||520), H=Math.round(Math.min(560,Math.max(320,W*0.9))), pl=46,pr_=18,pt=16,pb=40, x0=pl,x1=W-pr_,y0=pt,y1=H-pb;
    const xs=[...path.map(p=>p.x),...sep.map(s=>s.x),ustar??4].filter(v=>v!=null), ys=[...path.map(p=>p.y),...sep.map(s=>s.v),2];
    const gx=nice(Math.min(...xs)-0.2,Math.max(...xs)+0.2,5), gy=nice(Math.min(...ys)-0.2,Math.max(...ys)+0.2,5);
    const X_=v=>x0+(v-gx.lo)/(gx.hi-gx.lo)*(x1-x0), Y_=v=>y1-(v-gy.lo)/(gy.hi-gy.lo)*(y1-y0);
    const c=n=>getComputedStyle($('#ovapp')).getPropertyValue(n).trim();
    let g='';
    for(let v=gy.lo;v<=gy.hi+1e-9;v+=gy.step) g+=`<line x1="${x0}" x2="${x1}" y1="${Y_(v)}" y2="${Y_(v)}" stroke="${c('--line')}"/><text x="${x0-6}" y="${Y_(v)+4}" text-anchor="end">${fmtT(v,gy.step)}</text>`;
    for(let v=gx.lo;v<=gx.hi+1e-9;v+=gx.step) g+=`<text x="${X_(v)}" y="${y1+16}" text-anchor="middle">${fmtT(v,gx.step)}</text>`;
    g+=`<text x="${(x0+x1)/2}" y="${H-6}" text-anchor="middle">失業率（%）</text><text x="12" y="${(y0+y1)/2}" text-anchor="middle" transform="rotate(-90 12 ${(y0+y1)/2})">核心 PCE 年增（%）</text>`;
    g+=`<line x1="${x0}" x2="${x1}" y1="${Y_(2)}" y2="${Y_(2)}" stroke="${c('--good')}" stroke-dasharray="4 3"/>`;
    if(ustar!=null) g+=`<line x1="${X_(ustar)}" x2="${X_(ustar)}" y1="${y0}" y2="${y1}" stroke="${c('--good')}" stroke-dasharray="4 3"/>`;
    let d=''; path.forEach((p,k)=>{ d+=(k?'L':'M')+X_(p.x).toFixed(1)+' '+Y_(p.y).toFixed(1); });
    g+=`<path d="${d}" fill="none" stroke="${c('--muted')}" stroke-width="1.2" opacity=".6"/>`;
    path.forEach((p,k)=>{ const a=0.2+0.8*k/Math.max(1,path.length-1); g+=`<circle cx="${X_(p.x)}" cy="${Y_(p.y)}" r="${k===path.length-1?6:3.2}" fill="${c('--bad')}" fill-opacity="${a.toFixed(2)}"><title>${lab(MO[p.t])}：失業率 ${fx(p.x)}%，核心 PCE ${fx(p.y)}%</title></circle>`; });
    const L=path.at(-1), F=path[0];
    if(L) g+=`<text x="${X_(L.x)+10}" y="${Y_(L.y)-8}" class="lbl">${lab(MO[L.t])}</text>`;
    if(F) g+=`<text x="${X_(F.x)+8}" y="${Y_(F.y)+14}" class="dim">${lab(MO[F.t])}</text>`;
    sep.forEach(s=>{ const cx=X_(s.x), cy=Y_(s.v); g+=`<path d="M${cx} ${cy-6}L${cx+6} ${cy}L${cx} ${cy+6}L${cx-6} ${cy}Z" fill="none" stroke="${c('--k1')}" stroke-width="1.6"/><text x="${cx-9}" y="${cy+4}" text-anchor="end" class="sep">${esc(s.y)}</text>`; });
    if(ustar!=null){ const cx=X_(ustar), cy=Y_(2); g+=`<circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${c('--good')}" stroke-width="2"/><text x="${cx+13}" y="${cy+16}" class="goal">目標</text>`; }
    el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="雙重使命：失業率與核心 PCE 的位置">${g}</svg>`;
  };
  refit(el,draw); draw();
}
/* ---------- policy: the setting, the next meeting, and what officials said in their latest speeches ---------- */
function renderPolicy(){
  const P=IN('pce'), pi=P.trend[read(P).tt], nx=(X.fomc||[]).find(m=>m.end>=TODAY), sme=X.sme&&nx?X.sme.path.find(x=>x.d===nx.end):null;
  const j=X.sep?X.sep.years.indexOf(TODAY.slice(0,4)):-1, j2=X.sep?X.sep.years.indexOf(String(+TODAY.slice(0,4)+1)):-1;
  $('#oPk').innerHTML=`<div class="pbig">${fx(X.range.lo)}–${fx(X.range.hi)}%<small>聯邦資金目標區間${rnText?' · 區間資料尚未更新':''}</small></div><ul class="mrows">`+
    `<li><span>實質政策利率（中點減核心 PCE 年增）</span><b>${fx(mid-pi)}%</b></li>`+
    (nx?`<li><span>下次 FOMC</span><b>${dzh(nx.start)}–${dzh(nx.end)}</b><i>${nx.sep?'會公布新的經濟預測':''}</i></li>`:'')+
    (sme?`<li><span>市場調查（SME）預期會後</span><b>${fx(sme.p50)}%</b><i>${dzh(X.sme.release)} 調查</i></li>`:'')+
    (j>=0?`<li><span>FOMC 預測 ${X.sep.years[j]} 年底利率中位數</span><b>${fx(X.sep.ffr[j])}%</b><i>${dzh(X.sep.date)} SEP</i></li>`:'')+
    (j2>=0?`<li><span>FOMC 預測 ${X.sep.years[j2]} 年底利率中位數</span><b>${fx(X.sep.ffr[j2])}%</b></li>`:'')+`</ul><a class="more" href="#policy">看 Policy 頁 →</a>`;
  const sp=[...(X.speeches||[])].sort((a,b)=>a.date<b.date?1:-1).slice(0,3);
  $('#oPs').innerHTML=sp.map(s=>`<article class="spk"><header><b>${esc(s.official)}</b><span>${esc(s.role)} · ${dzh(s.date)}</span><a href="${esc(s.url)}" target="_blank" rel="noopener">〈${esc(s.title)}〉</a></header><ul>`+
    s.points.slice(0,2).map(p=>{ const now=p.indicators.map(i=>WATCH[i]).filter(w=>w&&w.value!=null).slice(0,2).map(w=>`${esc(w.short)} ${fx(w.value)}${w.unit}`).join('、');
      return `<li>${esc(p.note)}${now?`<span class="now">現在：${now}</span>`:''}</li>`; }).join('')+`</ul></article>`).join('')+
    `<p class="sth">官員發言是本站對官網講稿的轉述，不是原文引用；「現在」是該指標的最新數值。</p>`;
}
/* ---------- the economic environment: growth and demand ---------- */
function renderEnv(){
  const r=id=>{ const ind=IN(id), x=read(ind); return {ind,x,v:ind.trend[x.tt],f:ind.fast[x.tf],tn:tone(ind,x)}; };
  const g=r('gdp'), cg=r('core'), ct=r('ctrl'), im=r('ism_m'), is=r('ism_s');
  const card=(lab,big,sub,tn,href)=>`<a class="envc" href="#${href}"><span class="stk">${lab}</span><b class="${tn}">${big}</b><span>${sub}</span></a>`;
  $('#oEnv').innerHTML=card('實質 GDP',pct(g.f),`${lab(GQ[g.x.tf])} 季增年率；年增 ${pct(g.v)}`,g.tn,'gdp')+
    card('民間國內最終購買',pct(cg.f),`季增年率；4 季平均 ${pct(cg.v)}`,cg.tn,'gdp')+
    card('零售控制組',pct(ct.f),`3 個月年化；年增 ${pct(ct.v)}`,ct.tn,'retail')+
    card('ISM 製造業／服務業',`${fx(im.f)}／${fx(is.f)}`,'50 以上為擴張',im.tn,'ism')+
    (X.nfci?card('金融條件（NFCI）',fx(X.nfci.v),`${{'-1':'比歷史平均寬鬆',0:'與歷史平均相同',1:'比歷史平均緊'}[cmpShown(X.nfci.v,0)]}；4 週前 ${fx(X.nfci.p4)}`,'','policy'):'');
}
// what to watch: releases and the FOMC meeting in the next two weeks, each with the question it will answer
function renderNext(){
  const to=addD(TODAY,14), rel=releases().filter(x=>!x.arr&&x.d>=addD(TODAY,-3)&&x.d<=to), nx=(X.fomc||[]).find(m=>m.end>=TODAY);
  const p=read(IN('pce')), c=read(IN('cpi')), u=read(IN('ur')), n=read(IN('nfp'));
  const Q = {
    cpi:()=>{ const a3=IN('cpi').fast[c.tf], a6=at(annA(CPIC,6),last(CPIC)); return `核心 CPI 3 個月年化 ${pct(a3)}，6 個月年化 ${pct(a6)}：${a3>a6+0.3?'短期加速會不會延續？':a3<a6-0.3?'短期放緩會不會延續？':'速度會不會改變？'}`; },
    ppi:()=>`核心 PPI 3 個月年化 ${pct(IN('ppi').fast[read(IN('ppi')).tf])}：生產端的成本壓力有沒有緩和？`,
    pce:()=>`核心 PCE 年增 ${pct(IN('pce').trend[p.tt])}（目標 2%），3 個月年化 ${pct(IN('pce').fast[p.tf])}：離目標是更近還是更遠？`,
    nfp:()=>`非農 6 個月平均 ${sg(IN('nfp').trend[n.tt],0)}k、失業率 ${pct(IN('ur').fast[u.tf])}：就業降溫有沒有擴大？`,
    retail:()=>`控制組 3 個月年化 ${pct(IN('ctrl').fast[read(IN('ctrl')).tf])}：消費能不能維持這個速度？`,
    ism_m:()=>`製造業 PMI ${fx(ISMM[last(ISMM)])}、新訂單 ${fx(ISMNO[last(ISMNO)])}：擴張是否延續？`,
    ism_s:()=>`服務業 PMI ${fx(ISMS[last(ISMS)])}：服務業需求有沒有變化？`,
    spgi:()=>SPFIN?`S&P 綜合 PMI 終值：初值 ${(f=>fx(f[last(f)]))(spg('cmp:flash'))} 會不會修正？`:`S&P 綜合 PMI 初值：比 ISM 早，看當月景氣方向。`,
    claims:()=>`初領 4 週平均 ${fx(IC4[last(IC4)]/1000,0)}k：方向有沒有改變？`,
  };
  const items=rel.map(x=>({d:x.d,n:x.n,q:(Q[x.src]||(()=>''))(),href:PAGE[x.src]||x.src}));
  if(nx&&nx.end<=addD(TODAY,30)){ const sme=X.sme&&X.sme.path.find(x=>x.d===nx.end); const sj=X.sep?X.sep.years.indexOf(nx.end.slice(0,4)):-1;   // the SEP median for the meeting's own year (observation 0080)
    items.push({d:nx.end,n:`FOMC 決議${nx.sep?'＋經濟預測（SEP）':''}`,href:'policy',fomc:1,
      q:`目標區間 ${fx(X.range.lo)}–${fx(X.range.hi)}%${rnText}${sme?`；SME 中位數預期會後 ${fx(sme.p50)}%`:''}${sj>=0&&X.sep.ffr[sj]!=null?`；上次 SEP 的 ${X.sep.years[sj]} 年底中位數 ${fx(X.sep.ffr[sj])}%`:''}。${nx.sep?'新的點陣圖會不會改變明年的路徑？':''}`}); }
  items.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
  $('#oNx').innerHTML=items.length?items.map(x=>`<a class="nxr${x.fomc?' fomc':''}" href="#${x.href}"><span class="wkd">${dzh(x.d)}</span><span class="wkn">${esc(x.n)}</span><span class="nxq">${esc(x.q)}</span></a>`).join('')
    : '<p class="note">未來兩週沒有本站追蹤的數據公布。</p>';
}

$('#appOv').hidden=false;
document.querySelector('.wrap').classList.add('wide');
renderToolbar(); renderMandate(); renderPolicy(); renderEnv(); renderWeek(); renderNext();
// everything under 更多細節 renders on first open, so its charts are drawn at the width they are shown at
let moreDone=false; const more=()=>{ if(moreDone) return; moreDone=true; renderVerd(); renderKpi(); renderInfl(); renderSum(); renderCal(); renderTbl(); renderGrid(); };
const MORE=$('#oMore'); let mo0=false; try{ mo0=localStorage.getItem('hvdemo.ov.more')==='1'; }catch(e){}
MORE.open=mo0; if(mo0) more();
MORE.addEventListener('toggle',()=>{ if(MORE.open) more(); try{ localStorage.setItem('hvdemo.ov.more',MORE.open?'1':'0'); }catch(e){} });

})();
