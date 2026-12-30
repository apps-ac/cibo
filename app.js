{
const $=i=>document.getElementById(i);
const MEALS=['Colazione','Pranzo','Cena','Spuntini'],KEY='diario-cibo-v1';
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const shift=n=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+n);return d};
const num=s=>{s=String(s).trim().replace(',','.');return /^\d*\.?\d+$/.test(s)?+s:NaN};
const f1=n=>n.toLocaleString('it-IT',{maximumFractionDigits:1}),r0=n=>Math.round(n).toLocaleString('it-IT'),inp=n=>n==null?'':String(Math.round(n*100)/100).replace('.',',');
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/’/g,"'");
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* Dati. log: {id,day,m pasto,f id alimento,g quantita,z pezzi,s:{n,k,p,c,f,u} copia dei valori} ; own: alimenti e ricette propri ; pw: peso di un pezzo per alimento */
const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o),pos=v=>typeof v==='number'&&isFinite(v)&&v>=0;
const okFood=f=>isObj(f)&&typeof f.n==='string'&&['k','p','c','f'].every(k=>pos(f[k]));
const clean=o=>{const A=x=>Array.isArray(x)?x:[],D=/^\d{4}-\d\d-\d\d$/;o=isObj(o)?o:{};return{v:1,
  log:A(o.log).filter(x=>isObj(x)&&typeof x.id==='string'&&D.test(x.day)&&[0,1,2,3].includes(x.m)&&x.g>0&&pos(x.g)&&okFood(x.s)),
  own:A(o.own).filter(f=>okFood(f)&&typeof f.id==='string'),kg:A(o.kg).filter(x=>isObj(x)&&D.test(x.d)&&pos(x.v)),
  days:isObj(o.days)?o.days:{},goal:isObj(o.goal)?Object.fromEntries(Object.entries(o.goal).filter(e=>pos(e[1]))):{},pw:isObj(o.pw)?Object.fromEntries(Object.entries(o.pw).filter(e=>pos(e[1])&&e[1]>0)):{},last:typeof o.last==='string'?o.last:null}};
let raw=null;try{raw=localStorage.getItem(KEY)}catch{}
let S;try{S=clean(JSON.parse(raw))}catch{S=clean({});if(raw)try{localStorage.setItem(KEY+'-rotto',raw)}catch{}}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch{toast('Non riesco a salvare: spazio pieno o bloccato');return false}};
let IDX,MAP;const index=()=>{const L=S.own.concat(BASE);MAP=new Map(L.map(f=>[f.id,f]));IDX=L.map(f=>[f,norm(f.n+(f.b?' '+f.b:'')),norm(f.s||'')])};index();
const food=id=>MAP.get(id),unit=f=>f.u||'g',val=(f,g)=>[f.k,f.p,f.c,f.f].map(v=>v*g/100);
const snap=f=>({n:f.n,k:f.k,p:f.p,c:f.c,f:f.f,...(f.u==='ml'?{u:'ml'}:{}),...(f.b?{b:f.b}:{})});
const items=k=>S.log.filter(x=>x.day===k),sum=L=>L.reduce((t,x)=>val(x.s,x.g).map((v,i)=>t[i]+v),[0,0,0,0]);
const pieceW=f=>S.pw[f.id]||f.w||null;
const qty=x=>x.z?`${f1(x.z)} ${x.zn||(x.z===1?'pezzo':'pezzi')}, ${f1(x.g)} ${unit(x.s)}`:`${f1(x.g)} ${unit(x.s)}`;
let view='home',from='home',off=0,sel=null,edit=null,mod=false,range=7,undoFn=null,timer,today=key(new Date());
let ownEdit=null,ownTo=null,rec=null,forRec=false,remote=null;
const day=()=>key(shift(off)),info=()=>isObj(S.days[day()])?S.days[day()]:{},setInfo=o=>{S.days[day()]={...info(),...o};keep()};
const dname=o=>o===0?'Oggi':o===-1?'Ieri':shift(o).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'long'});
const MAC=[['Carboidrati',2,'var(--c)','c',4],['Grassi',3,'var(--f)','f',9],['Proteine',1,'var(--p)','p',4]];
const track=(v,g,c)=>`<div class="tr"><i style="width:${g?Math.min(100,v/g*100):0}%;background:${c}"></i></div>`;
const toast=(m,fn,label='Annulla')=>{$('tMsg').textContent=m;undoFn=fn||null;$('undo').textContent=label;$('undo').hidden=!fn;$('toast').hidden=false;clearTimeout(timer);if(label==='Annulla')timer=setTimeout(()=>$('toast').hidden=true,6000)};

