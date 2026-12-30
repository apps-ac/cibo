// Open Food Facts e lettura dei codici a barre.
const OFF=(()=>{
  const FIELDS='code,product_name,product_name_it,brands,quantity,serving_quantity,serving_quantity_unit,nutriments';
  const hits={p:[],s:[]},MAX={p:12,s:8}; // limiti del servizio: 15 e 10 al minuto
  const slot=t=>{const now=Date.now();hits[t]=hits[t].filter(x=>now-x<60000);
    if(hits[t].length>=MAX[t])throw{msg:`Troppe richieste: riprova tra ${Math.ceil((60000-(now-hits[t][0]))/1000)} secondi.`};hits[t].push(now)};
  const get=async u=>{if(navigator.onLine===false)throw{msg:'Sei offline: serve internet per i prodotti nuovi.'};
    const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
    try{return await fetch(u,{signal:c.signal,credentials:'omit'})}catch{throw{msg:'Open Food Facts non risponde ora.'}}finally{clearTimeout(t)}};
  const n=v=>{if(v===''||v==null)return null;v=+v;return Number.isFinite(v)&&v>=0?Math.round(v*100)/100:null};
  const conv=p=>{const m=p.nutriments||{},kj=n(m.energy_100g);
    const name=String(p.product_name_it||p.product_name||'').trim();
    const b=(Array.isArray(p.brands)?p.brands[0]:String(p.brands||'').split(',')[0]||'').trim();
    return{code:String(p.code||''),n:name,b,q:String(p.quantity||''),u:/\d\s*(ml|cl|dl|l|litr\w*)\b/i.test(p.quantity||'')?'ml':'g',
      k:n(m['energy-kcal_100g'])??(kj==null?null:Math.round(kj/4.184)),p:n(m.proteins_100g),c:n(m.carbohydrates_100g),f:n(m.fat_100g),fi:n(m.fiber_100g),zu:n(m.sugars_100g),sa:n(m['saturated-fat_100g']),sl:n(m.salt_100g),w:n(p.serving_quantity)||null}};
  // cifra di controllo EAN/UPC
  const valid=c=>/^(\d{8}|\d{12,13})$/.test(c)&&[...c].reverse().reduce((a,x,i)=>a+x*(i%2?3:1),0)%10===0;
  const product=async code=>{slot('p');const r=await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
    if(r.status===404)return null;if(!r.ok)throw{msg:'Open Food Facts non risponde ora. Riprova tra poco.'};
    let j;try{j=await r.json()}catch{throw{msg:'Risposta non leggibile. Riprova.'}}
    return j.product&&j.status!==0?conv({code,...j.product}):null};
  const search=async q=>{slot('s');const r=await get(`https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&search_simple=1&page_size=24&search_terms=${encodeURIComponent(q)}&fields=${FIELDS}`);
    if(!r.ok)throw{msg:'non disponibile'};let j;try{j=await r.json()}catch{throw{msg:'non disponibile'}}
    return(j.products||[]).map(conv).filter(x=>x.n&&x.k!=null)};
  let ready=null;
  const lib=()=>ready||(ready=new Promise((ok,ko)=>{const s=document.createElement('script');s.src='lib/zxing.js';s.onload=ok;s.onerror=ko;document.head.append(s)})
    .then(()=>ZXingWASM.prepareZXingModule({overrides:{locateFile:(f,p)=>f.endsWith('.wasm')?new URL('lib/zxing_reader.wasm',document.baseURI).href:p+f},fireImmediately:true})).catch(e=>{ready=null;throw e}));
  const read=async img=>{await lib();const R=await ZXingWASM.readBarcodes(img,{formats:['EAN-13','EAN-8','UPC-A','UPC-E'],tryHarder:true,maxNumberOfSymbols:1});
    const x=R.find(r=>r.text);return x?x.text:null};
  return{product,search,valid,lib,read,conv}})();
