'use strict';
(function(){
  // ---------- données ----------
  const IDS=['macro','scores','indices','piliers','snapshot','synthese','fiabilite','resultats','geo','calendrier'];
  const store={}; IDS.forEach(id=>{store[id]={status:'loading',data:[]};});
  const draws={};
  const dash={
    data(id){return store[id]||{status:'error',data:[]};},
    draw(name,fn){if(fn){draws[name]=fn;}const f=draws[name];if(!f)return;
      document.querySelectorAll('[data-draw="'+name+'"]').forEach(el=>{try{f(el);}catch(e){console.error(name,e);}});},
    redrawAll(){Object.keys(draws).forEach(n=>dash.draw(n));}
  };
  function load(id){
    return fetch('data/'+id+'.json',{cache:'no-cache',credentials:'omit'})
      .then(r=>{if(!r.ok)throw new Error(r.status);return r.json();})
      .then(rows=>{if(!Array.isArray(rows))throw new Error('format');store[id]={status:'ok',data:rows};})
      .catch(()=>{store[id]={status:'error',data:[]};});
  }

  // ---------- outils ----------
  const L=d3.formatLocale({decimal:",",thousands:" ",grouping:[3],currency:["",""]});
  const MOIS=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
  const num=v=>v==null||v===""||isNaN(+v)?null:+v;
  const f0=L.format(",.0f"),f1=L.format(",.1f"),f2=L.format(",.2f");
  const sgn=(v,f)=>(v>0?"+":v<0?"−":"±")+f(Math.abs(v));
  const COL=["var(--c0)","var(--c1)","var(--c2)","var(--c3)"];
  const mlabel=s=>{const p=String(s).split("-");return MOIS[+p[1]-1]+" "+p[0];};
  const dlabel=s=>{const p=String(s).split("-");if(p.length<3)return String(s);const d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));return ["dim.","lun.","mar.","mer.","jeu.","ven.","sam."][d.getUTCDay()]+" "+(+p[2])+" "+MOIS[+p[1]-1];};
  const rc=r=>r==="Porteur"?"up":r==="Défavorable"?"dn":"am";
  const pxf=v=>v==null?"—":(Math.abs(v)>=1000?f0(v):f2(v));
  const ser=spec=>{const p=spec.split(":");const d=dash.data(p[0]);return {col:p[1],status:d.status,rows:d.status==="ok"?d.data:[]};};
  const td=(t,cls)=>{const e=document.createElement('td');e.textContent=t==null?'':String(t);if(cls)e.className=cls;return e;};
  const errRow=(el,n,msg)=>{const tr=document.createElement('tr');const c=document.createElement('td');c.colSpan=n;c.textContent=msg;tr.append(c);el.append(tr);};
  const rowOf=(src,k,v)=>{const d=dash.data(src);return d.status==="ok"?(d.data.find(r=>String(r[k])===v)||null):null;};
  const div=(cls,text)=>{const e=document.createElement('div');if(cls)e.className=cls;if(text!=null)e.textContent=String(text);return e;};

  // ---------- navigation ----------
  const fks=[...document.querySelectorAll('.fk')],secs=[...document.querySelectorAll('section[data-fn]')];
  const sks=[...document.querySelectorAll('.sk')],grids=[...document.querySelectorAll('#pays .grid[data-c]')];
  const redrawCharts=()=>requestAnimationFrame(()=>{dash.draw('lc');dash.draw('pil');});
  function show(fn){fks.forEach(b=>b.setAttribute('aria-selected',b.dataset.fn===fn?'true':'false'));secs.forEach(s=>{s.hidden=s.dataset.fn!==fn;});
    try{history.replaceState(null,'','#'+fn);}catch(e){} redrawCharts();}
  function country(c){sks.forEach(b=>b.setAttribute('aria-selected',b.dataset.c===c?'true':'false'));grids.forEach(g=>{g.hidden=g.dataset.c!==c;});redrawCharts();}
  const go=c=>{show('pays');country(c);};
  fks.forEach(b=>b.addEventListener('click',()=>show(b.dataset.fn)));
  sks.forEach(b=>b.addEventListener('click',()=>country(b.dataset.c)));
  document.addEventListener('keydown',e=>{if(e.target&&/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName))return;
    const m={"1":"mon","2":"pays","3":"cal","4":"fiab"}[e.key];if(m)show(m);});
  const sel=document.getElementById('horizon');if(sel)sel.addEventListener('change',()=>dash.draw('bt'));

  function arrange(ch,ps){const th=ps.filter(p=>!p.classList.contains('main'));const n=th.length;
    const cols=n<=3?1:2,rows=Math.max(1,Math.ceil(n/cols));
    ch.classList.remove('c1','c2','r1','r2','r3');ch.classList.add('c'+cols,'r'+Math.min(3,rows));ch.dataset.rows=String(rows);
    ps.forEach(p=>p.classList.remove('span2'));if(cols===2&&n%2===1)th[n-1].classList.add('span2');}
  grids.forEach(g=>{const ch=g.querySelector('.charts');const ps=[...g.querySelectorAll('.charts>.pn')];
    if(ps[0])ps[0].classList.add('main');if(ch)arrange(ch,ps);
    ps.forEach(p=>p.addEventListener('click',()=>{if(p.classList.contains('main'))return;
      ps.forEach(q=>q.classList.toggle('main',q===p));arrange(ch,ps);redrawCharts();}));});
  let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(redrawCharts,150);});

  // ---------- textes ----------
  dash.draw('take',el=>{const r=rowOf('synthese','country','ALL');el.textContent=r?r.text:'—';});
  dash.draw('syn',el=>{const d=dash.data('synthese');const r=rowOf('synthese','country',el.dataset.c);el.textContent=r?r.text:(d.status==="error"?"Synthèse indisponible.":"—");});
  dash.draw('proft',el=>{const r=rowOf('synthese','country',el.dataset.c);el.textContent=r&&r.titre?r.titre:'—';});
  dash.draw('prof',el=>{const d=dash.data('synthese');el.replaceChildren();
    if(d.status==="error"){el.textContent='Explication indisponible.';return;} if(d.status!=="ok")return;
    const r=rowOf('synthese','country',el.dataset.c);const t=r&&r.lecon?String(r.lecon):'';
    if(!t){el.textContent='L’explication sera rédigée à la prochaine mise à jour.';return;}
    const box=div('txtc court');const ps=t.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
    ps.forEach((x,i)=>{const p=document.createElement('p');p.textContent=x;if(i>=3)p.className='plus';box.append(p);});
    el.append(box);
    if(ps.length>3){const b=document.createElement('button');b.className='lire';b.type='button';b.textContent='Lire la suite';
      b.addEventListener('click',()=>{const c=box.classList.toggle('court');b.textContent=c?'Lire la suite':'Réduire';});el.append(b);}});
  dash.draw('res',el=>{const d=dash.data('resultats');el.replaceChildren();
    if(d.status==="error"){el.textContent='Résultats indisponibles.';return;} if(d.status!=="ok"){el.textContent='—';return;}
    const want=(el.dataset.codes||'').split(' ').filter(Boolean);
    const rows=d.data.filter(r=>String(r.codes||'').split(' ').some(c=>want.includes(c)));
    if(!rows.length){el.textContent='Aucun résultat suivi pour l’instant.';return;}
    rows.slice(0,6).forEach(r=>{const b=div('res');b.append(div('rt',r.titre),div('rd',dlabel(r.date)+' · '+r.impacts),div('rr',r.resume));el.append(b);});});
  dash.draw('geo',el=>{const d=dash.data('geo');el.replaceChildren();
    if(d.status==="error"){el.textContent='Contexte indisponible.';return;} if(d.status!=="ok"){el.textContent='—';return;}
    if(!d.data.length){el.textContent='Aucun thème suivi.';return;}
    d.data.forEach(r=>{const b=div('res');const imp=div('rd');
      const tag=document.createElement('span');tag.className='tag '+(r.importance==='Forte'?'dn':r.importance==='Moyenne'?'am':'mu');tag.textContent='Importance '+String(r.importance).toLowerCase();
      imp.append(tag,document.createTextNode(' · '+r.impacts));b.append(div('rt',r.titre),imp,div('rr',r.etat));el.append(b);});});

  // ---------- moniteur ----------
  dash.draw('mon',el=>{const d=dash.data('indices'),s=dash.data('scores');el.replaceChildren();
    if(d.status==="error"){errRow(el,9,'Moniteur indisponible.');return;} if(d.status!=="ok")return;
    let grp=null;
    d.data.forEach(r=>{
      if(r.group!==grp){grp=r.group;const g=document.createElement('tr');g.className='grp';const c=td(String(grp).toUpperCase());c.colSpan=9;g.append(c);el.append(g);}
      const tr=document.createElement('tr');tr.className='row';
      const p1=num(r.px1m),p3=num(r.px3m),sc=num(r.score),dc=num(r.chg1m);
      tr.append(td(r.index,'am'),td(r.name),td(pxf(num(r.px)),'n'),
        td(p1==null?'—':sgn(p1,f1),'n '+(p1>0?'up':p1<0?'dn':'')),td(p3==null?'—':sgn(p3,f1),'n '+(p3>0?'up':p3<0?'dn':'')),
        td(sc==null?'—':f0(sc),'n '+rc(r.regime)),td(dc==null?'—':sgn(dc,f1),'n '+(dc>0?'up':dc<0?'dn':'')));
      const rg=document.createElement('td');const tg=document.createElement('span');tg.className='tag '+rc(r.regime);tg.textContent=r.regime;rg.append(tg);tr.append(rg);
      const sp=document.createElement('td');tr.append(sp);
      if(s.status==="ok"){const pts=s.data.map((x,i)=>[i,num(x[r.index])]).filter(p=>p[1]!=null).slice(-24);
        if(pts.length>1){const w=80,h=16,x=d3.scaleLinear().domain(d3.extent(pts,p=>p[0])).range([1,w-1]),y=d3.scaleLinear().domain([0,100]).range([h-1,1]);
          const svg=d3.select(sp).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label','Score '+r.index+' sur 24 mois');
          svg.append('line').attr('x1',0).attr('x2',w).attr('y1',y(50)).attr('y2',y(50)).style('stroke','#333');
          svg.append('path').attr('d',d3.line().x(p=>x(p[0])).y(p=>y(p[1]))(pts)).style('fill','none').style('stroke','var(--amb)').style('stroke-width',1.2);}}
      const c=["US","FR","DE","EZ","JP","MAT"].includes(r.country)?r.country:'US';tr.addEventListener('click',()=>go(c));
      el.append(tr);});});
  const KEYS=["us_cpi","us_rate","us_y10","us_real","us_usd","ez_cpi","ez_rate","de_y10","fr_y10","jp_rate","jp_y10"];
  const PFX={us:"US",ez:"ZE",de:"DE",fr:"FR",jp:"JP"};
  const goodCls=(r,c)=>r.good==null||c==null||Math.abs(c)<0.02?'':(r.good?'up':'dn');
  dash.draw('keyrates',el=>{const d=dash.data('snapshot');el.replaceChildren();
    if(d.status==="error"){errRow(el,3,'Indisponible.');return;} if(d.status!=="ok")return;
    KEYS.forEach(k=>{const r=d.data.find(x=>x.key===k);if(!r)return;const tr=document.createElement('tr');const v=num(r.value),c=num(r.chg3m);
      tr.append(td(PFX[k.split('_')[0]]+' '+r.label),td(v==null?'—':f2(v)+(r.unit?' '+r.unit:''),'n'),td(c==null?'—':sgn(c,f2),'n '+goodCls(r,c)));el.append(tr);});});
  const today=()=>new Date().toISOString().slice(0,10);
  const stars=n=>'●'.repeat(Math.min(3,+n||0))+'○'.repeat(Math.max(0,3-(+n||0)));
  dash.draw('nextcal',el=>{const d=dash.data('calendrier');el.replaceChildren();
    if(d.status==="error"){errRow(el,3,'Calendrier indisponible.');return;} if(d.status!=="ok")return;
    const t=today();const up=d.data.filter(r=>r.statut!=="Publié"&&r.date>=t).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure)).slice(0,6);
    if(!up.length){errRow(el,3,'Aucune publication à venir dans le calendrier.');return;}
    up.forEach(r=>{const tr=document.createElement('tr');tr.append(td(dlabel(r.date),'am'),td(r.heure),td(r.evenement));el.append(tr);});});
  dash.draw('lastnews',el=>{const d=dash.data('calendrier');el.replaceChildren();
    if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const pub=d.data.filter(r=>r.statut==="Publié").sort((a,b)=>(b.date+b.heure).localeCompare(a.date+a.heure));
    if(!pub.length){el.textContent='Aucune publication suivie pour l’instant. La première sera analysée ici après sa sortie.';return;}
    const r=pub[0];el.append(div('am',dlabel(r.date)+' '+r.heure+' · '+r.evenement),div('',r.resultat||''),div('mu',r.impact||''));});
  dash.draw('cal',el=>{const d=dash.data('calendrier');el.replaceChildren();
    if(d.status==="error"){errRow(el,9,'Calendrier indisponible.');return;} if(d.status!=="ok")return;
    d.data.slice().sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure)).forEach(r=>{const tr=document.createElement('tr');
      tr.append(td(dlabel(r.date),'am'),td(r.heure),td(r.pays),td(r.evenement),td(stars(r.importance),'am'),td(r.actifs,'mu'),
        td(r.statut,r.statut==="Publié"?'up':''),td(r.resultat||'—','wrap'),td(r.impact||'—','wrap'));el.append(tr);});});
  dash.draw('stats',el=>{const d=dash.data('snapshot');el.replaceChildren();
    if(d.status==="error"){errRow(el,5,'Statistiques indisponibles.');return;} if(d.status!=="ok")return;
    d.data.filter(r=>r.country===el.dataset.c).forEach(r=>{const tr=document.createElement('tr');const v=num(r.value),p=num(r.prev),c=num(r.chg3m),u=r.unit?' '+r.unit:'';
      tr.append(td(r.label),td(v==null?'—':f2(v)+u,'n'),td(p==null?'—':f2(p),'n mu'),td(c==null?'—':sgn(c,f2),'n '+goodCls(r,c)),td(r.date,'n mu'));el.append(tr);});});
  dash.draw('pil',el=>{const d=dash.data('piliers');el.replaceChildren();if(d.status!=="ok"||!el.offsetParent)return;
    const rows=d.data.filter(r=>r.index===el.dataset.idx);
    const w=el.clientWidth||260,rh=17,lw=Math.min(170,w*0.52),h=rows.length*rh+4;
    const x=d3.scaleLinear().domain([-1,1]).range([lw,w-40]);
    const svg=d3.select(el).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label','Contribution des piliers au score '+el.dataset.idx);
    svg.append('line').attr('x1',x(0)).attr('x2',x(0)).attr('y1',0).attr('y2',h).style('stroke','#444');
    rows.forEach((r,i)=>{const v=num(r.value)||0,y=i*rh+2;
      svg.append('text').attr('x',0).attr('y',y+11).text(r.label).style('fill','var(--mut)').style('font-size','10.5px');
      svg.append('rect').attr('x',Math.min(x(0),x(v))).attr('y',y+3).attr('width',Math.abs(x(v)-x(0))).attr('height',rh-7).style('fill',v>=0?'var(--up)':'var(--dn)');
      svg.append('text').attr('x',w).attr('y',y+11).attr('text-anchor','end').text(sgn(v,f2)).style('fill','var(--fg)').style('font-size','10.5px');});});
  dash.draw('bt',el=>{const d=dash.data('fiabilite');el.replaceChildren();
    if(d.status==="error"){errRow(el,7,'Tests indisponibles.');return;} if(d.status!=="ok")return;
    const hz=sel?sel.value:'3 mois';
    d.data.filter(r=>r.horizon===hz).forEach(r=>{const tr=document.createElement('tr');const a=num(r.avg),p=num(r.pos),c=num(r.corr);const last=r.regime==="Tous les mois";
      tr.append(td(r.index,'am'),td(r.regime),td(r.n,'n'),td(a==null?'—':sgn(a,f1)+' %','n '+(a>0?'up':a<0?'dn':'')),td(p==null?'—':p+' %','n'),
        td(c==null?'—':f2(c),'n'),td(last?r.verdict:'',r.verdict==="Utile"?'up':r.verdict==="Faible"?'am':'mu'));
      if(last)[...tr.children].forEach(x=>x.classList.add('sep'));el.append(tr);});});

  // ---------- graphiques ----------
  dash.draw('lc',el=>{
    if(!el.offsetParent){return;}
    const left=(el.dataset.series||'').split(',').filter(Boolean).map(ser);
    const right=el.dataset.right?ser(el.dataset.right):null;
    const all=right?left.concat([right]):left;
    const cols=(el.dataset.colors||'0,1,2,3').split(',').map(Number);
    el.replaceChildren();
    if(all.some(s=>s.status==="error")){el.append(div('note','Données indisponibles pour ce graphique.'));return;}
    if(all.some(s=>s.status!=="ok")){el.textContent='—';return;}
    const md=dash.data('macro');const months=md.data.map(r=>r.month);
    const idx=new Map(months.map((m,i)=>[m,i]));
    const pts=s=>s.rows.map(r=>[idx.get(r.month),num(r[s.col])]).filter(p=>p[0]!=null&&p[1]!=null);
    const LP=left.map(pts),RP=right?pts(right):null;
    const pn=el.closest('.pn'),ch=el.closest('.charts'),isMain=pn&&pn.classList.contains('main');
    const wide=window.innerWidth>=1100;
    const mH=Math.max(240,Math.min(400,Math.round(window.innerHeight*0.40)));
    const rws=ch?(+ch.dataset.rows||3):3;
    const h=isMain?(wide?mH:280):(wide?Math.max(90,Math.floor((mH+58-8*(rws-1))/rws)-38):130);
    const w=el.clientWidth||320,isS=el.dataset.bands==="1",unit=el.dataset.unit||'';
    let ext=d3.extent(LP.flat(),p=>p[1]);
    if(isS)ext=[0,100];else{const pad=(ext[1]-ext[0])*0.08||1;ext=[ext[0]-pad,ext[1]+pad];}
    const y=d3.scaleLinear().domain(ext).nice().range([h-20,6]);
    const span=Math.abs(y.domain()[1]-y.domain()[0]);
    const fL=v=>L.format(span<3?",.1f":",.0f")(v);
    const tmp=d3.select(el).append('svg').attr('width',10).attr('height',10);
    const meas=t=>{const n=tmp.append('text').style('font-size','11px').text(t);const l=n.node().getComputedTextLength();n.remove();return l;};
    let yr=null,mr=8,fR=v=>f0(v);
    if(RP&&RP.length){yr=d3.scaleLinear().domain(d3.extent(RP,p=>p[1])).nice().range([h-20,6]);const big=yr.domain()[1]>=10000;fR=v=>big?f0(v/1000)+'k':f0(v);mr=Math.ceil(d3.max(yr.ticks(5).map(v=>meas(fR(v))))||20)+8;}
    const ml=Math.ceil(d3.max(y.ticks(5).map(v=>meas(fL(v)+unit)))||20)+8;
    tmp.remove();
    const x=d3.scaleLinear().domain([0,months.length-1]).range([ml,w-mr]);
    const ttl=pn&&pn.querySelector('.pt')?pn.querySelector('.pt').textContent:'Graphique';
    const svg=d3.select(el).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label',ttl+', mensuel depuis 2021');
    svg.append('g').attr('class','gr').attr('transform','translate('+ml+',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(w-ml-mr)).tickFormat('')).select('.domain').remove();
    svg.append('g').attr('class','ax').attr('transform','translate('+ml+',0)').call(d3.axisLeft(y).ticks(5).tickFormat(v=>fL(v)+unit)).select('.domain').remove();
    if(yr)svg.append('g').attr('class','ax').attr('transform','translate('+(w-mr)+',0)').call(d3.axisRight(yr).ticks(5).tickFormat(fR)).select('.domain').remove();
    const yrs=months.map((m,i)=>[m,i]).filter(d=>d[0].endsWith('-01'));const xt=w<420?yrs.filter((_,i)=>i%2===0):yrs;
    svg.append('g').attr('class','ax').attr('transform','translate(0,'+(h-20)+')').call(d3.axisBottom(x).tickValues(xt.map(d=>d[1])).tickFormat(i=>months[i].slice(0,4)));
    if(isS)[45,55].forEach(v=>svg.append('line').attr('x1',ml).attr('x2',w-mr).attr('y1',y(v)).attr('y2',y(v)).style('stroke',v===55?'var(--up)':'var(--dn)').style('stroke-dasharray','3,3').style('opacity',.7));
    else if(y.domain()[0]<0&&y.domain()[1]>0)svg.append('line').attr('x1',ml).attr('x2',w-mr).attr('y1',y(0)).attr('y2',y(0)).style('stroke','#444');
    const line=sc=>d3.line().x(p=>x(p[0])).y(p=>sc(p[1]));
    if(yr)svg.append('path').attr('d',line(yr)(RP)).style('fill','none').style('stroke','var(--c2)').style('stroke-width',1.3);
    LP.forEach((p,i)=>svg.append('path').attr('d',line(y)(p)).style('fill','none').style('stroke',COL[cols[i]]).style('stroke-width',i===0?1.7:1.3));
    const tip=div('tip');tip.hidden=true;el.append(tip);
    const vl=svg.append('line').attr('y1',6).attr('y2',h-20).style('stroke','var(--amb)').style('opacity',.5).style('display','none');
    const names=pn?[...pn.querySelectorAll('.lg span')].map(s=>s.textContent.trim()):[];
    svg.append('rect').attr('x',ml).attr('y',0).attr('width',Math.max(0,w-ml-mr)).attr('height',h).style('fill','transparent')
      .on('pointermove',ev=>{
        const i=Math.max(0,Math.min(months.length-1,Math.round(x.invert(d3.pointer(ev)[0]))));
        vl.attr('x1',x(i)).attr('x2',x(i)).style('display',null);tip.replaceChildren(div('m',mlabel(months[i])));
        all.forEach((s,k)=>{const r=s.rows.find(r=>r.month===months[i]);const v=r?num(r[s.col]):null;const isR=!!right&&k===all.length-1;
          tip.append(div('',(names[k]||s.col)+' : '+(v==null?'—':(isR?pxf(v):(isS?f0(v):f2(v)+(unit?' '+unit:'')))))); });
        tip.hidden=false;const tw=tip.offsetWidth;let lx=x(i)+10;if(lx+tw>w)lx=x(i)-tw-10;tip.style.left=Math.max(0,lx)+'px';tip.style.top='6px';})
      .on('pointerleave',()=>{tip.hidden=true;vl.style('display','none');});
  });

  // ---------- démarrage ----------
  const h=(location.hash||'').slice(1);
  Promise.all(IDS.map(load)).then(()=>{dash.redrawAll();if(secs.some(s=>s.dataset.fn===h))show(h);});
  dash.redrawAll();
})();