/* Schermate */
const TIT={prog:'Progresso',goal:'Obiettivi',altro:'Altro',own:'Alimento',rec:'Ricetta'};
const head=()=>{
  const dayv=view==='home'||view==='diary';
  $('title').textContent=dayv?dname(off):view==='add'?(forRec?'Ingrediente':edit?'Modifica voce':'Registra, '+dname(off).toLowerCase()):TIT[view];
  $('back').setAttribute('aria-label',view==='home'?'Giorno prima':'Indietro');
  $('fwd').style.visibility=dayv?'visible':'hidden';$('fwd').disabled=off>=0;
  $('back').style.visibility=view==='prog'||view==='altro'?'hidden':'visible';$('week').hidden=!dayv;
  const mon=off-(shift(off).getDay()+6)%7;
  $('week').innerHTML=['L','M','M','G','V','S','D'].map((n,i)=>{const o=mon+i,has=o<=0&&items(key(shift(o))).length;
    return `<button data-o="${o}" class="${has?'on ':''}${o===off?'cur':''}" ${o>0?'disabled':''} aria-label="${dname(o)}${has?', registrato':''}">${n}<i>${has?'✓':''}</i></button>`}).join('');
  for(const[b,on]of[['nOggi',dayv],['nProg',view==='prog'],['nAltro',view==='altro']])on?$(b).setAttribute('aria-current','page'):$(b).removeAttribute('aria-current');
};
const R={};
R.home=()=>{
  const L=items(day()),t=sum(L),G=S.goal,D=info(),diff=(G.k||0)-t[0];
  $('cKcal').innerHTML=`<div class="sp"><span>Calorie</span><button class="link" data-goal>${G.k?'Cambia obiettivo':'Imposta obiettivo'}</button></div><div class="sp"><span><span class="big">${r0(t[0])}</span>${G.k?` <span class="note">/ ${r0(G.k)}</span>`:' kcal'}</span>${G.k?`<span class="note">${r0(Math.abs(diff))} ${diff>=0?'rimaste':'oltre'}</span>`:''}</div>${G.k?track(t[0],G.k,'var(--act)'):''}`;
  $('cMac').innerHTML='<div class="m3">'+MAC.map(([n,i,c,k])=>`<div><span>${n}</span><b>${r0(t[i])} g</b>${G[k]?`<span class="note">/ ${r0(G[k])}</span>`:''}${track(G[k]?t[i]:1,G[k]||1,c)}</div>`).join('')+'</div>';
  $('mealCards').innerHTML=MEALS.map((n,m)=>{const Q=L.filter(x=>x.m===m);
    return `<div class="card sp"><span><b>${n}</b>${Q.length?`<br><span class="note">${esc(Q[0].s.n)}${Q.length>1?` e ${Q.length-1} ${Q.length>2?'altri':'altro'}`:''}<br>${r0(sum(Q)[0])} kcal</span>`:''}</span><button class="pill" data-add="${m}" aria-label="Registra ${n}">Registra</button></div>`}).join('');
  $('done').textContent=D.done?'✓ Diario completo':'Segna diario completo';$('done').setAttribute('aria-pressed',!!D.done);
  $('wTxt').textContent=`${+D.water||0} ${D.water===1?'bicchiere':'bicchieri'}`;$('wM').disabled=!D.water;
  $('hEx').value=D.ex||'';$('hSt').value=D.st||'';$('nt').value=D.nt||'';
  const w=S.kg.filter(x=>x.d<=day()).pop();
  $('wgt').innerHTML=w?`<b>${f1(w.v)} kg</b><br><span class="note">${new Date(w.d+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'})}</span>`:'<span class="note">Non registrato</span>';
};
R.diary=()=>{
  const L=items(day()),t=sum(L),e=MAC.map(m=>t[m[1]]*m[4]),s=e[0]+e[1]+e[2];let a=0;const C=2*Math.PI*44,ci=(c,x='')=>`<circle cx="52" cy="52" r="44" fill="none" stroke="${c}" stroke-width="8" ${x}/>`;
  $('ring').innerHTML=`<svg viewBox="0 0 104 104" role="img" aria-label="${r0(t[0])} kcal">${ci('var(--line)')}`+(s?e.map((v,i)=>{const l=v/s*C,o=ci(MAC[i][2],`stroke-dasharray="${l} ${C-l}" stroke-dashoffset="${-a}" transform="rotate(-90 52 52)"`);a+=l;return o}).join(''):'')
    +`<text x="52" y="54" text-anchor="middle" font-size="24" font-weight="800" fill="var(--ink)">${r0(t[0])}</text><text x="52" y="71" text-anchor="middle" font-size="14" fill="var(--soft)">kcal</text></svg><div class="m3">`
    +MAC.map((m,i)=>`<div><em>${s?Math.round(e[i]/s*100):0}%</em><b>${r0(t[m[1]])} g</b><span>${m[0].replace('Carboidrati','Carbo')}</span><div style="height:4px;border-radius:2px;margin-top:4px;background:${m[2]}"></div></div>`).join('')+'</div>';
  $('mod').textContent=mod?'Fine':'Modifica';$('mod').disabled=!L.length&&!mod;
  const card=m=>{const Q=L.filter(x=>x.m===m),q=sum(Q);
    return `<div class="card">${Q.length?`<div class="mh"><div class="sp"><h2>${MEALS[m]}</h2><b>${r0(q[0])} kcal</b></div><span class="note">C ${r0(q[2])} g &nbsp; G ${r0(q[3])} g &nbsp; P ${r0(q[1])} g</span></div>`+Q.map(x=>
      `<div class="it"><button class="ed" data-e="${esc(x.id)}"><span>${esc(x.s.n)}<small>${x.s.b?esc(x.s.b)+', ':''}${esc(qty(x))}</small></span><span>${r0(val(x.s,x.g)[0])}</span></button>${mod?`<button class="del" data-d="${esc(x.id)}" aria-label="Elimina ${esc(x.s.n)}">×</button>`:''}</div>`).join('')+`<div style="text-align:right;margin-top:8px"><button class="pill" data-add="${m}">Registra altro</button></div>`
      :`<div class="sp"><h2>${MEALS[m]}</h2><button class="pill" data-add="${m}">Registra alimento</button></div>`}</div>`};
  $('dMeals').innerHTML=`<div class="col">${card(0)}${card(1)}</div><div class="col">${card(2)}${card(3)}</div>`;
  if(!$('copyP').hidden)copyList();
};
const copyList=()=>{const m=$('cpM').value,Q=[];
  for(let o=0;o>-90&&Q.length<10;o--){if(o===off)continue;const L=items(key(shift(o))).filter(x=>m===''||x.m===+m);if(L.length)Q.push([o,L])}
  $('cpL').innerHTML=Q.map(([o,L])=>`<li><button data-c="${o}"><span>${dname(o)}</span><small>${L.length} ${L.length===1?'voce':'voci'}, ${r0(sum(L)[0])} kcal</small></button></li>`).join('')||'<li class="note" style="padding:12px 4px">Nessun altro giorno registrato.</li>'};
