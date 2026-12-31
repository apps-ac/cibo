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
const okProf=P=>isObj(P)&&['m','f'].includes(P.sex)&&['l','m'].includes(P.pace)&&['lose','gain','hold'].includes(P.mode)&&[1.4,1.6,1.8].includes(P.act)&&P.h>=120&&P.h<=230&&P.by>1900&&P.to>=30&&P.to<=300&&pos(P.from)&&(P.fix===undefined||P.fix>.7&&P.fix<1.3);
const clean=o=>{const A=x=>Array.isArray(x)?x:[],D=/^\d{4}-\d\d-\d\d$/;o=isObj(o)?o:{};return{v:1,
  log:A(o.log).filter(x=>isObj(x)&&typeof x.id==='string'&&D.test(x.day)&&[0,1,2,3].includes(x.m)&&x.g>0&&pos(x.g)&&okFood(x.s)),
  own:A(o.own).filter(f=>okFood(f)&&typeof f.id==='string'),meals:A(o.meals).filter(M=>isObj(M)&&typeof M.id==='string'&&typeof M.n==='string'&&[0,1,2,3].includes(M.m)&&A(M.it).length&&M.it.every(x=>isObj(x)&&pos(x.g)&&x.g>0&&okFood(x.s))),nick:isObj(o.nick)?Object.fromEntries(Object.entries(o.nick).filter(e=>typeof e[1]==='string'&&e[1])):{},kg:A(o.kg).filter(x=>isObj(x)&&D.test(x.d)&&pos(x.v)),
  // bev: bevute senza calorie {id,day,h minuti,d bevanda,n,ml,a alcolica}; quelle con calorie stanno in log con w:1. drk: bevande dell'utente, valori per 100 ml
  bev:A(o.bev).filter(x=>isObj(x)&&typeof x.id==='string'&&D.test(x.day)&&typeof x.n==='string'&&pos(x.ml)&&x.ml>0),drk:A(o.drk).filter(x=>isObj(x)&&typeof x.id==='string'&&typeof x.n==='string'&&x.n&&pos(x.q)&&x.q>0&&'ztvpcb'.includes(x.r||'-')&&/^#[0-9a-f]{6}$/.test(x.c)&&(x.k==null||pos(x.k))),
  days:isObj(o.days)?o.days:{},goal:isObj(o.goal)?Object.fromEntries(Object.entries(o.goal).filter(e=>pos(e[1]))):{},pw:isObj(o.pw)?Object.fromEntries(Object.entries(o.pw).filter(e=>pos(e[1])&&e[1]>0)):{},last:typeof o.last==='string'?o.last:null,prof:okProf(o.prof)?o.prof:null}};
let raw=null;try{raw=localStorage.getItem(KEY)}catch{}
let S;try{S=clean(JSON.parse(raw))}catch{S=clean({});if(raw)try{localStorage.setItem(KEY+'-rotto',raw)}catch{}}
let mark=()=>{}; // segna le modifiche per la sincronizzazione
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));mark();return true}catch{toast('Non riesco a salvare: spazio pieno o bloccato');return false}};
// ricerca: parole intere o iniziali, senza articoli e preposizioni, singolare e plurale equivalenti
const VUOTE=new Set('di d da del dello della dei degli delle al allo alla ai agli alle all a in con e il lo la i gli le l un una per'.split(' '));
const split=s=>norm(s).split(/[^a-z0-9.%]+/).filter(Boolean),words=s=>{const w=split(s),k=w.filter(x=>!VUOTE.has(x));return k.length?k:w};
const stem=w=>w.length>3?w.replace(/(chi|che|ghi|ghe)$/,m=>m[0]).replace(/[aeiou]+$/,''):w,hit=(t,x)=>t.startsWith(x)||stem(t)===stem(x);
const ALIAS=NOMI.map(([k,v])=>[split(k),v.split(' ')]);
let IDX,MAP;const index=()=>{const L=S.own.concat(BASE.map(f=>S.nick[f.id]?{...f,n:S.nick[f.id],o:f.o||f.n}:f));MAP=new Map(L.map(f=>[f.id,f]));IDX=L.map(f=>[f,split(f.n+(f.b?' '+f.b:'')),split((f.o||'')+' '+(f.s||'')),f.n.length])};index();
const food=id=>MAP.get(id),unit=f=>f.u||'g',val=(f,g)=>[f.k,f.p,f.c,f.f].map(v=>v*g/100);
// nutrienti aggiuntivi: riferimenti UE 1169/2011 (allegato XIII) e, per le fibre, EFSA
const EXT=[['Fibre','fi',25],['Zuccheri','zu',90],['Grassi saturi','sa',20],['Sale','sl',6]];
const snap=f=>({n:f.n,k:f.k,p:f.p,c:f.c,f:f.f,...(f.u==='ml'?{u:'ml'}:{}),...(f.b?{b:f.b}:{}),...(f.id?.[0]==='b'?{}:Object.fromEntries(EXT.filter(e=>f[e[1]]!=null).map(e=>[e[1],f[e[1]]])))});
// nome da mostrare: quello corto o scelto dall'utente per gli alimenti base, quello registrato per gli altri
const nm=x=>x.f?.[0]==='b'&&food(x.f)?.n||x.s.n;
const rich=x=>x.f?.[0]==='b'&&food(x.f)||x.s,extra=L=>EXT.map(([,k])=>{let t=0,no=0;for(const x of L){const v=rich(x)[k];if(v==null)no++;else t+=v*x.g/100}return{t,no}});
const items=k=>S.log.filter(x=>x.day===k),sum=L=>L.reduce((t,x)=>val(x.s,x.g).map((v,i)=>t[i]+v),[0,0,0,0]);
const pieceW=f=>S.pw[f.id]||f.w||null;
// parte mangiata: q frazione, g0 l0 z0 quantita registrata; g, l, z restano sempre quelle mangiate, usate in tutti i conti
const PARTI=[['¼',1/4],['⅓',1/3],['½',1/2],['⅔',2/3],['¾',3/4],['Tutto',1]],isPart=x=>x.q>0&&x.q<1&&x.g0>0,r2=n=>Math.round(n*100)/100;
const full=x=>{if(!isPart(x))return x;const{q,g0,l0,z0,...o}=x;o.g=g0;if(l0)o.l=l0;if(z0)o.z=z0;return o};
const part=(x,q)=>{const o=full(x);if(!(q>0&&q<.9995))return o;return{...o,q,g0:o.g,g:Math.max(.01,r2(o.g*q)),...(o.l?{l0:o.l,l:Math.max(.01,r2(o.l*q))}:{}),...(o.z?{z0:o.z,z:Math.max(.01,r2(o.z*q))}:{})}};
const partName=q=>PARTI.find(x=>Math.abs(x[1]-q)<.001)?.[0],partText=q=>partName(q)?'Mangiato '+partName(q):'Mangiata una parte';
const qty=x=>isPart(x)?x.z0?`${partText(x.q)} di ${qty0(full(x)).split(',').slice(0,-1).join(',')}, ${f1(x.g)} ${unit(x.s)}`:`${partText(x.q)}, ${x.l0?`${f1(x.l)} ml di ${f1(x.l0)}`:`${f1(x.g)} ${unit(x.s)} di ${f1(x.g0)}`}`:qty0(x);
const qty0=x=>x.z?`${f1(x.z)} ${x.zn||(x.z===1?'pezzo':'pezzi')}, ${f1(x.g)} ${unit(x.s)}`:x.l?`${f1(x.l)} ml`:`${f1(x.g)} ${unit(x.s)}`;
// l = millilitri scritti dall'utente per alimenti con densita; g resta il peso usato nei conti
const lastOf=id=>{for(let i=S.log.length-1;i>=0;i--)if(S.log[i].f===id)return full(S.log[i]);return null};
const per100=f=>{const ml=f.d&&unit(f)==='g'&&lastOf(f.id)?.l;return`${f1(ml?f.k*f.d:f.k)} kcal / 100 ${ml?'ml':unit(f)}`};
let view='home',from='home',off=0,sel=null,edit=null,range=7,undoFn=null,timer,today=key(new Date());
let basket=[],wOff=0;
let ownEdit=null,ownTo=null,rec=null,forRec=false,remote=null;
const day=()=>key(shift(off)),info=()=>isObj(S.days[day()])?S.days[day()]:{},setInfo=o=>{S.days[day()]={...info(),...o};keep()};
const dname=o=>o===0?'Oggi':o===-1?'Ieri':shift(o).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'long'});
const MAC=[['Carboidrati',2,'var(--c)','c',4],['Grassi',3,'var(--f)','f',9],['Proteine',1,'var(--p)','p',4]];
const track=(v,g,c)=>`<div class="tr"><i style="width:${g?Math.min(100,v/g*100):0}%;background:${c}"></i></div>`;
const toast=(m,fn,label='Annulla')=>{$('tMsg').textContent=m;undoFn=fn||null;$('undo').textContent=label;$('undo').hidden=!fn;$('toast').hidden=false;clearTimeout(timer);if(label==='Annulla')timer=setTimeout(()=>$('toast').hidden=true,6000)};

const track2=(v,ref)=>`<div class="tr"><i style="width:${Math.min(100,v/ref*100)}%;background:var(--act)"></i></div>`;

/* Schermate */
const TIT={prog:'Progresso',goal:'Obiettivi',altro:'Altro',own:'Alimento',rec:'Ricetta',plan:'Obiettivo di peso',multi:'Quantità',wgoal:'Obiettivo acqua',drk:'Bevanda'};
const head=()=>{
  const dayv=view==='home'||view==='diary';
  $('title').textContent=dayv?dname(off):view==='add'?(forRec?'Ingrediente':edit?'Modifica voce':'Registra, '+dname(off).toLowerCase()):view==='water'?'Acqua, '+dname(off).toLowerCase():TIT[view];
  $('back').setAttribute('aria-label',view==='home'?'Giorno prima':'Indietro');
  $('fwd').style.visibility=dayv?'visible':'hidden';$('fwd').disabled=off>=0;
  $('back').style.visibility=view==='prog'||view==='altro'?'hidden':'visible';$('week').hidden=!dayv;$('week').closest('.wk').hidden=!dayv;
  const mon=off-(shift(off).getDay()+6)%7;
  $('week').innerHTML=['L','M','M','G','V','S','D'].map((n,i)=>{const o=mon+i,has=o<=0&&items(key(shift(o))).length;
    return `<button data-o="${o}" class="${has?'on ':''}${o===off?'cur':''}" ${o>0?'disabled':''} aria-label="${dname(o)}${has?', registrato':''}">${n}<i>${has?'✓':''}</i></button>`}).join('');
  for(const[b,on]of[['nOggi',dayv],['nProg',view==='prog'],['nAltro',view==='altro']])on?$(b).setAttribute('aria-current','page'):$(b).removeAttribute('aria-current');
};
/* swipe: una sola riga aperta alla volta */
const swipe=(box,del)=>{
  const W=104;let open=null,s=null,block=false,hit=null;
  const set=(r,x)=>{r.classList.toggle('on',x!==0);r.classList.toggle('dx',x>0);const a=Math.min(Math.abs(x),r.offsetWidth*.52),e=r.querySelector('.ed');e.style.width=x?`calc(100% - ${a}px)`:'';e.style.marginLeft=x>0?a+'px':'';r.style.height=x?r.dataset.h+'px':'';
    const b=r.querySelector('.rm');b.textContent=Math.abs(x)>r.offsetWidth*.6?'Rilascia: elimina':'Elimina';b.tabIndex=x?0:-1;x?b.removeAttribute('aria-hidden'):b.setAttribute('aria-hidden','true')};
  const close=()=>{if(open){const r=open;open=null;r.dataset.x=0;const e=r.querySelector('.ed');e.style.width='100%';e.style.marginLeft='';setTimeout(()=>{if(r!==open&&!r.classList.contains('drag'))set(r,0)},200)}};
  box.addEventListener('pointerdown',e=>{block=false;hit=null;const r=e.target.closest('.sw');if(!r){close();return}if(open&&open!==r)close();if(e.button)return;if(e.target.closest('.rm')){hit={r,x:e.clientX,y:e.clientY};return}s={r,x:e.clientX,y:e.clientY,b:+r.dataset.x||0,go:false,id:e.pointerId}});
  box.addEventListener('pointermove',e=>{if(!s||e.pointerId!==s.id)return;const dx=e.clientX-s.x;
    if(!s.go){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(e.clientY-s.y))return;s.go=true;if(!s.r.classList.contains('on'))s.r.dataset.h=s.r.offsetHeight;s.r.classList.add('drag');try{s.r.setPointerCapture(s.id)}catch{}}
    s.d=s.b+dx;set(s.r,s.d)});
  // Elimina risponde al rilascio del dito: il click a volte non arriva dopo piu trascinamenti
  box.addEventListener('pointerup',e=>{const h=hit;hit=null;if(h&&Math.hypot(e.clientX-h.x,e.clientY-h.y)<12){block=true;open=null;del(h.r)}});
  const end=e=>{if(!s||e.pointerId!==s.id)return;const{r,go,d=0,b}=s;s=null;if(!go)return;block=true;r.classList.remove('drag');
    if(e.type==='pointercancel'){r.dataset.x=0;open=r;close();return}
    if(Math.abs(d)>r.offsetWidth*.6){open=null;del(r);return}
    if(Math.abs(d)>W*.45&&!(b&&Math.abs(d)<Math.abs(b)-15)){const x=Math.sign(d)*W;open=r;r.dataset.x=x;set(r,x)}else{open=r;close()}};
  box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
  box.addEventListener('click',e=>{const r=e.target.closest('.sw');if(block){block=false;e.stopPropagation();e.preventDefault();return}
    if(!r)return;if(e.target.closest('.rm')){open=null;del(r);e.stopPropagation()}else if(+r.dataset.x){close();e.stopPropagation()}},true);
};
const rowSw=(id,inner,attr)=>`<div class="sw" data-id="${esc(id)}"><button class="rm" tabindex="-1" aria-hidden="true">Elimina</button>${attr?`<button class="ed" ${attr}>${inner}</button>`:`<div class="ed">${inner}</div>`}</div>`;
const gone=(row,fn)=>{row.style.height=row.offsetHeight+'px';row.offsetHeight;row.style.height=0;row.style.opacity=0;fn();setTimeout(()=>{if(row.isConnected)draw()},200)};
const delLog=id=>{const i=S.log.findIndex(y=>y.id===id),x=S.log[i];if(!x)return;S.log.splice(i,1);keep();toast('Eliminato: '+nm(x),()=>S.log.splice(i,0,x))};
const delOwn=id=>{const i=S.own.findIndex(f=>f.id===id),f=S.own[i];if(!f)return;S.own.splice(i,1);index();keep();toast('Eliminato: '+f.n+'. I pasti registrati restano.',()=>{S.own.splice(i,0,f);index()})};
const delKg=d=>{const old=S.kg;S.kg=old.filter(x=>x.d!==d);keep();toast('Peso eliminato',()=>S.kg=old)};
const R={};
// ultimo giorno precedente (entro 14) con quel pasto, per la copia con un tocco
const prevMeal=m=>{for(let o=off-1;o>=off-14;o--){const L=items(key(shift(o))).filter(x=>x.m===m).map(full);if(L.length)return[o,L]}return null};
const copyBtn=m=>{const p=prevMeal(m);if(!p)return'';const[o,L]=p;return`<button class="cp" data-cp="${m}" data-from="${o}"><b>Copia da ${o===-1?'ieri':shift(o).toLocaleDateString('it-IT',o>-7?{weekday:'long'}:{day:'numeric',month:'short'})}</b><span class="nm">${esc(L.map(x=>nm(x).split(/[,(]/)[0].trim()).join(', '))}</span><span>${r0(sum(L)[0])} kcal</span></button>`};
// pasti salvati: M={id,n nome,m pasto abituale,it voci}
const mealK=M=>sum(M.it)[0],mealBtns=m=>S.meals.filter(M=>M.m===m).slice(0,3).map(M=>`<button class="cp" data-ml="${esc(M.id)}" data-to="${m}"><b class="nm">${esc(M.n)}</b><span>${M.it.length} ${M.it.length===1?'voce':'voci'}, ${r0(mealK(M))} kcal</span></button>`).join('');
const addMeal=(id,m)=>{const M=S.meals.find(x=>x.id===id);if(!M)return;const N=M.it.map(x=>{const f=food(x.f);return{...x,s:f?snap(f):x.s,id:uid(),day:day(),m}});S.log.push(...N);if(!keep()){S.log.splice(-N.length);return}draw();const I=new Set(N.map(x=>x.id));toast(`${M.n}: aggiunto a ${MEALS[m].toLowerCase()}`,()=>S.log=S.log.filter(x=>!I.has(x.id)))};
const ask=(t,p,v,fn)=>{$('kT').textContent=t;$('kP').textContent=p;$('kI').value=v;$('kE').textContent='';$('kS').onclick=()=>{const e=fn($('kI').value.trim());if(e)$('kE').textContent=e;else $('ask').hidden=true};$('ask').hidden=false;$('kI').focus();$('kI').select()};
const saveMeal=m=>{const L=items(day()).filter(x=>x.m===m);if(!L.length)return;ask('Salva questo pasto','Lo ritroverai con un tocco, in ogni giorno.',['La mia colazione','Il mio pranzo','La mia cena','Il mio spuntino'][m],n=>{if(!n)return'Scrivi un nome.';
  const o=S.meals.find(x=>norm(x.n)===norm(n)),M={id:o?.id||'m'+uid(),n,m,it:L.map(full).map(({id,day,m,...x})=>x)};if(o)S.meals[S.meals.indexOf(o)]=M;else S.meals.push(M);if(keep()){draw();toast(o?`${n}: aggiornato`:`${n}: salvato`)}})};
