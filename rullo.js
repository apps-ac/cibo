// Rullo dal basso al posto della tastiera. Il campo resta un input normale: qui si cambia solo come si sceglie il valore.
// col: colonne con i valori da sommare (es. chili + decimali), t = testo mostrato, sep = segno prima della colonna
const RULLO=(()=>{
  const $=i=>document.getElementById(i),H=44,seq=(a,b,s=1)=>Array.from({length:Math.round((b-a)/s)+1},(_,i)=>Math.round((a+i*s)*100)/100);
  const one=(a,b,s=1)=>[{v:seq(a,b,s),t:x=>x.toLocaleString('it-IT')}],dec={v:seq(0,.9,.1),t:x=>Math.round(x*10),sep:','},half={v:[0,.5],t:x=>x*10,sep:','};
  let now=null;
  const split=(C,v)=>{let r=Math.round(v*100)/100;return C.map(c=>{let k=0;c.v.forEach((x,i)=>{if(x<=r+1e-6)k=i});r=Math.round((r-c.v[k])*100)/100;return k})};
  const col=(c,k,n)=>{const d=document.createElement('div');d.className='ws';d.tabIndex=0;d.setAttribute('role','listbox');d.setAttribute('aria-label',n);
    d.innerHTML=c.v.map(x=>`<div role="option">${c.t(x)}</div>`).join('');d.k=()=>Math.min(c.v.length-1,Math.max(0,Math.round(d.scrollTop/H)));d.get=()=>c.v[d.k()];
    d.onclick=e=>{const i=[...d.children].indexOf(e.target);if(i>=0)d.scrollTo({top:i*H,behavior:'smooth'})};
    d.onkeydown=e=>{const q={ArrowUp:-1,ArrowDown:1}[e.key];if(q){e.preventDefault();d.scrollTop=(d.k()+q)*H}};d.start=k*H;return d};
  const close=()=>{if(!now)return;const b=now.back;now=null;$('sh').hidden=true;document.body.style.overflow='';if(b?.isConnected)b.focus({preventScroll:true})};
  // o: titolo, unita, col, valore, vuota (si puo svuotare), scrivi (torna alla tastiera), fatto(valore)
  const open=o=>{now=o;o.back=document.activeElement;$('shT').textContent=o.titolo;const w=$('shW');w.innerHTML='';const K=split(o.col,o.valore);
    o.ws=o.col.map((c,i)=>{if(c.sep){const s=document.createElement('span');s.textContent=c.sep;w.append(s)}const d=col(c,K[i],o.titolo+(i?', colonna '+(i+1):''));w.append(d);return d});
    if(o.unita){const s=document.createElement('span');s.textContent=o.unita;s.className='un';w.append(s)}
    $('shC').hidden=!o.vuota;$('shK').hidden=!o.scrivi;if($('undo').textContent==='Annulla')$('toast').hidden=true;$('sh').hidden=false;document.body.style.overflow='hidden';o.ws.forEach(d=>d.scrollTop=d.start)};
  $('shO').onclick=()=>{const o=now,v=Math.round(o.ws.reduce((a,d)=>a+d.get(),0)*100)/100;close();o.fatto(v)};
  $('shX').onclick=close;$('shC').onclick=()=>{const o=now;close();o.fatto(null)};$('shK').onclick=()=>{const o=now;now=null;close();$('sh').hidden=true;document.body.style.overflow='';o.scrivi()};
  $('sh').onclick=e=>{if(e.target===$('sh'))close()};document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  // collega un input: spec() torna {titolo,unita,col,base,vuota}, oppure null se in quel momento serve la tastiera
  const attach=(id,spec)=>{const e=$(id),stato=()=>{const s=!!spec();e.readOnly=s;e.classList.toggle('rul',s)};stato();
    const go=()=>{if(!e.readOnly||now)return;const s=spec(),v=parseFloat(e.value.replace(',','.'));
      open({...s,valore:v>=0?v:s.base,scrivi:()=>{e.readOnly=false;e.focus();e.select()},fatto:x=>{e.value=x==null?'':String(x).replace('.',',');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}})};
    e.addEventListener('click',go);e.addEventListener('keydown',k=>{if(e.readOnly&&(k.key==='Enter'||k.key===' ')){k.preventDefault();go()}});e.addEventListener('blur',stato);return stato};
  return{open,attach,one,dec,half,seq}})();