R.prog=()=>{
  $('r7').className=range===7?'main':'pill';$('r30').className=range===30?'main':'pill';
  const D=[];for(let o=1-range;o<=0;o++){const L=items(key(shift(o)));D.push([shift(o),L.length?sum(L):null])}
  const Q=D.filter(x=>x[1]),mx=Math.max(1,...Q.map(x=>x[1][0])),av=i=>Q.reduce((a,x)=>a+x[1][i],0)/Q.length;
  $('pK').innerHTML='<h2>Calorie</h2>'+(Q.length?`<p><span class="big">${r0(av(0))}</span> kcal di media</p><p class="note">Su ${Q.length} ${Q.length===1?'giorno registrato':'giorni registrati'}. Carboidrati ${r0(av(2))} g, grassi ${r0(av(3))} g, proteine ${r0(av(1))} g.</p><div class="bars" style="gap:${range===7?8:2}px">`+D.map(([d,t],i)=>`<div>${range===7&&t?r0(t[0]):''}<i style="height:${t?Math.max(2,t[0]/mx*120):0}px"></i><span>${range===7?'DLMMGVS'[d.getDay()]:i%7===1?d.getDate():''}</span></div>`).join('')+'</div>':'<p class="note">Nessun pasto registrato in questo periodo.</p>');
  const W=S.kg.filter(x=>x.d>=key(shift(1-range)));
  $('pW').innerHTML='<h2>Peso</h2>'+(W.length?`<p><span class="big">${f1(W[W.length-1].v)}</span> kg</p>`+W.slice(-10).reverse().map(x=>`<div class="sp" style="border-top:1px solid var(--line);padding:4px 0"><span>${new Date(x.d+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'long'})}</span><span><b>${f1(x.v)} kg</b><button class="del" data-kg="${x.d}" aria-label="Elimina questo peso">×</button></span></div>`).join(''):'<p class="note">Nessun peso registrato in questo periodo. Si inserisce da Oggi.</p>');
};
R.altro=()=>{
  $('aOwn').innerHTML=S.own.map(f=>`<div class="it"><button class="ed" data-o="${esc(f.id)}"><span>${esc(f.n)}<small>${f.ing?'Ricetta, ':f.b?esc(f.b)+', ':''}${f1(f.k)} kcal / 100 ${unit(f)}</small></span></button><button class="del" data-x="${esc(f.id)}" aria-label="Elimina ${esc(f.n)}">×</button></div>`).join('')||'<p class="note">Qui trovi i prodotti salvati e le tue ricette.</p>';
  $('aLast').textContent=S.last?'Ultima copia: '+new Date(S.last).toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'}):'Nessuna copia ancora fatta.';
  $('aVer').textContent='Versione '+VERSIONE;
};
const draw=()=>{for(const[i,v]of[['vHome','home'],['vDiary','diary'],['vAdd','add'],['vOwn','own'],['vRec','rec'],['vGoal','goal'],['vProg','prog'],['vAltro','altro']])$(i).hidden=view!==v;head();R[view]?.()};
const go=v=>{document.activeElement?.blur?.();if(v!=='add'&&v!=='own'&&v!=='rec'){forRec=false;rec=null;edit=sel=null}view=v;mod=false;$('copyP').hidden=true;draw();scrollTo(0,0)};