const copyFrom=(o,m)=>{const N=items(key(shift(o))).filter(x=>m===''||x.m===+m).map(x=>({...full(x),id:uid(),day:day()}));if(!N.length)return;
  S.log.push(...N);if(!keep()){S.log.splice(-N.length);return}$('copyP').hidden=true;draw();const I=new Set(N.map(x=>x.id));
  toast((m===''?'':MEALS[m]+': ')+(N.length===1?'1 voce copiata':N.length+' voci copiate'),()=>S.log=S.log.filter(x=>!I.has(x.id)))};
R.home=()=>{
  const L=items(day()),t=sum(L),G=S.goal,D=info(),diff=(G.k||0)-t[0],E=MAC.reduce((a,m)=>a+t[m[1]]*m[4],0);
  $('cKcal').innerHTML=`<div class="sp"><span>Calorie</span><button class="link" data-goal>${G.k?'Cambia obiettivo':'Imposta obiettivo'}</button></div><div class="sp"><span><span class="big">${r0(t[0])}</span>${G.k?` <span class="note">/ ${r0(G.k)}</span>`:' kcal'}</span>${G.k?`<span class="note">${r0(Math.abs(diff))} ${diff>=0?'rimaste':'oltre'}</span>`:''}</div>${G.k?track(t[0],G.k,'var(--act)'):''}`;
  $('cMac').innerHTML='<div class="m3">'+MAC.map(([n,i,c,k,q])=>`<div><span>${n}</span><b>${r0(t[i])} g</b><span class="note">${G[k]?'su '+r0(G[k])+' g':E?Math.round(t[i]*q/E*100)+'% kcal':'0% kcal'}</span>${G[k]?track(t[i],G[k],c):track(E?t[i]*q:0,E||1,c)}</div>`).join('')+'</div>';
  $('mealCards').innerHTML=MEALS.map((n,m)=>{const Q=L.filter(x=>x.m===m);
    return `<div class="card"><div class="sp"><button class="meal" data-see><b>${n}</b>${Q.length?`<span class="note nm">${esc(nm(Q[0]))}</span><span class="note">${Q.length>1?`e ${Q.length-1} ${Q.length>2?'altri':'altro'}, `:''}${r0(sum(Q)[0])} kcal</span>`:''}</button><button class="pill" data-add="${m}" aria-label="Registra ${n}">Registra</button></div>${Q.length?'':mealBtns(m)+copyBtn(m)}</div>`}).join('');
  $('done').textContent=D.done?'✓ Diario completo':'Segna diario completo';$('done').setAttribute('aria-pressed',!!D.done);
  waterCard();
  $('hEx').value=D.ex||'';$('hSt').value=D.st||'';$('nt').value=D.nt||'';
  const w=S.kg.filter(x=>x.d<=day()).pop();
  planCard();$('wgt').innerHTML=w?`<b>${f1(w.v)} kg</b><br><span class="note">${new Date(w.d+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'})}</span>`:'<span class="note">Non registrato</span>';
};
/* Piano peso */
const kgNow=()=>S.kg.filter(x=>x.d<=key(new Date())).pop()||null,ago=d=>Math.round((new Date(key(new Date())+'T12:00')-new Date(d+'T12:00'))/864e5);
const wkText=W=>W[0]==null?'':W[1]==null?`almeno ${W[0]} settimane`:W[0]===W[1]?`circa ${W[0]} settimane`:`tra ${W[0]} e ${W[1]} settimane`;
// ritocco sui dati veri: ultime 6 settimane, al massimo una proposta ogni 14 giorni, spostamenti di 150 kcal al massimo
const review=()=>{const P=S.prof;if(!P||!S.goal.k||P.seen&&ago(P.seen)<14)return null;const kg=S.kg.filter(x=>ago(x.d)<=42&&ago(x.d)>=0&&x.d>=P.since).map(x=>({d:-ago(x.d),v:x.v}));if(kg.length<3)return null;
  const span=kg[kg.length-1].d-kg[0].d,I=[];for(let o=kg[0].d;o<kg[kg.length-1].d;o++){const L=items(key(shift(o)));if(L.length)I.push(sum(L)[0])}
  const V=PIANO.real(P,kg,I,span);if(!V)return null;if(!V.ok)return{bad:true};
  const want=PIANO.kcal({...P,fix:V.fix},kgNow().v),to=Math.max(PIANO.floor(P),S.goal.k+Math.max(-150,Math.min(150,want-S.goal.k)));return Math.abs(to-S.goal.k)<100?null:{...V,to}};
const planCard=()=>{const P=S.prof,k=kgNow();
  if(!P){$('cPlan').innerHTML='<p class="note">Scegli dove vuoi arrivare: l’app calcola le calorie e ti segue.</p><button class="pill" data-plan style="width:100%;margin-top:10px">Imposta un obiettivo di peso</button>';return}
  if(!k){$('cPlan').innerHTML='<p class="note">Inserisci il peso qui sotto per vedere i progressi.</p>';return}
  const done=P.mode==='lose'?k.v<=P.to:P.mode==='gain'?k.v>=P.to:false,tot=Math.abs(P.from-P.to),got=Math.max(0,P.mode==='gain'?k.v-P.from:P.from-k.v),old=ago(k.d),V=done?null:review();
  let h=`<div class="sp"><b>${P.mode==='hold'?'Mantenimento':'Obiettivo '+f1(P.to)+' kg'}</b><button class="link" data-plan>Modifica</button></div>`;
  if(P.mode!=='hold')h+=`<div class="pbar"><i style="width:${tot?Math.min(100,got/tot*100):100}%"></i></div><div class="sp note"><span>Partenza ${f1(P.from)} kg</span><span>${done?'Raggiunto':'Mancano '+f1(Math.abs(k.v-P.to))+' kg'}</span></div>`;
  else h+=`<p class="note">Peso di riferimento ${f1(P.to)} kg, adesso ${f1(k.v)} kg.</p>`;
  if(done)h+='<p class="mt"><b>Obiettivo raggiunto.</b> Ora conta restarci.</p><button class="main mt" data-hold style="width:100%">Passa al mantenimento</button>';
  else if(old>7)h+=`<p class="note mt">Ultimo peso ${old} giorni fa. Basta una volta a settimana, al mattino.</p>`;
  if(V?.bad)h+='<p class="note mt">Calorie e peso non tornano tra loro. Forse manca qualcosa nel diario: per ora non propongo ritocchi.</p>';
  else if(V)h+=`<div class="mt" style="border-top:1px solid var(--line);padding-top:12px"><p><b>Proposta: ${r0(V.to)} kcal al giorno</b> invece di ${r0(S.goal.k)}.</p><p class="note">Nelle ultime settimane: media ${r0(V.av)} kcal, peso ${V.perWeek>0?'+':'−'}${f1(Math.abs(V.perWeek))} kg a settimana. Vale solo se hai registrato tutto.</p><div class="row"><button data-no>Non ora</button><button class="main" data-yes>Applica</button></div></div>`;
  $('cPlan').innerHTML=h};
const planClick=d=>{const P=S.prof;if('plan'in d)openPlan();
  else if('hold'in d){P.mode='hold';P.to=kgNow().v;S.goal.k=PIANO.kcal(P,P.to);P.since=key(new Date());delete P.seen;keep();draw();toast(`Mantenimento: ${r0(S.goal.k)} kcal al giorno`)}
  else if('no'in d){P.seen=key(new Date());keep();R.home()}
  else if('yes'in d){const V=review();if(!V||V.bad)return;P.fix=V.fix;P.seen=key(new Date());S.goal.k=V.to;keep();draw();toast(`Nuovo obiettivo: ${r0(V.to)} kcal`)}};
const readPlan=()=>{const w=num($('wN').value),h=num($('wH').value),a=num($('wA').value),t=num($('wT').value),sex=$('wS').value;
  if(!(w>=30&&w<=300)||!(t>=30&&t<=300)||!(h>=120&&h<=230)||!(a>0&&a<120)||!sex)return{};
  const O=S.prof,P={sex,h,by:new Date().getFullYear()-Math.floor(a),act:+$('wV').value,pace:$('wR').value,to:t,mode:PIANO.mode(w,t)};if(O?.fix&&O.act===P.act&&O.sex===sex)P.fix=O.fix;const e=PIANO.check(P,w);return e?{e}:{P,w}};
const planLive=()=>{const{P,w,e}=readPlan();$('wOk').disabled=!P||!$('wC').checked;
  if(e){$('wOut').innerHTML=`<p class="err">${esc(e)}</p>`;return}if(!P){$('wOut').innerHTML='<p class="note">Compila tutto: il calcolo appare qui.</p>';return}
  const k=PIANO.kcal(P,w),s=PIANO.spend(P,w),W=P.mode==='hold'?null:PIANO.weeks(P,w,k),low=P.mode==='lose'&&k>s-150;
  $('wOut').innerHTML=`<p><span class="big">${r0(k)}</span> kcal al giorno</p><p class="note">Consumo stimato: circa ${r0(Math.round(s/50)*50)} kcal al giorno.${P.mode==='lose'&&!low?` Taglio: circa ${r0(Math.round((s-k)/50)*50)}.`:''}</p>${low?'<p class="note mt">Con questi dati il margine è minimo: scendere oltre non sarebbe prudente. Meglio più movimento, o il parere di un medico.</p>':W&&W[0]!=null?`<p class="mt">Tempo stimato: <b>${wkText(W)}</b>.</p>${P.fix?'':'<p class="note">Per ora è un intervallo largo: dopo 3-4 settimane di pesi e pasti registrati diventa più preciso.</p>'}`:''}`};
