// Sincronizzazione tra dispositivi su un database Firebase dell'utente.
// Ogni dispositivo scrive solo il proprio documento, cifrato (AES-GCM); gli altri lo leggono e uniscono voce per voce: vince la modifica piu recente.
const SY=(()=>{
  const enc=new TextEncoder(),dec=new TextDecoder(),A='abcdefghjkmnpqrstuvwxyz23456789';
  const code=(n=24)=>{let s='';while(s.length<n)for(const b of crypto.getRandomValues(new Uint8Array(40)))if(b<A.length*8&&s.length<n)s+=A[b%A.length];return s};
  const sha=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)));
  const room=async c=>[...await sha('diario-id/'+c)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,40);
  const keyOf=async c=>crypto.subtle.importKey('raw',await sha('diario-key/'+c),'AES-GCM',false,['encrypt','decrypt']);
  const pipe=async(b,s)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const seal=async(c,o)=>{let d=enc.encode(JSON.stringify(o)),z='0';if(self.CompressionStream){d=await pipe(d,new CompressionStream('gzip'));z='1'}
    const iv=crypto.getRandomValues(new Uint8Array(12)),x=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyOf(c),d)),u=new Uint8Array(12+x.length);u.set(iv);u.set(x,12);return z+b64(u)};
  const open=async(c,s)=>{const u=un64(s.slice(1));let d=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},await keyOf(c),u.subarray(12)));if(s[0]==='1')d=await pipe(d,new DecompressionStream('gzip'));return JSON.parse(dec.decode(d))};
  const host=s=>{try{const u=new URL(/^https?:/.test(s)?s:'https://'+s);return u.protocol==='https:'&&/\.(firebasedatabase\.app|firebaseio\.com)$/.test(u.hostname)?u.origin:null}catch{return null}};
  const call=async(u,o={})=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);let r;
    try{r=await fetch(u,{...o,signal:c.signal,credentials:'omit',cache:'no-store'})}catch{throw{msg:navigator.onLine===false?'Sei offline: riprovo dopo.':'Il database non risponde.'}}finally{clearTimeout(t)}
    if(r.status===401||r.status===403)throw{msg:'Permesso negato: controlla le regole del database.'};if(!r.ok)throw{msg:'Errore del database ('+r.status+').'};try{return await r.json()}catch{throw{msg:'Risposta del database non leggibile.'}}};
  const pull=async C=>await call(`${C.url}/diario/${await room(C.code)}.json`)||{};
  // chiude: true quando l'app sta andando in secondo piano; il browser completa l'invio solo sotto i 64 KB
  const push=async(C,o,chiude)=>{const u=`${C.url}/diario/${await room(C.code)}/${C.dev}.json`,body=JSON.stringify(await seal(C.code,o));return call(u,{method:'PUT',body,...(chiude&&body.length<60000?{keepalive:true}:{})})};
  // ascolto in diretta: avvisa quando un altro dispositivo scrive
  const live=async(C,on)=>{const e=new EventSource(`${C.url}/diario/${await room(C.code)}.json`);e.addEventListener('put',m=>{let d;try{d=JSON.parse(m.data)}catch{return}const k=String(d?.path||'/').split('/')[1];if(k&&k!==C.dev)on()});for(const x of['cancel','auth_revoked'])e.addEventListener(x,()=>e.close());return e};
  // stato <-> voci singole: { "log/id": testo JSON, ... }
  const flat=S=>{const r={},p=(k,v)=>{r[k]=JSON.stringify(v)};for(const x of S.log)p('log/'+x.id,x);for(const x of S.own)p('own/'+x.id,x);for(const x of S.kg)p('kg/'+x.d,x);for(const x of S.meals)p('meals/'+x.id,x);for(const x of S.bev)p('bev/'+x.id,x);for(const x of S.drk)p('drk/'+x.id,x);
    for(const d in S.days)for(const k in S.days[d])p('days/'+d+'/'+k,S.days[d][k]);for(const k in S.pw)p('pw/'+k,S.pw[k]);for(const k in S.nick)p('nick/'+k,S.nick[k]);if(Object.keys(S.goal).length)p('goal',S.goal);if(S.prof)p('prof',S.prof);return r};
  const build=r=>{const S={log:[],own:[],kg:[],meals:[],bev:[],drk:[],days:{},pw:{},nick:{},goal:{},prof:null};for(const k in r){let v;try{v=JSON.parse(r[k])}catch{continue}const i=k.indexOf('/'),t=i<0?k:k.slice(0,i),n=k.slice(i+1);
      if(t==='days'){const d=n.slice(0,10),f=n.slice(11);if(f)(S.days[d]=S.days[d]||{})[f]=v}else if(t==='pw'||t==='nick')S[t][n]=v;else if(t==='goal'||t==='prof')S[t]=v;else if(Array.isArray(S[t]))S[t].push(v)}
    S.log.sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:a.id<b.id?-1:1);S.kg.sort((a,b)=>a.d<b.d?-1:1);S.own.sort((a,b)=>a.id<b.id?-1:1);for(const t of['meals','bev','drk'])S[t].sort((a,b)=>a.id<b.id?-1:1);return S};
  // m: ora dell'ultima modifica di ogni voce; una voce con ora ma senza testo e stata eliminata
  const merge=(r,m,R,M)=>{let ch=false;for(const k in M){if(typeof M[k]!=='number')continue;const a=m[k]||0,b=M[k],x=r[k]??'',y=typeof R[k]==='string'?R[k]:'';if(b>a||b===a&&y>x){if(x!==y){if(y)r[k]=y;else delete r[k];ch=true}m[k]=b}}return ch};
  return{code,host,seal,open,pull,push,live,flat,build,merge}})();