/* Ricerca */
const suggest=()=>{
  const q=norm($('q').value.trim()),n={},M=+$('meal').value;for(const x of S.log)n[x.f]=(n[x.f]||0)+(x.m===M?3:1);let Q;
  if(!q)Q=S.own.concat(BASE).filter(f=>n[f.id]&&!(forRec&&f.ing)).sort((a,b)=>n[b.id]-n[a.id]).slice(0,12);
  else{const w=q.split(/\s+/),out=[];
    for(const[f,s,y]of IDX){if(forRec&&f.ing)continue;const inN=w.every(t=>s.includes(t));if(!inN&&!w.every(t=>s.includes(t)||y.includes(t)))continue;
      const W=s.split(/[ ,'()\/-]+/),first=W[0]===w[0]?70:W[0].startsWith(w[0])?60:W.includes(w[0])?35:W.some(t=>t.startsWith(w[0]))?25:0;
      out.push([f,first+(inN?20:0)+Math.min((n[f.id]||0)*4,60)+(f.id[0]==='u'?15:0)-Math.min(s.length,60)/6])}
    Q=out.sort((a,b)=>b[1]-a[1]).slice(0,20).map(x=>x[0])}
  $('hint').textContent=q?(Q.length?'':'Non è nell’elenco. Usa il codice a barre o crealo tu.'):Q.length?'Usati più spesso':'Scrivi per cercare tra 1246 alimenti base.';
  $('sug').innerHTML=Q.map(f=>`<li><button data-f="${esc(f.id)}"><span>${esc(f.n)}${f.b?`<small>${esc(f.b)}</small>`:''}</span><small>${f1(f.k)} kcal / 100 ${unit(f)}</small></button></li>`).join('')+'<li><button data-new="1"><span class="link">+ Crea un alimento tuo</span></button></li>'+(forRec?'':'<li><button data-new="2"><span class="link">+ Crea una ricetta</span></button></li>')};
const showRemote=L=>{remote=L;$('hint').textContent=L.length?'Da Open Food Facts':'Nessun prodotto trovato. Prova il codice a barre.';
  $('sug').innerHTML=L.map((f,i)=>`<li><button data-r="${i}"><span>${esc(f.n)}<small>${esc([f.b,f.q].filter(Boolean).join(', '))}</small></span><small>${f1(f.k)} kcal / 100 ${f.u}</small></button></li>`).join('')};
const listMode=()=>{$('pane').hidden=true;$('srch').hidden=false;sel=null;remote=null;suggest()};

/* Quantita */
const grams=()=>{const q=num($('g').value),u=$('un').value;if(!(q>0))return NaN;if(u==='pz'){const w=num($('pw').value);return w>0?q*w:NaN}return u==='dml'?q*sel.d:q};
const live=()=>{const g=grams(),ok=g>0&&g<=10000;$('save').disabled=!ok;$('live').textContent=ok?r0(val(sel,g)[0])+' kcal':$('un').value==='pz'&&!(num($('pw').value)>0)?'Scrivi il peso di 1 pezzo':'Scrivi la quantità'};
const units=()=>{const pz=$('un').value==='pz';$('pwL').hidden=!pz;$('chips').innerHTML=(pz?[1,2,3,4,5]:[10,50,100,150,200]).map(g=>`<button data-g="${g}">${g}</button>`).join('')};
const pick=(f,x)=>{sel=f;edit=x||null;$('srch').hidden=true;$('pane').hidden=false;
  const last=x||[...S.log].reverse().find(y=>y.f===f.id),w=pieceW(f);
  $('pName').textContent=f.n;$('pInfo').textContent=`${f.b?f.b+'. ':''}Per 100 ${unit(f)}: ${f1(f.k)} kcal, carboidrati ${f1(f.c)}, grassi ${f1(f.f)}, proteine ${f1(f.p)}.${f.ap?' Valori in parte approssimati (tracce).':''}`;
  $('un').innerHTML=`<option value="g">${unit(f)==='ml'?'Millilitri':'Grammi'}</option>${f.d&&unit(f)==='g'?'<option value="dml">Millilitri</option>':''}<option value="pz">${f.ing?'Porzioni':'Pezzi'}</option>`;
  $('pwU').textContent=unit(f);$('pw').value=inp(last?.z?last.g/last.z:w);
  if(last?.z||(!last&&w)){$('un').value='pz';$('g').value=inp(last?.z||1)}else{$('un').value='g';$('g').value=inp(last?last.g:100)}
  $('save').textContent=x?'Salva':'Aggiungi';units();live();scrollTo(0,0)};
const add=m=>{if(view!=='add')from=view==='diary'?'diary':'home';const h=new Date().getHours();if(m!=null||view!=='add')$('meal').value=m??(h<11?0:h<15?1:h>=19?2:3);
  $('mealRow').hidden=false;$('q').value='';forRec=false;rec=null;edit=null;go('add');listMode();head()};
const save=()=>{const g=Math.round(grams()*100)/100,m=+$('meal').value,f=sel;if(!(g>0))return;
  const pz=$('un').value==='pz',z=pz?num($('g').value):null;if(pz&&food(f.id)){S.pw[f.id]=num($('pw').value)}
  if(forRec){rec.ing.push({f:f.id,g,s:snap(f)});openRec();return}
  const o={m,f:f.id,g,s:snap(f)};if(z){o.z=z;if(f.ing)o.zn=z===1?'porzione':'porzioni'}
  if(edit){const i=S.log.findIndex(y=>y.id===edit.id);if(i>=0)S.log[i]={id:edit.id,day:edit.day,...o};keep();go('diary');return}
  const x={id:uid(),day:day(),...o};S.log.push(x);if(!keep()){S.log.pop();return}
  $('q').value='';listMode();draw();scrollTo(0,0);toast(`${f.n}: aggiunto a ${MEALS[m].toLowerCase()}`,()=>S.log=S.log.filter(y=>y.id!==x.id))};

/* Alimento proprio o da Open Food Facts */
const openOwn=(f,o={})=>{ownEdit=o.edit||null;ownTo=o.to||'add';const F=f||{};
  $('oT').textContent=o.title||'Nuovo alimento';$('oS').textContent=o.note||'Copia i valori dall’etichetta.';
  for(const[i,v]of[['oN',F.n||''],['oK',inp(F.k)],['oP',inp(F.p)],['oC',inp(F.c)],['oF',inp(F.f)],['oW',inp(F.w)]])$(i).value=v;$('oU').value=F.u==='ml'?'ml':'g';$('oErr').textContent='';
  $('vOwn').dataset.b=F.b||'';$('vOwn').dataset.code=F.code||'';$('oOk').textContent=ownTo==='add'?'Salva e continua':'Salva';go('own')};
const saveOwn=()=>{const n=$('oN').value.trim(),[k,p,c,f]=['oK','oP','oC','oF'].map(i=>num($(i).value)),ws=$('oW').value.trim(),w=ws?num(ws):null,E=t=>$('oErr').textContent=t;
  if(!n||[k,p,c,f].some(isNaN))return E('Servono il nome e tutti e quattro i valori (0 va bene).');
  if(k>900||p+c+f>100.5&&$('oU').value==='g')return E('Controlla: per 100 g non si superano 900 kcal né 100 g in tutto.');
  if(ws&&!(w>0))return E('Il peso di 1 pezzo deve essere un numero.');
  const o={id:ownEdit||'u'+uid(),n,k,p,c,f};if($('oU').value==='ml')o.u='ml';if(w)o.w=w;const D=$('vOwn').dataset;if(D.b)o.b=D.b;if(D.code)o.code=D.code;
  const i=S.own.findIndex(x=>x.id===o.id);if(i>=0)S.own[i]=o;else S.own.push(o);if(w)delete S.pw[o.id];index();if(!keep())return;
  if(ownTo==='altro'){go('altro');toast('Salvato')}else{go('add');pick(o);head()}};
const useProduct=p=>{const old=p.code&&S.own.find(f=>f.code===p.code);if(old){go('add');pick(old);head();return}
  const miss=['k','p','c','f'].some(k=>p[k]==null);
  openOwn(p,{title:'Controlla il prodotto',note:miss?'Mancano dei valori: completali dall’etichetta.':'Dati di Open Food Facts, inseriti dagli utenti: confrontali con l’etichetta.'+(p.w?' Il peso di 1 pezzo è la porzione indicata.':'')})};

/* Ricette */
const recTot=()=>{const W=rec.ing.reduce((a,x)=>a+x.g,0),t=sum(rec.ing),fw=num($('rW').value);return{W:fw>0?fw:W,t,P:num($('rP').value)}};
const recLive=()=>{const{t,P}=recTot();$('rT').textContent=rec.ing.length&&P>0?`${r0(t[0]/P)} kcal a porzione`:''};
const openRec=()=>{forRec=false;sel=null;go('rec');$('rN').value=rec.n;$('rP').value=rec.P;$('rW').value=rec.W;$('rErr').textContent='';
  $('rL').innerHTML=rec.ing.map((x,i)=>`<div class="it"><span class="ed" style="flex:1"><span>${esc(x.s.n)}<small>${f1(x.g)} ${unit(x.s)}</small></span><span>${r0(val(x.s,x.g)[0])}</span></span><button class="del" data-i="${i}" aria-label="Togli ${esc(x.s.n)}">×</button></div>`).join('')||'<p class="note">Nessun ingrediente.</p>';recLive()};
const newRec=(to,f)=>{rec={to,id:f?.id,n:f?.n||$('q').value.trim(),ing:f?f.ing.slice():[],P:inp(f?.por||1),W:inp(f?.fw)};openRec()};
const saveRec=()=>{const n=$('rN').value.trim(),{W,t,P}=recTot();
  if(!n||!rec.ing.length||!(P>0)){$('rErr').textContent='Servono nome, almeno un ingrediente e le porzioni.';return}
  const h=v=>Math.round(v/W*1e4)/100,fw=num($('rW').value),o={id:rec.id||'u'+uid(),n,k:h(t[0]),p:h(t[1]),c:h(t[2]),f:h(t[3]),w:Math.round(W/P*100)/100,ing:rec.ing,por:P};if(fw>0)o.fw=fw;
  if(o.k>900){$('rErr').textContent='Il peso finale è troppo basso per questi ingredienti.';return}
  const i=S.own.findIndex(x=>x.id===o.id),to=rec.to;if(i>=0)S.own[i]=o;else S.own.push(o);delete S.pw[o.id];index();if(!keep())return;rec=null;
  if(to==='altro'){go('altro');toast('Ricetta salvata')}else{go('add');pick(o);head()}};

/* Codice a barre */
let stream=null,scanning=0;
const stopScan=()=>{scanning++;stream?.getTracks().forEach(t=>t.stop());stream=null;$('vid').srcObject=null;$('scan').hidden=true};
const found=async c=>{const my=scanning;$('sMsg').textContent='Cerco '+c+'…';
  const old=S.own.find(f=>f.code===c);if(old){stopScan();useProduct({code:c});return true}
  try{const p=await OFF.product(c);if(my!==scanning)return true;stopScan();
    if(p&&(p.n||p.k!=null))useProduct(p);else openOwn({code:c},{title:'Prodotto non trovato',note:'Non è su Open Food Facts. Copia i valori dall’etichetta: la prossima volta basta il codice.'});return true}
  catch(e){if(my===scanning)$('sMsg').textContent=e.msg||'Qualcosa non ha funzionato. Riprova.';return false}};
const openScan=async()=>{
  if($('undo').textContent==='Annulla')$('toast').hidden=true;$('scan').hidden=false;$('sC').value='';$('cam').hidden=false;$('sMsg').textContent='';const my=++scanning;
  const lib=OFF.lib();lib.catch(()=>{});
  if(!navigator.mediaDevices?.getUserMedia){$('cam').hidden=true;$('sMsg').textContent='Fotocamera non disponibile: scrivi le cifre o usa una foto.';return}
  try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
    if(my!==scanning){s.getTracks().forEach(t=>t.stop());return}stream=s;$('vid').srcObject=s;await $('vid').play()}
  catch(e){if(my!==scanning)return;$('cam').hidden=true;$('sMsg').textContent=e?.name==='NotAllowedError'?'Permesso negato alla fotocamera: scrivi le cifre o usa una foto.':'Fotocamera non disponibile: scrivi le cifre o usa una foto.';return}
  try{await lib}catch{if(my===scanning)$('sMsg').textContent='Lettore non caricato: scrivi le cifre.';return}
  const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true}),v=$('vid');let prev='';
  while(my===scanning){
    if(v.videoWidth){const s=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight));cv.width=v.videoWidth*s;cv.height=v.videoHeight*s;cx.drawImage(v,0,0,cv.width,cv.height);
      let c=null;try{c=await OFF.read(cx.getImageData(0,0,cv.width,cv.height))}catch{}
      if(my!==scanning)return;
      // due letture uguali di fila, per evitare errori
      if(c&&OFF.valid(c)){if(c===prev){if(await found(c))return;prev='';await new Promise(r=>setTimeout(r,2500));continue}prev=c}}
    await new Promise(r=>setTimeout(r,150))}};