const openPlan=()=>{const P=S.prof,k=kgNow();$('wN').value=inp(k?.v);$('wT').value=inp(P?.to);$('wH').value=P?.h||'';$('wA').value=P?new Date().getFullYear()-P.by:'';$('wS').value=P?.sex||'';$('wR').value=P?.pace||'l';$('wV').value=String(P?.act||1.4);$('wC').checked=false;$('wDel').hidden=!P;planLive();go('plan')};
const savePlan=()=>{const{P,w}=readPlan();if(!P||!$('wC').checked)return;const O=S.prof,t=key(new Date()),same=O&&O.to===P.to&&O.mode===P.mode;P.from=same?O.from:w;P.since=same?O.since:t;
  if(kgNow()?.v!==w)S.kg=S.kg.filter(x=>x.d!==t).concat({d:t,v:w}).sort((a,b)=>a.d<b.d?-1:1);S.prof=P;S.goal={...S.goal,k:PIANO.kcal(P,w)};keep();off=0;go('home');toast(`Obiettivo: ${r0(S.goal.k)} kcal al giorno`)};
// messaggio di fine giornata: media degli ultimi 7 giorni, mai su diari troppo vuoti o calorie troppo basse
const dialog=(ic,t,p,a,fn)=>{$('dIc').textContent=ic;$('dT').innerHTML=t;$('dP').textContent=p;$('dA').textContent=a;$('dA').onclick=()=>{$('dlg').hidden=true;fn()};$('dlg').hidden=false;$('dA').focus()};
const endDay=()=>{const P=S.prof,k=kgNow(),D=[];for(let o=0;o>-7;o--){const L=items(key(shift(o)));if(L.length)D.push(sum(L)[0])}const td=sum(items(key(new Date())))[0],prog=()=>go('prog');
  if(!P||!k)return dialog('✓','Il diario di oggi è completo','Imposta un obiettivo di peso per vedere anche dove stai andando.','Imposta un obiettivo',openPlan);
  if(D.length<4)return dialog('✓','Il diario di oggi è completo',`Per una stima servono almeno 4 giorni registrati su 7. Finora: ${D.length}.`,'Vedi i progressi',prog);
  const av=D.reduce((a,b)=>a+b,0)/D.length,fl=PIANO.floor(P);
  if(av<fl||td<800)return dialog('!',td<800?`Oggi risultano solo ${r0(td)} kcal`:`In media risultano solo ${r0(av)} kcal al giorno`,'Se manca qualcosa, completa il diario. Se è davvero tutto, è troppo poco: mangiare così non aiuta. Se ti succede spesso, parlane con il medico.','Apri il diario',()=>go('diary'));
  const[a,b]=PIANO.after(P,k.v,av,35);
  dialog('✓',`Se continui come negli ultimi 7 giorni, tra 5 settimane potresti pesare <b>tra ${f1(a)} e ${f1(b)} kg</b>`,`Media: ${r0(av)} kcal su ${D.length} giorni. Partenza: ${f1(k.v)} kg${ago(k.d)>7?`, misurati ${ago(k.d)} giorni fa`:''}. È una stima: il risultato vero può essere diverso.`,'Vedi i progressi',prog)};
R.diary=()=>{
  const L=items(day()),t=sum(L),e=MAC.map(m=>t[m[1]]*m[4]),s=e[0]+e[1]+e[2];let a=0;const C=2*Math.PI*44,ci=(c,x='')=>`<circle cx="52" cy="52" r="44" fill="none" stroke="${c}" stroke-width="8" ${x}/>`;
  $('ring').innerHTML=`<svg viewBox="0 0 104 104" role="img" aria-label="${r0(t[0])} kcal">${ci('var(--line)')}`+(s?e.map((v,i)=>{const l=v/s*C,o=ci(MAC[i][2],`stroke-dasharray="${l} ${C-l}" stroke-dashoffset="${-a}" transform="rotate(-90 52 52)"`);a+=l;return o}).join(''):'')
    +`<text x="52" y="54" text-anchor="middle" font-size="24" font-weight="800" fill="var(--ink)">${r0(t[0])}</text><text x="52" y="71" text-anchor="middle" font-size="14" fill="var(--soft)">kcal</text></svg><div class="m3">`
    +MAC.map((m,i)=>`<div><em>${s?Math.round(e[i]/s*100):0}%</em><b>${r0(t[m[1]])} g</b><span>${m[0].replace('Carboidrati','Carbo')}</span><div style="height:4px;border-radius:2px;margin-top:4px;background:${m[2]}"></div></div>`).join('')+'</div>';
  const card=m=>{const Q=L.filter(x=>x.m===m),q=sum(Q);
    return `<div class="card">${Q.length?`<div class="mh"><div class="sp"><h2>${MEALS[m]}</h2><b>${r0(q[0])} kcal</b></div><span class="note">${MAC.map(([n,i,c])=>`<span style="margin-right:14px;white-space:nowrap"><i class="dt" style="background:${c}"></i>${n[0]} ${r0(q[i])} g</span>`).join('')}</span></div>`+Q.map(x=>
      rowSw(x.id,`<span>${esc(nm(x))}<small>${x.s.b?esc(x.s.b)+', ':''}${esc(qty(x))}</small></span><span>${r0(val(x.s,x.g)[0])}</span>`,`data-e="${esc(x.id)}"`)).join('')+`<div class="sp" style="margin-top:8px"><button class="link" style="margin:0" data-sv="${m}">Salva pasto</button><button class="pill" data-add="${m}">Registra altro</button></div>${Q.length>1?`<button class="link" style="width:100%;margin:2px 0 -8px" data-pm="${m}">Ho mangiato una parte di tutto</button>`:''}`
      :`<div class="sp"><h2>${MEALS[m]}</h2><button class="pill" data-add="${m}">Registra alimento</button></div>${mealBtns(m)}${copyBtn(m)}`}</div>`};
  $('dMeals').innerHTML=`<div class="col">${card(0)}${card(1)}</div><div class="col">${card(2)}${card(3)}</div>`;
  $('dExt').hidden=!L.length;if(L.length){const X=extra(L);$('dExt').innerHTML='<h2>Altri nutrienti</h2>'+EXT.map(([n,,ref],i)=>`<div style="margin-top:12px"><div class="sp"><span>${n}</span><span><b>${X[i].no?'almeno ':''}${f1(X[i].t)} g</b> <span class="note">/ ${ref}</span></span></div>${track2(X[i].t,ref)}</div>`).join('')+`<p class="note mt">Fibre: è bene arrivarci. Zuccheri, saturi e sale: meglio non superarli. Riferimenti per un adulto medio.${X.some(x=>x.no)?' «Almeno»: per qualche alimento il dato manca.':''}</p>`}
  if(!$('copyP').hidden)copyList();
};
const copyList=()=>{const m=$('cpM').value,Q=[];
  for(let o=0;o>-90&&Q.length<10;o--){if(o===off)continue;const L=items(key(shift(o))).filter(x=>m===''||x.m===+m).map(full);if(L.length)Q.push([o,L])}
  $('cpL').innerHTML=Q.map(([o,L])=>`<li><button data-c="${o}"><span>${dname(o)}</span><small>${L.length} ${L.length===1?'voce':'voci'}, ${r0(sum(L)[0])} kcal</small></button></li>`).join('')||'<li class="note" style="padding:12px 4px">Nessun altro giorno registrato.</li>'};
// grafico del peso: punti = pesate, linea = tendenza (media mobile pesata sul tempo), tratteggio = obiettivo
const wChart=W=>{const box=$('wC1');if(!box)return;const w=box.clientWidth||300,h=190,L=34,Rr=10,T=12,B=24,d0=shift(1-Math.max(range,30)).getTime(),d1=shift(0).getTime(),X=d=>L+(new Date(d+'T12:00').getTime()-d0)/(d1-d0)*(w-L-Rr);
  let e=null,pd=null;const tr=S.kg.map(x=>{const t=new Date(x.d+'T12:00').getTime();e=e==null?x.v:e+(x.v-e)*(1-Math.exp(-(t-pd)/864e5/10));pd=t;return{d:x.d,v:e}}).filter(x=>x.d>=W[0].d);
  const G=S.prof&&S.prof.mode!=='hold'?S.prof.to:null,all=W.map(x=>x.v).concat(G!=null&&Math.abs(G-W[W.length-1].v)<12?[G]:[]);let lo=Math.min(...all),hi=Math.max(...all);const pad=Math.max(.5,(hi-lo)*.12);lo-=pad;hi+=pad;const Y=v=>T+(hi-v)/(hi-lo)*(h-T-B);
  const st=[.5,1,2,5,10,20].find(s=>(hi-lo)/s<=5)||50;let s='';for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st)s+=`<line x1="${L}" x2="${w-Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${f1(v)}</text>`;
  for(const f of[0,.5,1]){const d=new Date(d0+(d1-d0)*f);s+=`<text x="${L+f*(w-L-Rr)}" y="${h-6}" text-anchor="${f===0?'start':f===1?'end':'middle'}">${d.toLocaleDateString('it-IT',{day:'numeric',month:'short'})}</text>`}
  if(G!=null&&G>lo&&G<hi)s+=`<line x1="${L}" x2="${w-Rr}" y1="${Y(G)}" y2="${Y(G)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  s+=`<polyline points="${tr.map(x=>X(x.d)+','+Y(x.v)).join(' ')}" fill="none" stroke="var(--act)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`+W.map(x=>`<circle cx="${X(x.d)}" cy="${Y(x.v)}" r="4" fill="#7fb0f5" stroke="var(--card)" stroke-width="1.5"/>`).join('')+'<circle id="wDot" r="7" fill="none" stroke="var(--ink)" stroke-width="2" visibility="hidden"/>';
  box.innerHTML=`<svg width="${w}" height="${h}" role="img" aria-label="Peso da ${f1(W[0].v)} a ${f1(W[W.length-1].v)} kg" style="display:block;font-size:13px;fill:var(--soft);touch-action:pan-y">${s}</svg>`;
  box.firstChild.onpointerdown=box.firstChild.onpointermove=ev=>{const px=ev.clientX-box.getBoundingClientRect().left;let k=0;W.forEach((x,i)=>{if(Math.abs(X(x.d)-px)<Math.abs(X(W[k].d)-px))k=i});const x=W[k],o=$('wDot');o.setAttribute('cx',X(x.d));o.setAttribute('cy',Y(x.v));o.setAttribute('visibility','visible');$('wTip').textContent=`${new Date(x.d+'T12:00').toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'long'})}: ${f1(x.v)} kg`}};
// calorie: giorni fino a 30, poi medie settimanali o mensili
const bins=()=>{const D=[];if(range<=30){for(let o=1-range;o<=0;o++){const d=shift(o),L=items(key(d));D.push({n:dname(o),l:range===7?'DLMMGVS'[d.getDay()]:(o+range)%7===2?d.getDate():'',t:L.length?sum(L):null,c:L.length?1:0})}return D}
  const m=range===365,N=m?12:13;for(let i=N-1;i>=0;i--){let a,b,n,l;const T=shift(0);if(m){a=new Date(T.getFullYear(),T.getMonth()-i,1,12);b=new Date(T.getFullYear(),T.getMonth()-i+1,0,12);n=a.toLocaleDateString('it-IT',{month:'long'});l=a.toLocaleDateString('it-IT',{month:'narrow'})}else{a=shift(-i*7-6);b=shift(-i*7);n=`${a.getDate()}/${a.getMonth()+1} - ${b.getDate()}/${b.getMonth()+1}`;l=i%4===0?`${b.getDate()}/${b.getMonth()+1}`:''}
    const ka=key(a),kb=key(b),by={};for(const x of S.log)if(x.day>=ka&&x.day<=kb)(by[x.day]=by[x.day]||[]).push(x);const V=Object.values(by).map(sum);D.push({n,l,c:V.length,t:V.length?[0,1,2,3].map(j=>V.reduce((s,v)=>s+v[j],0)/V.length):null})}return D};
// riepilogo della settimana, dal lunedi
const week=()=>{const mon=-(shift(0).getDay()+6)%7+wOff*7,get=a=>{const D=[];for(let o=a;o<a+7&&o<=0;o++){const L=items(key(shift(o)));if(L.length)D.push(L)}return D},D=get(mon),P=get(mon-7),A=shift(mon),Z=shift(Math.min(0,mon+6)),f=d=>d.toLocaleDateString('it-IT',{day:'numeric',month:'short'});
  const avg=Q=>Q.reduce((a,L)=>a+sum(L)[0],0)/Q.length;let h=`<div class="sp"><button class="ic" data-wk="-1" aria-label="Settimana prima">‹</button><div style="text-align:center"><h2>${wOff===0?'Questa settimana':wOff===-1?'Settimana scorsa':'Settimana'}</h2><span class="note">${f(A)} - ${f(Z)}</span></div><button class="ic" data-wk="1" aria-label="Settimana dopo" ${wOff>=0?'disabled':''}>›</button></div>`;
  if(!D.length)return h+'<p class="note mt">Nessun pasto registrato.</p>';
  const a=avg(D),g=S.goal.k,all=D.flat(),tot=sum(all)[0],by=new Map();for(const x of all){const n=nm(x),v=by.get(n)||{k:0,c:0};v.k+=val(x.s,x.g)[0];v.c++;by.set(n,v)}const top=[...by].sort((x,y)=>y[1].k-x[1].k).slice(0,5),X=extra(all)[0],near=g?D.filter(L=>Math.abs(sum(L)[0]-g)<=g*.1).length:0;
  h+=`<p class="mt"><span class="big">${r0(a)}</span> kcal di media</p><p class="note">Su ${D.length} ${D.length===1?'giorno registrato':'giorni registrati'}${P.length?`. ${r0(Math.abs(a-avg(P)))} ${a>=avg(P)?'più':'meno'} della settimana prima`:''}.</p>`;
  if(g)h+=`<p class="mt">Giorni vicini all’obiettivo di ${r0(g)} kcal: <b>${near} su ${D.length}</b> <span class="note">(entro il 10%)</span></p>`;
  h+=`<p class="mt">Fibre: <b>${X.no?'almeno ':''}${f1(X.t/D.length)} g al giorno</b> <span class="note">/ 25</span></p><p class="mt"><b>Da dove arrivano le calorie</b></p>`+top.map(([n,v])=>`<div style="margin-top:8px"><div class="sp"><span class="nm" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(n)}</span><span class="note">${r0(v.k)} kcal, ${Math.round(v.k/tot*100)}%</span></div>${track2(v.k,top[0][1].k)}</div>`).join('');return h};
