'use strict';
(function(){
  // ---------- données ----------
  const IDS=['macro','indices','piliers','snapshot','synthese','resultats','geo','calendrier','anticipations','cot','plan','news','hebdo','cothist','sentiment','senthist','cotlegs','scenarios','fil','macrohist','pilhist'];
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
  const f4=L.format(",.4f");const pxf=v=>v==null?"—":(Math.abs(v)>=1000?f0(v):Math.abs(v)<10?f4(v):f2(v));
  const ser=spec=>{const p=spec.split(":");const d=dash.data(p[0]);return {col:p[1],status:d.status,rows:d.status==="ok"?d.data:[]};};
  const td=(t,cls)=>{const e=document.createElement('td');e.textContent=t==null?'':String(t);if(cls)e.className=cls;return e;};
  const errRow=(el,n,msg)=>{const tr=document.createElement('tr');const c=document.createElement('td');c.colSpan=n;c.textContent=msg;tr.append(c);el.append(tr);};
  const rowOf=(src,k,v)=>{const d=dash.data(src);return d.status==="ok"?(d.data.find(r=>String(r[k])===v)||null):null;};
  const div=(cls,text)=>{const e=document.createElement('div');if(cls)e.className=cls;if(text!=null)e.textContent=String(text);return e;};

  // ---------- navigation ----------
  const fks=[...document.querySelectorAll('.fk')],secs=[...document.querySelectorAll('section[data-fn]')];
  const sks=[...document.querySelectorAll('.sk')],grids=[...document.querySelectorAll('#pays .grid[data-c]')];
  const redrawCharts=()=>requestAnimationFrame(()=>{dash.draw('lc');dash.draw('pil');dash.draw('cothist');dash.draw('sentbars');dash.draw('jrstats');});
  function show(fn){fks.forEach(b=>b.setAttribute('aria-selected',b.dataset.fn===fn?'true':'false'));secs.forEach(s=>{s.hidden=s.dataset.fn!==fn;});
    try{history.replaceState(null,'','#'+fn);}catch(e){} redrawCharts();}
  function country(c){sks.forEach(b=>b.setAttribute('aria-selected',b.dataset.c===c?'true':'false'));grids.forEach(g=>{g.hidden=g.dataset.c!==c;});redrawCharts();}
  const go=c=>{show('pays');country(c);};
  // ---------- onglets déplaçables (ordre gardé sur cet appareil) ----------
  const bar=document.querySelector('.bar'),hint=document.getElementById('fk-hint');
  const DEF=fks.map(b=>b.dataset.fn);let KM={};
  const ordGet=()=>{try{const v=JSON.parse(localStorage.getItem('fm_tabs')||'null');return Array.isArray(v)?v:null;}catch(e){return null;}};
  const ordSet=v=>{try{if(v)localStorage.setItem('fm_tabs',JSON.stringify(v));else localStorage.removeItem('fm_tabs');}catch(e){}};
  function renum(){const cur=[...bar.querySelectorAll('.fk')];KM={};cur.forEach((b,i)=>{KM[String(i+1)]=b.dataset.fn;});}
  function applyOrder(ord){let o=Array.isArray(ord)?ord.filter((f,i)=>DEF.includes(f)&&ord.indexOf(f)===i):null;
    if(o&&o.length){DEF.forEach(f=>{if(!o.includes(f)){const i=DEF.indexOf(f);const nx=DEF.slice(i+1).find(x=>o.includes(x));if(nx)o.splice(o.indexOf(nx),0,f);else o.push(f);}});}else o=DEF;
    o.forEach(f=>{const b=fks.find(x=>x.dataset.fn===f);bar.insertBefore(b,hint);});renum();}
  applyOrder(ordGet());
  if(hint)hint.addEventListener('dblclick',()=>{ordSet(null);applyOrder(DEF);});
  let drag=null,suppress=false;
  // Les mouvements sont suivis sur toute la page : déplacer l'onglet dans la barre
  // lui fait perdre la capture du pointeur, d'où le blocage à une seule case.
  const place=x=>{const b=drag.b;const cur=[...bar.querySelectorAll('.fk')].filter(o=>o!==b);
    let ref=hint;for(const o of cur){const r=o.getBoundingClientRect();if(x<r.left+r.width/2){ref=o;break;}}
    if(b.nextElementSibling!==ref)bar.insertBefore(b,ref);
    const br=bar.getBoundingClientRect();if(x<br.left+30)bar.scrollLeft-=12;else if(x>br.right-30)bar.scrollLeft+=12;};
  const finish=()=>{const st=drag;if(!st)return;clearTimeout(st.t);drag=null;
    if(st.on){st.b.classList.remove('drag');bar.classList.remove('dragging');document.body.classList.remove('fkdrag');
      suppress=true;setTimeout(()=>{suppress=false;},60);renum();ordSet([...bar.querySelectorAll('.fk')].map(x=>x.dataset.fn));}};
  document.addEventListener('pointermove',e=>{const st=drag;if(!st||e.pointerId!==st.id)return;
    if(!st.on){if(Math.abs(e.clientX-st.x)>8||Math.abs(e.clientY-st.y)>8){clearTimeout(st.t);drag=null;}return;}
    e.preventDefault();place(e.clientX);},{passive:false});
  document.addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.id)finish();});
  document.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id&&!drag.on)finish();});
  document.addEventListener('touchmove',e=>{if(drag&&drag.on){e.preventDefault();const t=e.touches[0];if(t)place(t.clientX);}},{passive:false});
  document.addEventListener('touchend',()=>{if(drag&&drag.on)finish();});
  document.addEventListener('touchcancel',()=>{if(drag&&drag.on)finish();});
  fks.forEach(b=>{
    b.addEventListener('pointerdown',e=>{if(e.button!==0)return;
      const st={b,id:e.pointerId,x:e.clientX,y:e.clientY,on:false,t:0};
      st.t=setTimeout(()=>{st.on=true;b.classList.add('drag');bar.classList.add('dragging');document.body.classList.add('fkdrag');
        if(navigator.vibrate)try{navigator.vibrate(15);}catch(_){}},280);
      drag=st;});
    b.addEventListener('contextmenu',e=>{if(drag&&drag.b===b)e.preventDefault();});
    b.addEventListener('click',e=>{if(suppress){e.preventDefault();return;}show(b.dataset.fn);});
  });
  sks.forEach(b=>b.addEventListener('click',()=>country(b.dataset.c)));
  document.addEventListener('keydown',e=>{if(e.target&&/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName))return;
    const m=KM[e.key];if(m)show(m);});

  function arrange(ch,ps){const th=ps.filter(p=>!p.classList.contains('main'));const n=th.length;
    const cols=n<=3?1:2,rows=Math.max(1,Math.ceil(n/cols));
    ch.classList.remove('c1','c2','r1','r2','r3');ch.classList.add('c'+cols,'r'+Math.min(3,rows));ch.dataset.rows=String(rows);
    ps.forEach(p=>p.classList.remove('span2'));if(cols===2&&n%2===1)th[n-1].classList.add('span2');}
  grids.forEach(g=>{const ch=g.querySelector('.charts');const ps=[...g.querySelectorAll('.charts>.pn')];
    if(ps[0])ps[0].classList.add('main');if(ch)arrange(ch,ps);
    ps.forEach(p=>p.addEventListener('click',()=>{if(p.classList.contains('main'))return;
      ps.forEach(q=>q.classList.toggle('main',q===p));arrange(ch,ps);redrawCharts();}));});
  let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(redrawCharts,150);});

  // ---------- lexique ----------
  const GL={
    cpi:["Inflation (CPI, IPCH)","Hausse des prix sur un an. Plus elle est haute, plus la banque centrale garde ses taux élevés, ce qui pèse sur les actions et soutient la devise."],
    pce:["PCE","L'indice d'inflation préféré de la Fed (dépenses des ménages). Il compte plus pour la Fed que le CPI."],
    taux:["Taux directeur","Le taux auquel la banque centrale prête aux banques. Il fixe le prix de l'argent dans toute l'économie."],
    y10:["Taux à 10 ans","Ce que l'État paie pour emprunter sur 10 ans. Il sert de référence pour valoriser les actions : quand il monte, les actions de croissance (tech) valent moins."],
    tauxreel:["Taux réel","Taux à 10 ans moins l'inflation attendue. C'est le vrai rendement d'un placement sans risque. Quand il monte, l'or et la tech souffrent en général."],
    chomage:["Chômage","Part de la population active sans emploi. Un chômage qui monte signale un ralentissement ; la banque centrale peut alors baisser ses taux."],
    nfp:["NFP (emploi américain)","Nombre d'emplois créés le mois passé aux États-Unis hors agriculture. Publié le 1er vendredi du mois à 14:30 : la news qui fait le plus bouger les marchés."],
    ip:["Production industrielle","Volume produit par les usines, mines et énergie. Un indicateur de la santé de l'économie réelle."],
    ism:["ISM / PMI","Enquêtes auprès des directeurs d'achat. Au-dessus de 50 = activité en expansion, en dessous = contraction. Elles sortent avant les chiffres officiels."],
    nfci:["Conditions financières (NFCI)","Indice de la Fed de Chicago : facilité à emprunter, volatilité, crédit. Au-dessus de 0 = conditions plus serrées que la moyenne, mauvais pour le risque."],
    dollar:["Dollar (indice large)","Valeur du dollar face à un panier de devises. Un dollar fort pèse sur l'or, le pétrole et les bénéfices des multinationales américaines."],
    benef:["Bénéfices des entreprises","Profits des entreprises américaines (BEA). Avec les taux, c'est la moitié de l'équation : prix d'une action = bénéfices × multiple."],
    multiple:["Multiple (PER)","Combien le marché paie pour 1 € de bénéfice. Il baisse quand les taux montent, même si les bénéfices ne changent pas."],
    cotindex:['Positionnement extrême','On place la position nette d’aujourd’hui dans sa fourchette des 3 dernières années : 0 % = la position la plus vendeuse de la période, 100 % = la plus acheteuse. Au-dessus de 90 % ou en dessous de 10 %, le positionnement est extrême : il reste peu d’acheteurs (ou de vendeurs) pour pousser encore dans ce sens.'],
    sentiment:['Sentiment des particuliers','La part des clients particuliers d’un courtier (ici IG) qui sont acheteurs sur un marché. Comme la majorité des particuliers perd de l’argent, beaucoup de traders lisent ce chiffre à contre-courant : une foule très acheteuse est un signe de fragilité, pas de force.'],
    banques:['Prévisions des banques','Avant les grosses publications, les économistes des grandes banques (Goldman Sachs, JPMorgan…) publient leur prévision. Quand plusieurs banques sérieuses s’écartent du consensus dans le même sens, le risque de surprise de ce côté augmente.'],
    zone:['Zone attendue','La zone où se regroupe la majorité des prévisions des économistes (par ex. 50 à 80 k avec un consensus à 62 k). Un chiffre qui sort de cette zone est une vraie surprise, même s’il reste dans la fourchette complète (survole la case pour la voir).'],
    consensus:["Attendu (consensus)","La moyenne des prévisions des économistes avant la publication. C'est la référence à laquelle le marché compare le chiffre."],
    precedent:["Précédent","Le chiffre du mois (ou du trimestre) d'avant, parfois révisé au moment de la nouvelle publication."],
    surprise:["Surprise","L'écart entre le réel et l'attendu. Une inflation au-dessus de l'attendu est une mauvaise surprise pour les actions, même si elle baisse par rapport au mois d'avant."],
    anticipations:["Anticipations de taux","Probabilités calculées à partir des contrats à terme sur les taux. Elles montrent ce que le marché a déjà intégré dans les prix."],
    cot:["Rapport COT","Publié chaque vendredi par la CFTC (le régulateur des marchés à terme américains), avec les positions du mardi précédent : qui achète et qui vend chaque contrat."],
    gerants:["Gérants d'actifs","Fonds de pension, assureurs, fonds d'investissement. Ils sont presque toujours acheteurs d'actions sur le long terme : regarde surtout l'évolution de leur position."],
    speculatifs:["Fonds spéculatifs","Hedge funds et CTA (fonds qui suivent les tendances). Ils changent vite de côté : des positions extrêmes annoncent souvent un retournement."],
    groupe:["Groupe d'acteurs","La CFTC classe les participants par type. On suit surtout les gérants d'actifs (long terme) et les fonds spéculatifs (court terme)."],
    netoi:["Net / positions ouvertes","Position nette rapportée au total des contrats ouverts. Plus c'est extrême, plus le marché est chargé d'un côté."],
    semaine:["Semaine %","Variation entre la clôture du vendredi précédent et la dernière clôture."],
    moymens:["Tendance 1 m / 3 m","Variation de la moyenne mensuelle du prix sur 1 et 3 mois : la tendance de fond, pas le mouvement des derniers jours."],
    piliers:["Ce que disent les indicateurs","Chaque indicateur est noté de −1 (frein) à +1 (soutien) selon sa variation sur 3 mois par rapport à ses variations habituelles. Il n'y a volontairement pas de total."],
    tankan:["Tankan","Grande enquête trimestrielle de la Banque du Japon auprès des entreprises. Elle guide ses décisions de taux."],
    ecart:["Écart de taux","Différence de rendement entre deux pays (par exemple taux à 10 ans américain moins allemand). Quand l'écart s'élargit en faveur des États-Unis, l'argent va vers le dollar et EUR/USD baisse en général."],
    paire:["Paire de devises","EUR/USD = combien de dollars pour 1 euro. Si la paire monte, l'euro se renforce face au dollar."],
    dxy:["Indice dollar (DXY)","Valeur du dollar face à six devises, l'euro pesant pour plus de la moitié. Le graphique utilise l'indice large de la Fed, qui suit la même tendance."],
    gilt:["Gilt","Obligation d'État britannique. Le taux du gilt à 10 ans est l'équivalent britannique du taux à 10 ans américain."],
    opep:["OPEP+","Les pays producteurs de pétrole (Arabie saoudite, Russie…) qui fixent ensemble leurs quotas de production. Moins de production = prix plus haut."]};
  const LABG={"Inflation (a/a)":"cpi","Taux directeur":"taux","Taux 10 ans":"y10","Taux réel 10 ans":"tauxreel","Chômage":"chomage","Prod. industrielle (a/a)":"ip","Conditions fin. (NFCI)":"nfci","Dollar (indice large)":"dollar","Bénéfices des entreprises (a/a)":"benef"};
  function gl(el,k){if(k&&GL[k]){el.dataset.g=k;el.classList.add('g');}return el;}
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
  const PXCOL={ES:"px_es",NQ:"px_nq",YM:"px_ym",FCE:"px_fce",FDAX:"px_fdax",FESX:"px_fesx",NKD:"px_nkd",CL:"px_cl",GC:"px_gc",SI:"px_si",EURUSD:"px_eurusd",GBPUSD:"px_gbpusd",DXY:"px_dxy"};
  const pc=(v,cls)=>td(v==null?'—':sgn(v,f1),'n '+(v>0?'up':v<0?'dn':'')+(cls?' '+cls:''));
  dash.draw('mon',el=>{const d=dash.data('indices'),m=dash.data('macro');el.replaceChildren();
    if(d.status==="error"){errRow(el,8,'Moniteur indisponible.');return;} if(d.status!=="ok")return;
    let grp=null;
    d.data.forEach(r=>{
      if(r.group!==grp){grp=r.group;const g=document.createElement('tr');g.className='grp';const c=td(String(grp).toUpperCase());c.colSpan=8;g.append(c);el.append(g);}
      const tr=document.createElement('tr');tr.className='row';
      const p=td(pxf(num(r.px)),'n');if(r.pxsrc)p.title=r.pxsrc;
      tr.append(td(r.index,'am'),td(r.name),p,td(r.pxdate?dlabel(r.pxdate):'—','mu'),pc(num(r.pxwk)),pc(num(r.px1m)),pc(num(r.px3m)));
      const sp=document.createElement('td');tr.append(sp);const col=PXCOL[r.index];
      if(col&&m.status==="ok"){const pts=m.data.map((x,i)=>[i,num(x[col])]).filter(q=>q[1]!=null).slice(-24);
        if(pts.length>1){const w=80,h=16,x=d3.scaleLinear().domain(d3.extent(pts,q=>q[0])).range([1,w-1]),y=d3.scaleLinear().domain(d3.extent(pts,q=>q[1])).range([h-1,1]);
          const svg=d3.select(sp).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label','Prix '+r.index+' sur 24 mois');
          svg.append('path').attr('d',d3.line().x(q=>x(q[0])).y(q=>y(q[1]))(pts)).style('fill','none').style('stroke','var(--amb)').style('stroke-width',1.2);}}
      const c=["US","FR","DE","EZ","JP","MAT","UK","FX"].includes(r.country)?r.country:'US';tr.addEventListener('click',()=>go(c));
      el.append(tr);});});
  const LS={get(k,d){try{const v=localStorage.getItem('fm_'+k);return v==null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem('fm_'+k,v);}catch(e){}}};
  const KEYS=["us_cpi","us_rate","us_y10","us_real","us_usd","ez_cpi","ez_rate","de_y10","fr_y10","uk_cpi","uk_rate","uk_y10","jp_rate","jp_y10"];
  const PFX={us:"US",ez:"ZE",de:"DE",fr:"FR",jp:"JP",uk:"UK"};
  const goodCls=(r,c)=>r.good==null||c==null||Math.abs(c)<0.02?'':(r.good?'up':'dn');
  const KRN={US:1,EZ:1,FR:1,DE:1,UK:1,JP:1};let KR=KRN[LS.get('kr')]?LS.get('kr'):'US';
  const krb=[...document.querySelectorAll('[data-kr]')];const krSync=()=>krb.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kr===KR)));krSync();
  krb.forEach(b=>b.addEventListener('click',()=>{KR=b.dataset.kr;LS.set('kr',KR);krSync();dash.draw('keyrates');}));
  dash.draw('keyrates',el=>{const d=dash.data('snapshot');el.replaceChildren();
    if(d.status==="error"){errRow(el,3,'Indisponible.');return;} if(d.status!=="ok")return;
    d.data.filter(r=>r.country===KR).forEach(r=>{const tr=document.createElement('tr');const v=num(r.value),c=num(r.chg3m);
      tr.append(gl(td(r.label),LABG[r.label]),td(v==null?'—':f2(v)+(r.unit?' '+r.unit:''),'n'),td(c==null?'—':sgn(c,f2),'n '+goodCls(r,c)));el.append(tr);});});
  const today=()=>new Date().toISOString().slice(0,10);
  const stars=n=>'●'.repeat(Math.min(3,+n||0))+'○'.repeat(Math.max(0,3-(+n||0)));
  dash.draw('nextcal',el=>{const d=dash.data('calendrier');el.replaceChildren();
    if(d.status==="error"){errRow(el,4,'Calendrier indisponible.');return;} if(d.status!=="ok")return;
    const t=today();const up=d.data.filter(r=>r.statut!=="Publié"&&r.date>=t).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure)).slice(0,6);
    if(!up.length){errRow(el,4,'Aucune publication à venir dans le calendrier.');return;}
    up.forEach(r=>{const tr=document.createElement('tr');tr.append(td(dlabel(r.date),'am'),td(r.heure),td(r.evenement,'wrap'),td(r.attendu||'—','n'));el.append(tr);});});
  dash.draw('lastnews',el=>{const d=dash.data('calendrier');el.replaceChildren();
    if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const pub=d.data.filter(r=>r.statut==="Publié").sort((a,b)=>(b.date+b.heure).localeCompare(a.date+a.heure));
    if(!pub.length){el.textContent='Aucune publication suivie pour l’instant. La première sera analysée ici après sa sortie.';return;}
    const r=pub[0];el.append(div('am',dlabel(r.date)+' '+r.heure+' · '+r.evenement),div('',(r.resultat?'Réel '+r.resultat:'')+(r.attendu?' · attendu '+r.attendu:'')+(r.surprise?' · '+r.surprise:'')),div('mu',r.impact||''));});
  // ---------- filtres du calendrier ----------
  const CF={pays:LS.get('cf_pays',''),imp:LS.get('cf_imp',''),act:LS.get('cf_act',''),pub:LS.get('cf_pub','1')};
  const cfp=document.getElementById('cf-pays'),cfi=document.getElementById('cf-imp'),cfa=document.getElementById('cf-act'),cfu=document.getElementById('cf-pub'),cfn=document.getElementById('cf-n');
  if(cfp){cfp.value=CF.pays;cfi.value=CF.imp;cfu.checked=CF.pub==='1';
    [[cfp,'pays'],[cfi,'imp'],[cfa,'act']].forEach(([e,k])=>e.addEventListener('change',()=>{CF[k]=e.value;LS.set('cf_'+k,e.value);dash.draw('cal');}));
    cfu.addEventListener('change',()=>{CF.pub=cfu.checked?'1':'0';LS.set('cf_pub',CF.pub);dash.draw('cal');});
    document.getElementById('cf-raz').addEventListener('click',()=>{CF.pays=CF.imp=CF.act='';CF.pub='1';cfp.value=cfi.value=cfa.value='';cfu.checked=true;['pays','imp','act'].forEach(k=>LS.set('cf_'+k,''));LS.set('cf_pub','1');dash.draw('cal');});}
  const codesOf=r=>String(r.actifs||'').toUpperCase().split(/[^A-Z0-9]+/).filter(c=>c&&c!=='TOUS');
  const isAll=r=>/^\s*tous\b/i.test(String(r.actifs||''));
  function calRows(){const d=dash.data('calendrier');if(d.status!=="ok")return null;
    if(cfa&&cfa.options.length<=1){const set=new Set();d.data.forEach(r=>codesOf(r).forEach(c=>set.add(c)));
      [...set].sort().forEach(c=>{const o=document.createElement('option');o.value=c;o.textContent=c;cfa.append(o);});cfa.value=CF.act;if(cfa.value!==CF.act)CF.act='';}
    return d.data.filter(r=>(!CF.pays||r.pays===CF.pays)&&(!CF.imp||(+r.importance||0)>=+CF.imp)&&(!CF.act||isAll(r)||codesOf(r).includes(CF.act))&&(CF.pub==='1'||r.statut!=="Publié"));}

  const OPEN=new Set();
  const surTag=su=>{su=String(su||'');if(!su)return['—',''];const hz=/hors (zone|fourchette)/i.test(su)?' !':'';
    if(/^au-dessus|^supérieur/i.test(su))return['▲ Au-dessus'+hz,'surp up'];if(/^en dessous|^inférieur/i.test(su))return['▼ En dessous'+hz,'surp dn'];
    if(/^conforme/i.test(su))return['= Conforme',''];return[su,''];};
  const ell=(t,cls)=>{const c=td(t||'—',(cls||'')+' el');if(t)c.title=t;return c;};
  function calDet(r){const tr=document.createElement('tr');tr.className='det';const c=document.createElement('td');c.colSpan=12;
    const g=div('detg');const kv=(k,v)=>{if(!v)return;const b=div('kv');b.append(Object.assign(document.createElement('span'),{className:'mu',textContent:k}),Object.assign(document.createElement('span'),{textContent:v}));g.append(b);};
    kv('Événement',r.evenement);kv('Heure',r.heure);kv('Actifs',r.actifs);kv('Précédent',r.precedent);kv('Attendu',r.attendu);kv('Zone attendue',r.zone);kv('Fourchette complète',r.fourchette);kv('Réel',r.resultat);kv('Surprise',r.surprise);
    c.append(g);
    if(r.impact){const l=div('detl');l.append(Object.assign(document.createElement('b'),{textContent:'Lecture : '}),document.createTextNode(r.impact));c.append(l);}
    if(Array.isArray(r.banques)&&r.banques.length){const t=document.createElement('table');t.className='detb';const tb=document.createElement('tbody');
      r.banques.forEach(bk=>{const x=document.createElement('tr');x.append(td(bk.banque,'am'),td(bk.prevision||'—','n'),td(bk.note||'','wrap mu'));tb.append(x);});t.append(tb);
      const h=div('mu','Prévisions des banques');c.append(h,t);}
    if(!r.impact&&!(r.banques&&r.banques.length)&&r.statut!=="Publié")c.append(div('mu','La lecture et les prévisions des banques s’afficheront ici avant et après la publication.'));
    tr.append(c);return tr;}
  dash.draw('cal',el=>{const d=dash.data('calendrier');el.replaceChildren();
    if(d.status==="error"){errRow(el,12,'Calendrier indisponible.');return;} if(d.status!=="ok")return;
    const rows=calRows()||[];if(cfn)cfn.textContent=rows.length+' / '+d.data.length+' événements';
    if(!rows.length){errRow(el,12,'Aucun événement ne correspond à ces filtres.');return;}
    rows.slice().sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure)).forEach(r=>{const tr=document.createElement('tr');
      tr.className='crow'+(r.statut==="Publié"?' pub':'');tr.tabIndex=0;tr.setAttribute('role','button');
      const id=r.id||(r.date+r.evenement);const open=OPEN.has(id);tr.setAttribute('aria-expanded',open?'true':'false');
      const [st,sc]=surTag(r.surprise);const extra=(r.impact||(r.banques&&r.banques.length))?'●':'';
      const hr=String(r.heure||'').replace(/après la clôture.*/i,'ap. clôture').replace(/avant l.ouverture.*/i,'av. ouverture');
      tr.append(td(dlabel(r.date),'am'),ell(hr),td(r.pays),ell(r.evenement),td(stars(r.importance),'am'),ell(r.actifs,'mu'),
        ell(r.precedent,'n mu'),ell(r.attendu,'n'),(()=>{const c=ell(r.zone,'n');if(r.fourchette)c.title='Zone : '+(r.zone||'—')+' · fourchette complète : '+r.fourchette;return c;})(),ell(r.resultat,'n'+(r.resultat?' am':'')),td(st,sc),td((open?'▾':'▸')+(extra?' '+extra:''),'mu chev'));
      const toggle=()=>{if(OPEN.has(id))OPEN.delete(id);else OPEN.add(id);dash.draw('cal');};
      tr.addEventListener('click',toggle);tr.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});
      el.append(tr);if(open)el.append(calDet(r));});});
  dash.draw('stats',el=>{const d=dash.data('snapshot');el.replaceChildren();
    if(d.status==="error"){errRow(el,5,'Statistiques indisponibles.');return;} if(d.status!=="ok")return;
    d.data.filter(r=>r.country===el.dataset.c).forEach(r=>{const tr=document.createElement('tr');const v=num(r.value),p=num(r.prev),c=num(r.chg3m),u=r.unit?' '+r.unit:'';
      tr.append(gl(td(r.label),LABG[r.label]),td(v==null?'—':f2(v)+u,'n'),td(p==null?'—':f2(p),'n mu'),td(c==null?'—':sgn(c,f2),'n '+goodCls(r,c)),td(r.date,'n mu'));el.append(tr);});});
  dash.draw('pil',el=>{const d=dash.data('piliers');el.replaceChildren();if(d.status!=="ok"||!el.offsetParent)return;
    const rows=d.data.filter(r=>r.index===el.dataset.idx);
    const w=el.clientWidth||260,rh=17,lw=Math.min(170,w*0.52),h=rows.length*rh+4;
    const x=d3.scaleLinear().domain([-1,1]).range([lw,w-40]);
    const svg=d3.select(el).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label','Sens de chaque indicateur pour '+el.dataset.idx);
    svg.append('line').attr('x1',x(0)).attr('x2',x(0)).attr('y1',0).attr('y2',h).style('stroke','var(--zero)');
    rows.forEach((r,i)=>{const v=num(r.value)||0,y=i*rh+2;
      svg.append('text').attr('x',0).attr('y',y+11).text(r.label).style('fill','var(--mut)').style('font-size','10.5px');
      svg.append('rect').attr('x',Math.min(x(0),x(v))).attr('y',y+3).attr('width',Math.abs(x(v)-x(0))).attr('height',rh-7).style('fill',v>=0?'var(--up)':'var(--dn)');
      svg.append('text').attr('x',w).attr('y',y+11).attr('text-anchor','end').text(sgn(v,f2)).style('fill','var(--fg)').style('font-size','10.5px');});});
  // ---------- InvestingLive ----------
  // ---------- filtre « Mes actifs » (onglet NEWS) ----------
  const NFG={IDX:['NQ','ES','YM','RTY'],FR:['FCE'],DE:['FDAX'],EZ:['FESX'],MET:['GC','SI'],CL:['CL'],EURUSD:['EURUSD','DXY'],GBPUSD:['GBPUSD','DXY']};
  const NFL={IDX:'Nasdaq et S&P 500',FR:'France (CAC 40)',DE:'Allemagne (DAX)',EZ:'Zone euro (Euro Stoxx 50)',MET:'Or et argent',CL:'Pétrole',EURUSD:'EUR/USD',GBPUSD:'GBP/USD'};
  let NF=(LS.get('nf','')||'').split(',').filter(k=>NFG[k]);
  const nfbtn=[...document.querySelectorAll('[data-nf]')];
  const nfSync=()=>nfbtn.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.nf==='ALL'?!NF.length:NF.includes(b.dataset.nf))));
  nfSync();
  nfbtn.forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.nf;if(k==='ALL')NF=[];else NF=NF.includes(k)?NF.filter(x=>x!==k):NF.concat(k);
    LS.set('nf',NF.join(','));nfSync();['news','earnup','earnlast','nextpub'].forEach(n=>dash.draw(n));}));
  const nfCodes=()=>NF.flatMap(k=>NFG[k]);
  const nfOk=s=>{if(!NF.length)return true;const t=String(s||'');if(/tous/i.test(t))return true;const cs=t.split(/[\s,·]+/);return nfCodes().some(c=>cs.includes(c));};
  const nfLabel=()=>NF.map(k=>NFL[k]).join(', ');
  const nfNote=(el,n,tot)=>{if(NF.length)el.append(div('rd mu','Filtre « '+nfLabel()+' » : '+n+' sur '+tot+'.'));};
  const locDay=(d=new Date())=>d.toLocaleDateString('sv-SE');
  const evTime=r=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(r.heure||''));if(!m)return null;const t=new Date(r.date+'T00:00:00');t.setHours(+m[1],+m[2],0,0);return t;};
  dash.draw('nextpub',el=>{const d=dash.data('calendrier');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const t=locDay(),lim=locDay(new Date(Date.now()+7*DAY));
    const all=d.data.filter(r=>r.date>=t&&r.date<=lim&&num(r.importance)>=2&&!isEarn(r)).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure));
    const ev=all.filter(r=>nfOk(r.actifs));
    if(!ev.length){el.append(div('note',NF.length?'Aucune publication importante pour '+nfLabel()+' dans les 7 prochains jours.':'Aucune publication importante dans les 7 prochains jours.'));return;}
    ev.slice(0,10).forEach(r=>{const b=div('res');b.append(div('rt',(num(r.importance)>=3?'★★★ ':'★★ ')+r.evenement),div('rd',dlabel(r.date)+(r.heure?' · '+r.heure:'')+(r.actifs?' · '+r.actifs:'')));
      const x=r.statut==='Publié'?['Réel : '+(r.resultat||'—'),r.surprise||''].filter(Boolean).join(' · '):[r.attendu?'Attendu : '+r.attendu:'',r.zone?'zone '+r.zone:''].filter(Boolean).join(' · ');
      if(x)b.append(div('rr',x));el.append(b);});
    nfNote(el,ev.length,all.length);});
  const isEarn=r=>/résultats|results|earnings|GTC|re:Invent|conférence|keynote/i.test(String(r.evenement||''));
  dash.draw('earnup',el=>{const d=dash.data('calendrier');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const t=today(),lim=new Date(pd(t).getTime()+8*DAY).toISOString().slice(0,10);
    const ev=d.data.filter(r=>isEarn(r)&&r.date>=t&&r.date<=lim&&nfOk(r.actifs)).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure));
    if(!ev.length){el.append(div('note',NF.length?'Aucun résultat d\'entreprise pour '+nfLabel()+' dans les 7 prochains jours.':'Aucun résultat majeur ni rendez-vous tech prévu dans les 7 prochains jours.'));return;}
    ev.forEach(r=>{const b=div('res');b.append(div('rt',r.evenement),div('rd',dlabel(r.date)+(r.heure?' · '+r.heure:'')+(r.actifs?' · '+r.actifs:'')+(r.statut==="Publié"?' · publié':'')));
      const x=[r.attendu?'Attendu : '+r.attendu:'',r.resultat?'Réel : '+r.resultat:'',r.impact&&!/^Lecture complète/.test(r.impact)?r.impact:''].filter(Boolean).join(' · ');if(x)b.append(div('rr',x));el.append(b);});
    el.append(div('rd mu','Tirés du calendrier. Les grosses publications tech font souvent bouger NQ après la clôture US (22h).'));});
  dash.draw('earnlast',el=>{const d=dash.data('resultats');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const rs=d.data.filter(r=>nfOk(r.codes));if(!rs.length){el.append(div('note','Aucun résultat récent pour '+nfLabel()+'.'));return;}
    rs.sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6).forEach(r=>{const b=div('res');
      b.append(div('rt',r.titre),div('rd',dlabel(r.date)+(r.impacts?' · '+r.impacts:'')),div('rr',r.resume||''));el.append(b);});});
  function allNews(){const d=dash.data('news'),f=dash.data('fil');const seen=new Set(),out=[];
    [f.status==='ok'?f.data:[],d.status==='ok'?d.data:[]].forEach(L=>L.forEach(n=>{if(!n)return;const k=String(n.url||'')||(n.date+n.heure+n.resume);if(seen.has(k))return;seen.add(k);out.push(n);}));
    out.sort((x,y)=>(String(y.date)+' '+String(y.heure||'')).localeCompare(String(x.date)+' '+String(x.heure||'')));
    return {ok:d.status==='ok'||f.status==='ok',err:d.status==='error'&&f.status==='error',data:out};}
  const NSRC=[[/^https:\/\/investinglive\.com\//,'InvestingLive'],[/^https:\/\/www\.apollo\.com\//,'Apollo (Daily Spark)']];
  function newsSrc(n){const u=String(n.url||'');const m=NSRC.find(x=>x[0].test(u));return m?m[1]:'';}
  function newsItem(n){const b=div('res');const src=newsSrc(n);const h=div('rd');
      if(src)h.append(Object.assign(document.createElement('b'),{className:'nsrc',textContent:src}),document.createTextNode(' · '));
      h.append(document.createTextNode(dlabel(n.date)+' '+(n.heure||'')+' · '+(n.theme||'')+(n.codes?' · '+n.codes:'')));
      const t=div('rr');t.append(document.createTextNode((n.resume||'')+' '));
      const u=String(n.url||'');if(src){const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Lire →';a.className='lnk';t.append(a);}
      b.append(h,t);if(n.pourquoi){const p=div('rr npq');p.append(Object.assign(document.createElement('b'),{textContent:'Pourquoi ça compte : '}),document.createTextNode(String(n.pourquoi)));b.append(p);}return b;}
  dash.draw('news',el=>{const d=allNews();el.replaceChildren();if(!d.ok){el.textContent=d.err?'Indisponible.':'—';return;}
    const inN=!!el.closest('#news');const ns=d.data.filter(n=>!inN||nfOk(n.codes));if(!ns.length){el.textContent=NF.length&&inN?'Aucune actualité récente pour '+nfLabel()+'.':'Pas de résumé pour l’instant.';return;}
    const first=inN?15:8;ns.slice(0,first).forEach(n=>el.append(newsItem(n)));
    if(inN&&ns.length>first){const more=document.createElement('button');more.type='button';more.className='scb nmore';more.textContent='Voir les '+(ns.length-first)+' autres articles';
      more.addEventListener('click',()=>{const frag=document.createDocumentFragment();ns.slice(first).forEach(n=>frag.append(newsItem(n)));more.replaceWith(frag);});el.append(more);}
    if(inN)nfNote(el,ns.length,d.data.length);
    const s=div('rd mu','Sources : InvestingLive et Apollo Daily Spark (résumés écrits pour Fractal Macro).');el.append(s);});
  // ---------- notifications (appli ouverte, sans serveur) ----------
  (function(){const btn=document.getElementById('nnot'),note=document.getElementById('nnote');if(!btn)return;
    if(!('Notification' in window)){if(note)note.textContent='Notifications non disponibles sur cet appareil (sur iPhone, Apple les réserve aux applis avec serveur).';return;}
    btn.hidden=false;let on=LS.get('nnot')==='1'&&Notification.permission==='granted';
    const sync=()=>{btn.setAttribute('aria-pressed',String(on));btn.textContent='Notifications : '+(on?'activées':'désactivées');
      if(note)note.textContent=on?'Tant que Fractal Macro reste ouvert (même en arrière-plan), tu es prévenu pour tes actifs : nouvelle actualité, 10 min avant une publication, et à la sortie du chiffre.':'';};
    sync();
    btn.addEventListener('click',()=>{if(on){on=false;LS.set('nnot','0');sync();return;}
      Notification.requestPermission().then(p=>{on=p==='granted';LS.set('nnot',on?'1':'0');sync();if(on)tick(true);}).catch(()=>{});});
    const seenGet=k=>{try{return new Set(JSON.parse(LS.get(k,'[]')));}catch(e){return new Set();}};
    const seenSet=(k,s)=>LS.set(k,JSON.stringify([...s].slice(-300)));
    const notify=(title,body,tag)=>{try{new Notification(title,{body:String(body).slice(0,240),tag});}catch(e){}};
    const tagOf=s=>{const cs=String(s||'').split(/[\s,·]+/);const k=Object.keys(NFG).find(g=>NFG[g].some(c=>cs.includes(c)));return k?NFL[k]:'Marchés';};
    function tick(init){if(!on)return;Promise.all([load('news'),load('fil'),load('calendrier')]).then(()=>{
      ['news','nextpub','earnup','cal'].forEach(n=>dash.draw(n));
      const first=LS.get('nn_init')!=='1'||init;
      const sn=seenGet('nn_news'),sp=seenGet('nn_pub'),sb=seenGet('nn_soon');
      const nd=allNews(),cd=dash.data('calendrier');
      if(nd.ok)nd.data.forEach(n=>{const k=n.url||n.resume;if(sn.has(k))return;sn.add(k);if(!first&&nfOk(n.codes))notify('Fractal Macro · '+tagOf(n.codes),n.resume,'n'+k);});
      if(cd.status==='ok'){const now=Date.now();cd.data.forEach(r=>{if(num(r.importance)<2||!nfOk(r.actifs))return;
        if(r.statut==='Publié'&&!sp.has(r.id)){sp.add(r.id);if(!first)notify('Publié · '+r.evenement,'Réel '+(r.resultat||'—')+(r.attendu?' · attendu '+r.attendu:'')+(r.surprise?' · '+r.surprise:''),'p'+r.id);}
        const t=evTime(r);if(r.statut!=='Publié'&&t&&!sb.has(r.id)){const dt=t.getTime()-now;if(dt>0&&dt<=12*60*1000){sb.add(r.id);notify('Dans '+Math.max(1,Math.round(dt/60000))+' min · '+r.evenement,(r.heure||'')+(r.attendu?' · attendu '+r.attendu:'')+(r.zone?' (zone '+r.zone+')':''),'s'+r.id);}}});}
      seenSet('nn_news',sn);seenSet('nn_pub',sp);seenSet('nn_soon',sb);LS.set('nn_init','1');});}
    // vérifie toutes les minutes pour les rappels « dans 10 min », recharge les données toutes les 5 min
    let n=0;setInterval(()=>{if(!on)return;n++;if(n%5===0)tick(false);else{const cd=dash.data('calendrier');if(cd.status!=='ok')return;
      const sb=seenGet('nn_soon'),now=Date.now();cd.data.forEach(r=>{if(num(r.importance)<2||!nfOk(r.actifs)||r.statut==='Publié'||sb.has(r.id))return;const t=evTime(r);if(!t)return;const dt=t.getTime()-now;
        if(dt>0&&dt<=12*60*1000){sb.add(r.id);notify('Dans '+Math.max(1,Math.round(dt/60000))+' min · '+r.evenement,(r.heure||'')+(r.attendu?' · attendu '+r.attendu:'')+(r.zone?' (zone '+r.zone+')':''),'s'+r.id);}});seenSet('nn_soon',sb);}},60000);
    if(on)setTimeout(()=>tick(false),3000);
  })();
  // ---------- anticipations de taux ----------
  const antCard=(r,mini)=>{const b=div('ant');const p=Math.max(0,Math.min(100,num(r.proba)||0));
    const h=div('anth');h.append(div('rt',r.banque),div('rd',dlabel(r.reunion)+' · taux actuel '+r.taux));b.append(h);
    const bar=div('bar2');const f=document.createElement('i');f.style.width=p+'%';bar.append(f);
    const l=div('antl');l.append(document.createTextNode(r.scenario+' : '),Object.assign(document.createElement('b'),{textContent:p+' %'}));b.append(l,bar);
    if(!mini){if(r.autre)b.append(div('rd',r.autre));if(r.suite)b.append(div('rd',r.suite));b.append(div('rd mu','Source : '+r.source+' · relevé du '+dlabel(r.maj)));}
    return b;};
  dash.draw('antmini',el=>{const d=dash.data('anticipations');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    d.data.forEach(r=>el.append(antCard(r,true)));});
  dash.draw('ant',el=>{const d=dash.data('anticipations');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const g=div('antg');const pan=div('scen');pan.hidden=true;pan.id='scen-p';let open=null;
    const sd=dash.data('scenarios');const SC={};if(sd.status==='ok')sd.data.forEach(s=>{if(s&&s.id)SC[s.id]=s;});
    const btns=[];
    d.data.forEach(r=>{const c=antRing(r);const s=SC[r.id];
      if(s){const b=document.createElement('button');b.type='button';b.className='scb';b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','scen-p');
        b.textContent='Ce qui ferait basculer le marché';btns.push(b);c.append(b);
        b.addEventListener('click',()=>{if(open===r.id){open=null;pan.hidden=true;}else{open=r.id;fillScen(pan,r,s);pan.hidden=false;}
          btns.forEach(x=>x.setAttribute('aria-expanded',x===b&&open?'true':'false'));
          g.querySelectorAll('.antc').forEach(x=>x.classList.toggle('on',open!==null&&x===c));
          if(open)requestAnimationFrame(()=>pan.scrollIntoView({block:'nearest',behavior:'smooth'}));});}
      g.append(c);});
    el.append(g,pan);
    if(sd.status==='ok'&&btns.length)el.prepend(div('note scnote','Touche « Ce qui ferait basculer le marché » sous une banque : quel résultat ferait passer le marché en risk-on ou en risk-off, et pourquoi.'));});
  function fillScen(pan,r,s){pan.replaceChildren();
    const h=div('sch');h.append(Object.assign(document.createElement('b'),{textContent:'Ce qui ferait basculer le marché · '+r.banque}),div('mu',s.maj?'mis à jour le '+dlabel(s.maj):''));
    const dj=div('scd');dj.append(Object.assign(document.createElement('b'),{textContent:'Déjà dans les prix : '}),document.createTextNode(s.deja||'—'));
    const k=div('sck');k.append(Object.assign(document.createElement('b'),{textContent:'Le signal à guetter : '}),document.createTextNode(s.cle||'—'));
    const col=(t,si,ch,cls)=>{const c=div('scc '+cls);c.append(div('sct',t),div('scl','Si…'),div('scx',si||'—'),div('scl','Alors…'),div('scx',ch||'—'));return c;};
    const gg=div('scg');gg.append(col(s.on_t||'Risk-on',s.on_si,s.on_ch,'son'),col(s.off_t||'Risk-off',s.off_si,s.off_ch,'soff'));
    pan.append(h,dj,k,gg);
    if(s.piege){const p=div('scp');p.append(Object.assign(document.createElement('b'),{textContent:'Pièges : '}),document.createTextNode(s.piege));pan.append(p);}}
  // carte compacte : cercle rempli à la probabilité du scénario, barre « Non » à gauche, « Oui » à droite
  function antRing(r){const p=Math.max(0,Math.min(100,num(r.proba)||0));const NS='http://www.w3.org/2000/svg';
    const c=div('antc');const hd=div('anth');hd.append(Object.assign(document.createElement('b'),{textContent:r.banque}),div('mu',dlabel(r.reunion)+' · taux actuel '+(r.taux||'—')));
    const vbar=(v,lab,cls)=>{const w=div('avb');const t=div('avt');const f=div('avf '+cls);f.style.height=v+'%';t.append(f);w.append(div('avv',f0(v)+' %'),t,div('avl',lab));return w;};
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('class','aring');svg.setAttribute('role','img');
    svg.setAttribute('aria-label',f0(p)+' % de probabilité : '+(r.scenario||''));
    const C=2*Math.PI*40;const bg=document.createElementNS(NS,'circle');const fg=document.createElementNS(NS,'circle');
    [bg,fg].forEach(e=>{e.setAttribute('cx','50');e.setAttribute('cy','50');e.setAttribute('r','40');e.setAttribute('fill','none');e.setAttribute('stroke-width','12');});
    bg.setAttribute('class','arbg');fg.setAttribute('class','arfg');fg.setAttribute('stroke-dasharray',(C*p/100).toFixed(1)+' '+C.toFixed(1));fg.setAttribute('transform','rotate(-90 50 50)');
    const tx=document.createElementNS(NS,'text');tx.setAttribute('x','50');tx.setAttribute('y','56');tx.setAttribute('text-anchor','middle');tx.setAttribute('class','artx');tx.textContent=f0(p)+' %';
    svg.append(bg,fg,tx);
    const row=div('antr');row.append(vbar(100-p,'Non','no'),svg,vbar(p,'Oui','yes'));
    const sc=String(r.scenario||'');const q=div('antq');q.append(Object.assign(document.createElement('b'),{textContent:'Oui = '}),document.createTextNode(sc));
    const nn=div('antq mu');nn.textContent='Non = '+String(r.autre||'').split(':')[0].split('.')[0].trim().toLowerCase();
    c.append(hd,row,q,nn);
    if(r.suite)c.append(div('antn mu',r.suite));
    c.title=(r.autre||'')+(r.source?' — Source : '+r.source:'');
    return c;}
  // ---------- COT ----------
  const f0s=v=>v==null?'—':(v>0?'+':v<0?'−':'')+f0(Math.abs(v));
  dash.draw('cot',el=>{const d=dash.data('cot');el.replaceChildren();if(d.status==="error"){errRow(el,8,'Indisponible.');return;} if(d.status!=="ok")return;
    let last=null;
    d.data.forEach(r=>{const tr=document.createElement('tr');const net=num(r.net),ch=num(r.chg),oi=num(r.oi);
      if(r.marche!==last){last=r.marche;tr.className='sepTop';}
      tr.append(td(r.marche,'am'),gl(td(r.groupe),r.groupe==="Gérants d'actifs"?'gerants':'speculatifs'),td(f0(num(r.long)),'n'),td(f0(num(r.short)),'n'),
        td(f0s(net),'n '+(net>0?'up':net<0?'dn':'')),td(f0s(ch),'n '+(ch>0?'up':ch<0?'dn':'')),td(oi?sgn(net/oi*100,f1)+' %':'—','n'),td(dlabel(r.date),'mu'));
      el.append(tr);});});
  // ---------- plan de la semaine ----------
  dash.draw('semtitre',el=>{const d=dash.data('plan');el.textContent=d.status==="ok"&&d.data[0]?'semaine '+d.data[0].semaine:'—';});
  const lst=(t,cls)=>{const u=document.createElement('ul');if(cls)u.className=cls;String(t||'').split('\n').filter(Boolean).forEach(x=>{const li=document.createElement('li');li.textContent=x;u.append(li);});return u;};
  dash.draw('plan',el=>{const d=dash.data('plan');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    d.data.forEach(z=>{const c=div('pz');const h=div('pzh');h.append(Object.assign(document.createElement('b'),{textContent:z.zone}),document.createTextNode(' '+(z.codes||'')));c.append(h);
      const g=div('pzg');
      const blk=(t,body)=>{const b=div('pzb');b.append(div('pzt',t),body);return b;};
      g.append(blk('Ce qui soutient',lst(z.soutiens,'up')),blk('Ce qui freine',lst(z.freins,'dn')),blk('Les news de la semaine',lst(z.news)),blk('À surveiller',div('txt',z.surveiller)));
      c.append(g);el.append(c);});});
  dash.draw('lex',el=>{el.replaceChildren();Object.values(GL).sort((a,b)=>a[0].localeCompare(b[0],'fr')).forEach(([t,x])=>{const b=div('lexe');b.append(Object.assign(document.createElement('dt'),{textContent:t}),Object.assign(document.createElement('dd'),{textContent:x}));el.append(b);});});
  const gtip=div('gtip');gtip.hidden=true;document.body.append(gtip);
  function showTip(t){const k=t.dataset.g;if(!GL[k])return;gtip.replaceChildren(Object.assign(document.createElement('b'),{textContent:GL[k][0]}),div('',GL[k][1]));gtip.hidden=false;
    const r=t.getBoundingClientRect();const w=Math.min(320,window.innerWidth-16);gtip.style.maxWidth=w+'px';
    let x=r.left;if(x+w>window.innerWidth-8)x=window.innerWidth-8-w;gtip.style.left=Math.max(8,x)+'px';
    const below=r.bottom+8+gtip.offsetHeight<window.innerHeight;gtip.style.top=(below?r.bottom+6:Math.max(8,r.top-6-gtip.offsetHeight))+'px';}
  document.addEventListener('mouseover',e=>{const t=e.target.closest&&e.target.closest('[data-g]');if(t)showTip(t);});
  document.addEventListener('mouseout',e=>{const t=e.target.closest&&e.target.closest('[data-g]');if(t&&!t.contains(e.relatedTarget))gtip.hidden=true;});
  document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-g]');if(t){e.stopPropagation();showTip(t);}else gtip.hidden=true;},true);
  window.addEventListener('scroll',()=>{gtip.hidden=true;},{passive:true});
  document.querySelectorAll('[data-g]').forEach(x=>x.classList.add('g'));

  // ---------- graphiques ----------
  let TF=LS.get('tf','W');if(!/^(W|M)$/.test(TF))TF='W';
  let PER=LS.get('per','12');if(!/^(6|12|24|60)$/.test(PER))PER='12';
  const tbs=[...document.querySelectorAll('.tfbar .tb')];
  const syncTb=()=>tbs.forEach(b=>b.setAttribute('aria-pressed',(b.dataset.tf?b.dataset.tf===TF:b.dataset.per===PER)?'true':'false'));
  tbs.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tf){TF=b.dataset.tf;LS.set('tf',TF);}else{PER=b.dataset.per;LS.set('per',PER);}syncTb();redrawCharts();}));
  syncTb();
  const DAY=864e5;
  const pd=s=>{const p=String(s).split('-').map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]||15));};
  // points d'une série : mensuels (milieu du mois) et, en hebdo, clôtures du vendredi
  // taux directeur actuel (après la dernière décision), pour prolonger la courbe mensuelle jusqu'à aujourd'hui
  const RATE_BANK={us_rate:'fed',ez_rate:'bce',de_rate:'bce',fr_rate:'bce',uk_rate:'boe',jp_rate:'boj'};
  const curRate=col=>{const id=RATE_BANK[col];if(!id)return null;const r=rowOf('anticipations','id',id);if(!r||typeof r.taux!=='string')return null;
    const v=(r.taux.match(/-?\d+(?:,\d+)?/g)||[]).slice(0,2).map(s=>+s.replace(',','.')).filter(n=>isFinite(n));return v.length?v.reduce((p,n)=>p+n,0)/v.length:null;};
  function pointsOf(col){
    const md=dash.data('macro'),wd=dash.data('hebdo');
    const M=md.status==="ok"?md.data.map(r=>[pd(r.month),num(r[col]),'m']).filter(p=>p[1]!=null):[];
    const cr=curRate(col);if(cr!=null&&M.length){const now=new Date();const t=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
      if(t-M[M.length-1][0]>7*DAY)M.push([t,cr,'d']);}
    if(TF!=='W'||wd.status!=="ok")return M;
    const W=wd.data.map(r=>[pd(r.week),num(r[col]),'w']).filter(p=>p[1]!=null);
    if(W.length<8)return M.concat(W.filter(p=>!M.length||p[0]>M[M.length-1][0])).sort((a,b)=>a[0]-b[0]);
    const near=t=>W.some(p=>Math.abs(p[0]-t)<21*DAY);
    return M.filter(p=>!near(p[0])&&(p[0]<W[0][0]||p[0]>W[0][0])).concat(W).sort((a,b)=>a[0]-b[0]);
  }
  const fW=d=>{const s=d.toISOString().slice(0,10);return 'sem. au '+dlabel(s).replace(/^\S+ /,'')+' '+s.slice(0,4);};
  dash.draw('lc',el=>{
    if(!el.offsetParent){return;}
    const specs=(el.dataset.series||'').split(',').filter(Boolean),rspec=el.dataset.right||'';
    const cols=(el.dataset.colors||'0,1,2,3').split(',').map(Number);
    el.replaceChildren();
    const md=dash.data('macro');
    if(md.status==="error"){el.append(div('note','Données indisponibles pour ce graphique.'));return;}
    if(md.status!=="ok"){el.textContent='—';return;}
    const colOf=sp=>sp.split(':')[1];
    const allS=specs.map(colOf).concat(rspec?[colOf(rspec)]:[]);
    const full=allS.map(pointsOf);
    const tmax=d3.max(full.flat(),p=>+p[0])||Date.now();
    const tmin=tmax-(+PER)*30.44*DAY;
    const vis=full.map(ps=>{const i=ps.findIndex(p=>+p[0]>=tmin);return i<0?[]:ps.slice(Math.max(0,i-1));});
    const LP=vis.slice(0,specs.length),RP=rspec?vis[vis.length-1]:null;
    if(!LP.flat().length){el.append(div('note','Pas de donnée sur cette période.'));return;}
    const pn=el.closest('.pn'),ch=el.closest('.charts'),isMain=pn&&pn.classList.contains('main');
    const wide=window.innerWidth>=1100;
    const mH=Math.max(240,Math.min(400,Math.round(window.innerHeight*0.40)));
    const rws=ch?(+ch.dataset.rows||3):3;
    const h=isMain?(wide?mH:280):(wide?Math.max(90,Math.floor((mH+58-8*(rws-1))/rws)-38):130);
    const w=el.clientWidth||320,isS=el.dataset.bands==="1",unit=el.dataset.unit||'';
    let ext=d3.extent(LP.flat(),p=>p[1]);
    if(isS)ext=[0,100];else{const pad=(ext[1]-ext[0])*0.08||Math.abs(ext[0]*0.02)||1;ext=[ext[0]-pad,ext[1]+pad];}
    const y=d3.scaleLinear().domain(ext).nice().range([h-20,6]);
    const span=Math.abs(y.domain()[1]-y.domain()[0]);
    const big0=Math.max(Math.abs(y.domain()[0]),Math.abs(y.domain()[1]));
    const NT=h<150?3:5;const prec=Math.min(3,d3.precisionFixed(d3.tickStep(y.domain()[0],y.domain()[1],NT)));
    const fL=v=>big0>=10000?f0(v/1000)+'k':L.format(",."+prec+"f")(v);
    const tmp=d3.select(el).append('svg').attr('width',10).attr('height',10);
    const meas=t=>{const n=tmp.append('text').style('font-size','11px').text(t);const l=n.node().getComputedTextLength();n.remove();return l;};
    let yr=null,mr=8,fR=v=>f0(v);
    if(RP&&RP.length){let re=d3.extent(RP,p=>p[1]);const pad=(re[1]-re[0])*0.05;yr=d3.scaleLinear().domain([re[0]-pad,re[1]+pad]).nice().range([h-20,6]);const big=yr.domain()[1]>=10000,small=yr.domain()[1]<10;fR=v=>big?f0(v/1000)+'k':small?f2(v):f0(v);mr=Math.ceil(d3.max(yr.ticks(NT).map(v=>meas(fR(v))))||20)+8;}
    const ml=Math.ceil(d3.max(y.ticks(NT).map(v=>meas(fL(v)+unit)))||20)+8;
    tmp.remove();
    const x=d3.scaleUtc().domain([new Date(tmin),new Date(tmax)]).range([ml,w-mr]);
    const ttl=pn&&pn.querySelector('.pt')?pn.querySelector('.pt').textContent:'Graphique';
    const svg=d3.select(el).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label',ttl+(TF==='W'?', hebdomadaire':', mensuel')+' sur '+PER+' mois');
    const cl='cl'+Math.random().toString(36).slice(2,8);
    svg.append('clipPath').attr('id',cl).append('rect').attr('x',ml).attr('y',0).attr('width',Math.max(0,w-ml-mr)).attr('height',h);
    svg.append('g').attr('class','gr').attr('transform','translate('+ml+',0)').call(d3.axisLeft(y).ticks(NT).tickSize(-(w-ml-mr)).tickFormat('')).select('.domain').remove();
    svg.append('g').attr('class','ax').attr('transform','translate('+ml+',0)').call(d3.axisLeft(y).ticks(NT).tickFormat(v=>fL(v)+unit)).select('.domain').remove();
    if(yr)svg.append('g').attr('class','ax').attr('transform','translate('+(w-mr)+',0)').call(d3.axisRight(yr).ticks(NT).tickFormat(fR)).select('.domain').remove();
    const nt=Math.max(2,Math.floor((w-ml-mr)/70));
    const xf=+PER<=12?(d=>MOIS[d.getUTCMonth()]+(d.getUTCMonth()===0?' '+d.getUTCFullYear():'')):(+PER<=24?(d=>MOIS[d.getUTCMonth()]+' '+String(d.getUTCFullYear()).slice(2)):(d=>String(d.getUTCFullYear())));
    const xt=+PER<=24?x.ticks(d3.utcMonth.every(+PER<=6?1:+PER<=12?2:4)):x.ticks(d3.utcYear.every(1));
    svg.append('g').attr('class','ax').attr('transform','translate(0,'+(h-20)+')').call(d3.axisBottom(x).tickValues(xt.filter((_,i)=>xt.length<=nt||i%Math.ceil(xt.length/nt)===0)).tickFormat(xf));
    if(isS)[45,55].forEach(v=>svg.append('line').attr('x1',ml).attr('x2',w-mr).attr('y1',y(v)).attr('y2',y(v)).style('stroke',v===55?'var(--up)':'var(--dn)').style('stroke-dasharray','3,3').style('opacity',.7));
    else if(y.domain()[0]<0&&y.domain()[1]>0)svg.append('line').attr('x1',ml).attr('x2',w-mr).attr('y1',y(0)).attr('y2',y(0)).style('stroke','var(--zero)');
    const line=sc=>d3.line().x(p=>x(p[0])).y(p=>sc(p[1]));
    const g=svg.append('g').attr('clip-path','url(#'+cl+')');
    if(yr)g.append('path').attr('d',line(yr)(RP)).style('fill','none').style('stroke','var(--c2)').style('stroke-width',1.3);
    LP.forEach((p,i)=>g.append('path').attr('d',line(y)(p)).style('fill','none').style('stroke',COL[cols[i]]).style('stroke-width',i===0?1.7:1.3));
    const tip=div('tip');tip.hidden=true;el.append(tip);
    const vl=svg.append('line').attr('y1',6).attr('y2',h-20).style('stroke','var(--amb)').style('opacity',.5).style('display','none');
    const names=pn?[...pn.querySelectorAll('.lg span')].map(s=>s.textContent.trim()):[];
    const nearest=(ps,t)=>{if(!ps.length)return null;const i=d3.bisector(p=>p[0]).center(ps,t);const p=ps[i];return p&&Math.abs(p[0]-t)<(p[2]==='w'?5:20)*DAY?p:null;};
    svg.append('rect').attr('x',ml).attr('y',0).attr('width',Math.max(0,w-ml-mr)).attr('height',h).style('fill','transparent')
      .on('pointermove',ev=>{
        const t=x.invert(d3.pointer(ev)[0]);
        const ref=vis.map(ps=>nearest(ps,t)).filter(Boolean).sort((a,b)=>(a[2]==='w'?0:1)-(b[2]==='w'?0:1))[0];
        if(!ref){tip.hidden=true;vl.style('display','none');return;}
        vl.attr('x1',x(ref[0])).attr('x2',x(ref[0])).style('display',null);
        tip.replaceChildren(div('m',ref[2]==='w'?fW(ref[0]):ref[2]==='d'?'Aujourd\'hui':mlabel(ref[0].toISOString().slice(0,7))));
        vis.forEach((ps,k)=>{const p=nearest(ps,ref[0]);const v=p?p[1]:null;const isR=!!rspec&&k===vis.length-1;
          tip.append(div('',(names[k]||allS[k])+' : '+(v==null?'—':(isR?pxf(v):(isS?f0(v):(Math.abs(v)>=1000?f0(v):f2(v))+(unit?' '+unit:''))))+(p&&p[2]==='d'?' (taux actuel)':p&&p[2]==='m'&&TF==='W'?' (moy. du mois)':''))); });
        tip.hidden=false;const tw=tip.offsetWidth;let lx=x(ref[0])+10;if(lx+tw>w)lx=x(ref[0])-tw-10;tip.style.left=Math.max(0,lx)+'px';tip.style.top='6px';})
      .on('pointerleave',()=>{tip.hidden=true;vl.style('display','none');});
  });

  // ---------- historique COT ----------
  const chSel=document.getElementById('ch-code');
  const CHN={NQ:'Nasdaq 100',ES:'S&P 500',YM:'Dow Jones',RTY:'Russell 2000',NKD:'Nikkei',CL:'Pétrole',GC:'Or',SI:'Argent',EURUSD:'Euro',GBPUSD:'Livre'};
  if(chSel)chSel.addEventListener('change',()=>{LS.set('ch_code',chSel.value);dash.draw('cothist');dash.draw('cotidx');});
  const chRows=()=>{const d=dash.data('cothist');if(d.status!=="ok")return null;
    const codes=[...new Set(d.data.map(r=>r.code))];
    if(chSel&&chSel.options.length!==codes.length){chSel.replaceChildren();codes.forEach(c=>{const o=document.createElement('option');o.value=c;o.textContent=c+' · '+(CHN[c]||c);chSel.append(o);});
      const want=LS.get('ch_code','NQ');chSel.value=codes.includes(want)?want:codes[0];}
    const c=chSel?chSel.value:'NQ';return d.data.filter(r=>r.code===c).sort((a,b)=>a.date.localeCompare(b.date));};
  dash.draw('cothist',el=>{el.replaceChildren();const rows=chRows();if(!rows){el.textContent=dash.data('cothist').status==="error"?'Indisponible.':'—';return;}
    if(!el.offsetParent)return;
    if(rows.length<8){el.append(div('note','L’historique de ce marché se construit semaine après semaine ('+rows.length+' semaine'+(rows.length>1?'s':'')+' pour l’instant).'));return;}
    const w=el.clientWidth||320,h=Math.max(160,Math.min(260,Math.round(window.innerHeight*0.26)));
    const P=rows.map(r=>[pd(r.date),num(r.am_net),num(r.lf_net)]);
    const ext=d3.extent(P.flatMap(p=>[p[1],p[2]]).filter(v=>v!=null));const y=d3.scaleLinear().domain(ext).nice().range([h-20,6]);
    const fk=v=>f0(v/1000)+'k';const ml=44,mr=8;
    const x=d3.scaleUtc().domain(d3.extent(P,p=>p[0])).range([ml,w-mr]);
    const svg=d3.select(el).append('svg').attr('width',w).attr('height',h).attr('role','img').attr('aria-label','Historique des positions nettes');
    svg.append('g').attr('class','gr').attr('transform','translate('+ml+',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(w-ml-mr)).tickFormat('')).select('.domain').remove();
    svg.append('g').attr('class','ax').attr('transform','translate('+ml+',0)').call(d3.axisLeft(y).ticks(5).tickFormat(fk)).select('.domain').remove();
    svg.append('g').attr('class','ax').attr('transform','translate(0,'+(h-20)+')').call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d=>String(d.getUTCFullYear())));
    if(y.domain()[0]<0&&y.domain()[1]>0)svg.append('line').attr('x1',ml).attr('x2',w-mr).attr('y1',y(0)).attr('y2',y(0)).style('stroke','var(--zero)');
    [[1,'var(--c0)',1.7],[2,'var(--c2)',1.3]].forEach(([k,c,sw])=>svg.append('path').attr('d',d3.line().defined(p=>p[k]!=null).x(p=>x(p[0])).y(p=>y(p[k]))(P)).style('fill','none').style('stroke',c).style('stroke-width',sw));
    const tip=div('tip');tip.hidden=true;el.append(tip);
    const vl=svg.append('line').attr('y1',6).attr('y2',h-20).style('stroke','var(--amb)').style('opacity',.5).style('display','none');
    svg.append('rect').attr('x',ml).attr('y',0).attr('width',Math.max(0,w-ml-mr)).attr('height',h).style('fill','transparent')
      .on('pointermove',ev=>{const t=x.invert(d3.pointer(ev)[0]);const i=d3.bisector(p=>p[0]).center(P,t);const p=P[i];
        vl.attr('x1',x(p[0])).attr('x2',x(p[0])).style('display',null);
        tip.replaceChildren(div('m','Rapport du '+dlabel(rows[i].date)+' '+rows[i].date.slice(0,4)),div('','Gérants d’actifs : '+f0s(p[1])),div('','Fonds spéculatifs : '+f0s(p[2])));
        tip.hidden=false;const tw=tip.offsetWidth;let lx=x(p[0])+10;if(lx+tw>w)lx=x(p[0])-tw-10;tip.style.left=Math.max(0,lx)+'px';tip.style.top='6px';})
      .on('pointerleave',()=>{tip.hidden=true;vl.style('display','none');});});
  dash.draw('cotidx',el=>{el.replaceChildren();const rows=chRows();if(!rows||rows.length<8)return;
    const last=rows[rows.length-1],from=new Date(pd(last.date)-3*365.25*DAY),win=rows.filter(r=>pd(r.date)>=from);
    [['am_net','Gérants d’actifs'],['lf_net','Fonds spéculatifs']].forEach(([k,lab])=>{const vs=win.map(r=>num(r[k])).filter(v=>v!=null);if(!vs.length||num(last[k])==null)return;const mn=d3.min(vs),mx=d3.max(vs),v=num(last[k]);
      const pc=mx>mn?Math.round((v-mn)/(mx-mn)*100):50;
      const tag=pc>=90?' — extrême acheteur':pc<=10?' — extrême vendeur':'';
      const line=div('');line.append(Object.assign(document.createElement('b'),{textContent:lab+' : '}),document.createTextNode('net '+f0s(v)+' contrats, à '+pc+' % de sa fourchette sur '+(win.length>=150?'3 ans':Math.round(win.length/52*10)/10+' ans')+tag+'.'));el.append(line);});
    el.append(div('mu','Dernier rapport : '+dlabel(last.date)+' '+last.date.slice(0,4)+' (positions du mardi, publiées le vendredi).'));});
  // ---------- sentiment des particuliers ----------
  const SA={NQ:'Nasdaq 100',ES:'S&P 500',FCE:'CAC 40',FDAX:'DAX',FESX:'Euro Stoxx 50',GC:'Or',SI:'Argent',CL:'Pétrole WTI',EURUSD:'EUR/USD',GBPUSD:'GBP/USD'};
  let SACT=SA[LS.get('sa')]?LS.get('sa'):'NQ';
  const sabtn=[...document.querySelectorAll('[data-sa]')];
  const saSync=()=>sabtn.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sa===SACT)));
  saSync();
  sabtn.forEach(b=>b.addEventListener('click',()=>{SACT=b.dataset.sa;LS.set('sa',SACT);saSync();dash.draw('sentbars');dash.draw('sentday');}));
  // jours où l'actif a au moins une source « positions » ; l'enquête AAII (hebdo) est reprise pendant 7 jours
  function sentDays(code){const d=dash.data('senthist');if(d.status!=="ok")return null;
    const rows=d.data.filter(r=>r.code===code&&num(r.long)!=null);
    const aai=rows.filter(r=>r.src==='AAII').sort((x,y)=>x.date<y.date?-1:1);
    const dates=[...new Set(rows.filter(r=>r.src!=='AAII').map(r=>r.date))].sort();
    return dates.map(dt=>{const src=rows.filter(r=>r.date===dt&&r.src!=='AAII').map(r=>({src:r.src,long:num(r.long),date:dt}));
      const a=aai.filter(r=>r.date<=dt).pop();if(a&&(new Date(dt)-new Date(a.date))/864e5<=7)src.push({src:'AAII',long:num(a.long),date:a.date});
      const m=src.reduce((s,x)=>s+x.long,0)/src.length;return {date:dt,src,moy:Math.round(m*10)/10};});}
  dash.draw('sentbars',el=>{el.replaceChildren();const d=dash.data('senthist');
    if(d.status==="error"){el.append(div('note','Indisponible.'));return;}if(d.status!=="ok"){el.textContent='—';return;}
    const days=(sentDays(SACT)||[]).slice(-30);
    if(!days.length){el.append(div('note','Pas encore de relevé pour '+SA[SACT]+'.'));return;}
    const ax=div('sax');['100 %','50 %','0 %'].forEach(t=>ax.append(div('',t)));
    const pl=div('splot');pl.append(div('smid'));
    days.forEach(x=>{const col=div('scol');const st=div('sst');const sh=div('ssh'),lg=div('slg');
      const L=Math.max(0,Math.min(100,x.moy));sh.style.height=(100-L)+'%';lg.style.height=L+'%';
      if(L>=18)lg.append(div('sv',f0(L)+' %'));if(100-L>=18)sh.append(div('sv',f0(100-L)+' %'));
      st.append(sh,lg);col.append(st,div('sdt',x.date.slice(8,10)+'/'+x.date.slice(5,7)));
      col.title=dlabel(x.date)+' : '+f1(x.moy)+' % acheteurs ('+x.src.map(s=>s.src+' '+f0(s.long)+' %').join(', ')+')';
      col.tabIndex=0;col.setAttribute('aria-label',col.title);pl.append(col);});
    const wrap=div('swrap');wrap.append(ax,pl);el.append(wrap);
    if(days.length<5)el.append(div('note','L\'historique se remplit chaque jour de bourse : une barre de plus par jour.'));});
  dash.draw('sentday',el=>{el.replaceChildren();const days=sentDays(SACT);if(!days||!days.length)return;const x=days[days.length-1];
    const tw=div('tw');const t=document.createElement('table');t.className='sdtab';const th=document.createElement('thead');const hr=document.createElement('tr');
    [['Source',''],['Acheteurs','n'],['Vendeurs','n'],['','']].forEach(([s,c])=>{const e=document.createElement('th');e.textContent=s;if(c)e.className=c;hr.append(e);});th.append(hr);t.append(th);
    const tb=document.createElement('tbody');
    const lab={IG:'Clients IG (CFD)',Myfxbook:'Comptes Myfxbook (plusieurs courtiers)',AAII:'Investisseurs AAII (enquête hebdo)'};
    x.src.forEach(s=>{const tr=document.createElement('tr');const bar=document.createElement('td');const b=div('bar2 ls');const f=document.createElement('i');f.style.width=s.long+'%';b.append(f);bar.append(b);
      tr.append(td(lab[s.src]||s.src),td(f0(s.long)+' %','n up'),td(f0(100-s.long)+' %','n dn'),bar);tb.append(tr);});
    t.append(tb);tw.append(t);el.append(tw);
    const v=x.src.map(s=>s.long),mx=Math.max(...v),mn=Math.min(...v);
    let lec;if(v.length<2)lec='Une seule source pour ce marché : à lire avec prudence.';
    else if(mn>=60)lec='Toutes les sources sont acheteuses : la foule est chargée à l\'achat.';
    else if(mx<=40)lec='Toutes les sources sont vendeuses : la foule est chargée à la vente.';
    else if(mx-mn>=30)lec='Les sources se contredisent ('+f0(mn)+' % à '+f0(mx)+' % d\'acheteurs) : le sentiment ne dit rien de net.';
    else lec='Sentiment partagé, sans excès.';
    const ln=div('');ln.append(Object.assign(document.createElement('b'),{textContent:'Lecture du '+dlabel(x.date)+' : '}),document.createTextNode(lec));el.append(ln);
    if(SACT==='NQ'||SACT==='ES'){const d=dash.data('senthist');const pc=d.status==="ok"?d.data.filter(r=>r.code==='_PC').pop():null;
      if(pc){const p=num(pc.pc);const q=p<0.5?'peu de protections achetées : beaucoup de confiance':p>0.8?'beaucoup de protections achetées : beaucoup de peur':'zone habituelle';
        const l2=div('');l2.append(Object.assign(document.createElement('b'),{textContent:'Ratio put/call actions (CBOE) : '}),document.createTextNode(f2(p)+' — '+q+'. Il compare les options qui protègent contre une baisse aux options qui parient sur une hausse.'));el.append(l2);}}});
  // ---------- positionnement des grands acteurs (COT) ----------
  const CA={NQ:'Nasdaq 100',ES:'S&P 500',GC:'Or',SI:'Argent',CL:'Pétrole WTI',EURUSD:'EUR/USD',GBPUSD:'GBP/USD'};
  const COMMO=c=>c==='GC'||c==='SI'||c==='CL';
  let CACT=CA[LS.get('ca')]?LS.get('ca'):'NQ',CGRP=LS.get('cg')==='am'?'am':'lf';
  const cabtn=[...document.querySelectorAll('[data-ca]')],cgbtn=[...document.querySelectorAll('[data-cg]')];
  const caSync=()=>{if(COMMO(CACT))CGRP='lf';cabtn.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ca===CACT)));
    cgbtn.forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.cg===CGRP));b.hidden=COMMO(CACT)&&b.dataset.cg==='am';});};
  const caAll=()=>{caSync();['cotbars','cotgauge','cottrend','cottxt'].forEach(k=>dash.draw(k));};
  caSync();
  cabtn.forEach(b=>b.addEventListener('click',()=>{CACT=b.dataset.ca;LS.set('ca',CACT);caAll();}));
  cgbtn.forEach(b=>b.addEventListener('click',()=>{CGRP=b.dataset.cg;LS.set('cg',CGRP);caAll();}));
  // part à l'achat (%) par semaine pour l'actif et le groupe choisis
  function cotWeeks(){const d=dash.data('cotlegs');if(d.status!=="ok")return null;
    return d.data.filter(r=>r.code===CACT).sort((a,b)=>a.date.localeCompare(b.date)).map(r=>{const l=num(r[CGRP+'_l']),s=num(r[CGRP+'_s']);
      return (l==null||s==null||l+s<=0)?null:{date:r.date,l,s,p:Math.round(l/(l+s)*1000)/10};}).filter(Boolean);}
  const GNAME=()=>CGRP==='am'?'Les gérants d\'actifs':'Les fonds spéculatifs';
  dash.draw('cotbars',el=>{el.replaceChildren();const d=dash.data('cotlegs');
    if(d.status==="error"){el.append(div('note','Indisponible.'));return;}if(d.status!=="ok"){el.textContent='—';return;}
    const w=(cotWeeks()||[]).slice(-26);if(!w.length){el.append(div('note','Pas encore de données pour '+CA[CACT]+'.'));return;}
    const ax=div('sax');['100 %','50 %','0 %'].forEach(t=>ax.append(div('',t)));
    const pl=div('splot');pl.append(div('smid'));
    w.forEach((x,i)=>{const col=div('scol thin');const st=div('sst');const sh=div('ssh'),lg=div('slg');
      sh.style.height=(100-x.p)+'%';lg.style.height=x.p+'%';st.append(sh,lg);
      col.append(st,div('sdt',(i===w.length-1||(i%6===0&&w.length-1-i>=4))?x.date.slice(8,10)+'/'+x.date.slice(5,7):''));
      col.title=dlabel(x.date)+' '+x.date.slice(0,4)+' : '+f1(x.p)+' % à l\'achat ('+f0(x.l)+' contrats achetés, '+f0(x.s)+' vendus)';
      col.tabIndex=0;col.setAttribute('aria-label',col.title);pl.append(col);});
    const wrap=div('swrap');wrap.append(ax,pl);el.append(wrap);
    if(w.length<8)el.append(div('note','L\'historique de ce marché se complète lors de la mise à jour du dimanche.'));});
  function cotIdx(){const w=cotWeeks();if(!w||w.length<26)return null;const win=w.slice(-156),v=win.map(x=>x.p);
    const mx=Math.max(...v),mn=Math.min(...v),cur=w[w.length-1].p;return {pc:mx>mn?Math.round((cur-mn)/(mx-mn)*100):50,mn,mx,cur,yrs:win.length>=150?'3 ans':Math.round(win.length/52*10)/10+' ans'};}
  dash.draw('cotgauge',el=>{el.replaceChildren();const g=cotIdx();
    if(!g){el.append(div('note','Pas assez d\'historique pour l\'instant.'));return;}
    const bar=div('cgauge');bar.append(div('cz cz-l'),div('cz cz-m'),div('cz cz-h'));const pin=div('cpin');pin.style.left=g.pc+'%';bar.append(pin);
    const lab=div('cglab');['très vendeurs','normal','très acheteurs'].forEach(t=>lab.append(div('',t)));
    el.append(bar,lab,div('mu','Aujourd\'hui : '+g.pc+' % de leur fourchette sur '+g.yrs+' (de '+f1(g.mn)+' % à '+f1(g.mx)+' % à l\'achat).'));});
  function cotTrend(){const w=cotWeeks();if(!w||w.length<2)return null;const n=w.length,cur=w[n-1].p;
    const d1=Math.round((cur-w[n-2].p)*10)/10,d4=n>=5?Math.round((cur-w[n-5].p)*10)/10:null;
    const ref=d4==null?d1:d4;const k=ref>=3?'up':ref<=-3?'dn':'eq';return {cur,d1,d4,k};}
  const sgp=v=>(v>0?'+':v<0?'−':'')+f1(Math.abs(v));
  dash.draw('cottrend',el=>{el.replaceChildren();const t=cotTrend();if(!t){el.append(div('note','Une seule semaine de données pour l\'instant.'));return;}
    const m={up:['⬆','Renforcent','up'],dn:['⬇','Allègent','dn'],eq:['➡','Stables','mu']}[t.k];
    const ln=div('ctrend');ln.append(Object.assign(document.createElement('b'),{className:m[2],textContent:m[0]+' '+m[1]}),
      document.createTextNode(' — '+f1(t.cur)+' % à l\'achat, '+sgp(t.d1)+' pt'+(Math.abs(t.d1)>=2?'s':'')+' sur la semaine'+(t.d4==null?'':', '+sgp(t.d4)+' pt'+(Math.abs(t.d4)>=2?'s':'')+' sur 4 semaines')+'.'));
    el.append(ln);});
  dash.draw('cottxt',el=>{el.replaceChildren();const w=cotWeeks();if(!w||!w.length)return;const t=cotTrend(),g=cotIdx(),cur=w[w.length-1];
    const side=cur.p>=55?'acheteurs':cur.p<=45?'vendeurs':'partagés';
    const DE={NQ:'du Nasdaq 100',ES:'du S&P 500',GC:'de l\'or',SI:'de l\'argent',CL:'du pétrole',EURUSD:'de l\'EUR/USD',GBPUSD:'du GBP/USD'},SUR={NQ:'le Nasdaq 100',ES:'le S&P 500',GC:'l\'or',SI:'l\'argent',CL:'le pétrole',EURUSD:'l\'EUR/USD',GBPUSD:'le GBP/USD'};
    let s=GNAME()+' sont '+side+' '+(side==='partagés'?'sur '+SUR[CACT]:DE[CACT])+' ('+f0(cur.p)+' % de leurs contrats à l\'achat)';
    if(t)s+=t.k==='up'?', et ils renforcent depuis 4 semaines':t.k==='dn'?', mais ils allègent depuis 4 semaines':', sans changement marqué ces dernières semaines';
    s+='. ';
    if(g)s+=g.pc>=90?'Ils sont à l\'extrême haut de leurs 3 dernières années : peu d\'acheteurs en réserve, attention s\'ils commencent à alléger. ':g.pc<=10?'Ils sont à l\'extrême bas de leurs 3 dernières années : peu de vendeurs en réserve, attention s\'ils commencent à racheter. ':g.pc>=70?'Ils sont chargés à l\'achat sans être à l\'extrême. ':g.pc<=30?'Ils sont chargés à la vente sans être à l\'extrême. ':'Leur position est dans la moyenne de leurs 3 dernières années. ';
    const sd=sentDays(CACT);if(sd&&sd.length){const x=sd[sd.length-1];s+='Les particuliers, eux, sont à '+f0(x.moy)+' % acheteurs (moyenne des sources, '+dlabel(x.date)+').';}
    if((CACT==='ES'||CACT==='NQ')&&CGRP==='lf')s+=' Sur les indices US, une partie des ventes des fonds spéculatifs sert de couverture ou d\'arbitrage : regarde aussi les gérants d\'actifs.';
    const p=document.createElement('p');p.append(Object.assign(document.createElement('b'),{textContent:'En clair : '}),document.createTextNode(s));el.append(p);
    el.append(div('mu','Rapport du '+dlabel(cur.date)+' '+cur.date.slice(0,4)+'.'));});
  dash.draw('aaii',el=>{const d=dash.data('sentiment');el.replaceChildren();if(d.status!=="ok")return;const r=d.data.find(x=>x.code==='_AAII');if(!r)return;
    const ln=div('');ln.append(Object.assign(document.createElement('b'),{textContent:'Enquête AAII (semaine au '+dlabel(r.date)+') : '}),
      document.createTextNode('haussiers '+f1(r.bull)+' % (moyenne historique '+f1(r.moy_bull)+'), neutres '+f1(r.neutre)+' % ('+f1(r.moy_neutre)+'), baissiers '+f1(r.bear)+' % ('+f1(r.moy_bear)+'). Part des haussiers parmi haussiers + baissiers : '+f1(r.ratio)+' % (moyenne '+f1(r.ratio_moy)+' %).'));
    el.append(ln);});
  dash.draw('sentsrc',el=>{el.textContent='Sources : IG (part des comptes clients acheteurs, au 1 % près), Myfxbook Community Outlook (comptes réels reliés, tous courtiers ; forex, or et argent), enquête hebdomadaire AAII (actions US), ratio put/call actions du CBOE. Relevé chaque soir de bourse.';});
  // ---------- prévisions des banques ----------
  dash.draw('banques',el=>{const d=dash.data('calendrier');el.replaceChildren();if(d.status!=="ok"){el.textContent=d.status==="error"?'Indisponible.':'—';return;}
    const t=today();const ev=d.data.filter(r=>Array.isArray(r.banques)&&r.banques.length&&r.date>=t).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure));
    if(!ev.length){el.append(div('note','Pas encore de prévisions de banques pour les prochaines publications. Elles sont ajoutées la veille de chaque grosse news.'));return;}
    ev.forEach(r=>{const c=div('res');c.append(div('rt',dlabel(r.date)+' '+r.heure+' · '+r.evenement),div('rd','Attendu '+(r.attendu||'—')+(r.zone?' · zone '+r.zone:'')+(r.precedent?' · précédent '+r.precedent:'')));
      const tb=document.createElement('table');const tbo=document.createElement('tbody');
      r.banques.forEach(bk=>{const tr=document.createElement('tr');tr.append(td(bk.banque,'am'),td(bk.prevision||'—','n'),td(bk.note||'','wrap mu'));tbo.append(tr);});
      tb.append(tbo);const w2=div('tw');w2.append(tb);c.append(w2);el.append(c);});});

  // ---------- démarrage ----------
  const h=(location.hash||'').slice(1);

  (function(){const g=document.getElementById('gear');if(!g)return;const btn=g.querySelector('button'),menu=g.querySelector('.gmenu');(document.getElementById('terminal')||document.body).appendChild(menu);const opts=[...menu.querySelectorAll('[data-th]')];
    const fj=document.querySelector('iframe.fj');
    function apply(t){if(!['graphite','sepia','papier'].includes(t))t='sepia';const r=document.documentElement;r.classList.remove('th-graphite','th-sepia','th-papier');r.classList.add('th-'+t);LS.set('theme',t);
      opts.forEach(o=>o.setAttribute('aria-checked',o.dataset.th===t?'true':'false'));
      const mc=document.querySelector('meta[name="theme-color"]');if(mc)mc.setAttribute('content',getComputedStyle(r).getPropertyValue('--bg').trim());
      if(fj){const want=t==='papier'?'mode=Light':'mode=Dark';const cur=fj.getAttribute('src');const nx=cur.replace(/mode=(Dark|Light)/,want);if(nx!==cur)fj.setAttribute('src',nx);}
      dash.redrawAll();}
    function close(){menu.hidden=true;btn.setAttribute('aria-expanded','false');}
    function place(){const b=btn.getBoundingClientRect();menu.style.top=(b.bottom+4)+'px';menu.style.right=Math.max(6,window.innerWidth-b.right)+'px';}
    btn.addEventListener('click',e=>{e.stopPropagation();if(menu.hidden){place();menu.hidden=false;btn.setAttribute('aria-expanded','true');opts[Math.max(0,opts.findIndex(o=>o.getAttribute('aria-checked')==='true'))].focus();}else close();});
    opts.forEach(o=>o.addEventListener('click',()=>{apply(o.dataset.th);close();btn.focus();}));
    document.addEventListener('click',e=>{if(!g.contains(e.target)&&!menu.contains(e.target))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){close();btn.focus();}});
    window.addEventListener('resize',()=>{if(!menu.hidden)place();});
    apply(LS.get('theme','sepia'));})();
  Promise.all(IDS.map(load)).then(()=>{dash.redrawAll();if(secs.some(s=>s.dataset.fn===h))show(h);});
  dash.redrawAll();
  // ---------- ma routine du jour (cases à cocher + note du jour, gardées sur cet appareil) ----------
  (function(){const box=document.getElementById('rout');if(!box)return;
    const stepsEl=document.getElementById('rout-steps'),noteEl=document.getElementById('rout-note'),prog=document.getElementById('rout-p');
    const day=new Date().toLocaleDateString('sv-SE'),dow=new Date().getDay();
    const S=[
      {g:'Le matin, avant ta séance',id:'m1',t:'Lis le mot du prof',d:'Commence par lui : ce qui s\'est passé depuis hier et la chaîne de cause à effet. Tu as le contexte avant les chiffres.',go:['mon','#mon-prof','Voir']},
      {id:'m2',t:'Regarde tes marchés et le moteur',d:'Tes actifs sur la semaine et sur 1 mois. Puis « Taux et dollar » : le 10 ans, le taux réel et le dollar montent-ils ou baissent-ils ? Pour le pétrole ou l\'or, lis aussi le contexte géopolitique.',go:['mon','.krsel','Voir']},
      {id:'m3',t:'Réponds aux 2 questions',d:'De quoi le marché a-t-il peur : inflation ou récession ? Donc, aujourd\'hui, un chiffre plus chaud que prévu est-il bon ou mauvais pour tes actifs ? Note-le à droite.'},
      {id:'m4',t:'Repère les heures à risque',d:'NEWS : coche « Mes actifs » et lis « Prochaines publications ». Pas de position ouverte 5 min avant, attends 5 à 15 min après. Dans le Calendrier, clique la ligne pour l\'attendu, la zone et les banques.',go:['news','.nflt','Ouvrir NEWS']},
      {id:'m5',t:'Vérifie ce qui est déjà dans les prix (si tu as un swing)',d:'Taux et positions : ce que les marchés attendent des banques centrales, les grands acteurs renforcent-ils ou allègent-ils, les particuliers sont-ils à l\'extrême ?',go:['pos',null,'Ouvrir']},
      {id:'m6',t:'Écris ton plan du jour',d:'Avant d\'ouvrir tes graphiques : avec ton fond et tes heures à risque, ce que tu vas faire (ou ne pas faire) aujourd\'hui. Ensuite, classe chaque trade : macro alignée, neutre ou contre.'},
      {g:'Pendant la séance',id:'j1',t:'Après chaque publication, relis la « Lecture »',d:'20 à 40 min après le chiffre : Calendrier → clique la ligne. Refais la chaîne toi-même : chiffre contre zone → Fed → 10 ans → ton actif.',go:['cal',null,'Ouvrir le calendrier']},
      {g:'Le soir',id:'s1',t:'Fais ton bilan',d:'NEWS → « Ce qu\'il s\'est passé ». Pour chaque trade, note si la macro était alignée, neutre ou contre, et écris ton bilan à droite.',go:['news',null,'Ouvrir NEWS']}];
    if(dow===0||dow===6)S.push({g:'Le week-end',id:'w1',t:'Prépare la semaine',d:'Onglet Semaine : soutiens, freins et chose à surveiller par zone. Taux et positions : le nouveau rapport des grands acteurs (publié vendredi). Prépare tes swings.',go:['sem',null,'Ouvrir Semaine']});
    const key=d=>'rt_'+d;
    const get=d=>{try{return JSON.parse(LS.get(key(d),'{}'))||{};}catch(e){return {};}};
    let st=get(day);st.c=Array.isArray(st.c)?st.c:[];
    const save=()=>LS.set(key(day),JSON.stringify(st));
    const upd=()=>{const n=S.filter(s=>st.c.includes(s.id)).length;prog.textContent=n+' / '+S.length+(n===S.length?' · faite ✓':'');};
    let grp='';
    S.forEach(s=>{if(s.g&&s.g!==grp){grp=s.g;stepsEl.append(div('rgh',s.g));}
      const row=div('rstep');const lab=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=st.c.includes(s.id);
      cb.addEventListener('change',()=>{st.c=st.c.filter(x=>x!==s.id);if(cb.checked)st.c.push(s.id);save();upd();row.classList.toggle('done',cb.checked);});
      const tx=div('rtx');tx.append(Object.assign(document.createElement('b'),{textContent:s.t}),div('mu',s.d));lab.append(cb,tx);row.append(lab);
      if(s.go){const a=document.createElement('button');a.type='button';a.className='tb rgo';a.textContent=s.go[2]+' →';
        a.addEventListener('click',()=>{show(s.go[0]);if(s.go[1])setTimeout(()=>{const t=document.querySelector('[data-fn="'+s.go[0]+'"] '+s.go[1])||document.querySelector(s.go[1]);if(t)t.scrollIntoView({behavior:'smooth',block:'start'});},60);});row.append(a);}
      row.classList.toggle('done',cb.checked);stepsEl.append(row);});
    upd();
    // note du jour
    const F=[['peur','Peur dominante du marché','sel',['','Inflation (Fed trop dure)','Récession (économie qui casse)','Pas claire']],
      ['chaud','Donc un chiffre plus chaud que prévu est…','sel',['','mauvais pour mes actifs','bon pour mes actifs','ça dépend de l\'actif']],
      ['fond','Fond pour mes actifs (porteur, neutre, contre)','ta','ex. NQ neutre, pétrole neutre, or contre'],
      ['heures','Heures à risque aujourd\'hui','in','ex. 14h15 ADP, 16h30 stocks EIA'],
      ['concl','Mon plan du jour','ta','ex. Pas de trade NQ sans signal, rien d\'ouvert sur le pétrole à 16h30, pas de swing avant la Fed.'],
      ['bilan','Bilan du soir','ta','ex. Pétrole : macro neutre, objectif atteint. Le chiffre ADP a été ignoré par le marché.']];
    const nh=div('rnh');nh.append(Object.assign(document.createElement('b'),{textContent:'Ma note du jour'}),div('mu','Gardée uniquement sur cet appareil, jamais envoyée en ligne.'));noteEl.append(nh);
    const ctl={};
    F.forEach(([k,l,t,o])=>{const w=document.createElement('label');w.className='rfld';w.append(div('mu',l));let e;
      if(t==='sel'){e=document.createElement('select');o.forEach(v=>{const op=document.createElement('option');op.value=v;op.textContent=v||'—';e.append(op);});}
      else if(t==='in'){e=document.createElement('input');e.type='text';e.placeholder=o;e.maxLength=300;}
      else{e=document.createElement('textarea');e.rows=2;e.placeholder=o;e.maxLength=2000;}
      const fit=()=>{if(e.tagName==='TEXTAREA'){e.style.height='auto';e.style.height=(e.scrollHeight+2)+'px';}};
      e.value=st[k]||'';e.addEventListener('input',()=>{st[k]=e.value;save();fit();});ctl[k]=e;w.append(e);noteEl.append(w);
      requestAnimationFrame(fit);box.addEventListener('toggle',()=>requestAnimationFrame(fit));});
    // anciennes notes + copie
    const bar=div('rbar');const hs=document.createElement('select');hs.setAttribute('aria-label','Revoir une note précédente');
    const past=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^fm_rt_\d{4}-\d{2}-\d{2}$/.test(k)&&k!=='fm_'+key(day))past.push(k.slice(6));}}catch(e){}
    past.sort().reverse();const o0=document.createElement('option');o0.value='';o0.textContent=past.length?'Revoir une note précédente…':'Pas encore de note précédente';hs.append(o0);
    past.slice(0,60).forEach(d=>{const op=document.createElement('option');op.value=d;op.textContent=dlabel(d)+' '+d.slice(0,4);hs.append(op);});
    const view=div('rview');
    hs.addEventListener('change',()=>{view.replaceChildren();if(!hs.value)return;const p=get(hs.value);
      F.forEach(([k,l])=>{if(p[k])view.append(div('',''),Object.assign(div('mu',l)),div('',p[k]));});if(!view.childNodes.length)view.append(div('mu','Note vide.'));});
    const cp=document.createElement('button');cp.type='button';cp.className='tb';cp.textContent='Copier ma note';
    cp.addEventListener('click',()=>{const t='Note du '+day+'\n'+F.map(([k,l])=>st[k]?l+' : '+st[k]:'').filter(Boolean).join('\n');
      try{navigator.clipboard.writeText(t).then(()=>{cp.textContent='Copiée ✓';setTimeout(()=>cp.textContent='Copier ma note',1500);});}catch(e){}});
    bar.append(hs,cp);noteEl.append(bar,view);
    // repli mémorisé
    if(LS.get('rt_open')==='0')box.open=false;box.addEventListener('toggle',()=>LS.set('rt_open',box.open?'1':'0'));
  })();
  // ---------- position personnelle (journal, gardé uniquement sur cet appareil) ----------
  (function(){
    const JA={NQ:'Nasdaq 100',ES:'S&P 500',FCE:'CAC 40',FDAX:'DAX',FESX:'Euro Stoxx 50',GC:'Or',SI:'Argent',CL:'Pétrole',EURUSD:'EUR/USD',GBPUSD:'GBP/USD'};
    const MV={avec:['Macro avec moi','up'],neutre:['Macro neutre','mu'],contre:['Macro contre moi','dn'],nd:['Macro non disponible','mu']};
    const AV={'':'—',avec:'Avec moi',neutre:'Neutre',contre:'Contre moi'};
    const KEY='journal';
    const pnum=v=>{if(v==null)return null;const s=String(v).trim().replace(/\s/g,'').replace(',','.').replace('−','-');if(s==='')return null;const n=Number(s);return isFinite(n)?n:null;};
    const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
    const nOk=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e9?v:null;
    // nettoie chaque ligne (stockage et import) : seuls les champs connus, avec leur type
    const cleanPil=p=>{if(!p||typeof p!=='object'||Array.isArray(p))return null;const o={};let n=0;
      for(const k of Object.keys(p)){if(n>=16)break;const v=p[k];if(typeof k==='string'&&k.length<=60&&typeof v==='number'&&isFinite(v)&&Math.abs(v)<=1){o[k]=v;n++;}}return n?o:null;};
    const clean=t=>{if(!t||typeof t!=='object')return null;
      const code=JA[t.code]?t.code:null,dir=t.dir==='long'||t.dir==='short'?t.dir:null;
      const ts=typeof t.ts==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t.ts)?t.ts:null;
      if(!code||!dir||!ts)return null;
      return {id:typeof t.id==='string'&&/^[a-z0-9]{6,32}$/.test(t.id)?t.id:Math.random().toString(36).slice(2,12),
        ts,code,dir,px:nOk(t.px),sl:nOk(t.sl),risk:nOk(t.risk)!=null&&t.risk>0&&t.risk<=20?t.risk:1,
        tps:(Array.isArray(t.tps)?t.tps:(nOk(t.tp)!=null?[{p:t.tp,w:100}]:[])).slice(0,3).map(x=>x&&typeof x==='object'?{p:nOk(x.p),w:nOk(x.w)!=null&&x.w>0&&x.w<=100?x.w:null,hit:x.hit===true}:null).filter(x=>x&&x.p!=null&&x.w!=null),
        rest:['sl','be','px'].includes(t.rest)?t.rest:null,rpx:nOk(t.rpx),tech:str(t.tech,2000),
        pil:cleanPil(t.pil),shots:Array.isArray(t.shots)?t.shots.filter(s=>typeof s==='string'&&/^[a-z0-9]{6,32}$/.test(s)).slice(0,12):[],
        avis:Object.prototype.hasOwnProperty.call(AV,t.avis)?t.avis:'',
        macro:MV[t.macro]?t.macro:'nd',mts:typeof t.mts==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.mts)?t.mts:ts.slice(0,10),
        r:nOk(t.r),bilan:str(t.bilan,2000),
        cts:nOk(t.r)!=null&&typeof t.cts==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.cts)?t.cts:null};};
    const loadJ=()=>{try{const v=JSON.parse(LS.get(KEY,'[]'));return Array.isArray(v)?v.map(clean).filter(Boolean).slice(0,3000):[];}catch(e){return [];}};
    let J=loadJ();
    const save=()=>LS.set(KEY,JSON.stringify(J));
    const today=()=>{const d=new Date();const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
    const nowTs=()=>{const d=new Date();const p=n=>String(n).padStart(2,'0');return today()+'T'+p(d.getHours())+':'+p(d.getMinutes());};
    // lecture de la macro du site pour l'actif, dans le sens du trade : trois niveaux seulement
    // jour d'entrée passé : on prend la lecture macro enregistrée ce jour-là (ou le dernier jour connu avant)
    const level=(m,dir)=>{m=(dir==='long'?1:-1)*m;return m>=0.15?'avec':m<=-0.15?'contre':'neutre';};
    const verdict=(code,dir,day)=>{
      if(day&&day<today()){const h=dash.data('macrohist');if(h.status==='ok'){
        const rows=h.data.filter(r=>r.code===code&&typeof r.date==='string'&&r.date<=day&&num(r.m)!=null).sort((x,y)=>x.date.localeCompare(y.date));
        if(rows.length)return {v:level(num(rows[rows.length-1].m),dir),d:rows[rows.length-1].date};}}
      const d=dash.data('piliers');if(d.status!=='ok')return {v:'nd',d:today()};
      const rows=d.data.filter(r=>r.index===code&&num(r.value)!=null);if(!rows.length)return {v:'nd',d:today()};
      let sw=0,s=0;rows.forEach(r=>{const w=num(r.weight)||1;sw+=w;s+=w*num(r.value);});
      return {v:level(s/sw,dir),d:today()};};
    // détail des piliers macro au moment de l'entrée (enregistré, sinon historique du jour)
    const pilAt=(code,day)=>{
      if(day&&day<today()){const h=dash.data('pilhist');if(h.status==='ok'){const rows=h.data.filter(r=>r.code===code&&typeof r.date==='string'&&r.date<=day).sort((x,y)=>x.date.localeCompare(y.date));
        if(rows.length)return cleanPil(rows[rows.length-1].p);}}
      const d=dash.data('piliers');if(d.status!=='ok')return null;const o={};d.data.filter(r=>r.index===code&&num(r.value)!=null).forEach(r=>{o[r.label]=num(r.value);});return cleanPil(o);};
    const pilOf=t=>t.pil||pilAt(t.code,t.mts);
    // gain en R d'une partie de la position fermée au prix p
    const legR=(t,p,w)=>t.px==null||t.sl==null||t.px===t.sl?null:t.risk*(w/100)*(p-t.px)/(t.px-t.sl);
    const autoR=t=>{if(t.px==null||t.sl==null||t.px===t.sl)return null;let r=0,used=0;
      for(const x of t.tps){if(x.hit){r+=legR(t,x.p,x.w);used+=x.w;}}
      const rest=Math.max(0,100-used);if(rest>0){if(t.rest==='sl')r-=t.risk*rest/100;else if(t.rest==='px'){if(t.rpx==null)return null;r+=legR(t,t.rpx,rest);}else if(t.rest!=='be')return null;}
      return Math.round(r*100)/100;};
    const fr=v=>String(v).replace('.',',');
    const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=String(text);return e;};
    const fld=(label,ctrl,tag,cls)=>{const w=el(tag||'label','rfld'+(cls?' '+cls:''));w.append(div('mu',label),ctrl);return w;};
    const inp=(ph,mode)=>{const e=el('input');e.type='text';e.placeholder=ph;e.maxLength=40;if(mode)e.inputMode=mode;return e;};
    const sel=(opts)=>{const e=el('select');opts.forEach(([v,t])=>{const o=el('option',null,t);o.value=v;e.append(o);});return e;};
    const redraw=()=>{dash.draw('jrstats');dash.draw('jrlist');dash.draw('jrdone');};
    // captures d'écran : gardées sur l'appareil (IndexedDB), jamais envoyées en ligne
    const IDB=(()=>{let p=null;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('fm_journal',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('img');r.onsuccess=()=>res(r.result);r.onerror=()=>{p=null;rej(r.error);};}));
      const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('img',mode);const q=fn(t.objectStore('img'));
        t.oncomplete=()=>res(q&&'result' in q?q.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);}));
      return {get:id=>tx('readonly',s=>s.get(id)),put:(id,v)=>tx('readwrite',s=>s.put(v,id)),del:id=>tx('readwrite',s=>s.delete(id))};})();
    const IMG_RE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
    const newId=()=>Math.random().toString(36).slice(2,12)+Math.random().toString(36).slice(2,6);
    // réduit l'image (1600 px max) et la réencode en JPEG : plus légère et nettoyée
    const shrink=f=>new Promise((res,rej)=>{if(!/^image\//.test(f.type)||f.size>25e6){rej(new Error('type'));return;}
      const fr=new FileReader();fr.onerror=()=>rej(fr.error);fr.onload=()=>{const im=new Image();im.onerror=()=>rej(new Error('img'));
        im.onload=()=>{const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight));const cv=document.createElement('canvas');
          cv.width=Math.max(1,Math.round(im.naturalWidth*k));cv.height=Math.max(1,Math.round(im.naturalHeight*k));
          const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(im,0,0,cv.width,cv.height);
          const u=cv.toDataURL('image/jpeg',0.82);IMG_RE.test(u)?res(u):rej(new Error('enc'));};im.src=fr.result;};fr.readAsDataURL(f);});

    dash.draw('jrform',box=>{if(box.childNodes.length)return;
      const g=div('jform');
      const a=sel([['','Choisir…']].concat(Object.keys(JA).map(k=>[k,JA[k]])));
      const seg=(opts,cb)=>{const w=div('jdir');let v='';const bs=opts.map(([k,t])=>{const b=el('button','tb',t);b.type='button';b.setAttribute('aria-pressed','false');
        b.addEventListener('click',()=>set(k));w.append(b);return [k,b];});
        const set=k=>{v=k;bs.forEach(([x,b])=>b.setAttribute('aria-pressed',x===k?'true':'false'));if(cb)cb(k);};return {w,set,get:()=>v};};
      let ready=false;const sd=seg([['long','Achat'],['short','Vente']],()=>calc());
      const ro=el('input');ro.type='text';ro.inputMode='decimal';ro.maxLength=6;ro.placeholder='ex. 0,75';ro.hidden=true;
      const rk=seg([['0.25','0,25 R'],['0.5','0,5 R'],['1','1 R'],['x','Autre']],k=>{ro.hidden=k!=='x';if(k==='x'&&ready)ro.focus();calc();});
      const rw=div();rw.append(rk.w,ro);
      ro.addEventListener('input',calc);
      const dt=el('input');dt.type='datetime-local';dt.value=nowTs();
      const px=inp('ex. 8150','decimal'),sl=inp('ex. 8190','decimal');[px,sl].forEach(x=>x.addEventListener('input',calc));
      const tpb=div('jtps');const hd=div('jtpr mu');hd.append(el('span'),el('span',null,'Prix'),el('span',null,'% fermé'),el('span',null,'Gain'));tpb.append(hd);
      const TP=[0,1,2].map(i=>{const r=div('jtpr');const c=el('input');c.type='checkbox';c.checked=i<2;c.setAttribute('aria-label','Utiliser le TP'+(i+1));
        const p=inp('TP'+(i+1),'decimal'),w=inp(i<2?'50':'—','decimal');w.maxLength=5;const g=el('span','mu');r.append(c,p,w,g);tpb.append(r);
        [c,p,w].forEach(x=>x.addEventListener('input',calc));c.addEventListener('change',calc);return {c,p,w,g};});
      const sum=div('jsum jfull');
      const tech=el('textarea');tech.rows=2;tech.maxLength=2000;tech.placeholder='ex. Swing H4, FVG + continuation après prise de liquidité';
      const av=sel([['','—'],['avec','Avec moi'],['neutre','Neutre'],['contre','Contre moi']]);
      const ok=el('button','tb jok','Enregistrer la position');ok.type='button';const msg=el('span','mu jmsg');
      const risk=()=>{const k=rk.get();if(k==='x'){const v=pnum(ro.value);return v!=null&&v>0&&v<=20?v:null;}return +k;};
      function calc(){sum.replaceChildren();const e=pnum(px.value),s=pnum(sl.value),R=risk();let pc=0,tot=0,ok2=true;
        TP.forEach(t=>{t.g.textContent='';t.w.disabled=t.p.disabled=!t.c.checked;if(!t.c.checked)return;const p=pnum(t.p.value),w=pnum(t.w.value);
          if(w==null||w<=0){ok2=false;return;}pc+=w;if(p==null||e==null||s==null||e===s||R==null)return;const gg=R*(w/100)*(p-e)/(e-s);tot+=gg;t.g.textContent=sgn(gg,f2)+' R';});
        const used=TP.filter(t=>t.c.checked).length;
        if(used&&pc>0){const l=el('div',pc===100?'up':'dn','Répartition : '+fr(Math.round(pc*10)/10)+' %'+(pc===100?' ✓':' (doit faire 100 %)'));sum.append(l);}
        if(R!=null&&e!=null&&s!=null&&e!==s&&used&&pc===100)sum.append(div('','Si tout est touché : '+sgn(tot,f2)+' R · perte max : −'+fr(R)+' R'));
        else if(R!=null)sum.append(div('mu','Perte max : −'+fr(R)+' R'));}
      g.append(fld('Actif',a),fld('Sens',sd.w,'div'),fld('Risque engagé',rw,'div','jfull'),fld('Date et heure d\'entrée',dt),fld('Prix d\'entrée',px),fld('Stop',sl),
        fld('Objectifs (coche ceux que tu utilises)',tpb,'div','jfull'),sum,fld('Ton avis macro avant d\'entrer (facultatif)',av,null,'jfull'),fld('Raison technique',tech,null,'jfull'));
      box.append(g,ok,msg);rk.set('1');ready=true;
      ok.addEventListener('click',()=>{msg.textContent='';msg.className='mu jmsg';
        if(!a.value){msg.textContent='Choisis l\'actif.';return;}if(!sd.get()){msg.textContent='Choisis achat ou vente.';return;}
        const R=risk();if(R==null){msg.textContent='Indique le risque engagé (en R).';return;}
        const e=pnum(px.value),s=pnum(sl.value);
        if((e==null)!==(s==null)||(e!=null&&e===s)){msg.textContent='Indique le prix d\'entrée et le stop (ou aucun des deux).';return;}
        if(e!=null&&((sd.get()==='long'&&s>e)||(sd.get()==='short'&&s<e))){msg.textContent='Le stop est du mauvais côté de l\'entrée.';return;}
        const tps=[];let pc=0;for(const t of TP){if(!t.c.checked)continue;const p=pnum(t.p.value),w=pnum(t.w.value);if(p==null&&w==null)continue;
          if(p==null||w==null||w<=0){msg.textContent='Chaque objectif coché a besoin d\'un prix et d\'un %.';return;}tps.push({p,w});pc+=w;}
        if(tps.length&&Math.abs(pc-100)>0.01){msg.textContent='Les % des objectifs doivent faire 100 %.';return;}
        const ts=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dt.value)?dt.value.slice(0,16):nowTs();
        const m=verdict(a.value,sd.get(),ts.slice(0,10));
        const t=clean({ts,code:a.value,dir:sd.get(),px:e,sl:s,risk:R,tps,tech:tech.value,avis:av.value,macro:m.v,mts:m.d,pil:pilAt(a.value,m.d)});
        if(!t){msg.textContent='Position incomplète.';return;}
        J.unshift(t);save();redraw();
        const v=MV[t.macro];msg.textContent='Enregistrée · '+v[0];msg.className='jmsg '+v[1];
        a.value='';sd.set('');rk.set('1');ro.value='';px.value=sl.value=tech.value='';TP.forEach((x,i)=>{x.c.checked=i<2;x.p.value=x.w.value='';});av.value='';dt.value=nowTs();calc();});
    });

    // ---------- tableau de bord des résultats ----------
    let JF=LS.get('jr_f','all');if(!['all','avec','neutre','contre'].includes(JF))JF='all';
    const SVG='http://www.w3.org/2000/svg';
    const sv=(tag,at,st)=>{const e=document.createElementNS(SVG,tag);Object.keys(at||{}).forEach(k=>e.setAttribute(k,at[k]));Object.keys(st||{}).forEach(k=>e.style.setProperty(k,st[k]));return e;};
    const arcP=(cx,cy,r,a0,a1)=>{const p=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)];const [x0,y0]=p(a0),[x1,y1]=p(a1);return 'M'+x0+' '+y0+' A'+r+' '+r+' 0 '+(Math.abs(a1-a0)>Math.PI?1:0)+' 1 '+x1+' '+y1;};
    // demi-cercle (taux de réussite) : vert = gagnants, rouge = perdants
    const gauge=fr=>{const s=sv('svg',{viewBox:'0 0 100 56',class:'jg'});const bg={fill:'none','stroke-width':'9','stroke-linecap':'round'};
      if(fr==null){s.append(sv('path',Object.assign({d:arcP(50,50,40,Math.PI,2*Math.PI)},bg),{stroke:'var(--ln)'}));return s;}
      const m=Math.PI+Math.PI*Math.min(Math.max(fr,0),1);
      if(fr<1)s.append(sv('path',Object.assign({d:arcP(50,50,40,m,2*Math.PI)},bg),{stroke:'var(--dn)'}));
      if(fr>0)s.append(sv('path',Object.assign({d:arcP(50,50,40,Math.PI,m)},bg),{stroke:'var(--up)'}));return s;};
    // anneau (profit factor) : part des gains dans gains + pertes
    const ring=fr=>{const s=sv('svg',{viewBox:'0 0 100 100',class:'jg jring'});const c={cx:50,cy:50,r:38,fill:'none','stroke-width':'9'};
      s.append(sv('circle',c,{stroke:fr==null?'var(--ln)':'var(--dn)'}));
      if(fr!=null&&fr>0){if(fr>=1)s.append(sv('circle',c,{stroke:'var(--up)'}));else s.append(sv('path',{d:arcP(50,50,38,-Math.PI/2,-Math.PI/2+2*Math.PI*fr),fill:'none','stroke-width':'9'},{stroke:'var(--up)'}));}
      return s;};
    const card=(title,val,cls,extra,wide)=>{const c=div('jk'+(wide?' jkw':''));const l=div('jkl');l.append(div('jkt',title),Object.assign(div('jkv '+(cls||''),val)));c.append(l);if(extra)c.append(extra);return c;};
    const closeDay=t=>t.cts||t.ts.slice(0,10);

    dash.draw('jrstats',box=>{box.replaceChildren();
      // filtre selon la macro
      const fb=div('jflt');fb.append(el('span','mu','Afficher :'));
      [['all','Tous mes trades'],['avec','Macro avec moi'],['neutre','Macro neutre'],['contre','Macro contre moi']].forEach(([k,t])=>{
        const b=el('button','tb',t);b.type='button';b.setAttribute('aria-pressed',JF===k?'true':'false');
        b.addEventListener('click',()=>{JF=k;LS.set('jr_f',k);dash.draw('jrstats');});fb.append(b);});
      box.append(fb);
      const all=J.filter(t=>t.r!=null),op=J.length-all.length;
      const cl=JF==='all'?all:all.filter(t=>t.macro===JF);
      const W=cl.filter(t=>t.r>0),Lo=cl.filter(t=>t.r<0),be=cl.length-W.length-Lo.length;
      const sW=W.reduce((p,t)=>p+t.r,0),sL=-Lo.reduce((p,t)=>p+t.r,0),net=sW-sL;
      // ligne 1 : quatre cartes
      const k=div('jkg');
      k.append(card('Résultat net',cl.length?sgn(net,f2)+' R':'—',net>0?'up':net<0?'dn':'',div('jkn mu',cl.length+' trade'+(cl.length>1?'s':'')+' clôturé'+(cl.length>1?'s':''))));
      const wf=W.length+Lo.length?W.length/(W.length+Lo.length):null;
      const gw=div('jkx');gw.append(gauge(wf));const gl=div('jgl');gl.append(el('span','up',String(W.length)),el('span','mu',String(be)),el('span','dn',String(Lo.length)));gw.append(gl);
      k.append(card('Trades gagnants',wf==null?'—':f0(100*wf)+' %','',gw));
      const pf=sL>0?sW/sL:null;
      k.append(card('Profit factor',sL>0?f2(pf):(sW>0?'aucune perte':'—'),'',ring(sW+sL>0?sW/(sW+sL):null)));
      const aW=W.length?sW/W.length:null,aL=Lo.length?sL/Lo.length:null;
      const bw=div('jkx jbarw');const bb=div('jbb');
      if(aW!=null||aL!=null){const g=aW||0,r=aL||0;const fg=g+r>0?g/(g+r):0.5;const x1=div('jbg');x1.style.flex=String(fg);const x2=div('jbr');x2.style.flex=String(1-fg);bb.append(x1,x2);}else bb.append(div('jbe'));
      const bl=div('jbl');bl.append(el('span','up',aW==null?'—':'+'+f2(aW)+' R'),el('span','dn',aL==null?'—':'−'+f2(aL)+' R'));bw.append(bb,bl);
      k.append(card('Gain moyen / perte moyenne',aW!=null&&aL!=null?f2(aW/aL):'—','',bw,true));
      box.append(k);
      // ligne 2 : suivi des jours et courbe cumulée
      const g2=div('jkg2');
      const pt=div('jk jkc');pt.append(div('jkt','Suivi des résultats'),div('jkn mu','Chaque case est un jour de clôture : vert si gagné, rouge si perdu.'));
      const byDay={};cl.forEach(t=>{const d=closeDay(t);byDay[d]=(byDay[d]||0)+t.r;});
      const cal=div('jcal');const now=new Date();now.setHours(12,0,0,0);
      const dow=(now.getDay()+6)%7;const start=new Date(now);start.setDate(now.getDate()-dow-7*15);
      const iso=d=>{const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
      const mrow=div('jcm');mrow.append(div('jcd',''));let lastM=-1;
      for(let w=0;w<16;w++){const d=new Date(start);d.setDate(start.getDate()+7*w);const e=new Date(d);e.setDate(d.getDate()+6);const m=e.getMonth();mrow.append(div('jcmo',m!==lastM&&e.getDate()<=7?MOIS[m]:''));lastM=m;}
      cal.append(mrow);
      ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].forEach((n,di)=>{const row=div('jcr');row.append(div('jcd mu',n));
        for(let w=0;w<16;w++){const d=new Date(start);d.setDate(start.getDate()+7*w+di);const s=iso(d);const c=div('jcc');
          if(d>now)c.classList.add('fut');else if(byDay[s]!=null){c.classList.add(byDay[s]>0?'win':byDay[s]<0?'loss':'flat');c.title=dlabel(s)+' : '+sgn(byDay[s],f2)+' R';}
          row.append(c);}
        cal.append(row);});
      pt.append(cal);
      const cu=div('jk jkc');cu.append(div('jkt','Résultat net cumulé (en R)'));const ch=div('jcu');cu.append(ch);
      g2.append(pt,cu);box.append(g2);
      const days=Object.keys(byDay).sort();
      if(!days.length)ch.append(div('mu jcue','Aucun trade clôturé à afficher pour l\'instant.'));
      else requestAnimationFrame(()=>{const Wd=ch.clientWidth;if(!Wd)return;const H=180,ml=36,mr=8,mt=8,mb=20;
        let c=0;const pts=[{d:null,v:0}].concat(days.map(d=>{c+=byDay[d];return {d,v:c};}));
        const x=d3.scaleLinear().domain([0,pts.length-1]).range([ml,Wd-mr]);
        const lo=Math.min(0,d3.min(pts,p=>p.v)),hi=Math.max(0,d3.max(pts,p=>p.v));const pad=(hi-lo)*0.08||1;
        const y=d3.scaleLinear().domain([lo-pad,hi+pad]).range([H-mb,mt]);
        const s=sv('svg',{viewBox:'0 0 '+Wd+' '+H,width:Wd,height:H,class:'jcs'});
        const id='jclip'+Math.random().toString(36).slice(2,8);const defs=sv('defs');
        const ca=sv('clipPath',{id:id+'a'});ca.append(sv('rect',{x:0,y:0,width:Wd,height:y(0)}));
        const cb=sv('clipPath',{id:id+'b'});cb.append(sv('rect',{x:0,y:y(0),width:Wd,height:H}));defs.append(ca,cb);s.append(defs);
        y.ticks(4).forEach(t=>{s.append(sv('line',{x1:ml,x2:Wd-mr,y1:y(t),y2:y(t)},{stroke:'var(--grid)'}));
          const tx=sv('text',{x:ml-4,y:y(t)+3,'text-anchor':'end','font-size':'10'},{fill:'var(--mut)'});tx.textContent=L.format(',.1~f')(t);s.append(tx);});
        const area=d3.area().x((p,i)=>x(i)).y0(y(0)).y1(p=>y(p.v)),line=d3.line().x((p,i)=>x(i)).y(p=>y(p.v));
        s.append(sv('path',{d:area(pts),'clip-path':'url(#'+id+'a)','fill-opacity':'0.25'},{fill:'var(--up)'}));
        s.append(sv('path',{d:area(pts),'clip-path':'url(#'+id+'b)','fill-opacity':'0.25'},{fill:'var(--dn)'}));
        s.append(sv('path',{d:line(pts),'clip-path':'url(#'+id+'a)',fill:'none','stroke-width':'2'},{stroke:'var(--up)'}));
        s.append(sv('path',{d:line(pts),'clip-path':'url(#'+id+'b)',fill:'none','stroke-width':'2'},{stroke:'var(--dn)'}));
        s.append(sv('line',{x1:ml,x2:Wd-mr,y1:y(0),y2:y(0)},{stroke:'var(--zero)'}));
        [[1,days[0]],[pts.length-1,days[days.length-1]]].forEach(([i,d],j)=>{if(!j&&pts.length<3)return;const tx=sv('text',{x:x(i),y:H-5,'text-anchor':j?'end':'start','font-size':'10'},{fill:'var(--mut)'});tx.textContent=dlabel(d);s.append(tx);});
        ch.append(s);});
      // ligne 3 : comparaison selon la macro
      const mc=div('jk jkm');mc.append(div('jkt','Selon la macro au moment de l\'entrée'));
      const tw=div('tw');const t=el('table');const th=el('thead');const hr=el('tr');
      ['','Trades','Gagnants','R total','R moyen'].forEach((x,i)=>hr.append(el('th',i?'n':null,x)));th.append(hr);
      const tb=el('tbody');
      const line=(lab,cls,arr)=>{const tr=el('tr');tr.append(td(lab,cls));
        if(!arr.length){tr.append(td('0','n'),td('—','n'),td('—','n'),td('—','n'));tb.append(tr);return;}
        const w=arr.filter(x=>x.r>0).length,l=arr.filter(x=>x.r<0).length,s=arr.reduce((p,x)=>p+x.r,0);
        tr.append(td(arr.length,'n'),td(w+l?f0(100*w/(w+l))+' %':'—','n'),td(sgn(s,f2)+' R','n '+(s>0?'up':s<0?'dn':'')),td(sgn(s/arr.length,f2)+' R','n'));tb.append(tr);};
      line('Macro avec moi','up',all.filter(x=>x.macro==='avec'));
      line('Macro neutre','mu',all.filter(x=>x.macro==='neutre'));
      line('Macro contre moi','dn',all.filter(x=>x.macro==='contre'));
      const nd=all.filter(x=>x.macro==='nd');if(nd.length)line('Non disponible','mu',nd);
      line('Total','',all);t.append(th,tb);tw.append(t);mc.append(tw);
      const ja=J.filter(x=>x.avis&&x.macro!=='nd');
      if(ja.length){const same=ja.filter(x=>x.avis===x.macro).length;mc.append(div('rd mu','Ton avis avant d\'entrer était le même que celui du site '+same+' fois sur '+ja.length+'.'));}
      if(op)mc.append(div('rd mu','Positions encore ouvertes : '+op+'.'));
      if(all.length&&all.length<20)mc.append(div('rd mu','Moins de 20 trades clôturés : les écarts peuvent encore venir du hasard.'));
      box.append(mc);
    });

    const mkCard=t=>{
        const c=div('jcard');const h=div('jh');
        const d=t.ts.slice(0,10),hm=t.ts.slice(11,16).replace(':','h');
        h.append(el('b',null,JA[t.code]),el('span',t.dir==='long'?'up':'dn',t.dir==='long'?'Achat':'Vente'),el('span','mu',dlabel(d)+' '+d.slice(0,4)+' · '+hm));
        const v=MV[t.macro];h.append(el('span','jv '+v[1],v[0]));
        if(t.r!=null&&t.cts&&t.cts!==d)h.append(el('span','mu','clôturé '+dlabel(t.cts)));
        if(t.r!=null)h.append(el('span','jr '+(t.r>0?'up':t.r<0?'dn':'mu'),sgn(t.r,f2)+' R'));else h.append(el('span','jv am','Ouverte'));
        c.append(h);
        const px=['Risque '+fr(t.risk)+' R'];if(t.px!=null)px.push('Entrée '+pxf(t.px));if(t.sl!=null)px.push('Stop '+pxf(t.sl));
        c.append(div('mu',px.join(' · ')));
        if(t.tps.length){const tl=div('mu');tl.textContent=t.tps.map((x,i)=>{const g=legR(t,x.p,x.w);return (t.r!=null?(x.hit?'✓ ':'✗ '):'')+'TP'+(i+1)+' '+pxf(x.p)+' ('+fr(x.w)+' %'+(g!=null?', '+sgn(g,f2)+' R':'')+')';}).join(' · ');c.append(tl);}
        if(t.mts>d){const gap=(Date.parse(t.mts)-Date.parse(d))/864e5;if(gap>1)c.append(div('mu','Macro relevée le '+dlabel(t.mts)+', pas au moment de l\'entrée.'));}
        else if(t.mts<d)c.append(div('mu','Macro du '+dlabel(t.mts)+' (dernier relevé avant l\'entrée).'));
        if(t.avis)c.append(div('mu','Mon avis avant d\'entrer : '+AV[t.avis]));
        if(t.tech)c.append(div('jtx',t.tech));
        if(t.bilan)c.append(div('jtx',t.bilan));
        // clôture / modification
        const ed=div('jed');ed.hidden=true;
        const hits=t.tps.map((x,i)=>{const l=el('label','jhit');const cbx=el('input');cbx.type='checkbox';cbx.checked=x.hit;l.append(cbx,document.createTextNode(' TP'+(i+1)+' touché ('+pxf(x.p)+')'));return {l,cbx};});
        let rest=t.rest||(t.r!=null?'':'sl');const rs=div('jdir');const rb=[['sl','Au stop'],['be','Break-even'],['px','À un prix']].map(([k,tx])=>{const b=el('button','tb',tx);b.type='button';b.addEventListener('click',()=>{rest=k;upd();});rs.append(b);return [k,b];});
        const rp=inp('Prix de sortie','decimal');if(t.rpx!=null)rp.value=fr(t.rpx);
        const ri=inp('Résultat en R, ex. 2,5 ou −1','text');if(t.r!=null)ri.value=fr(t.r);let manual=t.r!=null;ri.addEventListener('input',()=>{manual=true;});
        const calcInfo=div('mu');
        const tmp=()=>Object.assign({},t,{tps:t.tps.map((x,i)=>Object.assign({},x,{hit:hits[i].cbx.checked})),rest,rpx:pnum(rp.value)});
        const restW=()=>Math.max(0,100-tmp().tps.filter(x=>x.hit).reduce((p,x)=>p+x.w,0));
        function upd(){rb.forEach(([k,b])=>b.setAttribute('aria-pressed',k===rest?'true':'false'));rp.hidden=rest!=='px';
          const w=restW();rsWrap.hidden=!t.tps.length||w<=0;
          const v=autoR(tmp());if(v!=null){calcInfo.textContent='Résultat calculé : '+sgn(v,f2)+' R (modifiable à la main)';if(!manual)ri.value=fr(v);}else calcInfo.textContent=t.px==null?'Sans entrée ni stop, indique le résultat à la main.':'';}
        hits.forEach(h=>h.cbx.addEventListener('change',()=>{manual=false;upd();}));rp.addEventListener('input',()=>{manual=false;upd();});rb.forEach(([,b])=>b.addEventListener('click',()=>{manual=false;}));
        const bi=el('textarea');bi.rows=2;bi.maxLength=2000;bi.placeholder='Bilan : ce qui s\'est passé, ce que tu retiens';bi.value=t.bilan;
        const cd=el('input');cd.type='date';cd.value=t.cts||today();
        const cb=el('button','tb jok',t.r!=null?'Enregistrer la modification':'Enregistrer la clôture');cb.type='button';const em=el('span','mu');
        cb.addEventListener('click',()=>{const r=pnum(ri.value);if(r==null){em.textContent='Indique le résultat en R.';return;}
          const x=J.find(y=>y.id===t.id);if(!x)return;const tt=tmp();x.tps=tt.tps;x.rest=tt.tps.length?rest||null:null;x.rpx=rest==='px'?tt.rpx:null;
          x.r=r;x.cts=/^\d{4}-\d{2}-\d{2}$/.test(cd.value)?cd.value:today();x.bilan=str(bi.value,2000);save();redraw();});
        if(hits.length){const hw=div('jhits');hw.append(div('mu','Ce qui a été touché'));hits.forEach(h=>hw.append(h.l));ed.append(hw);}
        const rsWrap=div();rsWrap.append(div('mu','Le reste de la position est sorti'),rs,rp);ed.append(rsWrap);
        ed.append(calcInfo,fld('Résultat (R)',ri),fld('Date de clôture',cd),fld('Bilan',bi),cb,em);upd();
        const act=div('jact');
        {const lab=t.r!=null?'Modifier le résultat':'Clôturer';const m=el('button','tb',lab+' ▾');m.type='button';m.setAttribute('aria-expanded','false');
          m.addEventListener('click',()=>{ed.hidden=!ed.hidden;m.textContent=lab+(ed.hidden?' ▾':' ▴');m.setAttribute('aria-expanded',ed.hidden?'false':'true');});act.append(m);}
        const del=el('button','tb','Supprimer');del.type='button';let armed=false;
        del.addEventListener('click',()=>{if(!armed){armed=true;del.textContent='Confirmer la suppression';setTimeout(()=>{armed=false;del.textContent='Supprimer';},4000);return;}
          (t.shots||[]).forEach(s=>IDB.del(s).catch(()=>{}));J=J.filter(y=>y.id!==t.id);save();redraw();});
        act.append(del);c.append(act,ed);return c;};
    dash.draw('jrlist',box=>{box.replaceChildren();
      const op=J.filter(t=>t.r==null);
      if(!op.length){box.append(div('mu','Aucune position ouverte.'));return;}
      op.sort((x,y)=>y.ts.localeCompare(x.ts)).forEach(t=>box.append(mkCard(t)));
    });

    // ---------- trades clôturés : récap avec captures et macro ----------
    const openDone=new Set();
    const pilCols=t=>{const p=pilOf(t);const g={avec:[],neutre:[],contre:[]};if(!p)return null;
      Object.keys(p).forEach(k=>{const m=(t.dir==='long'?1:-1)*p[k];g[m>=0.15?'avec':m<=-0.15?'contre':'neutre'].push(k);});return g;};
    const fillDone=(body,t)=>{body.replaceChildren();
      // macro à l'entrée
      const mb=div('jmac');const g=pilCols(t);
      mb.append(div('jkt','Macro au moment de l\'entrée'+(t.mts?' (relevé du '+dlabel(t.mts)+')':'')));
      if(!g)mb.append(div('mu','Détail non disponible pour ce trade.'));
      else{const cols=div('jmc');[['avec','Dans le sens du trade','up'],['neutre','Neutre','mu'],['contre','Contre le trade','dn']].forEach(([k,ti,cl])=>{
        const c=div('jmcol');c.append(div('jmh '+cl,ti));if(!g[k].length)c.append(div('mu','—'));g[k].forEach(x=>c.append(div('jmi',x)));cols.append(c);});mb.append(cols);}
      body.append(mb);
      // captures
      const cap=div('jcap');cap.append(div('jkt','Captures du graphique'));const gal=div('jgal');cap.append(gal);
      (t.shots||[]).forEach(id=>{const f=div('jshot');const im=el('img');im.alt='Capture du trade '+JA[t.code];im.loading='lazy';
        IDB.get(id).then(u=>{if(typeof u==='string'&&IMG_RE.test(u))im.src=u;else f.replaceChildren(div('mu','Capture introuvable sur cet appareil.'));}).catch(()=>{});
        im.addEventListener('click',()=>f.classList.toggle('big'));
        const rm=el('button','tb jrm','Retirer');rm.type='button';let armed=false;
        rm.addEventListener('click',()=>{if(!armed){armed=true;rm.textContent='Confirmer';setTimeout(()=>{armed=false;rm.textContent='Retirer';},4000);return;}
          const x=J.find(y=>y.id===t.id);if(!x)return;x.shots=x.shots.filter(s=>s!==id);save();IDB.del(id).catch(()=>{});dash.draw('jrdone');});
        f.append(im,rm);gal.append(f);});
      const add=el('label','tb jimp','Ajouter des captures');const fi=el('input');fi.type='file';fi.accept='image/*';fi.multiple=true;fi.hidden=true;add.append(fi);
      const cm=el('span','mu');
      fi.addEventListener('change',()=>{const fs=[...(fi.files||[])];fi.value='';const x=J.find(y=>y.id===t.id);if(!x||!fs.length)return;
        const room=12-x.shots.length;if(room<=0){cm.textContent='12 captures au maximum par trade.';return;}cm.textContent='Ajout en cours…';
        (async()=>{let n=0;for(const f of fs.slice(0,room)){try{const u=await shrink(f);const id=newId();await IDB.put(id,u);x.shots.push(id);n++;}catch(e){}}
          save();dash.draw('jrdone');})().catch(()=>{cm.textContent='Ajout impossible sur ce navigateur.';});});
      const ab=div('jbar');ab.append(add,cm);cap.append(ab);body.append(cap);
      // récap écrit
      const rc=div('jrec');rc.append(div('jkt','Récap du trade'));const ta=el('textarea');ta.rows=3;ta.maxLength=2000;ta.placeholder='Ce qui s\'est passé, ce que tu retiens (technique et macro)';ta.value=t.bilan||'';
      const sb=el('button','tb','Enregistrer le récap');sb.type='button';const sm=el('span','mu');
      sb.addEventListener('click',()=>{const x=J.find(y=>y.id===t.id);if(!x)return;x.bilan=str(ta.value,2000);save();sm.textContent='Enregistré.';});
      rc.append(ta,sb,sm);body.append(rc);
      // fiche complète (prix, objectifs, modifier le résultat, supprimer)
      body.append(mkCard(t));};
    dash.draw('jrdone',box=>{box.replaceChildren();
      const cl=J.filter(t=>t.r!=null).sort((x,y)=>(y.cts||y.ts).localeCompare(x.cts||x.ts));
      if(!cl.length){box.append(div('mu','Tes trades apparaîtront ici dès leur clôture.'));return;}
      cl.forEach(t=>{const d=el('details','jdone');const s=el('summary');
        const d0=t.cts||t.ts.slice(0,10);
        s.append(el('span','mu',dlabel(d0)+' '+d0.slice(0,4)),el('b',null,JA[t.code]),el('span',t.dir==='long'?'up':'dn',t.dir==='long'?'Achat':'Vente'),
          el('span','jv '+MV[t.macro][1],MV[t.macro][0]),el('span','mu',(t.shots||[]).length?(t.shots.length+' capture'+(t.shots.length>1?'s':'')):''),
          el('span','jr '+(t.r>0?'up':t.r<0?'dn':'mu'),sgn(t.r,f2)+' R'));
        const body=div('jdb');d.append(s,body);
        d.addEventListener('toggle',()=>{if(d.open){openDone.add(t.id);fillDone(body,J.find(y=>y.id===t.id)||t);}else{openDone.delete(t.id);body.replaceChildren();}});
        if(openDone.has(t.id))d.open=true;
        box.append(d);});
    });

    // sauvegarde : export et import d'un fichier sur l'appareil
    const exp=document.getElementById('jr-exp'),imp=document.getElementById('jr-imp'),jm=document.getElementById('jr-msg');
    if(exp)exp.addEventListener('click',async()=>{try{jm.textContent='Préparation…';const images={};
      for(const t of J)for(const id of (t.shots||[])){try{const u=await IDB.get(id);if(typeof u==='string'&&IMG_RE.test(u))images[id]=u;}catch(e){}}
      const b=new Blob([JSON.stringify({format:'fractal-macro-journal',v:2,trades:J,images})],{type:'application/json'});const u=URL.createObjectURL(b);
      const l=document.createElement('a');l.href=u;l.download='fractal-macro-journal-'+today()+'.json';document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
      jm.textContent='Sauvegarde téléchargée (captures comprises).';}catch(e){jm.textContent='Export impossible sur ce navigateur.';}});
    if(imp)imp.addEventListener('change',()=>{const f=imp.files&&imp.files[0];imp.value='';if(!f)return;
      if(f.size>150e6){jm.textContent='Fichier trop gros.';return;}
      f.text().then(async s=>{let v;try{v=JSON.parse(s);}catch(e){jm.textContent='Fichier illisible.';return;}
        let arr=v,imgs={};if(v&&!Array.isArray(v)&&v.format==='fractal-macro-journal'&&Array.isArray(v.trades)){arr=v.trades;imgs=v.images&&typeof v.images==='object'?v.images:{};}
        if(!Array.isArray(arr)){jm.textContent='Ce n\'est pas une sauvegarde du journal.';return;}
        const rows=arr.map(clean).filter(Boolean);
        for(const r of rows){const keep=[];for(const id of r.shots){const u=imgs[id];if(typeof u==='string'&&u.length<8e6&&IMG_RE.test(u)){try{await IDB.put(id,u);keep.push(id);}catch(e){}}else{try{if(typeof (await IDB.get(id))==='string')keep.push(id);}catch(e){}}}r.shots=keep;}const ids=new Set(J.map(x=>x.id));let n=0;
        rows.forEach(x=>{if(!ids.has(x.id)){J.push(x);ids.add(x.id);n++;}});J=J.slice(0,3000);save();redraw();
        jm.textContent=n+' position'+(n>1?'s':'')+' importée'+(n>1?'s':'')+(rows.length-n?' ('+(rows.length-n)+' déjà présente'+(rows.length-n>1?'s':'')+')':'')+'.';})
      .catch(()=>{jm.textContent='Lecture du fichier impossible.';});});
  })();
})();