const readPhoto=async file=>{if(!file)return;$('sMsg').textContent='Leggo la foto…';try{const c=await OFF.read(file);if(c)await found(c);else $('sMsg').textContent='Codice non leggibile nella foto. Riprova più da vicino.'}catch{$('sMsg').textContent='Foto non leggibile.'}};

/* Copia di sicurezza */
const exportData=async()=>{const data=JSON.stringify({app:'diario-cibo',versione:VERSIONE,...S}),name=`diario-cibo-${key(new Date())}.json`,file=new File([data],name,{type:'application/json'});
  const ok=()=>{S.last=new Date().toISOString();keep();draw();toast('Copia creata')};
  if(/iPhone|iPad|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>0&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});ok();return}catch(e){if(e?.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);ok()};
let imp=null;
const merge=(A,B)=>{const u=(a,b,k)=>a.concat(b.filter(x=>!a.some(y=>y[k]===x[k]))),d={...B.days};for(const k in A.days)d[k]={...d[k],...A.days[k]};
  return{...A,log:u(A.log,B.log,'id'),own:u(A.own,B.own,'id'),kg:u(A.kg,B.kg,'d').sort((a,b)=>a.d<b.d?-1:1),days:d,pw:{...B.pw,...A.pw},goal:{...B.goal,...A.goal}}};