R.prog=()=>{
  for(const n of[7,30,90,365])$('r'+n).className=range===n?'main':'pill';$('pS').innerHTML=week();
  const D=bins(),Q=D.filter(x=>x.t),mx=Math.max(1,...Q.map(x=>x.t[0])),nd=Q.reduce((a,x)=>a+x.c,0),av=i=>Q.reduce((a,x)=>a+x.t[i]*x.c,0)/nd;
  $('pK').innerHTML='<h2>Calorie</h2>'+(Q.length?`<p><span class="big">${r0(av(0))}</span> kcal di media</p><p class="note">Su ${nd} ${nd===1?'giorno registrato':'giorni registrati'}. Carboidrati ${r0(av(2))} g, grassi ${r0(av(3))} g, proteine ${r0(av(1))} g.</p><div class="bars" style="gap:${range===30?2:6}px">`+D.map((x,i)=>`<div data-t="${esc(x.n)}: ${x.t?r0(x.t[0])+' kcal'+(range>30?' di media':''):'niente'}">${range===7&&x.t?r0(x.t[0]):''}<i style="height:${x.t?Math.max(2,x.t[0]/mx*115):0}px"></i><span>${x.l}</span></div>`).join('')+`</div><p class="note" id="pTip" role="status">${range===90?'Medie settimanali. ':range===365?'Medie mensili. ':''}Tocca una colonna per il dettaglio.</p>`:'<p class="note">Nessun pasto registrato in questo periodo.</p>');
  const W=S.kg.filter(x=>x.d>=key(shift(1-Math.max(range,30)))&&x.d<=key(new Date())),diff=W.length>1?W[W.length-1].v-W[0].v:0;
  $('pW').innerHTML='<h2>Peso</h2>'+(W.length?`<p><span class="big">${f1(W[W.length-1].v)}</span> kg</p><p class="note">${range===7?'Ultimi 30 giorni. ':''}${W.length>1?(Math.abs(diff)<.05?'Nessuna variazione':`${diff>0?'+':'−'}${f1(Math.abs(diff))} kg nel periodo`)+'.':''}</p>${W.length>1?`<div id="wC1" class="mt"></div><div class="lg note"><span><i class="dt" style="background:#7fb0f5"></i>Pesate</span><span><i class="ln"></i>Tendenza</span>${S.prof&&S.prof.mode!=='hold'?'<span><i class="ln da"></i>Obiettivo</span>':''}</div><p class="note" id="wTip" role="status">Tocca il grafico per i valori.</p>`:'<p class="note mt">Con la seconda pesata appare il grafico.</p>'}<details class="mt"><summary>Tutte le pesate</summary>${W.slice().reverse().map(x=>rowSw(x.d,`<span>${new Date(x.d+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'long'})}</span><b>${f1(x.v)} kg</b>`)).join('')}</details>`:'<p class="note">Nessun peso registrato in questo periodo. Si inserisce da Oggi.</p>');
  if(W.length>1)wChart(W);
};
R.altro=()=>{
  $('aMeals').innerHTML=S.meals.map(M=>rowSw(M.id,`<span>${esc(M.n)}<small>${esc(M.it.map(x=>nm(x).split(/[,(]/)[0].trim()).join(', '))}</small></span><span>${r0(mealK(M))} kcal</span>`,`data-mr="${esc(M.id)}"`)).join('')||'<p class="note">Nel diario tocca «Salva pasto» sotto un pasto registrato.</p>';syCard();
  $('aOwn').innerHTML=S.own.map(f=>rowSw(f.id,`<span>${esc(f.n)}<small>${f.ing?'Ricetta, ':f.b?esc(f.b)+', ':''}${f1(f.k)} kcal / 100 ${unit(f)}</small></span><span></span>`,`data-o="${esc(f.id)}"`)).join('')||'<p class="note">Qui trovi i prodotti salvati e le tue ricette.</p>';
  $('aLast').textContent=S.last?'Ultima copia: '+new Date(S.last).toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'}):'Nessuna copia ancora fatta.';
  
};
const draw=()=>{for(const[i,v]of[['vHome','home'],['vDiary','diary'],['vAdd','add'],['vOwn','own'],['vRec','rec'],['vGoal','goal'],['vPlan','plan'],['vMulti','multi'],['vProg','prog'],['vWater','water'],['vWgoal','wgoal'],['vDrk','drk'],['vAltro','altro']])$(i).hidden=view!==v;head();R[view]?.();bar()};
const go=v=>{document.activeElement?.blur?.();if(!['add','own','rec','multi'].includes(v)){basket=[];forRec=false;rec=null;edit=sel=null}view=v;$('copyP').hidden=true;draw();scrollTo(0,0)};

/* Piu alimenti insieme */
const bar=()=>{const on=view==='add'&&!$('srch').hidden&&basket.length>0;$('bk').hidden=!on;document.querySelector('nav').hidden=on||view==='multi';$('bkN').textContent=basket.length===1?'1 alimento scelto':basket.length+' alimenti scelti'};
// ultima quantita usata: {q numero, u misura, w peso di un pezzo}
const lastQ=f=>{const l=lastOf(f.id),w=pieceW(f);return l?.z?{q:l.z,u:'pz',w:l.g/l.z}:l?.l&&f.d?{q:l.l,u:'dml',w}:l?{q:l.g,u:'g',w}:w?{q:1,u:'pz',w}:{q:null,u:'g',w}};
const entry=(f,q,u,w)=>{const g=Math.round((u==='pz'?q*w:u==='dml'?q*f.d:q)*100)/100;if(!(g>0&&g<=10000))return null;const o={f:f.id,g,s:snap(f)};if(u==='dml')o.l=q;if(u==='pz'){o.z=q;if(f.ing)o.zn=q===1?'porzione':'porzioni'}return o};
let multi=[];
const openMulti=()=>{multi=basket.map(id=>{const f=food(id);return f&&{f,...lastQ(f)}}).filter(Boolean);$('mL').innerHTML=multi.map((x,i)=>`<div class="mr"><div class="sp"><b>${esc(x.f.n)}</b><button class="del" data-i="${i}" aria-label="Togli ${esc(x.f.n)}">×</button></div><div class="sp"><input id="mq${i}" data-i="${i}" inputmode="decimal" autocomplete="off" placeholder="Quantità" aria-label="Quantità, ${esc(x.f.n)}" value="${inp(x.q)}"><select id="mu${i}" data-i="${i}" aria-label="Misura, ${esc(x.f.n)}"><option value="g">${unit(x.f)==='ml'?'ml':'g'}</option>${x.f.d&&unit(x.f)==='g'?'<option value="dml">ml</option>':''}${x.w?`<option value="pz">${x.f.ing?'porzioni':'pezzi'}</option>`:''}</select><span id="mk${i}" class="mk"></span></div></div>`).join('');multi.forEach((x,i)=>$('mu'+i).value=x.u);$('mS').textContent=forRec?'Aggiungi alla ricetta':'Aggiungi a '+MEALS[+$('meal').value].toLowerCase();go('multi');bar();multiLive()};
const multiLive=()=>{let t=0,ok=multi.length>0;multi.forEach((x,i)=>{const e=entry(x.f,num($('mq'+i).value),$('mu'+i).value,x.w);x.e=e;if(e){const k=val(e.s,e.g)[0];t+=k;$('mk'+i).textContent=r0(k)+' kcal'}else{ok=false;$('mk'+i).textContent=''}});$('mT').textContent=ok?r0(t)+' kcal in tutto':'Scrivi le quantità';$('mS').disabled=!ok};
const saveMulti=()=>{multiLive();if($('mS').disabled)return;const E=multi.map(x=>x.e);basket=[];if(forRec){rec.ing.push(...E);openRec();return}
  const m=+$('meal').value,N=E.map(e=>({id:uid(),day:day(),m,...e}));S.log.push(...N);if(!keep()){S.log.splice(-N.length);return}const I=new Set(N.map(x=>x.id));go(from);toast(`${N.length} ${N.length===1?'alimento aggiunto':'alimenti aggiunti'} a ${MEALS[m].toLowerCase()}`,()=>S.log=S.log.filter(x=>!I.has(x.id)))};

/* Ricerca */
const M_=()=>+$('meal').value;
const suggest=()=>{
  const q=norm($('q').value.trim()),n={},M=+$('meal').value;for(const x of S.log)n[x.f]=(n[x.f]||0)+(x.m===M?3:1);let Q;
  if(!q)Q=[...MAP.values()].filter(f=>n[f.id]&&!(forRec&&f.ing)).sort((a,b)=>n[b.id]-n[a.id]).slice(0,12);
  else{const w=words(q),out=[],al=new Map();
    // nomi comuni: bonus pieno se la parola e completa, ridotto mentre si scrive
    if(w.length)for(const[k,ids]of ALIAS){if(k.length<w.length||!w.every((x,i)=>k.some(y=>hit(y,x))))continue;const full=k.length===w.length&&w.every(x=>k.some(y=>stem(y)===stem(x)));
      ids.forEach((id,i)=>al.set(id,Math.max(al.get(id)||0,(full?130:k.length===w.length?70:30)-i*4)))}
    for(const[f,T,Y,len]of IDX){if(forRec&&f.ing)continue;const inN=w.length&&w.every(x=>T.some(y=>hit(y,x))),bonus=al.get(f.id)||0;
      if(!w.length||!inN&&!bonus&&!w.every(x=>T.some(y=>hit(y,x))||Y.some(y=>hit(y,x))))continue;
      const first=stem(T[0])===stem(w[0])?70:T[0].startsWith(w[0])?55:T.some(y=>stem(y)===stem(w[0]))?35:20;
      out.push([f,(inN?first+20:0)+bonus+Math.min((n[f.id]||0)*12,96)+(f.id[0]==='u'?15:0)-Math.min(len,60)/6])}
    Q=out.sort((a,b)=>b[1]-a[1]).slice(0,20).map(x=>x[0])}
  $('hint').textContent=q?(Q.length?'':'Non è nell’elenco. Usa il codice a barre o crealo tu.'):Q.length?'Usati più spesso':'Scrivi per cercare tra 1246 alimenti base.';
  const ML=forRec||basket.length?[]:S.meals.filter(M=>q?norm(M.n).includes(q):true).sort((a,b)=>(b.m===M_(b))-(a.m===M_(a))).slice(0,q?4:6);
  $('sug').innerHTML=ML.map(M=>`<li><button data-ml="${esc(M.id)}"><span><b>${esc(M.n)}</b><small>Pasto salvato, ${M.it.length} ${M.it.length===1?'voce':'voci'}</small></span><small>${r0(mealK(M))} kcal</small></button></li>`).join('')+Q.map(f=>`<li><button data-f="${esc(f.id)}"><span>${esc(f.n)}${f.b?`<small>${esc(f.b)}</small>`:''}</span><small>${per100(f)}</small></button><button class="tk" data-b="${esc(f.id)}" aria-pressed="${basket.includes(f.id)}" aria-label="Scegli anche ${esc(f.n)}">${basket.includes(f.id)?'✓':'+'}</button></li>`).join('')+'<li><button data-new="1"><span class="link">+ Crea un alimento tuo</span></button></li>'+(forRec?'':'<li><button data-new="2"><span class="link">+ Crea una ricetta</span></button></li>')};
const showRemote=L=>{remote=L;$('hint').textContent=L.length?'Da Open Food Facts':'Nessun prodotto trovato. Prova il codice a barre.';
  $('sug').innerHTML=L.map((f,i)=>`<li><button data-r="${i}"><span>${esc(f.n)}<small>${esc([f.b,f.q].filter(Boolean).join(', '))}</small></span><small>${f1(f.k)} kcal / 100 ${f.u}</small></button></li>`).join('')};
const listMode=()=>{$('pane').hidden=true;$('srch').hidden=false;sel=null;remote=null;suggest();bar()};

/* Quantita */
const grams=()=>{const q=num($('g').value),u=$('un').value;if(!(q>0))return NaN;if(u==='pz'){const w=num($('pw').value);return w>0?q*w:NaN}return u==='dml'?q*sel.d:q};
let pq=1; // parte mangiata della voce che si sta modificando
const live=()=>{const g=grams(),ok=g>0&&g<=10000;$('save').disabled=$('pPart').disabled=!ok;$('pPt').textContent=pq<1?(partName(pq)||'Una parte')+(ok?', '+($('un').value==='dml'?f1(num($('g').value)*pq)+' ml':f1(g*pq)+' '+unit(sel)):''):'Tutto';$('live').textContent=ok?r0(val(sel,g*pq)[0])+' kcal':$('un').value==='pz'&&!(num($('pw').value)>0)?'Scrivi il peso di 1 pezzo':'Scrivi la quantità'};
// quantita proposte: le piu usate per quell'alimento e quella misura, poi quelle standard
const usual=(f,u)=>{const n=new Map();for(const x of S.log.map(full))if(x.f===f.id&&(x.z?'pz':x.l?'dml':'g')===u){const v=x.z||x.l||x.g;n.set(v,(n.get(v)||0)+1)}
  const L=[...n].sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]);for(const d of u==='pz'?[1,2,3,4,5]:[100,50,150,200,10])if(L.length<5&&!L.includes(d))L.push(d);return L.sort((a,b)=>a-b)};
let gRul=()=>{}; // la quantita usa il rullo solo per pezzi e porzioni
const units=()=>{gRul();const pz=$('un').value==='pz',ml=$('un').value==='dml',f=sel,v=k=>f1(f[k]*(ml?f.d:1));
  $('pInfo').textContent=`${f.b?f.b+'. ':''}Per 100 ${ml?'ml':unit(f)}: ${v('k')} kcal, carboidrati ${v('c')}, grassi ${v('f')}, proteine ${v('p')}.${f.ap?' Valori in parte approssimati (tracce).':''}`;
  $('pwL').hidden=!pz;$('chips').innerHTML=usual(f,$('un').value).map(g=>`<button data-g="${g}">${f1(g)}</button>`).join('')};
const pick=(f,x)=>{sel=f;edit=x||null;$('srch').hidden=true;$('pane').hidden=false;
  const last=x?full(x):lastOf(f.id),w=pieceW(f);pq=x&&isPart(x)?x.q:1;$('pPr').hidden=forRec;
  $('pName').textContent=f.n;$('pOff').hidden=!f.o;$('pOff').textContent=f.o?'Nome completo: '+f.o:'';$('pNm').hidden=f.id?.[0]!=='b';bar();
  $('un').innerHTML=`<option value="g">${unit(f)==='ml'?'Millilitri':'Grammi'}</option>${f.d&&unit(f)==='g'?'<option value="dml">Millilitri</option>':''}<option value="pz">${f.ing?'Porzioni':'Pezzi'}</option>`;
  $('pwU').textContent=unit(f);$('pw').value=inp(last?.z?last.g/last.z:w);
  if(last?.z||(!last&&w)){$('un').value='pz';$('g').value=inp(last?.z||1)}else if(last?.l&&f.d){$('un').value='dml';$('g').value=inp(last.l)}else{$('un').value='g';$('g').value=last?inp(last.g):''}
  $('save').textContent=x?'Salva':'Aggiungi';$('pDel').hidden=!x;units();live();scrollTo(0,0)};
const add=m=>{if(view!=='add')from=view==='diary'?'diary':'home';const h=new Date().getHours();if(m!=null||view!=='add')$('meal').value=m??(h<11?0:h<15?1:h>=19?2:3);
  $('mealRow').hidden=false;$('q').value='';forRec=false;rec=null;edit=null;go('add');listMode();head()};
const save=()=>{const g=Math.round(grams()*100)/100,m=+$('meal').value,f=sel;if(!(g>0))return;
  const pz=$('un').value==='pz',z=pz?num($('g').value):null,l=$('un').value==='dml'?num($('g').value):null;if(pz&&food(f.id)){S.pw[f.id]=num($('pw').value)}
  if(forRec){rec.ing.push({f:f.id,g,...(l?{l}:{}),s:snap(f)});openRec();return}
  const o={m,f:f.id,g,s:snap(f)};if(l)o.l=l;if(z){o.z=z;if(f.ing)o.zn=z===1?'porzione':'porzioni'}
  if(edit){const i=S.log.findIndex(y=>y.id===edit.id);if(i>=0)S.log[i]={id:edit.id,day:edit.day,...(edit.w&&edit.f===o.f?{w:1,h:edit.h,...(edit.a?{a:1}:{})}:{}),...part(o,pq)};keep();go('diary');return}
  const x={id:uid(),day:day(),...part(o,pq)};S.log.push(x);if(!keep()){S.log.pop();return}
  $('q').value='';listMode();draw();bar();scrollTo(0,0);toast(`${f.n}: aggiunto a ${MEALS[m].toLowerCase()}`,()=>S.log=S.log.filter(y=>y.id!==x.id))};

/* Parte mangiata. PA: {L voci intere, t titolo, fn(q)} */
let PA=null,yq=1,yBad=false;const yG=()=>PA.L.reduce((a,x)=>a+(x.l||x.g),0);
const yLive=inp=>{const T=sum(PA.L).map(v=>v*yq),g=yG(),one=PA.L.length===1,x=PA.L[0],u=one?(x.l?'ml':unit(x.s)):'';$('yK').textContent=r0(T[0])+' kcal';$('yQ').textContent=one?`${f1(g*yq)} ${u} di ${f1(g)}`:PA.L.length+' voci';
  $('yM').innerHTML=MAC.map(([n,i,c])=>`<span style="white-space:nowrap;margin-right:12px"><i class="dt" style="background:${c}"></i>${n[0]} ${f1(T[i])} g</span>`).join('');
  const a=yq*2*Math.PI;$('yP').innerHTML='<circle cx="60" cy="60" r="57" fill="#fff" stroke="#b9c9e4" stroke-width="2"/><circle cx="60" cy="60" r="46" fill="var(--card)" stroke="var(--line)"/>'+(yq>=1?'<circle cx="60" cy="60" r="42" fill="var(--act)"/>':`<path d="M60 60V18A42 42 0 ${yq>.5?1:0} 1 ${60+42*Math.sin(a)} ${60-42*Math.cos(a)}z" fill="var(--act)"/>`);
  $('yB').innerHTML=PARTI.map(([n,v])=>`<button data-q="${v}" aria-pressed="${Math.abs(v-yq)<.001}">${n}</button>`).join('');$('yR').hidden=!one;$('yU').textContent=u==='ml'?'ml':'grammi';if(!inp)$('yI').value=one?inp2(g*yq):''};
const inp2=n=>String(Math.round(n*10)/10).replace('.',',');
const openPart=(L,t,q,fn)=>{PA={L,t,fn};yq=q;yBad=false;$('yE').textContent='';$('yT').textContent=t;if($('undo').textContent==='Annulla')$('toast').hidden=true;$('psh').hidden=false;yLive();$('yO').focus()},shutPart=()=>{$('psh').hidden=true;PA=null;document.activeElement?.blur?.()};
const partMeal=m=>{const L=items(day()).filter(x=>x.m===m);if(!L.length)return;const q=L[0].q||1,same=L.every(x=>Math.abs((x.q||1)-q)<.001);
  openPart(L.map(full),MEALS[m]+', tutto il pasto',same?q:1,v=>{const I=new Map(L.map(x=>[x.id,x]));S.log=S.log.map(x=>I.has(x.id)?part(x,v):x);keep();draw();toast(`${MEALS[m]}: ${v<.9995?partText(v).toLowerCase():'mangiato tutto'}`,()=>S.log=S.log.map(x=>I.get(x.id)||x))})};
const partOne=()=>{const g=r2(grams());if(!(g>0))return;const l=$('un').value==='dml'?num($('g').value):null;openPart([{g,s:sel,...(l?{l}:{})}],sel.n,pq,v=>{pq=v;if(edit)save();else live()})};

/* Alimento proprio o da Open Food Facts */
const openOwn=(f,o={})=>{ownEdit=o.edit||null;ownTo=o.to||'add';const F=f||{};
  $('oT').textContent=o.title||'Nuovo alimento';$('oS').textContent=o.note||'Copia i valori dall’etichetta.';
  for(const[i,v]of[['oN',F.n||''],['oK',inp(F.k)],['oP',inp(F.p)],['oC',inp(F.c)],['oF',inp(F.f)],['oW',inp(F.w)],['oFi',inp(F.fi)],['oZu',inp(F.zu)],['oSa',inp(F.sa)],['oSl',inp(F.sl)]])$(i).value=v;$('oU').value=F.u==='ml'?'ml':'g';$('oErr').textContent='';
  $('oDel').hidden=!ownEdit;$('vOwn').dataset.b=F.b||'';$('vOwn').dataset.code=F.code||'';$('oOk').textContent=ownTo==='add'?'Salva e continua':'Salva';go('own')};
const saveOwn=()=>{const n=$('oN').value.trim(),[k,p,c,f]=['oK','oP','oC','oF'].map(i=>num($(i).value)),ws=$('oW').value.trim(),w=ws?num(ws):null,E=t=>$('oErr').textContent=t;
  if(!n||[k,p,c,f].some(isNaN))return E('Servono il nome e tutti e quattro i valori (0 va bene).');
  if(k>900||p+c+f>100.5&&$('oU').value==='g')return E('Controlla: per 100 g non si superano 900 kcal né 100 g in tutto.');
  if(ws&&!(w>0))return E('Il peso di 1 pezzo deve essere un numero.');
  const X={};for(const[i,t]of[['oFi','fi'],['oZu','zu'],['oSa','sa'],['oSl','sl']]){const s=$(i).value.trim();if(!s)continue;const v=num(s);if(!(v>=0&&v<=100))return E('Fibre, zuccheri, saturi e sale: solo numeri, o lascia vuoto.');X[t]=v}
  if(X.zu>c+.5||X.sa>f+.5)return E('Gli zuccheri non superano i carboidrati, i saturi non superano i grassi.');
  const o={id:ownEdit||'u'+uid(),n,k,p,c,f,...X};if($('oU').value==='ml')o.u='ml';if(w)o.w=w;const D=$('vOwn').dataset;if(D.b)o.b=D.b;if(D.code)o.code=D.code;
  const i=S.own.findIndex(x=>x.id===o.id);if(i>=0)S.own[i]=o;else S.own.push(o);if(w)delete S.pw[o.id];index();if(!keep())return;
  if(ownTo==='altro'){go('altro');toast('Salvato')}else{go('add');pick(o);head()}};
const useProduct=p=>{const old=p.code&&S.own.find(f=>f.code===p.code);if(old){go('add');pick(old);head();return}
  const miss=['k','p','c','f'].some(k=>p[k]==null);
  openOwn(p,{title:'Controlla il prodotto',note:miss?'Mancano dei valori: completali dall’etichetta.':'Dati di Open Food Facts, inseriti dagli utenti: confrontali con l’etichetta.'+(p.w?' Il peso di 1 pezzo è la porzione indicata.':'')})};

/* Ricette */
const recTot=()=>{const W=rec.ing.reduce((a,x)=>a+x.g,0),t=sum(rec.ing),fw=num($('rW').value);return{W:fw>0?fw:W,t,P:num($('rP').value)}};
const recLive=()=>{const{t,P}=recTot();$('rT').textContent=rec.ing.length&&P>0?`${r0(t[0]/P)} kcal a porzione`:''};
const openRec=()=>{forRec=false;sel=null;go('rec');$('rN').value=rec.n;$('rP').value=rec.P;$('rW').value=rec.W;$('rErr').textContent='';$('rDel').hidden=!rec.id;
  $('rL').innerHTML=rec.ing.map((x,i)=>`<div class="it"><span class="ed" style="flex:1"><span>${esc(nm(x))}<small>${esc(qty(x))}</small></span><span>${r0(val(x.s,x.g)[0])}</span></span><button class="del" data-i="${i}" aria-label="Togli ${esc(x.s.n)}">×</button></div>`).join('')||'<p class="note">Nessun ingrediente.</p>';recLive()};
const newRec=(to,f)=>{rec={to,id:f?.id,n:f?.n||$('q').value.trim(),ing:f?f.ing.slice():[],P:inp(f?.por||1),W:inp(f?.fw)};openRec()};
const saveRec=()=>{const n=$('rN').value.trim(),{W,t,P}=recTot();
  if(!n||!rec.ing.length||!(P>0)){$('rErr').textContent='Servono nome, almeno un ingrediente e le porzioni.';return}
  const h=v=>Math.round(v/W*1e4)/100,fw=num($('rW').value),o={id:rec.id||'u'+uid(),n,k:h(t[0]),p:h(t[1]),c:h(t[2]),f:h(t[3]),w:Math.round(W/P*100)/100,ing:rec.ing,por:P};if(fw>0)o.fw=fw;extra(rec.ing).forEach((x,i)=>{if(!x.no)o[EXT[i][1]]=h(x.t)});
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
  return{...A,log:u(A.log,B.log,'id'),own:u(A.own,B.own,'id'),kg:u(A.kg,B.kg,'d').sort((a,b)=>a.d<b.d?-1:1),days:d,pw:{...B.pw,...A.pw},goal:{...B.goal,...A.goal},prof:A.prof||B.prof,meals:u(A.meals,B.meals,'id'),bev:u(A.bev,B.bev,'id'),drk:u(A.drk,B.drk,'id'),nick:{...B.nick,...A.nick}}};
const applyImp=N=>{const old=S;S=N;index();if(!keep()){S=old;index();return}imp=null;$('impP').hidden=true;draw();toast('Importato',()=>{S=old;index()})};