const applyImp=N=>{const old=S;S=N;index();if(!keep()){S=old;index();return}imp=null;$('impP').hidden=true;draw();toast('Importato',()=>{S=old;index()})};

/* Eventi */
const opts=MEALS.map((m,i)=>`<option value="${i}">${m}</option>`).join('');$('meal').innerHTML=opts;$('cpM').innerHTML='<option value="">Tutto il giorno</option>'+opts;
const btn=(id,fn)=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(b)fn(b.dataset,b)});
const leaveAdd=()=>{if(forRec)openRec();else if(!$('pane').hidden&&!edit){listMode()}else go(edit?'diary':from)};
$('back').onclick=()=>{if(view==='home'){off--;draw()}else if(view==='add')leaveAdd();else if(view==='own')$('oX').onclick();else if(view==='rec')$('rX').onclick();else go('home')};
$('fwd').onclick=()=>{off++;draw()};btn('week',d=>{off=+d.o;draw()});
$('nOggi').onclick=()=>{off=0;go('home')};$('nProg').onclick=()=>go('prog');$('nAltro').onclick=()=>go('altro');$('plus').onclick=()=>add();$('toDiary').onclick=()=>go('diary');
const goal=()=>{for(const[i,k]of[['tK','k'],['tC','c'],['tF','f'],['tP','p']])$(i).value=S.goal[k]||'';$('tErr').textContent='';go('goal')};
btn('vHome',d=>{if(d.add)add(+d.add);else if('goal'in d)goal()});$('aGoal').onclick=goal;$('tX').onclick=()=>go('home');
$('vGoal').onsubmit=e=>{e.preventDefault();const G={};for(const[i,k]of[['tK','k'],['tC','c'],['tF','f'],['tP','p']]){const s=$(i).value.trim();if(!s)continue;const v=num(s);if(!(v>0)){$('tErr').textContent='Scrivi solo numeri maggiori di zero, o lascia vuoto.';return}G[k]=v}S.goal=G;keep();go('home')};
$('done').onclick=()=>{setInfo({done:!info().done});R.home()};$('wP').onclick=()=>{setInfo({water:(+info().water||0)+1});R.home()};$('wM').onclick=()=>{setInfo({water:Math.max(0,(+info().water||0)-1)});R.home()};
for(const[i,k]of[['hEx','ex'],['hSt','st']])$(i).oninput=()=>setInfo({[k]:parseInt($(i).value.replace(/\D/g,''))||0});$('nt').oninput=()=>setInfo({nt:$('nt').value});
$('kgS').onclick=()=>{const v=num($('kg').value);if(!(v>=20&&v<=400)){toast('Scrivi il peso in kg');return}const old=S.kg;S.kg=old.filter(x=>x.d!==day()).concat({d:day(),v}).sort((a,b)=>a.d<b.d?-1:1);$('kg').value='';keep();R.home();toast('Peso salvato',()=>S.kg=old)};
btn('pW',d=>{if(d.kg){const old=S.kg;S.kg=old.filter(x=>x.d!==d.kg);keep();draw();toast('Peso eliminato',()=>S.kg=old)}});
$('mod').onclick=()=>{mod=!mod;R.diary()};$('copy').onclick=()=>{$('copyP').hidden=!$('copyP').hidden;copyList()};$('cpM').onchange=copyList;
btn('cpL',d=>{const m=$('cpM').value,N=items(key(shift(+d.c))).filter(x=>m===''||x.m===+m).map(x=>({...x,id:uid(),day:day()}));S.log.push(...N);keep();$('copyP').hidden=true;draw();const I=new Set(N.map(x=>x.id));toast(N.length===1?'1 voce copiata':N.length+' voci copiate',()=>S.log=S.log.filter(x=>!I.has(x.id)))});
btn('dMeals',t=>{if(t.add)add(+t.add);else if(t.e){const x=S.log.find(y=>y.id===t.e);from='diary';go('add');$('mealRow').hidden=false;$('meal').value=x.m;const f=food(x.f);pick({...(f||{}),id:x.f,b:undefined,...x.s,ing:f?.ing||(x.zn?[]:undefined)},x);head()}
  else if(t.d){const i=S.log.findIndex(y=>y.id===t.d),x=S.log[i];S.log.splice(i,1);keep();draw();toast('Eliminato',()=>S.log.splice(i,0,x))}});