/* Eventi */
const opts=MEALS.map((m,i)=>`<option value="${i}">${m}</option>`).join('');$('meal').innerHTML=opts;$('cpM').innerHTML='<option value="">Tutto il giorno</option>'+opts;
const btn=(id,fn)=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(b)fn(b.dataset,b)});
const leaveAdd=()=>{if(!$('pane').hidden&&!edit&&!forRec){listMode()}else if(forRec){basket=[];openRec()}else go(edit?'diary':from)};
$('back').onclick=()=>{if(view==='home'){off--;draw()}else if(view==='add')leaveAdd();else if(view==='multi'){go('add');listMode();head()}else if(view==='own')$('oX').onclick();else if(view==='rec')$('rX').onclick();else if(view==='wgoal')$('gX').onclick();else if(view==='drk')go('water');else go('home')};
$('fwd').onclick=()=>{off++;draw()};btn('week',d=>{off=+d.o;draw()});
$('nOggi').onclick=()=>{off=0;go('home')};$('nProg').onclick=()=>go('prog');$('nAltro').onclick=()=>go('altro');$('plus').onclick=()=>add();$('toDiary').onclick=()=>go('diary');
const goal=()=>{for(const[i,k]of[['tK','k'],['tC','c'],['tF','f'],['tP','p']])$(i).value=S.goal[k]||'';$('tErr').textContent='';go('goal')};
btn('cPlan',planClick);btn('vHome',d=>{if(d.ml)addMeal(d.ml,+d.to);else if(d.add)add(+d.add);else if(d.cp)copyFrom(+d.from,+d.cp);else if('see'in d)go('diary');else if('goal'in d)goal();else if('wg'in d)waterGoal();else if('wr'in d)go('water')});$('aGoal').onclick=goal;$('tX').onclick=()=>go('home');
$('vGoal').onsubmit=e=>{e.preventDefault();const G={};for(const[i,k]of[['tK','k'],['tC','c'],['tF','f'],['tP','p']]){const s=$(i).value.trim();if(!s)continue;const v=num(s);if(!(v>0)){$('tErr').textContent='Scrivi solo numeri maggiori di zero, o lascia vuoto.';return}G[k]=v}if(G.k<1200){$('tErr').textContent='Sotto 1200 kcal al giorno solo con un medico.';return}for(const k of['w','wa','wz','wo'])if(S.goal[k]!=null)G[k]=S.goal[k];S.goal=G;keep();go('home');if(S.prof&&G.k<PIANO.floor(S.prof))toast(`Per te il minimo prudente è ${r0(PIANO.floor(S.prof))} kcal`)};
$('done').onclick=()=>{setInfo({done:!info().done});R.home();if(info().done&&off===0)endDay()};
$('dX').onclick=()=>$('dlg').hidden=true;$('dlg').onclick=e=>{if(e.target===$('dlg'))$('dlg').hidden=true};document.addEventListener('keydown',e=>{if(e.key==='Escape')$('dlg').hidden=true});
$('vPlan').oninput=$('vPlan').onchange=planLive;$('vPlan').onsubmit=e=>{e.preventDefault();savePlan()};$('wX').onclick=()=>go('home');$('aPlan').onclick=()=>openPlan();$('wDel').onclick=()=>{const P=S.prof;S.prof=null;keep();go('home');toast('Piano tolto',()=>S.prof=P)};
for(const[i,k]of[['hEx','ex'],['hSt','st']])$(i).oninput=()=>setInfo({[k]:parseInt($(i).value.replace(/\D/g,''))||0});$('nt').oninput=()=>setInfo({nt:$('nt').value});
const kgCol=[...RULLO.one(30,250),RULLO.dec];
$('kgS').onclick=()=>RULLO.open({titolo:'Peso, '+dname(off).toLowerCase(),unita:'kg',col:kgCol,valore:S.kg.filter(x=>x.d<=day()).pop()?.v||kgNow()?.v||70,fatto:v=>{const old=S.kg;S.kg=old.filter(x=>x.d!==day()).concat({d:day(),v}).sort((a,b)=>a.d<b.d?-1:1);keep();R.home();toast('Peso salvato: '+f1(v)+' kg',()=>S.kg=old)}});
swipe($('dMeals'),r=>gone(r,()=>delLog(r.dataset.id)));swipe($('aOwn'),r=>gone(r,()=>delOwn(r.dataset.id)));swipe($('pW'),r=>gone(r,()=>delKg(r.dataset.id)));
$('pPart').onclick=partOne;$('yX').onclick=shutPart;$('psh').onclick=e=>{if(e.target===$('psh'))shutPart()};$('yO').onclick=()=>{if(yBad)return;const f=PA.fn,q=yq;shutPart();f(q)};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&PA)shutPart()});
$('yB').onclick=e=>{const b=e.target.closest('button');if(!b)return;yq=+b.dataset.q;yBad=false;$('yE').textContent='';yLive()};$('yI').onfocus=()=>$('yI').select();$('yI').onkeydown=e=>{if(e.key==='Enter')$('yO').onclick()};
$('yI').oninput=()=>{const v=num($('yI').value),g=yG();yBad=!(v>0&&v<=g+.05);$('yE').textContent=yBad?`Più di 0 e al massimo ${f1(g)}.`:'';if(!yBad){yq=Math.min(1,v/g);yLive(true)}};
$('pDel').onclick=()=>{const id=edit?.id;go('diary');delLog(id);draw()};$('oDel').onclick=()=>{const id=ownEdit;go('altro');delOwn(id);draw()};$('rDel').onclick=()=>{const id=rec.id;go('altro');delOwn(id);draw()};
$('copy').onclick=()=>{$('copyP').hidden=!$('copyP').hidden;copyList()};$('cpM').onchange=copyList;
btn('cpL',d=>copyFrom(+d.c,$('cpM').value));
btn('dMeals',t=>{if(t.ml)addMeal(t.ml,+t.to);else if(t.sv)saveMeal(+t.sv);else if(t.pm)partMeal(+t.pm);else if(t.cp)copyFrom(+t.from,+t.cp);else if(t.add)add(+t.add);else if(t.e){const x=S.log.find(y=>y.id===t.e);from='diary';go('add');$('mealRow').hidden=false;$('meal').value=x.m;const f=food(x.f);pick({...(f||{}),id:x.f,b:undefined,...x.s,n:nm(x),ing:f?.ing||(x.zn?[]:undefined),d:f?.d||(x.l?x.g/x.l:undefined)},x);head()}});
$('q').oninput=()=>{remote=null;suggest()};$('meal').onchange=()=>{if(!sel&&!remote)suggest()};
$('g').oninput=$('pw').oninput=live;$('g').onfocus=()=>{if(!$('g').readOnly)$('g').select()};$('un').onchange=()=>{const pz=$('un').value==='pz';$('g').value=pz?1:100;units();live()};
btn('chips',d=>{$('g').value=inp(+d.g);live()});$('save').onclick=save;$('cancel').onclick=leaveAdd;
btn('sug',(d,b)=>{if(d.b){const i=basket.indexOf(d.b);if(i<0)basket.push(d.b);else basket.splice(i,1);b.setAttribute('aria-pressed',i<0);b.textContent=i<0?'✓':'+';bar();return}document.activeElement?.blur();if(d.ml){addMeal(d.ml,M_());go(from);return}if(d.new==='1')openOwn({n:$('q').value.trim()});else if(d.new==='2')newRec('add');else if(d.r)useProduct(remote[+d.r]);else if(d.f)pick(food(d.f))});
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
btn('aOwn',d=>{const f=food(d.o);if(f)f.ing?newRec('altro',f):openOwn({...f,w:pieceW(f)},{edit:f.id,to:'altro',title:'Modifica alimento',note:'I pasti già registrati non cambiano.'});});
$('aExp').onclick=exportData;
$('aImp').onchange=async e=>{const F=e.target.files[0];e.target.value='';if(!F)return;try{const o=JSON.parse(await F.text());if(o.app!=='diario-cibo')throw 0;imp=clean(o);$('impT').textContent=`Trovati ${imp.log.length} alimenti registrati in ${new Set(imp.log.map(x=>x.day)).size} giorni e ${imp.own.length} alimenti tuoi.`;$('impP').hidden=false}catch{toast('Questo file non è una copia del diario')}};
$('impM').onclick=()=>applyImp(merge(S,imp));$('impR').onclick=()=>applyImp(imp);$('impX').onclick=()=>{imp=null;$('impP').hidden=true};
for(const n of[7,30,90,365])$('r'+n).onclick=()=>{range=n;R.prog()};
$('bkX').onclick=()=>{basket=[];suggest();bar()};$('bkO').onclick=openMulti;$('mL').oninput=$('mL').onchange=multiLive;btn('mL',d=>{const v=multi.map((x,i)=>[$('mq'+i).value,$('mu'+i).value]);basket=multi.map(x=>x.f.id);basket.splice(+d.i,1);v.splice(+d.i,1);if(!basket.length){go('add');listMode();head();return}openMulti();v.forEach((x,i)=>{$('mq'+i).value=x[0];$('mu'+i).value=x[1]});multiLive()});$('mS').onclick=saveMulti;$('mX').onclick=()=>{go('add');listMode();head()};
$('kX').onclick=()=>$('ask').hidden=true;$('ask').onclick=e=>{if(e.target===$('ask'))$('ask').hidden=true};$('kI').onkeydown=e=>{if(e.key==='Enter')$('kS').onclick();if(e.key==='Escape')$('ask').hidden=true};
const rename=f=>{const b=BASE.find(x=>x.id===f.id);ask('Cambia nome','Vuoto: torna il nome dell’elenco. '+(b.o||b.n),f.n,n=>{if(n.length>60)return'Massimo 60 caratteri.';if(!n||n===b.n)delete S.nick[f.id];else S.nick[f.id]=n;index();keep();$('pName').textContent=food(f.id).n;if(sel?.id===f.id)sel={...sel,n:food(f.id).n}})};$('pNm').onclick=()=>rename(sel);
swipe($('aMeals'),r=>gone(r,()=>{const i=S.meals.findIndex(M=>M.id===r.dataset.id),M=S.meals[i];if(!M)return;S.meals.splice(i,1);keep();toast('Eliminato: '+M.n,()=>S.meals.splice(i,0,M))}));
btn('aMeals',d=>{const M=S.meals.find(x=>x.id===d.mr);if(M)ask('Cambia nome','Per cambiare gli alimenti: registralo, modificalo nel diario e salvalo con lo stesso nome.',M.n,n=>{if(!n)return'Scrivi un nome.';M.n=n;keep();draw()})});
btn('pS',d=>{if(d.wk){wOff+=+d.wk;R.prog()}});
$('undo').onclick=()=>{const f=undoFn;undoFn=null;$('toast').hidden=true;if(f){f();keep();if(view==='add'&&!sel)suggest();draw()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(stream){scanning++;stream.getTracks().forEach(t=>t.stop());stream=null;$('cam').hidden=true;$('sMsg').textContent='Fotocamera in pausa: chiudi e riapri per riprovare.'}return}const t=key(new Date());if(t!==today){today=t;if(view==='home'||view==='diary'||view==='prog'){off=0;draw()}else off=0,head()}});

/* Rulli: solo dove i valori sono pochi e vicini. Grammi, passi, calorie e macro restano a tastiera */
{const C=RULLO,A=C.attach;
gRul=A('g',()=>sel&&$('un').value==='pz'?{titolo:sel.ing?'Porzioni':'Pezzi',unita:'',col:[...C.one(0,50),C.half],base:1}:null);
A('wA',()=>({titolo:'Età',unita:'anni',col:C.one(14,99),base:40}));A('wH',()=>({titolo:'Altezza',unita:'cm',col:C.one(130,220),base:170}));
A('wN',()=>({titolo:'Peso attuale',unita:'kg',col:kgCol,base:70}));A('wT',()=>({titolo:'Peso obiettivo',unita:'kg',col:kgCol,base:num($('wN').value)||70}));
A('hEx',()=>({titolo:'Esercizi',unita:'min',col:C.one(0,300,5),base:30}));A('rP',()=>({titolo:'Porzioni',unita:'',col:[...C.one(0,20),C.half],base:2}))}

/* Acqua. L'obiettivo sta in goal: w ml, wa e wz orario in minuti, wo=1 avvisi spenti */
const GL=200; // ml dei bicchieri contati fino alla versione 1.6.2
const drinks=()=>({...ACQUA.FISSE,...Object.fromEntries(S.drk.map(x=>[x.id,{...x,mio:1,sz:[...new Set([x.q,Math.round(x.q*.15)*10,x.q*2])]}]))});
// kcal per 100 ml; null se l'utente non le ha indicate
const kml=b=>{if(b.mio)return b.k??null;const f=BASE.find(f=>f.id===b.b);return f.k*(f.d||1)};
const wList=o=>{const k=key(shift(o)),L=S.bev.filter(x=>x.day===k).map(x=>({id:'bev/'+x.id,n:x.n,ml:x.ml,h:x.h,a:x.a,d:x.d})),g=isObj(S.days[k])?+S.days[k].water||0:0;
  for(const x of items(k)){const b=ACQUA.bevuta(x,food(x.f));if(b&&b.ml>0)L.push({id:'log/'+x.id,n:nm(x),ml:b.ml,h:x.w?x.h:null,a:b.a,d:x.d||x.f,m:x.m,k:val(x.s,x.g)[0]})}
  L.sort((a,b)=>(b.h??-1)-(a.h??-1));if(g)L.push({id:'gl/'+k,n:g===1?'1 bicchiere':g+' bicchieri',ml:g*GL,d:'acqua',old:1});return L};
const wTot=o=>Math.round(wList(o).reduce((a,x)=>a+(x.a?0:x.ml),0)),mins=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()},hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const wHead=(o,b)=>{const t=wTot(o),g=S.goal.w;return`<div class="sp"><span>${b?'Acqua':o?dname(o):'Oggi'}</span><button class="link" data-wg>${g?'Cambia obiettivo':'Imposta obiettivo'}</button></div><div class="sp"><span><span class="big">${r0(t)}</span> <span class="note">${g?'/ '+r0(g)+' ml':'ml'}</span></span>${g?`<span class="note">${t>=g?'Obiettivo raggiunto':'Mancano '+r0(g-t)+' ml'}</span>`:''}</div>${g?track(t,g,'var(--act)'):''}`};
const waterCard=()=>{$('cWat').innerHTML=wHead(off,1)+'<button class="pill" data-wr style="width:100%;margin-top:12px">Registra bevuta</button>'};
// recipiente in uso: resta su questo dispositivo, riparte pieno ogni giorno
let W={d:'acqua',cap:500,lev:500,from:500,caps:{}},wAll=false;
try{const o=JSON.parse(localStorage.getItem(KEY+'-bevi'));if(isObj(o)&&typeof o.d==='string'&&isObj(o.caps)&&o.cap>=20&&o.cap<=3000&&o.from>=0&&o.from<=o.cap&&o.lev>=0&&o.lev<=o.from)W=o}catch{}
const wKeep=()=>{W.day=key(new Date());try{localStorage.setItem(KEY+'-bevi',JSON.stringify(W))}catch{}},wFill=c=>{W.cap=W.lev=W.from=c;W.caps[W.d]=c;wKeep()},wStep=()=>W.cap<=150?10:50;
const wPick=d=>{W.d=d;const b=drinks()[d],c=W.caps[d];wFill(c>=20&&c<=3000?c:b.sz[0])};
const wLev=()=>{const b=drinks()[W.d],u=W.from-W.lev,h=wStep(),k=kml(b);$('zBo').innerHTML=ACQUA.disegno({k:W.d,r:b.r,col:b.c,q:W.lev/W.cap,qf:W.from/W.cap});
  $('zV').textContent=r0(u)+' ml';$('zL').textContent=u?b.n+(k==null?', kcal non indicate':`, ${r0(k*u/100)} kcal`):W.lev?`Ne restano ${r0(W.lev)} ml`:'Vuoto';$('zM').textContent='− '+h;$('zP').textContent='+ '+h;$('zM').disabled=$('zS').disabled=!u;$('zP').disabled=$('zA').disabled=!W.lev;$('zR').disabled=W.from===W.cap&&!u};
const wSet=v=>{W.lev=Math.max(0,Math.min(W.from,v));wLev();wKeep()};
R.water=()=>{const B=drinks(),K=Object.keys(B);if(!B[W.d])wPick('acqua');else if(W.day!==key(new Date()))wPick(W.d);
  $('zTot').innerHTML=wHead(off);const top=K.slice(0,5);if(!top.includes(W.d))top[4]=W.d;
  $('zDr').innerHTML=(wAll?K:top).map(k=>`<button data-d="${esc(k)}" aria-pressed="${k===W.d}"><i class="dt" style="background:${B[k].c}"></i>${esc(B[k].n)}</button>`).join('')+(wAll?'<button data-new="1" class="link">+ Nuova</button><button data-all="0" class="link">Chiudi</button>':'<button data-all="1" class="link">Altre…</button>')+(B[W.d].mio?`<button data-ed="${esc(W.d)}" class="link" style="grid-column:1/-1">Modifica ${esc(B[W.d].n)}</button>`:'');
  $('zC').innerHTML=[...new Set([...B[W.d].sz,W.cap])].sort((a,b)=>a-b).map(c=>`<button class="${c===W.cap?'main':'pill'}" data-c="${c}" style="padding:0 4px">${r0(c)}</button>`).join('');wLev();
  const L=wList(off),bc=d=>(B[d]||Object.values(B).find(b=>b.b===d))?.c||'#4d5f82';$('zH').textContent=off?'Bevute, '+dname(off).toLowerCase():'Bevute di oggi';
  $('zLi').innerHTML=L.map(x=>rowSw(x.id,`<span><i class="dt" style="background:${bc(x.d)}"></i>${esc(x.n)}<small>${esc([x.h!=null?hm(x.h):'',x.m!=null?MEALS[x.m]:'',x.k?r0(x.k)+' kcal':'',x.a?'non conta':'',x.old?`da ${GL} ml l’uno`:''].filter(Boolean).join(', '))}</small></span><b>${r0(x.ml)} ml</b>`)).join('')+(L.length?'<p class="note" style="margin-top:8px">Trascina di lato per eliminare.</p>':'<p class="note">Ancora niente.</p>');
  const G=S.goal.w,D=[];for(let o=-6;o<=0;o++)D.push([o,wTot(o)]);const mx=Math.max(1,G||0,...D.map(x=>x[1])),Q=D.filter(x=>x[1]>0);
  $('zWk').innerHTML=D.map(([o,v])=>`<div><b>${v?(v/1000).toLocaleString('it-IT',{maximumFractionDigits:1,minimumFractionDigits:1}):''}</b><i class="${G&&v<G?'no':''}" style="height:${v/mx*118}px"></i><span>${o?'DLMMGVS'[shift(o).getDay()]:'Oggi'}</span></div>`).join('')+(G?`<u style="bottom:${20+G/mx*118}px"></u>`:'');
  $('zW').textContent=Q.length?`Media: ${r0(Q.reduce((a,x)=>a+x[1],0)/Q.length)} ml su ${Q.length} ${Q.length===1?'giorno registrato':'giorni registrati'}.`:'Niente di registrato.';$('zN').textContent='Litri al giorno.'+(G?' Blu scuro: obiettivo raggiunto. Tratteggio: obiettivo.':'')};
const wSave=()=>{const u=Math.round(W.from-W.lev),b=drinks()[W.d];if(!(u>0))return;const k=kml(b),id=uid(),old={...W,caps:{...W.caps}},h=off?null:mins(),a=b.a?{a:1}:{};let T='bev',x,dove='';
  // con calorie: nel pasto dell'ora, una volta sola. Senza: solo qui
  if(k!=null&&k>=5){const H=new Date().getHours(),m=off?3:H<11?0:H<15?1:H>=19?2:3,f=b.mio?null:BASE.find(f=>f.id===b.b);T='log';dove=`, in ${MEALS[m]}`;
    x={id,day:day(),m,...(f?{f:f.id,g:Math.round(u*(f.d||1)*100)/100,l:u,s:snap(f)}:{f:b.id,g:u,s:{n:b.n,k:b.k,p:b.p||0,c:b.cb||0,f:b.f||0,u:'ml',...(b.x||{})}}),d:W.d,h,w:1,...a}}
  else x={id,day:day(),h,d:W.d,n:b.n,ml:u,...a};
  S[T].push(x);if(!keep()){S[T].pop();return}W.from=W.lev;if(!W.lev)W.lev=W.from=W.cap;wKeep();draw();toast(`${b.n}: ${r0(u)} ml${dove}`,()=>{S[T]=S[T].filter(y=>y.id!==id);if(W.d===old.d&&W.cap===old.cap){W={...old,lev:old.from};wKeep()}})};
$('zS').onclick=wSave;$('zM').onclick=()=>wSet(W.lev+wStep());$('zP').onclick=()=>wSet(W.lev-wStep());$('zA').onclick=()=>wSet(0);$('zR').onclick=()=>{wFill(W.cap);wLev()};
{let dn=null;const mv=e=>{const r=$('zBo').getBoundingClientRect(),h=wStep()/2;wSet(Math.round(ACQUA.quota(drinks()[W.d].r,(e.clientY-r.top)/r.height*262)*W.cap/h)*h)};
$('zBo').onpointerdown=e=>{dn=e.pointerId;try{$('zBo').setPointerCapture(dn)}catch{}mv(e)};$('zBo').onpointermove=e=>{if(dn===e.pointerId)mv(e)};$('zBo').onpointerup=$('zBo').onpointercancel=()=>dn=null}
btn('zDr',d=>{if(d.new)return openDrk();if(d.ed)return openDrk(d.ed);if(d.all)wAll=d.all==='1';else wPick(d.d);R.water()});btn('zC',d=>{wFill(+d.c);R.water()});
$('zF').onsubmit=e=>{e.preventDefault();const v=Math.round(num($('zO').value));if(!(v>=20&&v<=3000)){$('zE').textContent='Da 20 a 3000 ml.';return}$('zE').textContent='';$('zO').value='';$('zO').blur();wFill(v);R.water()};
btn('zTot',d=>{if('wg'in d)waterGoal()});
swipe($('zLi'),r=>gone(r,()=>{const[t,id]=r.dataset.id.split('/');if(t==='log')return delLog(id);if(t==='gl'){const n=S.days[id].water;S.days[id]={...S.days[id],water:0};keep();toast('Eliminati: '+n+' bicchieri',()=>S.days[id]={...S.days[id],water:n});return}const i=S.bev.findIndex(x=>x.id===id),x=S.bev[i];if(!x)return;S.bev.splice(i,1);keep();toast(`Eliminato: ${x.n}, ${r0(x.ml)} ml`,()=>S.bev.splice(i,0,x))}));
// obiettivo e avvisi
let wFrom='home';const hours=(a,b)=>{let h='';for(;a<=b;a++)h+=`<option value="${a*60}">${a}:00</option>`;return h};$('gF').innerHTML=hours(5,12);$('gT').innerHTML=hours(16,24);
const waterGoal=()=>{const G=S.goal;wFrom=view==='wgoal'?wFrom:view;$('gW').value=G.w||(S.prof?S.prof.sex==='m'?2000:1600:'');$('gA').checked=!G.wo;$('gF').value=G.wa||480;$('gT').value=G.wz||1260;$('gE').textContent='';$('gD').hidden=!G.w;go('wgoal')};
$('aWat').onclick=waterGoal;$('gX').onclick=()=>go(wFrom);btn('gQ',d=>$('gW').value=d.v);
$('vWgoal').onsubmit=e=>{e.preventDefault();const v=Math.round(num($('gW').value));if(!(v>=500&&v<=4000)){$('gE').textContent='Scrivi da 500 a 4000 ml.';return}const{wo,...G}=S.goal;S.goal={...G,w:v,wa:+$('gF').value,wz:+$('gT').value,...($('gA').checked?{}:{wo:1})};keep();go(wFrom);toast(`Obiettivo acqua: ${r0(v)} ml`)};
$('gD').onclick=()=>{const old=S.goal,{w,wa,wz,wo,...G}=old;S.goal=G;keep();go(wFrom);toast('Obiettivo acqua tolto',()=>S.goal=old)};
// bevande dell'utente
let kId=null,kCol=ACQUA.COL[0],kX=null;const kCols=()=>$('kCo').innerHTML=ACQUA.COL.map(c=>`<button type="button" data-c="${c}" aria-pressed="${c===kCol}" aria-label="Colore ${c}" style="background:${c}"></button>`).join(''),r1=v=>Math.round(v*10)/10;
const kSug=()=>{const q=norm($('kN').value.trim());$('kSu').innerHTML=q.length<2?'':BASE.filter(f=>ACQUA.BEV.has(f.id)&&norm(f.n).includes(q)&&f.n!==$('kN').value).sort((a,b)=>a.n.length-b.n.length).slice(0,4).map(f=>`<button type="button" data-f="${f.id}">${esc(f.n)}, ${r0(f.k*(f.d||1))} kcal</button>`).join('')};
const openDrk=id=>{const o=S.drk.find(x=>x.id===id);kId=o?id:null;kCol=o?.c||ACQUA.COL[0];kX=o?.x?{k:o.k,x:o.x}:null;$('kH').textContent=o?'Modifica bevanda':'Nuova bevanda';for(const[i,v]of[['kN',o?.n||''],['kK',inp(o?.k)],['kQ',o?.q||''],['kPr',inp(o?.p)],['kC',inp(o?.cb)],['kF',inp(o?.f)]])$(i).value=v;$('kR').value=o?.r||'v';$('kA').checked=!!o?.a;$('kD').hidden=!o;$('kEr').textContent='';kCols();kSug();go('drk')};
$('kN').oninput=kSug;btn('kCo',d=>{kCol=d.c;kCols()});$('kAn').onclick=()=>go('water');
btn('kSu',d=>{const f=BASE.find(x=>x.id===d.f),q=f.d||1,[c,r]=ACQUA.veste(f.n);$('kN').value=f.n.slice(0,40);for(const[i,k]of[['kK','k'],['kPr','p'],['kC','c'],['kF','f']])$(i).value=inp(r1(f[k]*q));kX={k:r1(f.k*q),x:Object.fromEntries(EXT.filter(e=>f[e[1]]!=null).map(e=>[e[1],r1(f[e[1]]*q)]))};kCol=c;$('kR').value=r;$('kA').checked=ACQUA.ALC.has(f.id);kCols();kSug()});
$('vDrk').onsubmit=e=>{e.preventDefault();const E=t=>$('kEr').textContent=t,n=$('kN').value.trim(),V={};if(!n)return E('Scrivi il nome.');
  for(const[i,k]of[['kK','k'],['kPr','p'],['kC','cb'],['kF','f']]){const s=$(i).value.trim();if(!s)continue;const v=num(s);if(!(v>=0&&v<=(k==='k'?900:150)))return E('Calorie e macro: solo numeri, o lascia vuoto.');V[k]=v}
  if(V.k==null&&(V.p||V.cb||V.f))return E('Aggiungi anche le calorie.');const s=$('kQ').value.trim(),q=s?Math.round(num(s)):200;if(!(q>=20&&q<=1500))return E('Quantità solita: da 20 a 1500 ml.');
  if(Object.entries(drinks()).some(([k,b])=>k!==kId&&norm(b.n)===norm(n)))return E('C’è già una bevanda con questo nome.');
  const o={id:kId||'d'+uid(),n,q,r:$('kR').value,c:kCol,...V,...($('kA').checked?{a:1}:{}),...(kX&&kX.k===V.k?{x:kX.x}:{})},i=S.drk.findIndex(x=>x.id===o.id);if(i<0)S.drk.push(o);else S.drk[i]=o;if(!keep())return;delete W.caps[o.id];wPick(o.id);go('water');toast('Salvata: '+n)};