$('q').oninput=()=>{remote=null;suggest()};$('meal').onchange=()=>{if(!sel&&!remote)suggest()};
$('g').oninput=$('pw').oninput=live;$('g').onfocus=()=>$('g').select();$('un').onchange=()=>{const pz=$('un').value==='pz';$('g').value=pz?1:100;units();live()};
btn('chips',d=>{$('g').value=d.g;live()});$('save').onclick=save;$('cancel').onclick=leaveAdd;
btn('sug',d=>{document.activeElement?.blur();if(d.new==='1')openOwn({n:$('q').value.trim()});else if(d.new==='2')newRec('add');else if(d.r)useProduct(remote[+d.r]);else if(d.f)pick(food(d.f))});
$('bScan').onclick=openScan;
$('bOff').onclick=async()=>{const q=$('q').value.trim();if(q.length<3){$('hint').textContent='Scrivi prima il nome del prodotto, almeno 3 lettere.';$('q').focus();return}
  $('bOff').disabled=true;$('hint').textContent='Cerco su Open Food Facts…';$('sug').innerHTML='';
  try{const L=await OFF.search(q);if(view==='add'&&$('q').value.trim()===q)showRemote(L)}
  catch(e){if(view==='add'){suggest();$('hint').textContent=/^(Troppe|Sei)/.test(e.msg)?e.msg:'La ricerca per nome non risponde ora. Usa il codice a barre: è più affidabile.'}}finally{$('bOff').disabled=false}};
$('sX').onclick=stopScan;$('sF').onchange=e=>{readPhoto(e.target.files[0]);e.target.value=''};
$('sG').onclick=()=>{const c=$('sC').value.replace(/\D/g,'');if(!OFF.valid(c)){$('sMsg').textContent='Codice non valido: controlla le cifre.';return}found(c)};
$('vOwn').onsubmit=e=>{e.preventDefault();saveOwn()};$('oX').onclick=()=>{if(ownTo==='altro')go('altro');else{go('add');listMode();head()}};
$('rA').onclick=()=>{Object.assign(rec,{n:$('rN').value,P:$('rP').value,W:$('rW').value});forRec=true;edit=null;$('mealRow').hidden=true;$('q').value='';go('add');listMode();head()};
$('rP').oninput=$('rW').oninput=recLive;btn('rL',d=>{Object.assign(rec,{n:$('rN').value,P:$('rP').value,W:$('rW').value});rec.ing.splice(+d.i,1);openRec()});
$('rS').onclick=saveRec;$('rX').onclick=()=>{const to=rec.to;rec=null;if(to==='altro')go('altro');else{$('mealRow').hidden=false;go('add');listMode();head()}};
$('aNew').onclick=()=>openOwn(null,{to:'altro'});$('aRec').onclick=()=>{$('q').value='';newRec('altro')};
btn('aOwn',d=>{const f=food(d.o||d.x);if(d.o)f.ing?newRec('altro',f):openOwn({...f,w:pieceW(f)},{edit:f.id,to:'altro',title:'Modifica alimento',note:'I pasti già registrati non cambiano.'});
  else{const i=S.own.indexOf(f);S.own.splice(i,1);index();keep();draw();toast('Eliminato. I pasti registrati restano.',()=>{S.own.splice(i,0,f);index()})}});
$('aExp').onclick=exportData;
$('aImp').onchange=async e=>{const F=e.target.files[0];e.target.value='';if(!F)return;try{const o=JSON.parse(await F.text());if(o.app!=='diario-cibo')throw 0;imp=clean(o);$('impT').textContent=`Trovati ${imp.log.length} alimenti registrati in ${new Set(imp.log.map(x=>x.day)).size} giorni e ${imp.own.length} alimenti tuoi.`;$('impP').hidden=false}catch{toast('Questo file non è una copia del diario')}};
$('impM').onclick=()=>applyImp(merge(S,imp));$('impR').onclick=()=>applyImp(imp);$('impX').onclick=()=>{imp=null;$('impP').hidden=true};
$('r7').onclick=()=>{range=7;R.prog()};$('r30').onclick=()=>{range=30;R.prog()};
$('undo').onclick=()=>{const f=undoFn;undoFn=null;$('toast').hidden=true;if(f){f();keep();if(view==='add'&&!sel)suggest();draw()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(stream){scanning++;stream.getTracks().forEach(t=>t.stop());stream=null;$('cam').hidden=true;$('sMsg').textContent='Fotocamera in pausa: chiudi e riapri per riprovare.'}return}const t=key(new Date());if(t!==today){today=t;if(view==='home'||view==='diary'||view==='prog'){off=0;draw()}else off=0,head()}});

/* Offline e aggiornamenti */
let reg=null,asked=false;
if('serviceWorker'in navigator){
  const had=!!navigator.serviceWorker.controller;
  const offer=w=>toast('Nuova versione pronta',()=>{asked=true;w.postMessage('attiva')},'Aggiorna');
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;if(r.waiting&&had)offer(r.waiting);
    r.addEventListener('updatefound',()=>{const w=r.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})})}).catch(()=>{});
  navigator.serviceWorker.ready.then(()=>$('aOff').textContent='Pronta per l’uso offline.');
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked)location.reload()});
}
$('aUpd').onclick=async()=>{if(!reg){toast('Aggiornamento non disponibile qui');return}$('aUpd').disabled=true;try{await reg.update();if(reg.waiting){asked=true;reg.waiting.postMessage('attiva')}else if(!reg.installing)toast('Hai già l’ultima versione')}catch{toast('Serve internet per aggiornare')}$('aUpd').disabled=false};
navigator.storage?.persist?.().catch(()=>{});
draw();
}