$('kD').onclick=()=>{const i=S.drk.findIndex(x=>x.id===kId),o=S.drk[i];S.drk.splice(i,1);keep();go('water');toast(`Eliminata: ${o.n}. Le bevute restano.`,()=>S.drk.splice(i,0,o))};
// avviso all'apertura: solo se indietro di 300 ml o piu; chiuso, torna dopo 2 ore
const wDue=()=>{const G=S.goal,a=G.wa||480,z=G.wz||1260,m=mins();if(!G.w||G.wo||m<a||m>=z)return null;const t=wTot(0),at=Math.round(G.w*(m-a)/(z-a)/50)*50;return at-t>=300?{t,at}:null};
const wShut=()=>{$('wdl').hidden=true;try{localStorage.setItem(KEY+'-avviso',Date.now())}catch{}};
const wWarn=async()=>{for(let i=0;i<25&&(i<3||syOn);i++)await new Promise(r=>setTimeout(r,100));if(document.hidden||asked||!calm()||view==='water')return;let l=0;try{l=+localStorage.getItem(KEY+'-avviso')||0}catch{}if(Date.now()-l<72e5&&Date.now()>=l)return;const V=wDue();if(!V)return;
  $('wdG').innerHTML=ACQUA.bicchiere(V.t/S.goal.w,V.at/S.goal.w);$('wdP').textContent=`Hai bevuto ${r0(V.t)} ml. A quest’ora dovresti essere a circa ${r0(V.at)}, il segno tratteggiato.`;$('wdl').hidden=false;$('wdR').focus()};
$('wdX').onclick=wShut;$('wdl').onclick=e=>{if(e.target===$('wdl'))wShut()};$('wdR').onclick=()=>{wShut();off=0;go('water')};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('wdl').hidden)wShut()});

/* Sincronizzazione: C={url,code,dev} resta solo su questo dispositivo */
let C=null,META={},PREV={},syT=null,syOn=false,syAgain=false,syMsg='',syLast=0,sySent='',later=false,rev=0,sent=0,es=null,esN=0;
try{C=JSON.parse(localStorage.getItem(KEY+'-sync'));if(!C?.url||!C.code||!C.dev)C=null;if(C){META=JSON.parse(localStorage.getItem(KEY+'-meta'))||{};PREV=SY.flat(S)}}catch{C=null}
const metaSave=()=>{try{localStorage.setItem(KEY+'-meta',JSON.stringify(META))}catch{}};
mark=()=>{if(!C)return;const N=SY.flat(S),t=Date.now();let ch=false;const st=k=>{META[k]=Math.max(t,(META[k]||0)+1);ch=true};for(const k in N)if(N[k]!==PREV[k])st(k);for(const k in PREV)if(!(k in N))st(k);PREV=N;if(ch){rev++;metaSave();clearTimeout(syT);syT=setTimeout(sync,1000);syShow()}};
// scritta in Oggi e scheda in Altro
const syShow=()=>{const h=$('syH');h.hidden=!C;if(C)h.textContent=syMsg?'Non sincronizzato. '+syMsg:rev!==sent||!syLast?'In attesa di sincronizzare…':'Sincronizzato alle '+new Date(syLast).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})};
const calm=()=>['home','diary','prog','altro','water'].includes(view)&&['psh','wdl','dlg','sh','ask','scan','lnk'].every(i=>$(i).hidden)&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')&&!document.querySelector('.sw.on');
const sync=async()=>{if(!C)return;if(syOn){syAgain=true;return}syOn=true;clearTimeout(syT);const me=C;
  try{const D=await SY.pull(me);if(C!==me)return;let ch=false,bad=0;const got=[];for(const k in D)if(k!==me.dev&&typeof D[k]==='string')try{got.push(await SY.open(me.code,D[k]))}catch{bad++}
    if(C!==me)return;const N={...PREV};for(const o of got)if(isObj(o?.r)&&isObj(o?.m))ch=SY.merge(N,META,o.r,o.m)||ch;
    if(ch){S=clean({...SY.build(N),last:S.last});localStorage.setItem(KEY,JSON.stringify(S));PREV=SY.flat(S);index();if(!$('wdl').hidden&&!wDue())$('wdl').hidden=true;if(calm())draw();else later=true}metaSave();
    const v=rev,now=JSON.stringify([META,PREV]);if(now!==sySent||!D[me.dev]){await SY.push(me,{v:1,m:META,r:PREV});if(C!==me)return;sySent=now}
    sent=v;    syLast=Date.now();syMsg=bad?'Un dispositivo ha dati non leggibili.':''}
  catch(e){syMsg=e?.msg||'Non riuscita: riprovo dopo.'}finally{syOn=false;syShow();if(view==='altro')syCard();if(syAgain){syAgain=false;setTimeout(sync,300)}}};
// in diretta solo con l'app davanti; se la connessione cade restano i controlli periodici
const listen=async()=>{const n=++esN;es?.close();es=null;if(!C||document.hidden||!self.EventSource)return;const me=C;try{const e=await SY.live(me,()=>sync());if(n!==esN||C!==me)e.close();else es=e}catch{}};
// uscendo dall'app: invio immediato. Ogni dispositivo scrive solo il suo documento, quindi non serve leggere prima
const flush=async()=>{if(!C||rev===sent)return;clearTimeout(syT);const me=C,v=rev,now=JSON.stringify([META,PREV]);try{await SY.push(me,{v:1,m:META,r:PREV},true);if(C===me){sySent=now;sent=v;syLast=Date.now();syShow()}}catch{}};
const syCard=()=>{$('syOff').hidden=!!C;$('syOn').hidden=!C;if(C)$('sySt').textContent=syMsg||(syLast?'Aggiornato alle '+new Date(syLast).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})+'.':'Mi collego…')};
// il codice puo arrivare come link, come indirizzo#codice o dentro un messaggio intero
const syRead=t=>{t=String(t||'');const m=t.match(/#collega\/([a-z0-9.-]+)\/([a-z0-9]{24})(?![a-z0-9])/i)||t.match(/([a-z0-9.-]+\.(?:firebasedatabase\.app|firebaseio\.com))\/?#([a-z0-9]{24})(?![a-z0-9])/i),url=m&&SY.host(m[1]);return url?{url,code:m[2]}:null};
// collega (o ricollega) questo dispositivo; torna un messaggio di errore oppure null
const syJoin=async(url,code)=>{const N={url,code:code||SY.code(),dev:SY.code(10)};if(C&&C.code===code)return null;
  try{const D=await SY.pull(N);if(code&&!Object.keys(D).length)return'Diario non trovato: sull’altro dispositivo tocca di nuovo «Collega un altro dispositivo».';if(code)for(const k in D)await SY.open(N.code,D[k])}catch(e){return e?.msg||'Il codice non è quello giusto.'}
  C=N;META={};PREV=SY.flat(S);for(const k in PREV)META[k]=1;sySent='';syMsg='';syLast=0;try{localStorage.setItem(KEY+'-sync',JSON.stringify(C))}catch{}metaSave();syCard();for(let i=0;syOn&&i<60;i++)await new Promise(r=>setTimeout(r,200));await sync();listen();return syMsg||null};
const syDone=()=>{const g=new Set(S.log.map(x=>x.day)).size;off=0;go('home');dialog('✓','Dispositivi collegati',S.log.length?`Qui ora ci sono ${S.log.length} alimenti, registrati in ${g} ${g===1?'giorno':'giorni'}. Da adesso si aggiornano da soli.`:'Il diario è ancora vuoto. Da adesso si aggiornano da soli.','Apri il diario',()=>{})};
const syCode=async t=>{const c=syRead(t);if(!c)return'Qui non c’è un codice valido. Copialo di nuovo dal link.';return syJoin(c.url,c.code)};
const syPaste=async()=>{const E=x=>{$('syE').textContent=x;if(C&&x)toast(x)};E('');let t='';try{t=await navigator.clipboard.readText()}catch{}
  if(syRead(t)){toast('Mi collego…');const e=await syCode(t);$('toast').hidden=true;if(e)E(e);else syDone();return}
  ask('Incolla il codice','Tieni premuto nel campo e scegli Incolla.','',v=>{if(!syRead(v))return'Qui non c’è un codice valido. Copialo di nuovo dal link.';toast('Mi collego…');syCode(v).then(e=>{$('toast').hidden=true;if(e)E(e);else syDone()})})};
$('syP').onclick=$('syP2').onclick=syPaste;$('syN').onclick=sync;
$('syB').onclick=async()=>{const v=$('syU').value.trim(),c=syRead(v),url=c?.url||SY.host(v.split('#')[0].trim()),E=x=>$('syE').textContent=x;if(!url||v.includes('#')&&!c)return E(url?'Codice incompleto: copialo di nuovo.':'Indirizzo non valido. Deve finire con firebasedatabase.app.');
  $('syB').disabled=true;E('Provo il collegamento…');const e=await syJoin(url,c?.code);$('syB').disabled=false;E(e||'');if(!e){$('syU').value='';if(c)syDone()}};
const syLink=()=>location.origin+location.pathname.replace(/index\.html$/,'')+'#collega/'+new URL(C.url).host+'/'+C.code;
$('syL').onclick=async()=>{const u=syLink();if(navigator.share){try{await navigator.share({title:'Diario del cibo',text:'Apri questo link sull’altro dispositivo per collegare il diario',url:u});return}catch(e){if(e?.name==='AbortError')return}}try{await navigator.clipboard.writeText(u);toast('Link copiato: mandalo all’altro dispositivo')}catch{ask('Link per l’altro dispositivo','Copialo e mandalo.',u,()=>null)}};
// pagina che si apre dal link
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,icona=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;let lkC=null;
const lkOpen=()=>{const c=location.hash.startsWith('#collega/')?syRead(location.hash):null;if(!c){if(location.hash.startsWith('#collega')){toast('Link incompleto: fattelo mandare di nuovo');history.replaceState(null,'',location.pathname)}return}
  if(C&&C.code===c.code){if(!icona)toast('Questo dispositivo è già collegato');return}
  lkC=c;const s=ios&&!icona;if(s)document.querySelector('link[rel=manifest]')?.remove(); // cosi l'icona creata da qui conserva il link
  $('lIos').hidden=!s;$('lQui').hidden=s;$('lE').textContent='';$('lnk').hidden=false};
$('lC').onclick=async()=>{const t=lkC.url+'#'+lkC.code;try{await navigator.clipboard.writeText(t);$('lC').textContent='✓ Codice copiato'}catch{ask('Copia questo codice','Tieni premuto e scegli Copia.',t,()=>null)}};
const lkGo=async()=>{$('lG').disabled=$('lS').disabled=true;$('lE').textContent='Mi collego…';const e=await syJoin(lkC.url,lkC.code);$('lG').disabled=$('lS').disabled=false;$('lE').textContent=e||'';if(!e){$('lnk').hidden=true;history.replaceState(null,'',location.pathname);syDone()}};
$('lG').onclick=$('lS').onclick=lkGo;$('lX').onclick=()=>{$('lnk').hidden=true;history.replaceState(null,'',location.pathname)};addEventListener('hashchange',lkOpen);
const RULES='{\n  "rules": {\n    ".read": false,\n    ".write": false,\n    "diario": {\n      "$id": {\n        ".read": "$id.length === 40",\n        "$dev": {\n          ".write": "$id.length === 40 && $dev.length === 10",\n          ".validate": "newData.isString() && newData.val().length < 5000000"\n        }\n      }\n    }\n  }\n}';
$('syR').textContent=RULES;$('syRC').onclick=async()=>{try{await navigator.clipboard.writeText(RULES);toast('Regole copiate')}catch{toast('Copia non riuscita: selezionale a mano')}};
$('syX').onclick=()=>dialog('!','Scollegare questo dispositivo?','Il diario resta qui. Le modifiche non passeranno più all’altro dispositivo.','Scollega',()=>{C=null;META={};PREV={};sySent='';syLast=0;syMsg='';try{localStorage.removeItem(KEY+'-sync');localStorage.removeItem(KEY+'-meta')}catch{}listen();syShow();syCard()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();listen()}else{sync();listen();wWarn()}});addEventListener('pagehide',()=>flush());addEventListener('online',()=>{sync();listen()});setInterval(()=>{if(document.hidden)return;if(C&&(!es||es.readyState===2))listen();sync()},45000);setInterval(()=>{if(later&&calm()){later=false;draw()}},1500);

/* Offline e aggiornamenti */
let reg=null,asked=false;
if('serviceWorker'in navigator){
  const had=!!navigator.serviceWorker.controller;
  const offer=w=>toast('Nuova versione pronta',()=>{asked=true;w.postMessage('attiva')},'Aggiorna');
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;if(r.waiting&&had){asked=true;r.waiting.postMessage('attiva')} // appena aperta: aggiorna senza chiedere
    
    r.addEventListener('updatefound',()=>{const w=r.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})})}).catch(()=>{});
  navigator.serviceWorker.ready.then(()=>$('aOff').textContent='Pronta per l’uso offline.');
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked)location.reload()});
}
$('aUpd').onclick=async()=>{if(!reg){toast('Aggiornamento non disponibile qui');return}$('aUpd').disabled=true;try{await reg.update();if(reg.waiting){asked=true;reg.waiting.postMessage('attiva')}else if(!reg.installing)toast('Hai già l’ultima versione')}catch{toast('Serve internet per aggiornare')}$('aUpd').disabled=false};
navigator.storage?.persist?.().catch(()=>{});
$('aVer').textContent=$('hVer').textContent='Versione '+VERSIONE;
$('pK').addEventListener('click',e=>{const d=e.target.closest('[data-t]');if(d)$('pTip').textContent=d.dataset.t});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(view==='prog')R.prog()},200)});
draw();syShow();sync();listen();lkOpen();wWarn();
}
